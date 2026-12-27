import { calculateDiscountPercent } from '../../shared/index.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';
import { proxyInstagramCdnMedia, resolveInstagramReel } from '../services/instagramService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function enrichProduct(product) {
  const images = [...(product.product_images || [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return (a.sort_order || 0) - (b.sort_order || 0);
  });
  return {
    ...product,
    product_images: images,
    discount_percent: calculateDiscountPercent(product.original_price, product.discounted_price),
  };
}

export const listProducts = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({
      success: true,
      data: {
        items: [],
        pagination: { page: 1, limit: 12, total: 0, totalPages: 0 },
        facets: { shapes: [], colors: [], materials: [], brands: [] },
      },
    });
  }

  const supabase = getSupabaseAdmin();
  const {
    category,
    brand,
    shape,
    color,
    material,
    minPrice,
    maxPrice,
    minDiscount,
    inStock,
    featured,
    newArrival,
    search,
    sort = 'featured',
    page = '1',
    limit = '12',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));

  let categoryIdFilter = null;
  if (category) {
    if (UUID_REGEX.test(category)) {
      categoryIdFilter = category;
    } else {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', category)
        .maybeSingle();
      if (!cat) {
        return res.json({
          success: true,
          data: {
            items: [],
            pagination: { page: pageNum, limit: limitNum, total: 0, totalPages: 0 },
            facets: { shapes: [], colors: [], materials: [], brands: [] },
          },
        });
      }
      categoryIdFilter = cat.id;
    }
  }

  let query = supabase
    .from('products')
    .select(
      '*, categories(id, name, name_te, slug), brands(id, name, slug), product_images(id, image_url, alt_text, sort_order, is_primary)',
      { count: 'exact' }
    )
    .eq('is_published', true);

  if (categoryIdFilter) query = query.eq('category_id', categoryIdFilter);
  if (brand) query = query.ilike('brand_name', brand);
  if (shape) query = query.ilike('frame_shape', shape);
  if (color) query = query.ilike('frame_color', color);
  if (material) query = query.ilike('frame_material', material);
  if (minPrice !== undefined && minPrice !== '') query = query.gte('discounted_price', Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '') query = query.lte('discounted_price', Number(maxPrice));
  if (inStock === 'true') query = query.gt('stock_quantity', 0);
  if (featured === 'true') query = query.eq('is_featured', true);
  if (newArrival === 'true') query = query.eq('is_new_arrival', true);
  if (search) {
    const clean = String(search).trim().replace(/[%_]/g, '');
    if (clean) {
      query = query.or(
        `name.ilike.%${clean}%,brand_name.ilike.%${clean}%,sku.ilike.%${clean}%,frame_shape.ilike.%${clean}%,frame_color.ilike.%${clean}%`
      );
    }
  }

  switch (sort) {
    case 'new_arrivals':
      query = query.order('is_new_arrival', { ascending: false }).order('created_at', { ascending: false });
      break;
    case 'price_asc':
      query = query.order('discounted_price', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('discounted_price', { ascending: false });
      break;
    case 'featured':
    default:
      query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
      break;
  }

  const { data: allMatched, error, count } = await query;
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');

  let enriched = (allMatched || []).map(enrichProduct);

  if (minDiscount !== undefined && minDiscount !== '') {
    const minD = Number(minDiscount);
    enriched = enriched.filter((p) => p.discount_percent >= minD);
  }

  if (sort === 'highest_discount') {
    enriched.sort((a, b) => b.discount_percent - a.discount_percent);
  }

  const total = minDiscount ? enriched.length : count ?? enriched.length;
  const totalPages = Math.ceil(total / limitNum);
  const start = (pageNum - 1) * limitNum;
  const items = enriched.slice(start, start + limitNum);

  const { data: facetRows } = await supabase
    .from('products')
    .select('frame_shape, frame_color, frame_material, brand_name')
    .eq('is_published', true);

  const shapes = [...new Set((facetRows || []).map((r) => r.frame_shape).filter(Boolean))].sort();
  const colors = [...new Set((facetRows || []).map((r) => r.frame_color).filter(Boolean))].sort();
  const materials = [...new Set((facetRows || []).map((r) => r.frame_material).filter(Boolean))].sort();
  const brands = [...new Set((facetRows || []).map((r) => r.brand_name).filter(Boolean))].sort();

  res.json({
    success: true,
    data: {
      items,
      pagination: { page: pageNum, limit: limitNum, total, totalPages },
      facets: { shapes, colors, materials, brands },
    },
  });
});

