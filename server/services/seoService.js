import {
  BUSINESS_INFO,
  CANONICAL_ORIGIN,
  PUBLIC_INDEXABLE_ROUTES,
  PUBLIC_ROUTE_META,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildOpticianJsonLd,
  buildProductJsonLd,
  buildWebSiteJsonLd,
  formatINR,
  isNoindexPath,
  matchPrivateRouteMeta,
  normalizePathname,
  resolveCanonicalOrigin,
} from '../../shared/index.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';
import { loadSiteSettingsData } from '../controllers/publicController.js';
import { getCached, setCached } from '../utils/cache.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeJsonForScriptTag(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export async function listPublishedProductsForSeo() {
  if (!isSupabaseConfigured()) return [];
  const cacheKey = 'seo:published-products';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('products')
      .select(
        'id, name, slug, sku, brand_name, short_description, frame_shape, frame_color, frame_material, original_price, discounted_price, stock_quantity, is_featured, is_new_arrival, updated_at, categories(name, slug), product_images(image_url, is_primary, sort_order)'
      )
      .eq('is_published', true)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) return [];
    const items = (data || []).filter((p) => p && p.slug);
    setCached(cacheKey, items, 60000);
    return items;
  } catch {
    return [];
  }
}

async function listActiveCategoriesForSeo() {
  if (!isSupabaseConfigured()) return [];
  const cacheKey = 'categories:all';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, slug')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) return [];
    const rows = data || [];
    setCached(cacheKey, rows, 60000);
    return rows;
  } catch {
    return [];
  }
}

async function fetchPublishedProductBySlugForSeo(slug) {
  if (!isSupabaseConfigured() || !slug) return null;
  const cacheKey = `products:detail:${slug}`;
  const cached = getCached(cacheKey);
  if (cached?.product) return cached.product;

  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('products')
      .select(
        '*, categories(id, name, name_te, slug), brands(id, name, slug), product_images(id, image_url, alt_text, sort_order, is_primary)'
      )
      .eq('is_published', true);

    query = UUID_REGEX.test(slug) ? query.eq('id', slug) : query.eq('slug', slug);
    const { data: product, error } = await query.maybeSingle();
    if (error || !product) return null;

    const images = [...(product.product_images || [])].sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return (a.sort_order || 0) - (b.sort_order || 0);
    });
    return { ...product, product_images: images };
  } catch {
    return null;
  }
}

async function fetchApprovedReviewsSummaryForSeo() {
  if (!isSupabaseConfigured()) return { reviews: [], stats: { totalCount: 0, averageRating: 0 } };
  const cacheKey = 'seo:reviews-summary';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('reviews')
      .select('customer_name, rating, comment, language, created_at')
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) return { reviews: [], stats: { totalCount: 0, averageRating: 0 } };
    const rows = data || [];
    const sum = rows.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    const result = {
      reviews: rows.slice(0, 10),
      stats: {
        totalCount: rows.length,
        averageRating: rows.length ? Number((sum / rows.length).toFixed(1)) : 0,
      },
    };
    setCached(cacheKey, result, 60000);
    return result;
  } catch {
    return { reviews: [], stats: { totalCount: 0, averageRating: 0 } };
  }
}

function buildStoreContactHtml(business) {
  const name = escapeHtml(business.storeName || BUSINESS_INFO.name);
  const address = escapeHtml(business.address || BUSINESS_INFO.location);
  const phone = escapeHtml(business.whatsappNumber || BUSINESS_INFO.whatsappNumber);
  const timings = business.timings ? escapeHtml(business.timings) : '';
  const email = business.email ? escapeHtml(business.email) : '';
  const instagram =
    business.instagramUrl && /^https?:\/\//i.test(business.instagramUrl)
      ? `<p><a href="${escapeHtml(business.instagramUrl)}">Instagram</a></p>`
      : '';

  return `<section aria-label="Store details">
    <h2>${name} — Sircilla</h2>
    <p>Address: ${address}</p>
    <p>Phone &amp; WhatsApp: ${phone}</p>
    ${timings ? `<p>Store Timings: ${timings}</p>` : ''}
    ${email ? `<p>Email: ${email}</p>` : ''}
    ${instagram}
  </section>`;
}

function buildStaticNavHtml() {
  return `<nav aria-label="Primary">
    <a href="/">Home</a> |
    <a href="/products">Products</a> |
    <a href="/reviews">Reviews</a> |
    <a href="/about">About Us</a> |
    <a href="/explore">Explore</a> |
    <a href="/book-eye-test">Book Eye Test</a> |
    <a href="/contact">Contact</a>
  </nav>`;
}

