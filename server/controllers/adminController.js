import { slugify } from '../../shared/index.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { logAdminAction } from '../services/auditService.js';
import { resolveInstagramReel } from '../services/instagramService.js';
import {
  adjustProductStockBatch,
  buildDailySalesReportData,
  getISTDayUtcWindow,
  toISTDateKey as formatISTDateKey,
} from '../services/reportService.js';
import {
  PRODUCT_MODELS_BUCKET,
  PRODUCT_VIDEOS_BUCKET,
  createProductModelSignedUpload,
  createProductVideoSignedUpload,
  createShortLivedPrescriptionUrl,
  extractPublicStoragePath,
  uploadProductModelBuffer,
  uploadProductVideoBuffer,
  uploadPublicBucketImage,
} from '../services/storageService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { invalidateCachePrefix } from '../utils/cache.js';

function toISTDateKey(isoOrDate) {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export const getAdminProfile = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      profile: req.profile,
    },
  });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const todayIST = toISTDateKey(new Date());

  const [
    productsRes,
    ordersRes,
    pendingReviewsRes,
    appointmentsRes,
    recentOrdersRes,
    categoriesRes,
  ] = await Promise.all([
    supabase.from('products').select('id, is_published, stock_quantity, category_id'),
    supabase
      .from('order_enquiries')
      .select('id, status, payment_status, estimated_total, paid_at, dispatched_at, created_at')
      .eq('payment_status', 'paid'),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('appointments')
      .select('id, appointment_date, status')
      .gte('appointment_date', todayIST)
      .in('status', ['pending', 'confirmed']),
    supabase
      .from('order_enquiries')
      .select(
        'id, order_reference, customer_name, customer_mobile, estimated_total, status, payment_status, payment_method, razorpay_payment_id, paid_at, dispatched_at, created_at'
      )
      .eq('payment_status', 'paid')
      .order('paid_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('categories').select('id, name'),
  ]);

  const products = productsRes.data || [];
  const orders = ordersRes.data || [];
  const categories = categoriesRes.data || [];

  const totalProducts = products.length;
  const publishedProducts = products.filter((p) => p.is_published).length;
  const draftProducts = totalProducts - publishedProducts;
  const lowStockProducts = products.filter((p) => p.stock_quantity <= 5).length;

  const todayOrders = orders.filter((o) => toISTDateKey(o.paid_at || o.created_at) === todayIST);
  const pendingOrders = orders.filter((o) =>
    ['pending', 'confirmed', 'new', 'contacted'].includes(o.status)
  );
  const dispatchedOrders = orders.filter((o) => o.status === 'dispatched');
  const todayRevenue = todayOrders.reduce((sum, o) => sum + Number(o.estimated_total || 0), 0);

  const categoryBreakdown = categories.map((cat) => ({
    name: cat.name,
    count: products.filter((p) => p.category_id === cat.id).length,
  }));

  res.json({
    success: true,
    data: {
      metrics: {
        totalProducts,
        publishedProducts,
        draftProducts,
        lowStockProducts,
        todayOrdersCount: todayOrders.length,
        pendingOrdersCount: pendingOrders.length,
        dispatchedOrdersCount: dispatchedOrders.length,
        todayRevenue,
        pendingReviews: pendingReviewsRes.count || 0,
        upcomingAppointments: (appointmentsRes.data || []).length,
      },
      recentOrderEnquiries: recentOrdersRes.data || [],
      categoryBreakdown,
    },
  });
});

export const adminListProducts = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name), brands(id, name), product_images(id, image_url, storage_path, sort_order, is_primary)')
    .order('created_at', { ascending: false });

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  const enriched = (data || []).map((p) => ({
    ...p,
    try_on_model_url: p.try_on_model_url || p.dimensions?.model3dUrl || '',
    try_on_video_url: p.try_on_video_url || p.dimensions?.videoUrl || '',
  }));
  res.json({ success: true, data: enriched });
});

export const adminCreateProduct = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const p = req.validatedBody;
  if (p.discountedPrice > p.originalPrice) {
    throw new AppError('Discounted price cannot exceed original price.', 400, 'INVALID_PRICE');
  }

  const slug = p.slug ? slugify(p.slug) : `${slugify(p.name)}-${slugify(p.sku)}`;

  const { data, error } = await supabase
    .from('products')
    .insert({
      name: p.name,
      name_te: p.nameTe,
      slug,
      sku: p.sku.toUpperCase(),
      brand_id: p.brandId || null,
      brand_name: p.brandName,
      category_id: p.categoryId,
      short_description: p.shortDescription,
      short_description_te: p.shortDescriptionTe,
      description: p.description,
      description_te: p.descriptionTe,
      frame_shape: p.frameShape,
      frame_color: p.frameColor,
      frame_material: p.frameMaterial,
      dimensions: p.dimensions,
      original_price: p.originalPrice,
      discounted_price: p.discountedPrice,
      stock_quantity: p.stockQuantity,
      is_published: p.isPublished,
      is_featured: p.isFeatured,
      is_new_arrival: p.isNewArrival,
      warranty_info: p.warrantyInfo,
      care_instructions: p.careInstructions,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'PRODUCT_CREATE_FAILED');

  invalidateCachePrefix('products:');

  await logAdminAction({
    adminId: req.user.id,
    action: 'CREATE_PRODUCT',
    entityType: 'product',
    entityId: data.id,
    details: { sku: data.sku, name: data.name },
  });

  res.status(201).json({ success: true, data });
});