export const getProductByIdOrSlug = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;

  let query = supabase
    .from('products')
    .select('*, categories(id, name, name_te, slug), brands(id, name, slug), product_images(id, image_url, alt_text, sort_order, is_primary)')
    .eq('is_published', true);

  query = UUID_REGEX.test(id) ? query.eq('id', id) : query.eq('slug', id);
  const { data: product, error } = await query.maybeSingle();

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  if (!product) throw new AppError('Frame not found', 404, 'PRODUCT_NOT_FOUND');

  const { data: relatedRaw } = await supabase
    .from('products')
    .select('*, categories(id, name, name_te, slug), product_images(id, image_url, alt_text, sort_order, is_primary)')
    .eq('is_published', true)
    .eq('category_id', product.category_id)
    .neq('id', product.id)
    .limit(8);

  res.json({
    success: true,
    data: {
      product: enrichProduct(product),
      relatedProducts: (relatedRaw || []).map(enrichProduct),
    },
  });
});

export const listCategories = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({ success: true, data: [] });
  }
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const listLensOptions = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({ success: true, data: { lensOptions: [], coatings: [] } });
  }
  const supabase = getSupabaseAdmin();
  const [{ data: lensOptions, error: lErr }, { data: coatings, error: cErr }] = await Promise.all([
    supabase.from('lens_options').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('lens_coatings').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
  ]);

  if (lErr) throw new AppError(lErr.message, 500, 'DB_ERROR');
  if (cErr) throw new AppError(cErr.message, 500, 'DB_ERROR');

  res.json({
    success: true,
    data: {
      lensOptions: lensOptions || [],
      coatings: coatings || [],
    },
  });
});

export const listApprovedReviews = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({
      success: true,
      data: {
        reviews: [],
        stats: { totalCount: 0, averageRating: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      },
    });
  }
  const supabase = getSupabaseAdmin();
  const { language, featured } = req.query;

  const { data: allApproved, error } = await supabase
    .from('reviews')
    .select('id, customer_name, rating, comment, language, is_verified_purchase, is_featured, created_at')
    .eq('status', 'approved')
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');

  const rows = allApproved || [];
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const r of rows) {
    sum += r.rating;
    if (distribution[r.rating] !== undefined) distribution[r.rating] += 1;
  }

  let filtered = rows;
  if (language && (language === 'en' || language === 'te')) {
    filtered = filtered.filter((r) => r.language === language);
  }
  if (featured === 'true') {
    filtered = filtered.filter((r) => r.is_featured);
  }

  res.json({
    success: true,
    data: {
      reviews: filtered,
      stats: {
        totalCount: rows.length,
        averageRating: rows.length ? Number((sum / rows.length).toFixed(1)) : 0,
        distribution,
      },
    },
  });
});

export const getSiteSettings = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({
      success: true,
      data: { settings: {}, sections: {} },
    });
  }
  const supabase = getSupabaseAdmin();
  const [{ data: settingsRows, error: sErr }, { data: sectionRows, error: secErr }] = await Promise.all([
    supabase.from('site_settings').select('key, value'),
    supabase.from('homepage_sections').select('*').order('sort_order', { ascending: true }),
  ]);

  if (sErr) throw new AppError(sErr.message, 500, 'DB_ERROR');
  if (secErr) throw new AppError(secErr.message, 500, 'DB_ERROR');

  const settings = {};
  for (const row of settingsRows || []) {
    settings[row.key] = row.value;
  }

  const sections = {};
  for (const row of sectionRows || []) {
    sections[row.section_key] = row;
  }

  res.json({
    success: true,
    data: { settings, sections },
  });
});

