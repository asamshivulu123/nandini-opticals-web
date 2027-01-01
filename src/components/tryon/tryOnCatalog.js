/**
 * Virtual Try-On Product Registry & Calibration Configuration
 *
 * For the initial release, only Frame 001 (/models/frame-001.glb) is enabled.
 * Calibration offsets operate in the head's local coordinate system (meters & radians),
 * making them easy to tune without modifying core tracking math.
 */

export const DEFAULT_CALIBRATION = Object.freeze({
  horizontalOffset: 0.0, // meters (-left, +right in mirrored view)
  verticalOffset: 0.0, // meters (-down, +up)
  depthOffset: 0.008, // meters (seats nose pads & bridge flush on nasal saddle from eye plane)
  scale: 1.0, // uniform multiplier on top of automatic face-width fitting
  rotationX: 0.02, // radians (~1.1° natural optical pantoscopic tilt keeping ear-tips aligned)
  rotationY: 0.0, // radians (yaw trim)
  rotationZ: 0.0, // radians (roll trim)
  bridgeOffsetY: 0.005, // meters (centers pupils cleanly inside lenses while seating bridge on nose)
});

export const CALIBRATION_CONTROLS = [
  {
    key: 'horizontalOffset',
    label: 'Horizontal Position',
    min: -0.025,
    max: 0.025,
    step: 0.001,
    unit: 'mm',
    format: (v) => `${(v * 1000).toFixed(0)} mm`,
  },
  {
    key: 'verticalOffset',
    label: 'Vertical Position',
    min: -0.025,
    max: 0.025,
    step: 0.001,
    unit: 'mm',
    format: (v) => `${(v * 1000).toFixed(0)} mm`,
  },
  {
    key: 'depthOffset',
    label: 'Depth (Forward / Back)',
    min: -0.025,
    max: 0.045,
    step: 0.001,
    unit: 'mm',
    format: (v) => `${(v * 1000).toFixed(0)} mm`,
  },
  {
    key: 'scale',
    label: 'Frame Scale',
    min: 0.75,
    max: 1.35,
    step: 0.01,
    unit: '%',
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'rotationX',
    label: 'Tilt Angle (Pitch)',
    min: -0.35,
    max: 0.35,
    step: 0.01,
    unit: '°',
    format: (v) => `${Math.round((v * 180) / Math.PI)}°`,
  },
  {
    key: 'bridgeOffsetY',
    label: 'Bridge Alignment',
    min: -0.02,
    max: 0.02,
    step: 0.001,
    unit: 'mm',
    format: (v) => `${(v * 1000).toFixed(0)} mm`,
  },
];

export const FRAME_001_TRYON = Object.freeze({
  id: 'frame-001',
  name: 'Frame 001',
  slug: 'frame-001',
  sku: 'FRAME-001',
  label: 'Virtual Try-On',
  modelUrl: '/models/frame-001.glb',
  fallbackImageUrl: '/models/frame-001-preview.svg',
  frameShape: 'Aviator Browline',
  frameColor: 'Matte Grey, Black & Orange',
  calibration: DEFAULT_CALIBRATION,
});

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
}

/**
 * Determines whether a store product is enabled for 3D Virtual Try-On.
 * For the first implementation, only Frame 001 is mapped to /models/frame-001.glb.
 */
export function getTryOnConfigForProduct(product) {
  if (!product) return null;

  const customSlug = normalizeToken(import.meta.env?.VITE_TRYON_PRODUCT_SLUG || '');
  const slug = normalizeToken(product.slug);
  const sku = normalizeToken(product.sku);
  const name = normalizeToken(product.name);

  const isFrame001 =
    slug === 'frame-001' ||
    sku === 'frame-001' ||
    name === 'frame-001' ||
    name.includes('frame-001') ||
    (customSlug && slug === customSlug) ||
    product.try_on_model_url === FRAME_001_TRYON.modelUrl;

  if (!isFrame001) return null;

  return {
    ...FRAME_001_TRYON,
    productName: product.name || FRAME_001_TRYON.name,
    productImage:
      product.product_images?.[0]?.image_url || FRAME_001_TRYON.fallbackImageUrl,
  };
}