export const adminUpdateProduct = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const body = req.body;

  const updates = {};
  const fieldMap = {
    name: 'name',
    nameTe: 'name_te',
    slug: 'slug',
    sku: 'sku',
    brandId: 'brand_id',
    brandName: 'brand_name',
    categoryId: 'category_id',
    shortDescription: 'short_description',
    shortDescriptionTe: 'short_description_te',
    description: 'description',
    descriptionTe: 'description_te',
    frameShape: 'frame_shape',
    frameColor: 'frame_color',
    frameMaterial: 'frame_material',
    dimensions: 'dimensions',
    originalPrice: 'original_price',
    discountedPrice: 'discounted_price',
    stockQuantity: 'stock_quantity',
    isPublished: 'is_published',
    isFeatured: 'is_featured',
    isNewArrival: 'is_new_arrival',
    warrantyInfo: 'warranty_info',
    careInstructions: 'care_instructions',
  };

  for (const [camel, snake] of Object.entries(fieldMap)) {
    if (body[camel] !== undefined) {
      updates[snake] = camel === 'sku' ? String(body[camel]).toUpperCase() : body[camel];
    }
  }

  if (updates.stock_quantity !== undefined && Number(updates.stock_quantity) < 0) {
    throw new AppError('Stock quantity cannot be negative.', 400, 'INVALID_STOCK');
  }
  if (
    (updates.original_price !== undefined && Number(updates.original_price) < 0) ||
    (updates.discounted_price !== undefined && Number(updates.discounted_price) < 0)
  ) {
    throw new AppError('Product prices cannot be negative.', 400, 'INVALID_PRICE');
  }

  if (updates.dimensions !== undefined) {
    const { data: existingDimRow } = await supabase
      .from('products')
      .select('dimensions')
      .eq('id', id)
      .maybeSingle();
    const existingDims = existingDimRow?.dimensions || {};
    updates.dimensions = {
      ...updates.dimensions,
      ...(existingDims.model3dUrl ? { model3dUrl: existingDims.model3dUrl } : {}),
      ...(existingDims.model3dPath ? { model3dPath: existingDims.model3dPath } : {}),
      ...(existingDims.videoUrl ? { videoUrl: existingDims.videoUrl } : {}),
      ...(existingDims.videoPath ? { videoPath: existingDims.videoPath } : {}),
      ...(updates.dimensions.imageFrames === undefined && existingDims.imageFrames
        ? { imageFrames: existingDims.imageFrames }
        : {}),
    };
  }

  if (updates.original_price !== undefined || updates.discounted_price !== undefined) {
    const { data: existingProd } = await supabase
      .from('products')
      .select('original_price, discounted_price')
      .eq('id', id)
      .maybeSingle();
    if (!existingProd) throw new AppError('Product not found', 404, 'NOT_FOUND');

    const effectiveOriginal =
      updates.original_price !== undefined
        ? Number(updates.original_price)
        : Number(existingProd.original_price);
    const effectiveDiscounted =
      updates.discounted_price !== undefined
        ? Number(updates.discounted_price)
        : Number(existingProd.discounted_price);

    if (effectiveDiscounted > effectiveOriginal) {
      throw new AppError('Discounted price cannot exceed original price.', 400, 'INVALID_PRICE');
    }
  }

  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select('*, product_images(*)')
    .single();

  if (error) throw new AppError(error.message, 400, 'PRODUCT_UPDATE_FAILED');

  invalidateCachePrefix('products:');

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPDATE_PRODUCT',
    entityType: 'product',
    entityId: id,
    details: updates,
  });

  res.json({ success: true, data });
});

export const adminDeleteProduct = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;

  const [{ data: imgs }, { data: prod }] = await Promise.all([
    supabase.from('product_images').select('storage_path').eq('product_id', id),
    supabase
      .from('products')
      .select('dimensions, try_on_model_path, try_on_video_path')
      .eq('id', id)
      .maybeSingle(),
  ]);

  const paths = (imgs || []).map((i) => i.storage_path).filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from('product-images').remove(paths);
  }

  const modelPath = prod?.try_on_model_path || prod?.dimensions?.model3dPath;
  if (modelPath) {
    await supabase.storage.from(PRODUCT_MODELS_BUCKET).remove([modelPath]).catch(() => {});
  }

  const videoPath = prod?.try_on_video_path || prod?.dimensions?.videoPath;
  if (videoPath) {
    await supabase.storage.from(PRODUCT_VIDEOS_BUCKET).remove([videoPath]).catch(() => {});
  }

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw new AppError(error.message, 400, 'PRODUCT_DELETE_FAILED');

  invalidateCachePrefix('products:');

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_PRODUCT',
    entityType: 'product',
    entityId: id,
  });

  res.json({ success: true, message: 'Product deleted' });
});

export const adminUploadProductImages = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId } = req.body;
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');
  if (!req.files || req.files.length === 0) {
    throw new AppError('At least one image is required', 400, 'FILE_REQUIRED');
  }

  const { count } = await supabase
    .from('product_images')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId);

  const existingCount = count || 0;
  const requestedSortOrder =
    req.body.sortOrder !== undefined && req.body.sortOrder !== ''
      ? Number(req.body.sortOrder)
      : null;
  const requestedPrimary = req.body.isPrimary === 'true' || req.body.isPrimary === true;

  if (requestedPrimary) {
    await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }

  const inserted = [];

  for (let idx = 0; idx < req.files.length; idx += 1) {
    const file = req.files[idx];
    const { storagePath, publicUrl } = await uploadPublicBucketImage(
      supabase,
      'product-images',
      `products/${productId}`,
      file
    );

    const { data: row, error } = await supabase
      .from('product_images')
      .insert({
        product_id: productId,
        image_url: publicUrl,
        storage_path: storagePath,
        alt_text: req.body.altText || file.originalname,
        sort_order: requestedSortOrder !== null ? requestedSortOrder + idx : existingCount + idx,
        is_primary: requestedPrimary ? idx === 0 : existingCount === 0 && idx === 0,
      })
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'IMAGE_SAVE_FAILED');
    inserted.push(row);
  }

  invalidateCachePrefix('products:');

  res.status(201).json({ success: true, data: inserted });
});