export const getAvailableAppointmentSlots = asyncHandler(async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.json({ success: true, data: { isHoliday: false, holidayReason: '', slots: [] } });
  }
  const supabase = getSupabaseAdmin();
  const { date } = req.query;

  const { data: slots, error: slotErr } = await supabase
    .from('appointment_slots')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (slotErr) throw new AppError(slotErr.message, 500, 'DB_ERROR');

  if (!date) {
    return res.json({
      success: true,
      data: {
        isHoliday: false,
        holidayReason: '',
        slots: (slots || []).map((s) => ({ ...s, bookedCount: 0, availableCount: s.max_bookings, isAvailable: true })),
      },
    });
  }

  const { data: holiday } = await supabase
    .from('appointment_holidays')
    .select('*')
    .eq('holiday_date', date)
    .maybeSingle();

  if (holiday) {
    return res.json({
      success: true,
      data: {
        isHoliday: true,
        holidayReason: holiday.reason,
        slots: (slots || []).map((s) => ({ ...s, bookedCount: s.max_bookings, availableCount: 0, isAvailable: false })),
      },
    });
  }

  const { data: bookings, error: bookErr } = await supabase
    .from('appointments')
    .select('slot_id')
    .eq('appointment_date', date)
    .in('status', ['pending', 'confirmed']);

  if (bookErr) throw new AppError(bookErr.message, 500, 'DB_ERROR');

  const countBySlot = {};
  for (const b of bookings || []) {
    countBySlot[b.slot_id] = (countBySlot[b.slot_id] || 0) + 1;
  }

  const enrichedSlots = (slots || []).map((s) => {
    const bookedCount = countBySlot[s.id] || 0;
    const availableCount = Math.max(0, s.max_bookings - bookedCount);
    return {
      ...s,
      bookedCount,
      availableCount,
      isAvailable: availableCount > 0,
    };
  });

  res.json({
    success: true,
    data: { isHoliday: false, holidayReason: '', slots: enrichedSlots },
  });
});

export const getExploreReelMedia = asyncHandler(async (req, res) => {
  const { url } = req.query;
  if (!url) throw new AppError('url query parameter is required', 400, 'VALIDATION_ERROR');
  const resolved = await resolveInstagramReel(String(url));
  res.json({
    success: true,
    data: {
      cleanUrl: resolved.cleanUrl,
      embedUrl: resolved.embedUrl,
      shortcode: resolved.shortcode,
      hasDirectVideo: resolved.hasDirectVideo,
      hasThumbnail: Boolean(resolved.thumbnailUrl),
      title: resolved.title,
    },
  });
});

export const streamExploreReelVideo = asyncHandler(async (req, res) => {
  const { url } = req.query;
  if (!url) throw new AppError('url query parameter is required', 400, 'VALIDATION_ERROR');
  const resolved = await resolveInstagramReel(String(url));
  if (!resolved.videoUrl) {
    throw new AppError('Direct video stream unavailable for this reel', 404, 'VIDEO_UNAVAILABLE');
  }
  await proxyInstagramCdnMedia(resolved.videoUrl, req, res, 'video');
});

export const streamExploreReelThumbnail = asyncHandler(async (req, res) => {
  const { url } = req.query;
  if (!url) throw new AppError('url query parameter is required', 400, 'VALIDATION_ERROR');
  const resolved = await resolveInstagramReel(String(url));
  if (!resolved.thumbnailUrl) {
    throw new AppError('Thumbnail unavailable for this reel', 404, 'THUMBNAIL_UNAVAILABLE');
  }
  await proxyInstagramCdnMedia(resolved.thumbnailUrl, req, res, 'image');
});