function buildProductSummaryListHtml(products) {
  if (!products.length) return '';
  const items = products
    .slice(0, 24)
    .map((p) => {
      const stockLabel = Number(p.stock_quantity || 0) > 0 ? 'In Stock' : 'Out of Stock';
      return `<li><a href="/products/${escapeHtml(p.slug)}">${escapeHtml(p.name)}</a> — ${escapeHtml(
        formatINR(p.discounted_price)
      )} (${escapeHtml(stockLabel)})</li>`;
    })
    .join('');
  return `<section aria-label="Available frames"><h2>Eyewear Frames</h2><ul>${items}</ul></section>`;
}

export async function resolvePageSeo({ pathname, siteUrl }) {
  const origin = resolveCanonicalOrigin(siteUrl || CANONICAL_ORIGIN);
  const normalizedPath = normalizePathname(pathname);

  if (isNoindexPath(normalizedPath)) {
    const privateMeta = matchPrivateRouteMeta(normalizedPath) || {
      title: 'Nandini Opticals',
      description: 'Nandini Opticals customer and store portal.',
    };
    return {
      status: 200,
      noindex: true,
      title: privateMeta.title,
      description: privateMeta.description,
      canonicalUrl: '',
      ogType: 'website',
      imageUrl: '',
      jsonLd: null,
      bodyHtml: '',
    };
  }

  const siteData = await loadSiteSettingsData().catch(() => ({ settings: {}, sections: {} }));
  const business = { ...BUSINESS_INFO, ...(siteData?.settings?.business || {}) };
  const heroSection = siteData?.sections?.hero || {};
  const aboutSection = siteData?.sections?.about || {};
  const heroImageUrl = heroSection.content?.heroImageUrl || '';
  const storeImageUrl = aboutSection.content?.storeImageUrl || '';

  // Product detail route: /products/:slug
  if (normalizedPath.startsWith('/products/')) {
    const slug = decodeURIComponent(normalizedPath.slice('/products/'.length));
    if (!slug || slug.includes('/')) {
      return {
        status: 404,
        noindex: true,
        title: 'Frame Not Found | Nandini Opticals Sircilla',
        description: 'The requested eyewear frame could not be found.',
        canonicalUrl: '',
        ogType: 'website',
        imageUrl: '',
        jsonLd: null,
        bodyHtml: '<main><h1>Frame Not Found</h1><p><a href="/products">Browse frames</a></p></main>',
      };
    }

    const product = await fetchPublishedProductBySlugForSeo(slug);
    if (!product) {
      return {
        status: 404,
        noindex: true,
        title: 'Frame Not Found | Nandini Opticals Sircilla',
        description: 'The requested eyewear frame is unavailable.',
        canonicalUrl: '',
        ogType: 'website',
        imageUrl: '',
        jsonLd: null,
        bodyHtml: '<main><h1>Frame Not Found</h1><p><a href="/products">Back to Frames</a></p></main>',
      };
    }

    const canonicalUrl = buildCanonicalUrl(origin, `/products/${product.slug}`);
    const primaryImage = product.product_images?.[0]?.image_url || '';
    const desc = String(
      product.short_description ||
        product.description ||
        `${product.name} (${product.frame_shape || 'Eyewear'} · ${product.frame_color || ''}) available at Nandini Opticals, Sircilla.`
    ).trim();
    const inStock = Number(product.stock_quantity || 0) > 0;
    const dims = product.dimensions || {};

    const prodSchema = buildProductJsonLd({ origin, product });
    const crumbSchema = buildBreadcrumbJsonLd({
      origin,
      items: [
        { name: 'Home', path: '/' },
        { name: 'Products', path: '/products' },
        { name: product.name, path: `/products/${product.slug}` },
      ],
    });

    const bodyHtml = `<main>
      ${buildStaticNavHtml()}
      <article>
        <h1>${escapeHtml(product.name)}</h1>
        <p>Brand: ${escapeHtml(product.brand_name || BUSINESS_INFO.name)} | SKU: ${escapeHtml(product.sku)}</p>
        <p>Price: ${escapeHtml(formatINR(product.discounted_price))}${
          Number(product.original_price) > Number(product.discounted_price)
            ? ` (MRP ${escapeHtml(formatINR(product.original_price))})`
            : ''
        }</p>
        <p>Availability: ${inStock ? `In Stock (${Number(product.stock_quantity)} available)` : 'Out of Stock'}</p>
        <p>${escapeHtml(desc)}</p>
        <ul>
          ${product.categories?.name ? `<li>Category: ${escapeHtml(product.categories.name)}</li>` : ''}
          ${product.frame_shape ? `<li>Frame Shape: ${escapeHtml(product.frame_shape)}</li>` : ''}
          ${product.frame_color ? `<li>Colour: ${escapeHtml(product.frame_color)}</li>` : ''}
          ${product.frame_material ? `<li>Material: ${escapeHtml(product.frame_material)}</li>` : ''}
          ${
            dims.lensWidth
              ? `<li>Dimensions: ${escapeHtml(dims.lensWidth)}-${escapeHtml(dims.bridgeWidth || '-')}-${escapeHtml(dims.templeLength || '-')} mm</li>`
              : ''
          }
        </ul>
        ${product.care_instructions ? `<p>Care Instructions: ${escapeHtml(product.care_instructions)}</p>` : ''}
        ${product.warranty_info ? `<p>Warranty: ${escapeHtml(product.warranty_info)}</p>` : ''}
      </article>
      ${buildStoreContactHtml(business)}
    </main>`;

    return {
      status: 200,
      noindex: false,
      title: `${product.name} | Nandini Opticals Sircilla`,
      description: desc,
      canonicalUrl,
      ogType: 'product',
      imageUrl: primaryImage,
      jsonLd: prodSchema ? [prodSchema, crumbSchema] : crumbSchema,
      bodyHtml,
    };
  }

  const staticMeta = PUBLIC_ROUTE_META[normalizedPath];
  if (!staticMeta) {
    return {
      status: 404,
      noindex: true,
      title: 'Page Not Found | Nandini Opticals Sircilla',
      description: 'The requested page could not be found on Nandini Opticals.',
      canonicalUrl: '',
      ogType: 'website',
      imageUrl: '',
      jsonLd: null,
      bodyHtml: '<main><h1>Page Not Found</h1><p><a href="/">Return Home</a></p></main>',
    };
  }

  const canonicalUrl = buildCanonicalUrl(origin, normalizedPath);
  const opticianSchema = buildOpticianJsonLd({
    origin,
    business,
    imageUrl: normalizedPath === '/about' ? storeImageUrl || heroImageUrl : heroImageUrl,
  });

  if (normalizedPath === '/') {
    const [categories, products] = await Promise.all([
      listActiveCategoriesForSeo(),
      listPublishedProductsForSeo(),
    ]);
    const catList = categories
      .map((c) => `<li><a href="/products?category=${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a></li>`)
      .join('');
    const heroTitle = heroSection.title || '25 Years of Trusted Eye Care';
    const heroSubtitle =
      heroSection.subtitle ||
      'Discover premium frames, personalized lenses and trusted eye care at Nandini Opticals, Sircilla.';

    return {
      status: 200,
      noindex: false,
      title: staticMeta.title,
      description: staticMeta.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: heroImageUrl,
      jsonLd: [opticianSchema, buildWebSiteJsonLd({ origin })],
      bodyHtml: `<main>
        ${buildStaticNavHtml()}
        <h1>${escapeHtml(heroTitle)}</h1>
        <p>${escapeHtml(heroSubtitle)}</p>
        ${catList ? `<section><h2>Collections</h2><ul>${catList}</ul></section>` : ''}
        ${buildProductSummaryListHtml(products)}
        ${buildStoreContactHtml(business)}
      </main>`,
    };
  }

  if (normalizedPath === '/products') {
    const products = await listPublishedProductsForSeo();
    return {
      status: 200,
      noindex: false,
      title: staticMeta.title,
      description: staticMeta.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: heroImageUrl,
      jsonLd: buildBreadcrumbJsonLd({
        origin,
        items: [
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
        ],
      }),
      bodyHtml: `<main>
        ${buildStaticNavHtml()}
        <h1>Explore Our Frames</h1>
        <p>${escapeHtml(staticMeta.description)}</p>
        ${buildProductSummaryListHtml(products)}
        ${buildStoreContactHtml(business)}
      </main>`,
    };
  }

  if (normalizedPath === '/about') {
    const story =
      aboutSection.content?.story ||
      'Established in 2001 in Sircilla, Telangana, Nandini Opticals has dedicated over 25 years to helping individuals and families see clearly and comfortably.';
    return {
      status: 200,
      noindex: false,
      title: staticMeta.title,
      description: staticMeta.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: storeImageUrl || heroImageUrl,
      jsonLd: opticianSchema,
      bodyHtml: `<main>
        ${buildStaticNavHtml()}
        <h1>Nandini Opticals – Since 2001</h1>
        <p>${escapeHtml(story)}</p>
        <section>
          <h2>Frequently Asked Questions</h2>
          <h3>How do I place an order on Nandini Opticals?</h3>
          <p>Select your preferred frame, customize your lens usage, lens type, and prescription (or add a frame directly to your cart), enter your delivery details, and pay securely online via Razorpay (UPI, Cards, Netbanking) for instant confirmation.</p>
          <h3>Do you accept online payments?</h3>
          <p>Yes! We support real-time online payments through Razorpay (UPI, Debit/Credit Cards, Netbanking, and Wallets). Your order and payment status are confirmed immediately upon payment.</p>
          <h3>What if I do not know my eye prescription?</h3>
          <p>You can select "Visit Store for Eye Test" during lens customization or book an appointment online to visit our Sircilla store.</p>
          <h3>Are uploaded prescription documents kept private?</h3>
          <p>Yes. Uploaded prescriptions are stored in a private encrypted storage bucket and are accessible only to you and authorized store staff via short-lived links.</p>
        </section>
        ${buildStoreContactHtml(business)}
      </main>`,
    };
  }

  if (normalizedPath === '/contact') {
    return {
      status: 200,
      noindex: false,
      title: staticMeta.title,
      description: staticMeta.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: storeImageUrl || heroImageUrl,
      jsonLd: opticianSchema,
      bodyHtml: `<main>
        ${buildStaticNavHtml()}
        <h1>Contact Nandini Opticals</h1>
        <p>${escapeHtml(staticMeta.description)}</p>
        ${buildStoreContactHtml(business)}
      </main>`,
    };
  }

  if (normalizedPath === '/reviews') {
    const { reviews, stats } = await fetchApprovedReviewsSummaryForSeo();
    const reviewItems = reviews
      .map(
        (r) =>
          `<li><strong>${escapeHtml(r.customer_name)}</strong> (${Number(r.rating)}/5): ${escapeHtml(r.comment)}</li>`
      )
      .join('');
    return {
      status: 200,
      noindex: false,
      title: staticMeta.title,
      description: staticMeta.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: heroImageUrl,
      jsonLd: null,
      bodyHtml: `<main>
        ${buildStaticNavHtml()}
        <h1>Customer Reviews</h1>
        <p>Average Rating: ${escapeHtml(stats.averageRating)} / 5 (${escapeHtml(stats.totalCount)} approved reviews)</p>
        ${reviewItems ? `<ul>${reviewItems}</ul>` : ''}
        ${buildStoreContactHtml(business)}
      </main>`,
    };
  }

  return {
    status: 200,
    noindex: false,
    title: staticMeta.title,
    description: staticMeta.description,
    canonicalUrl,
    ogType: 'website',
    imageUrl: heroImageUrl,
    jsonLd: null,
    bodyHtml: `<main>
      ${buildStaticNavHtml()}
      <h1>${escapeHtml(staticMeta.title.split(' | ')[0])}</h1>
      <p>${escapeHtml(staticMeta.description)}</p>
      ${buildStoreContactHtml(business)}
    </main>`,
  };
}