export const adminAddProductExternalImage = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId, imageUrl, sortOrder = 0, isPrimary = false, altText = '' } = req.body || {};
  if (!productId || !imageUrl) {
    throw new AppError('productId and imageUrl are required', 400, 'VALIDATION_ERROR');
  }
  const cleanUrl = String(imageUrl).trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new AppError('External image URL must start with http:// or https://', 400, 'VALIDATION_ERROR');
  }

  if (isPrimary) {
    await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }

  const { data: row, error } = await supabase
    .from('product_images')
    .insert({
      product_id: productId,
      image_url: cleanUrl,
      storage_path: '',
      alt_text: altText || 'Frame image',
      sort_order: Number(sortOrder || 0),
      is_primary: Boolean(isPrimary),
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'IMAGE_SAVE_FAILED');
  invalidateCachePrefix('products:');
  res.status(201).json({ success: true, data: row });
});

export const adminDeleteProductImage = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: img } = await supabase
    .from('product_images')
    .select('*')
    .eq('id', req.params.id)
    .maybeSingle();

  if (!img) throw new AppError('Image not found', 404, 'NOT_FOUND');

  if (img.storage_path) {
    await supabase.storage.from('product-images').remove([img.storage_path]);
  }
  await supabase.from('product_images').delete().eq('id', img.id);

  invalidateCachePrefix('products:');

  res.json({ success: true, message: 'Image removed' });
});

export const adminSetPrimaryImage = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: img } = await supabase
    .from('product_images')
    .select('id, product_id')
    .eq('id', req.params.id)
    .maybeSingle();

  if (!img) throw new AppError('Image not found', 404, 'NOT_FOUND');

  await supabase.from('product_images').update({ is_primary: false }).eq('product_id', img.product_id);
  const { data, error } = await supabase
    .from('product_images')
    .update({ is_primary: true })
    .eq('id', img.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'IMAGE_UPDATE_FAILED');
  invalidateCachePrefix('products:');
  res.json({ success: true, data });
});

async function persistProduct3dModel(supabase, productId, { model3dUrl, model3dPath }) {
  const { data: existing, error: fetchErr } = await supabase
    .from('products')
    .select('*')
    .eq('id', productId)
    .maybeSingle();

  if (fetchErr) throw new AppError(fetchErr.message, 500, 'DB_ERROR');
  if (!existing) throw new AppError('Product not found', 404, 'NOT_FOUND');

  const previousPath = existing.try_on_model_path || existing.dimensions?.model3dPath || '';
  const nextDims = { ...(existing.dimensions || {}) };
  if (model3dUrl) {
    nextDims.model3dUrl = model3dUrl;
    nextDims.model3dPath = model3dPath || '';
  } else {
    delete nextDims.model3dUrl;
    delete nextDims.model3dPath;
  }

  const { data: updated, error: updateErr } = await supabase
    .from('products')
    .update({ dimensions: nextDims })
    .eq('id', productId)
    .select('*')
    .single();

  if (updateErr) throw new AppError(updateErr.message, 400, 'MODEL_SAVE_FAILED');

  // Mirror to dedicated columns if migration 006 has been applied
  if ('try_on_model_url' in existing || 'try_on_model_path' in existing) {
    await supabase
      .from('products')
      .update({
        try_on_model_url: model3dUrl || '',
        try_on_model_path: model3dPath || '',
      })
      .eq('id', productId)
      .catch(() => {});
  }

  if (previousPath && previousPath !== model3dPath) {
    await supabase.storage.from(PRODUCT_MODELS_BUCKET).remove([previousPath]).catch(() => {});
  }

  invalidateCachePrefix('products:');
  return {
    ...updated,
    try_on_model_url: model3dUrl || '',
  };
}

export const adminCreateProductModelUploadUrl = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId } = req.body;
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');

  const uploadInfo = await createProductModelSignedUpload(supabase, productId);
  res.json({ success: true, data: uploadInfo });
});

export const adminUploadProductModel = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId } = req.body;
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');
  if (!req.file) throw new AppError('A .glb 3D model file is required', 400, 'FILE_REQUIRED');

  const { storagePath, publicUrl } = await uploadProductModelBuffer(
    supabase,
    productId,
    req.file.buffer
  );

  const updated = await persistProduct3dModel(supabase, productId, {
    model3dUrl: publicUrl,
    model3dPath: storagePath,
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPLOAD_PRODUCT_3D_MODEL',
    entityType: 'product',
    entityId: productId,
    details: { model3dUrl: publicUrl, model3dPath: storagePath },
  });

  res.status(201).json({ success: true, data: updated });
});

