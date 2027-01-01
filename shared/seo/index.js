import { BUSINESS_INFO } from '../constants/index.js';

export const CANONICAL_ORIGIN = 'https://nandinioptical.com';
export const DEFAULT_BRAND_LOGO_PATH = '/logo.svg';

export const NOINDEX_ROUTE_PREFIXES = [
  '/admin',
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/sso-callback',
  '/account',
  '/cart',
  '/checkout',
  '/lens-selection',
];

export const PUBLIC_INDEXABLE_ROUTES = [
  '/',
  '/products',
  '/virtual-try-on',
  '/reviews',
  '/about',
  '/explore',
  '/book-eye-test',
  '/contact',
  '/privacy-policy',
  '/terms-and-conditions',
];

export const PUBLIC_ROUTE_META = {
  '/': {
    title: 'Nandini Opticals | Optical Shop in Sircilla Since 2001',
    description:
      'Trusted optical shop in Sircilla, Telangana since 2001. Explore eyeglasses, spectacles, sunglasses, kids frames, custom lenses, and book an eye test at Nandini Opticals.',
    ogType: 'website',
  },
  '/products': {
    title: 'Eyeglasses, Frames & Sunglasses in Sircilla | Nandini Opticals',
    description:
      'Browse eyeglasses, spectacles, and sunglasses at Nandini Opticals in Sircilla. Filter by frame shape, colour, material, and price with custom optical lenses.',
    ogType: 'website',
  },
  '/virtual-try-on': {
    title: '3D Virtual Try-On | Frame 001 | Nandini Opticals',
    description:
      'Try on Frame 001 eyewear in real-time 3D using your webcam at Nandini Opticals.',
    ogType: 'website',
  },
  '/reviews': {
    title: 'Customer Reviews | Nandini Opticals Sircilla',
    description:
      'Read verified, store-moderated customer reviews for Nandini Opticals in Sircilla, Telangana.',
    ogType: 'website',
  },
  '/about': {
    title: 'About Nandini Opticals | Serving Sircilla Since 2001',
    description:
      'Learn about Nandini Opticals in Sircilla, Telangana — over 25 years of optical care, personalized lens fitting, and eyewear guidance since 2001.',
    ogType: 'website',
  },
  '/explore': {
    title: 'Explore Eyewear Reels | Nandini Opticals Sircilla',
    description:
      'Watch eyewear showcases, frame highlights, and eye care reels from Nandini Opticals in Sircilla.',
    ogType: 'website',
  },
  '/book-eye-test': {
    title: 'Book an Eye Test in Sircilla | Nandini Opticals',
    description:
      'Schedule an in-store eye test appointment and frame fitting consultation at Nandini Opticals, Sircilla, Telangana.',
    ogType: 'website',
  },
  '/contact': {
    title: 'Contact & Store Location in Sircilla | Nandini Opticals',
    description:
      'Visit Nandini Opticals in Sircilla, Telangana or contact +91 8142772048 on WhatsApp or phone for eyewear and lens assistance.',
    ogType: 'website',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Nandini Opticals Sircilla',
    description:
      'Privacy policy for Nandini Opticals, Sircilla — how customer contact details and eye prescription files are protected.',
    ogType: 'website',
  },
  '/terms-and-conditions': {
    title: 'Terms & Conditions | Nandini Opticals Sircilla',
    description:
      'Terms and conditions for eyewear orders, lens customization, and store services at Nandini Opticals, Sircilla.',
    ogType: 'website',
  },
};

export const PRIVATE_ROUTE_META = {
  '/admin': {
    title: 'Admin Dashboard | Nandini Opticals',
    description: 'Store administration for Nandini Opticals.',
  },
  '/sign-in': {
    title: 'Sign In | Nandini Opticals Sircilla',
    description: 'Sign in to your Nandini Opticals account.',
  },
  '/sign-up': {
    title: 'Create Account | Nandini Opticals Sircilla',
    description: 'Create a Nandini Opticals customer account.',
  },
  '/forgot-password': {
    title: 'Reset Password | Nandini Opticals Sircilla',
    description: 'Password recovery for your Nandini Opticals account.',
  },
  '/sso-callback': {
    title: 'Completing Sign In | Nandini Opticals',
    description: 'Authentication callback for Nandini Opticals.',
  },
  '/account': {
    title: 'My Account | Nandini Opticals Sircilla',
    description: 'Manage your Nandini Opticals orders, saved addresses, and prescriptions.',
  },
  '/cart': {
    title: 'Shopping Cart | Nandini Opticals Sircilla',
    description: 'Review customized frames in your Nandini Opticals cart.',
  },
  '/checkout': {
    title: 'Secure Checkout | Nandini Opticals Sircilla',
    description: 'Complete delivery details and payment for your Nandini Opticals order.',
  },
  '/lens-selection': {
    title: 'Customize Lenses | Nandini Opticals Sircilla',
    description: 'Select optical lenses and submit your prescription.',
  },
};