export function renderSeoHtml(templateHtml, seo) {
  let html = templateHtml;

  const robotsValue = seo.noindex ? 'noindex, nofollow' : 'index, follow';
  const titleEsc = escapeHtml(seo.title);
  const descEsc = escapeHtml(seo.description);

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleEsc}</title>`);

  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${descEsc}" />`
  );

  if (/<meta\s+name="robots"/i.test(html)) {
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${robotsValue}" />`
    );
  } else {
    html = html.replace('</head>', `  <meta name="robots" content="${robotsValue}" />\n  </head>`);
  }

  if (seo.canonicalUrl) {
    const canonEsc = escapeHtml(seo.canonicalUrl);
    if (/<link\s+rel="canonical"/i.test(html)) {
      html = html.replace(
        /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
        `<link rel="canonical" href="${canonEsc}" />`
      );
    } else {
      html = html.replace('</head>', `  <link rel="canonical" href="${canonEsc}" />\n  </head>`);
    }
  } else {
    html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\s*/i, '');
  }

  html = html
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${titleEsc}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${descEsc}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtml(seo.ogType || 'website')}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${titleEsc}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${descEsc}" />`
    );

  if (seo.canonicalUrl) {
    html = html.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`
    );
  } else {
    html = html.replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>\s*/i, '');
  }

  if (seo.imageUrl && /^https?:\/\//i.test(seo.imageUrl)) {
    const imgEsc = escapeHtml(seo.imageUrl);
    html = html.replace(
      '</head>',
      `  <meta property="og:image" content="${imgEsc}" />\n    <meta name="twitter:image" content="${imgEsc}" />\n  </head>`
    );
  }

  const ldJsonBlock = seo.jsonLd
    ? `<script id="nandini-ld-json" type="application/ld+json">${escapeJsonForScriptTag(seo.jsonLd)}</script>`
    : '';

  if (/<script\s+id="nandini-ld-json"[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(
      /<script\s+id="nandini-ld-json"[\s\S]*?<\/script>/i,
      ldJsonBlock
    );
  } else if (ldJsonBlock) {
    html = html.replace('</head>', `  ${ldJsonBlock}\n  </head>`);
  }

  if (seo.bodyHtml) {
    html = html.replace('<div id="root"></div>', `<div id="root">${seo.bodyHtml}</div>`);
  }

  return html;
}

export function buildSitemapXml({ origin = CANONICAL_ORIGIN, products = [] } = {}) {
  const base = resolveCanonicalOrigin(origin);
  const staticEntries = PUBLIC_INDEXABLE_ROUTES.map((routePath) => ({
    loc: buildCanonicalUrl(base, routePath),
    lastmod: null,
  }));

  const productEntries = (products || [])
    .filter((p) => p && p.slug)
    .map((p) => ({
      loc: buildCanonicalUrl(base, `/products/${p.slug}`),
      lastmod:
        typeof p.updated_at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(p.updated_at)
          ? p.updated_at.slice(0, 10)
          : null,
    }));

  const xmlEntries = [...staticEntries, ...productEntries]
    .map(
      (entry) =>
        `<url><loc>${escapeXml(entry.loc)}</loc>${
          entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''
        }</url>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xmlEntries}</urlset>`;
}

export function buildRobotsTxt({ origin = CANONICAL_ORIGIN } = {}) {
  const base = resolveCanonicalOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /assets/',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /lens-selection',
    'Disallow: /sign-in',
    'Disallow: /sign-up',
    'Disallow: /forgot-password',
    'Disallow: /sso-callback',
    'Disallow: /api/',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildLlmsTxt({ origin = CANONICAL_ORIGIN, business = {}, products = [] } = {}) {
  const base = resolveCanonicalOrigin(origin);
  const storeName = business.storeName || BUSINESS_INFO.name;
  const address = business.address || BUSINESS_INFO.location;
  const phone = business.whatsappNumber || BUSINESS_INFO.whatsappNumber;
  const timings = business.timings || '';
  const email = business.email || '';

  const lines = [
    `# ${storeName}`,
    '',
    '> Optical shop in Sircilla, Telangana, India (established 2001). Offers eyeglasses, spectacles, sunglasses, kids frames, custom optical lenses, and in-store eye tests.',
    '',
    '## Store Details',
    `- Location: ${address}`,
    `- Phone & WhatsApp: ${phone}`,
    ...(timings ? [`- Store Timings: ${timings}`] : []),
    ...(email ? [`- Email: ${email}`] : []),
    `- Canonical Website: ${base}/`,
    '',
    '## Public Pages',
    `- Home: ${base}/`,
    `- Frames & Sunglasses Catalogue: ${base}/products`,
    `- About Nandini Opticals: ${base}/about`,
    `- Customer Reviews: ${base}/reviews`,
    `- Explore Reels: ${base}/explore`,
    `- Book Eye Test: ${base}/book-eye-test`,
    `- Contact: ${base}/contact`,
    '',
  ];

  if (products.length > 0) {
    lines.push('## Published Frames');
    for (const p of products.slice(0, 50)) {
      const stockText = Number(p.stock_quantity || 0) > 0 ? 'In Stock' : 'Out of Stock';
      lines.push(
        `- ${p.name} (${formatINR(p.discounted_price)}, ${stockText}): ${base}/products/${p.slug}`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}