export const adminSaveProductModel = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const { model3dUrl, model3dPath = '' } = req.body;
  if (!model3dUrl || typeof model3dUrl !== 'string') {
    throw new AppError('model3dUrl is required', 400, 'VALIDATION_ERROR');
  }

  const updated = await persistProduct3dModel(supabase, id, {
    model3dUrl: model3dUrl.trim(),
    model3dPath: String(model3dPath || '').trim(),
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'SAVE_PRODUCT_3D_MODEL',
    entityType: 'product',
    entityId: id,
    details: { model3dUrl: updated.try_on_model_url },
  });

  res.json({ success: true, data: updated });
});

export const adminDeleteProductModel = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;

  const updated = await persistProduct3dModel(supabase, id, {
    model3dUrl: '',
    model3dPath: '',
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_PRODUCT_3D_MODEL',
    entityType: 'product',
    entityId: id,
  });

  res.json({ success: true, data: updated });
});

async function persistProductVideo(supabase, productId, { videoUrl, videoPath }) {
  const { data: existing, error: fetchErr } = await supabase
    .from('products')
    .select('*')
    .eq('id', productId)
    .maybeSingle();

  if (fetchErr) throw new AppError(fetchErr.message, 500, 'DB_ERROR');
  if (!existing) throw new AppError('Product not found', 404, 'NOT_FOUND');

  const previousPath = existing.try_on_video_path || existing.dimensions?.videoPath || '';
  const nextDims = { ...(existing.dimensions || {}) };
  if (videoUrl) {
    nextDims.videoUrl = videoUrl;
    nextDims.videoPath = videoPath || '';
  } else {
    delete nextDims.videoUrl;
    delete nextDims.videoPath;
  }

  const { data: updated, error: updateErr } = await supabase
    .from('products')
    .update({ dimensions: nextDims })
    .eq('id', productId)
    .select('*')
    .single();

  if (updateErr) throw new AppError(updateErr.message, 400, 'VIDEO_SAVE_FAILED');

  if ('try_on_video_url' in existing || 'try_on_video_path' in existing) {
    await supabase
      .from('products')
      .update({
        try_on_video_url: videoUrl || '',
        try_on_video_path: videoPath || '',
      })
      .eq('id', productId)
      .catch(() => {});
  }

  if (previousPath && previousPath !== videoPath) {
    await supabase.storage.from(PRODUCT_VIDEOS_BUCKET).remove([previousPath]).catch(() => {});
  }

  invalidateCachePrefix('products:');
  return {
    ...updated,
    try_on_video_url: videoUrl || '',
  };
}

export const adminCreateProductVideoUploadUrl = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId, mimeType } = req.body || {};
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');

  const uploadInfo = await createProductVideoSignedUpload(supabase, productId, mimeType);
  res.json({ success: true, data: uploadInfo });
});

export const adminUploadProductVideo = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId } = req.body || {};
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');
  if (!req.file) throw new AppError('A video file (MP4/WebM) is required', 400, 'FILE_REQUIRED');

  const { storagePath, publicUrl } = await uploadProductVideoBuffer(supabase, productId, req.file);
  const updated = await persistProductVideo(supabase, productId, {
    videoUrl: publicUrl,
    videoPath: storagePath,
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPLOAD_PRODUCT_VIDEO',
    entityType: 'product',
    entityId: productId,
    details: { videoUrl: publicUrl },
  });

  res.status(201).json({ success: true, data: updated });
});

export const adminSaveProductVideo = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const { videoUrl, videoPath = '' } = req.body || {};
  if (!videoUrl || typeof videoUrl !== 'string') {
    throw new AppError('videoUrl is required', 400, 'VALIDATION_ERROR');
  }

  const updated = await persistProductVideo(supabase, id, {
    videoUrl: videoUrl.trim(),
    videoPath: String(videoPath || '').trim(),
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'SAVE_PRODUCT_VIDEO',
    entityType: 'product',
    entityId: id,
    details: { videoUrl: updated.try_on_video_url },
  });

  res.json({ success: true, data: updated });
});

export const adminDeleteProductVideo = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;

  const updated = await persistProductVideo(supabase, id, {
    videoUrl: '',
    videoPath: '',
  });

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_PRODUCT_VIDEO',
    entityType: 'product',
    entityId: id,
  });

  res.json({ success: true, data: updated });
});

// Categories & Brands
export const adminListCategories = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('categories').select('*').order('sort_order', { ascending: true });
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminCreateCategory = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { name, nameTe = '', description = '', descriptionTe = '', imageUrl = '', sortOrder = 0, isActive = true } = req.body;
  if (!name) throw new AppError('Category name is required', 400, 'VALIDATION_ERROR');
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name,
      name_te: nameTe,
      slug: slugify(name),
      description,
      description_te: descriptionTe,
      image_url: imageUrl,
      sort_order: sortOrder,
      is_active: isActive,
    })
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'CATEGORY_CREATE_FAILED');
  invalidateCachePrefix('categories:');
  invalidateCachePrefix('products:');
  res.status(201).json({ success: true, data });
});

export const adminUpdateCategory = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { name, nameTe, description, descriptionTe, imageUrl, sortOrder, isActive } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (nameTe !== undefined) updates.name_te = nameTe;
  if (description !== undefined) updates.description = description;
  if (descriptionTe !== undefined) updates.description_te = descriptionTe;
  if (imageUrl !== undefined) updates.image_url = imageUrl;
  if (sortOrder !== undefined) updates.sort_order = sortOrder;
  if (isActive !== undefined) updates.is_active = isActive;

  const { data, error } = await supabase
    .from('categories')
    .update(updates)
    .eq('id', req.params.id)
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'CATEGORY_UPDATE_FAILED');
  invalidateCachePrefix('categories:');
  invalidateCachePrefix('products:');
  res.json({ success: true, data });
});