export function normalizePathname(rawPath = '/') {
  const pathOnly = String(rawPath || '/').split('?')[0].split('#')[0] || '/';
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    return pathOnly.slice(0, -1);
  }
  return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
}

export function resolveCanonicalOrigin(siteUrl) {
  const candidate = String(siteUrl || '').trim().replace(/\/+$/, '');
  if (!candidate) return CANONICAL_ORIGIN;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.vercel.app')
    ) {
      return CANONICAL_ORIGIN;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return CANONICAL_ORIGIN;
  }
}

export function isNoindexPath(rawPath) {
  const pathname = normalizePathname(rawPath);
  return NOINDEX_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function matchPrivateRouteMeta(rawPath) {
  const pathname = normalizePathname(rawPath);
  for (const prefix of NOINDEX_ROUTE_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return PRIVATE_ROUTE_META[prefix] || null;
    }
  }
  return null;
}

export function buildCanonicalUrl(origin, pathname) {
  const base = resolveCanonicalOrigin(origin);
  const norm = normalizePathname(pathname);
  return norm === '/' ? `${base}/` : `${base}${norm}`;
}

export function buildOpticianJsonLd({ origin = CANONICAL_ORIGIN, business = {}, imageUrl = '' } = {}) {
  const base = resolveCanonicalOrigin(origin);
  const digits = String(business.whatsappDigits || BUSINESS_INFO.whatsappDigits).replace(/\D/g, '');
  const telephone = digits ? `+${digits}` : '+918142772048';
  const rawAddress = String(business.address || '').trim();
  const genericCityOnly =
    !rawAddress ||
    /^sircilla,?\s*telangana,?\s*(india)?$/i.test(rawAddress);

  const postalAddress = {
    '@type': 'PostalAddress',
    addressLocality: business.city || BUSINESS_INFO.city,
    addressRegion: business.state || BUSINESS_INFO.state,
    addressCountry: 'IN',
  };
  if (!genericCityOnly) {
    postalAddress.streetAddress = rawAddress;
  }

  const sameAs = [];
  if (business.instagramUrl && /^https?:\/\//i.test(business.instagramUrl)) {
    sameAs.push(business.instagramUrl.trim());
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Optician',
    '@id': `${base}/#optician`,
    name: business.storeName || BUSINESS_INFO.name,
    url: `${base}/`,
    foundingDate: String(BUSINESS_INFO.establishedYear),
    telephone,
    address: postalAddress,
    areaServed: {
      '@type': 'City',
      name: business.city || BUSINESS_INFO.city,
    },
    knowsLanguage: ['en', 'te'],
    logo: `${base}${DEFAULT_BRAND_LOGO_PATH}`,
  };

  if (business.email && String(business.email).includes('@')) {
    schema.email = String(business.email).trim();
  }
  if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
    schema.image = imageUrl;
  }
  if (sameAs.length > 0) {
    schema.sameAs = sameAs;
  }
  if (business.googleMapsUrl && /^https?:\/\//i.test(business.googleMapsUrl)) {
    schema.hasMap = business.googleMapsUrl.trim();
  }

  return schema;
}

export function buildWebSiteJsonLd({ origin = CANONICAL_ORIGIN } = {}) {
  const base = resolveCanonicalOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: BUSINESS_INFO.name,
    url: `${base}/`,
    publisher: {
      '@id': `${base}/#optician`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${base}/products?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd({ origin = CANONICAL_ORIGIN, items = [] } = {}) {
  const base = resolveCanonicalOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path ? buildCanonicalUrl(base, item.path) : undefined,
    })),
  };
}

export function buildProductJsonLd({ origin = CANONICAL_ORIGIN, product } = {}) {
  if (!product || !product.slug) return null;
  const base = resolveCanonicalOrigin(origin);
  const productUrl = buildCanonicalUrl(base, `/products/${product.slug}`);
  const images = (product.product_images || [])
    .map((img) => img?.image_url)
    .filter((url) => url && /^https?:\/\//i.test(url));

  const description = String(
    product.description || product.short_description || ''
  ).trim();

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    url: productUrl,
    sku: product.sku || undefined,
    description: description || undefined,
    image: images.length > 0 ? images : undefined,
    brand: {
      '@type': 'Brand',
      name: product.brand_name || BUSINESS_INFO.name,
    },
    color: product.frame_color || undefined,
    material: product.frame_material || undefined,
    category: product.categories?.name || undefined,
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      price: Number(product.discounted_price),
      availability:
        Number(product.stock_quantity || 0) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Optician',
        '@id': `${base}/#optician`,
        name: BUSINESS_INFO.name,
      },
    },
  };

  return schema;
}