export const adminDeleteCategory = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('categories')
    .select('id, image_url')
    .eq('id', req.params.id)
    .maybeSingle();

  const { error } = await supabase.from('categories').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'CATEGORY_DELETE_FAILED');

  const storagePath = extractPublicStoragePath(existing?.image_url, 'site-media');
  if (storagePath) {
    await supabase.storage.from('site-media').remove([storagePath]).catch(() => {});
  }

  invalidateCachePrefix('categories:');
  invalidateCachePrefix('products:');
  res.json({ success: true, message: 'Category permanently deleted' });
});

// Lens Options & Coatings
export const adminListLensConfig = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const [{ data: lensOptions }, { data: coatings }, { data: settingsRows }] = await Promise.all([
    supabase.from('lens_options').select('*').order('sort_order', { ascending: true }),
    supabase.from('lens_coatings').select('*').order('sort_order', { ascending: true }),
    supabase.from('site_settings').select('key, value').in('key', ['lens_pricing_meta', 'lens_usages']),
  ]);

  const settingsMap = {};
  for (const row of settingsRows || []) {
    settingsMap[row.key] = row.value;
  }
  const pricingMeta = settingsMap.lens_pricing_meta || {};

  const enrichedLenses = (lensOptions || []).map((lens) => {
    const meta = pricingMeta[lens.id] || pricingMeta[lens.slug] || {};
    return {
      ...lens,
      min_price:
        meta.minPrice !== undefined && meta.minPrice !== null && meta.minPrice !== ''
          ? Number(meta.minPrice)
          : null,
      max_price:
        meta.maxPrice !== undefined && meta.maxPrice !== null && meta.maxPrice !== ''
          ? Number(meta.maxPrice)
          : null,
      whatsapp_more_details: Boolean(meta.whatsappMoreDetails),
    };
  });

  res.json({
    success: true,
    data: {
      lensOptions: enrichedLenses,
      coatings: coatings || [],
      lensUsages: settingsMap.lens_usages?.items || null,
    },
  });
});

export const adminUpsertLensOption = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const {
    name,
    nameTe = '',
    description = '',
    descriptionTe = '',
    features = [],
    compatibleUsages = [],
    additionalPrice = 0,
    minPrice,
    maxPrice,
    whatsappMoreDetails,
    isActive = true,
    sortOrder = 0,
  } = req.body;
  const payload = {
    name,
    name_te: nameTe,
    slug: slugify(name),
    description,
    description_te: descriptionTe,
    features,
    compatible_usages: compatibleUsages,
    additional_price: Number(additionalPrice || 0),
    is_active: Boolean(isActive),
    sort_order: Number(sortOrder || 0),
  };

  const query = id
    ? supabase.from('lens_options').update(payload).eq('id', id).select('*').single()
    : supabase.from('lens_options').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 400, 'LENS_SAVE_FAILED');

  if (minPrice !== undefined || maxPrice !== undefined || whatsappMoreDetails !== undefined) {
    const { data: metaRow } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'lens_pricing_meta')
      .maybeSingle();

    const nextMeta = { ...(metaRow?.value || {}) };
    const parsedMin = minPrice === '' || minPrice === null || minPrice === undefined ? null : Number(minPrice);
    const parsedMax = maxPrice === '' || maxPrice === null || maxPrice === undefined ? null : Number(maxPrice);

    if (parsedMin === null && parsedMax === null && !whatsappMoreDetails) {
      delete nextMeta[data.id];
      delete nextMeta[data.slug];
    } else {
      nextMeta[data.id] = {
        minPrice: parsedMin,
        maxPrice: parsedMax,
        whatsappMoreDetails: Boolean(whatsappMoreDetails),
      };
    }

    await supabase
      .from('site_settings')
      .upsert({ key: 'lens_pricing_meta', value: nextMeta, updated_by: req.user.id }, { onConflict: 'key' });
  }

  invalidateCachePrefix('lens-options:');
  invalidateCachePrefix('site-settings:');
  res.json({ success: true, data });
});

export const adminDeleteLensOption = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const { error } = await supabase.from('lens_options').delete().eq('id', id);
  if (error) throw new AppError(error.message, 400, 'LENS_DELETE_FAILED');

  const { data: metaRow } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', 'lens_pricing_meta')
    .maybeSingle();
  if (metaRow?.value && metaRow.value[id]) {
    const nextMeta = { ...metaRow.value };
    delete nextMeta[id];
    await supabase
      .from('site_settings')
      .upsert({ key: 'lens_pricing_meta', value: nextMeta, updated_by: req.user.id }, { onConflict: 'key' });
  }

  invalidateCachePrefix('lens-options:');
  invalidateCachePrefix('site-settings:');
  res.json({ success: true, message: 'Lens option deleted' });
});

export const adminDeleteLensCoating = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lens_coatings').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'COATING_DELETE_FAILED');
  invalidateCachePrefix('lens-options:');
  res.json({ success: true, message: 'Coating deleted' });
});

export const adminUpsertLensCoating = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const { name, nameTe = '', description = '', descriptionTe = '', additionalPrice = 0, isActive = true, sortOrder = 0 } = req.body;
  const payload = {
    name,
    name_te: nameTe,
    slug: slugify(name),
    description,
    description_te: descriptionTe,
    additional_price: Number(additionalPrice || 0),
    is_active: Boolean(isActive),
    sort_order: Number(sortOrder || 0),
  };

  const query = id
    ? supabase.from('lens_coatings').update(payload).eq('id', id).select('*').single()
    : supabase.from('lens_coatings').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 400, 'COATING_SAVE_FAILED');
  invalidateCachePrefix('lens-options:');
  res.json({ success: true, data });
});

// Paid & Confirmed Orders (Only orders with verified payment appear in Admin)
export const adminListOrderEnquiries = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { status } = req.query;
  let query = supabase
    .from('order_enquiries')
    .select('*, order_enquiry_items(*)')
    .eq('payment_status', 'paid')
    .order('paid_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminUpdateOrderEnquiry = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { status, adminNotes, trackingDetails } = req.body;
  const allowedStatuses = new Set(['pending', 'confirmed', 'dispatched', 'cancelled']);

  const { data: existing, error: fetchErr } = await supabase
    .from('order_enquiries')
    .select('id, status, payment_status, order_enquiry_items(*)')
    .eq('id', req.params.id)
    .eq('payment_status', 'paid')
    .maybeSingle();

  if (fetchErr) throw new AppError(fetchErr.message, 500, 'DB_ERROR');
  if (!existing) throw new AppError('Paid order not found', 404, 'ORDER_NOT_FOUND');

  const updates = {};
  if (status !== undefined) {
    if (!allowedStatuses.has(status)) {
      throw new AppError('Invalid order status value.', 400, 'VALIDATION_ERROR');
    }
    updates.status = status;
    if (status === 'dispatched') {
      updates.dispatched_at = new Date().toISOString();
    } else if (status === 'pending' || status === 'confirmed') {
      updates.dispatched_at = null;
    }
  }
  if (adminNotes !== undefined) updates.admin_notes = adminNotes;
  if (trackingDetails !== undefined) updates.tracking_details = trackingDetails;

  const { data, error } = await supabase
    .from('order_enquiries')
    .update(updates)
    .eq('id', req.params.id)
    .eq('payment_status', 'paid')
    .select('*, order_enquiry_items(*)')
    .single();

  if (error) throw new AppError(error.message, 400, 'ORDER_UPDATE_FAILED');

  // Keep inventory synced if order is cancelled or uncanceled
  if (status && status !== existing.status) {
    if (status === 'cancelled' && existing.status !== 'cancelled') {
      await adjustProductStockBatch(supabase, existing.order_enquiry_items || [], 1);
      invalidateCachePrefix('products:');
    } else if (existing.status === 'cancelled' && status !== 'cancelled') {
      await adjustProductStockBatch(supabase, existing.order_enquiry_items || [], -1);
      invalidateCachePrefix('products:');
    }
  }

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPDATE_ORDER_ENQUIRY',
    entityType: 'order_enquiry',
    entityId: req.params.id,
    details: updates,
  });

  res.json({ success: true, data });
});

// Prescriptions
export const adminListPrescriptions = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('prescriptions')
    .select('*, profiles(id, full_name, email, mobile_number)')
    .order('created_at', { ascending: false });

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminGetPrescriptionSignedUrl = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: prescription, error } = await supabase
    .from('prescriptions')
    .select('id, file_path')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  if (!prescription || !prescription.file_path) {
    throw new AppError('Prescription file not found', 404, 'NOT_FOUND');
  }

  const signedUrl = await createShortLivedPrescriptionUrl(supabase, prescription.file_path, 120);
  res.json({ success: true, data: { signedUrl, expiresInSeconds: 120 } });
});

// Reviews
export const adminListReviews = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('reviews')
    .select('*, profiles(id, full_name, email, mobile_number, is_review_eligible)')
    .order('created_at', { ascending: false });
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminModerateReview = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { status, isFeatured, isVerifiedPurchase, adminNote } = req.body;
  const updates = {};
  if (status) updates.status = status;
  if (isFeatured !== undefined) updates.is_featured = Boolean(isFeatured);
  if (isVerifiedPurchase !== undefined) updates.is_verified_purchase = Boolean(isVerifiedPurchase);
  if (adminNote !== undefined) updates.admin_note = adminNote;

  const { data, error } = await supabase
    .from('reviews')
    .update(updates)
    .eq('id', req.params.id)
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'REVIEW_UPDATE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'MODERATE_REVIEW',
    entityType: 'review',
    entityId: req.params.id,
    details: updates,
  });

  res.json({ success: true, data });
});

export const adminDeleteReview = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('reviews').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'REVIEW_DELETE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_REVIEW',
    entityType: 'review',
    entityId: req.params.id,
  });

  res.json({ success: true, message: 'Review permanently deleted' });
});

export const adminDeletePrescription = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('prescriptions')
    .select('id, file_path')
    .eq('id', req.params.id)
    .maybeSingle();

  if (existing?.file_path) {
    await supabase.storage.from('prescriptions').remove([existing.file_path]).catch(() => {});
  }

  const { error } = await supabase.from('prescriptions').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'PRESCRIPTION_DELETE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_PRESCRIPTION',
    entityType: 'prescription',
    entityId: req.params.id,
  });

  res.json({ success: true, message: 'Prescription permanently deleted' });
});

export const adminDeleteAppointment = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('appointments').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'APPOINTMENT_DELETE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_APPOINTMENT',
    entityType: 'appointment',
    entityId: req.params.id,
  });

  res.json({ success: true, message: 'Appointment permanently deleted' });
});

export const adminDeleteContactEnquiry = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('contact_enquiries').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'CONTACT_DELETE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'DELETE_CONTACT_ENQUIRY',
    entityType: 'contact_enquiry',
    entityId: req.params.id,
  });

  res.json({ success: true, message: 'Enquiry permanently deleted' });
});

// Appointments & Slots & Holidays
export const adminListAppointments = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const [{ data: appointments }, { data: slots }, { data: holidays }] = await Promise.all([
    supabase.from('appointments').select('*, appointment_slots(slot_label)').order('appointment_date', { ascending: true }),
    supabase.from('appointment_slots').select('*').order('sort_order', { ascending: true }),
    supabase.from('appointment_holidays').select('*').order('holiday_date', { ascending: true }),
  ]);

  res.json({
    success: true,
    data: {
      appointments: appointments || [],
      slots: slots || [],
      holidays: holidays || [],
    },
  });
});

export const adminUpdateAppointment = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { status, adminNotes } = req.body;
  const updates = {};
  if (status) updates.status = status;
  if (adminNotes !== undefined) updates.admin_notes = adminNotes;

  const { data, error } = await supabase
    .from('appointments')
    .update(updates)
    .eq('id', req.params.id)
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'APPOINTMENT_UPDATE_FAILED');
  res.json({ success: true, data });
});

export const adminUpsertAppointmentSlot = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { id } = req.params;
  const { slotLabel, startTime, endTime, maxBookings = 2, isActive = true, sortOrder = 0 } = req.body;
  const payload = {
    slot_label: slotLabel,
    start_time: startTime,
    end_time: endTime,
    max_bookings: Number(maxBookings),
    is_active: Boolean(isActive),
    sort_order: Number(sortOrder),
  };

  const query = id
    ? supabase.from('appointment_slots').update(payload).eq('id', id).select('*').single()
    : supabase.from('appointment_slots').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 400, 'SLOT_SAVE_FAILED');
  res.json({ success: true, data });
});

export const adminAddHoliday = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { holidayDate, reason = 'Store Holiday' } = req.body;
  const { data, error } = await supabase
    .from('appointment_holidays')
    .insert({ holiday_date: holidayDate, reason })
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'HOLIDAY_CREATE_FAILED');
  res.status(201).json({ success: true, data });
});

export const adminDeleteHoliday = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('appointment_holidays').delete().eq('id', req.params.id);
  if (error) throw new AppError(error.message, 400, 'HOLIDAY_DELETE_FAILED');
  res.json({ success: true, message: 'Holiday removed' });
});

// Customers & Eligibility
export const adminListCustomers = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, mobile_number, role, is_review_eligible, preferred_language, created_at')
    .order('created_at', { ascending: false });
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminToggleReviewEligibility = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { isReviewEligible } = req.body;
  const { data, error } = await supabase
    .from('profiles')
    .update({ is_review_eligible: Boolean(isReviewEligible) })
    .eq('id', req.params.id)
    .select('id, full_name, email, is_review_eligible')
    .single();
  if (error) throw new AppError(error.message, 400, 'CUSTOMER_UPDATE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'SET_REVIEW_ELIGIBILITY',
    entityType: 'profile',
    entityId: req.params.id,
    details: { is_review_eligible: Boolean(isReviewEligible) },
  });

  res.json({ success: true, data });
});

// Contact Enquiries
export const adminListContactEnquiries = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('contact_enquiries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const adminUpdateContactEnquiry = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { status, adminNotes } = req.body;
  const updates = {};
  if (status) updates.status = status;
  if (adminNotes !== undefined) updates.admin_notes = adminNotes;

  const { data, error } = await supabase
    .from('contact_enquiries')
    .update(updates)
    .eq('id', req.params.id)
    .select('*')
    .single();
  if (error) throw new AppError(error.message, 400, 'CONTACT_UPDATE_FAILED');
  res.json({ success: true, data });
});

const ALLOWED_SITE_SETTING_KEYS = new Set([
  'business',
  'announcement',
  'festival_banner',
  'offer_banners',
  'explore_reels',
  'policies',
  'lens_pricing_meta',
  'lens_usages',
]);

// Site Settings, Homepage Sections, Media Upload
export const adminUpdateSiteSettings = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { key, value } = req.body;
  if (!key || typeof value !== 'object' || Array.isArray(value) || value === null) {
    throw new AppError('key and value object are required', 400, 'VALIDATION_ERROR');
  }
  if (!ALLOWED_SITE_SETTING_KEYS.has(key)) {
    throw new AppError('Unsupported settings key.', 400, 'INVALID_SETTINGS_KEY');
  }

  const { data, error } = await supabase
    .from('site_settings')
    .upsert({ key, value, updated_by: req.user.id }, { onConflict: 'key' })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'SETTINGS_UPDATE_FAILED');

  invalidateCachePrefix('site-settings:');
  if (key === 'lens_pricing_meta' || key === 'lens_usages') {
    invalidateCachePrefix('lens-options:');
  }

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPDATE_SITE_SETTINGS',
    entityType: 'site_settings',
    entityId: key,
  });

  res.json({ success: true, data });
});

export const adminUpdateHomepageSection = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { sectionKey } = req.params;
  const { title, titleTe, subtitle, subtitleTe, content, isEnabled } = req.body;

  const updates = {};
  if (title !== undefined) updates.title = title;
  if (titleTe !== undefined) updates.title_te = titleTe;
  if (subtitle !== undefined) updates.subtitle = subtitle;
  if (subtitleTe !== undefined) updates.subtitle_te = subtitleTe;
  if (content !== undefined) updates.content = content;
  if (isEnabled !== undefined) updates.is_enabled = Boolean(isEnabled);

  const { data, error } = await supabase
    .from('homepage_sections')
    .update(updates)
    .eq('section_key', sectionKey)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'SECTION_UPDATE_FAILED');

  invalidateCachePrefix('site-settings:');

  await logAdminAction({
    adminId: req.user.id,
    action: 'UPDATE_HOMEPAGE_SECTION',
    entityType: 'homepage_sections',
    entityId: sectionKey,
  });

  res.json({ success: true, data });
});

export const adminUploadSiteMedia = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!req.file) throw new AppError('Image file is required', 400, 'FILE_REQUIRED');
  const rawFolder = String(req.body.folder || 'general');
  const folder = rawFolder.replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
  const result = await uploadPublicBucketImage(supabase, 'site-media', folder, req.file);
  res.status(201).json({ success: true, data: result });
});

export const adminResolveExploreReel = asyncHandler(async (req, res) => {
  const { url } = req.body || {};
  if (!url) throw new AppError('Instagram URL is required', 400, 'VALIDATION_ERROR');
  const data = await resolveInstagramReel(url, { forceRefresh: true });
  res.json({ success: true, data });
});

export const adminListAuditLogs = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*, profiles(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

async function computeReportForDate(supabase, reportDate) {
  const { startIso, endIso } = getISTDayUtcWindow(reportDate);
  // Query slightly wider window (-1 day / +1 day UTC) or filter cleanly via buildDailySalesReportData
  const windowStart = new Date(new Date(startIso).getTime() - 12 * 3600 * 1000).toISOString();
  const windowEnd = new Date(new Date(endIso).getTime() + 12 * 3600 * 1000).toISOString();

  const [{ data: orders, error: ordersErr }, { data: products, error: prodErr }] = await Promise.all([
    supabase
      .from('order_enquiries')
      .select('*, order_enquiry_items(*)')
      .eq('payment_status', 'paid')
      .gte('created_at', windowStart)
      .lte('created_at', windowEnd)
      .order('paid_at', { ascending: false, nullsFirst: false }),
    supabase.from('products').select('id, stock_quantity'),
  ]);

  if (ordersErr) throw new AppError(ordersErr.message, 500, 'DB_ERROR');
  if (prodErr) throw new AppError(prodErr.message, 500, 'DB_ERROR');

  const productStockMap = new Map((products || []).map((p) => [p.id, p.stock_quantity]));
  return buildDailySalesReportData({
    reportDate,
    paidOrders: orders || [],
    productStockMap,
  });
}

export const adminGetDailyReport = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const reportDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : formatISTDateKey(new Date());

  const [liveReport, savedRes] = await Promise.all([
    computeReportForDate(supabase, reportDate),
    supabase
      .from('daily_sales_reports')
      .select('*, profiles(full_name, email)')
      .eq('report_date', reportDate)
      .maybeSingle(),
  ]);

  res.json({
    success: true,
    data: {
      liveReport,
      savedSnapshot: savedRes.data || null,
    },
  });
});

export const adminSaveDailyReport = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const rawDate = typeof req.body?.reportDate === 'string' ? req.body.reportDate.trim() : '';
  const reportDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : formatISTDateKey(new Date());
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

  const liveReport = await computeReportForDate(supabase, reportDate);

  const { data: savedReport, error } = await supabase
    .from('daily_sales_reports')
    .upsert(
      {
        report_date: reportDate,
        total_orders: liveReport.totalOrders,
        pending_orders: liveReport.pendingOrders,
        dispatched_orders: liveReport.dispatchedOrders,
        cancelled_orders: liveReport.cancelledOrders,
        total_pieces_sold: liveReport.totalPiecesSold,
        gross_frame_sales: liveReport.grossFrameSales,
        lens_sales: liveReport.lensSales,
        coating_sales: liveReport.coatingSales,
        discount_total: liveReport.discountTotal,
        net_sales: liveReport.netSales,
        payment_breakdown: liveReport.paymentBreakdown,
        delivery_breakdown: liveReport.deliveryBreakdown,
        product_breakdown: liveReport.productBreakdown,
        lens_breakdown: liveReport.lensBreakdown,
        notes,
        saved_by: req.user.id,
      },
      { onConflict: 'report_date' }
    )
    .select('*, profiles(full_name, email)')
    .single();

  if (error) throw new AppError(error.message, 400, 'REPORT_SAVE_FAILED');

  await logAdminAction({
    adminId: req.user.id,
    action: 'SAVE_DAILY_REPORT',
    entityType: 'daily_sales_reports',
    entityId: savedReport.id,
    details: {
      report_date: reportDate,
      total_orders: liveReport.totalOrders,
      total_pieces_sold: liveReport.totalPiecesSold,
      net_sales: liveReport.netSales,
    },
  });

  res.status(201).json({
    success: true,
    data: {
      savedReport,
      liveReport,
    },
  });
});

export const adminListSavedDailyReports = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('daily_sales_reports')
    .select('*, profiles(full_name, email)')
    .order('report_date', { ascending: false })
    .limit(90);

  if (error) {
    if (error.message?.includes('daily_sales_reports')) {
      return res.json({ success: true, data: [], migrationRequired: true });
    }
    throw new AppError(error.message, 500, 'DB_ERROR');
  }
  res.json({ success: true, data: data || [], migrationRequired: false });
});
