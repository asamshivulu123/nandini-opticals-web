/**
 * Shared helpers for framed images (position, zoom, object-fit) and asset preloading.
 * Supports both legacy string URLs and structured framed media objects.
 */

export function normalizeFramedMedia(input) {
  if (!input) {
    return { url: '', focalX: 50, focalY: 50, zoom: 1, fit: 'cover' };
  }
  if (typeof input === 'string') {
    return { url: input.trim(), focalX: 50, focalY: 50, zoom: 1, fit: 'cover' };
  }
  const url = String(input.url || input.imageUrl || '').trim();
  const focalX = Number.isFinite(Number(input.focalX)) ? Math.min(100, Math.max(0, Number(input.focalX))) : 50;
  const focalY = Number.isFinite(Number(input.focalY)) ? Math.min(100, Math.max(0, Number(input.focalY))) : 50;
  const zoom = Number.isFinite(Number(input.zoom)) ? Math.min(2.5, Math.max(0.8, Number(input.zoom))) : 1;
  const fit = input.fit === 'contain' ? 'contain' : 'cover';
  return { ...input, url, focalX, focalY, zoom, fit };
}

export function getFramedImageStyle(input) {
  const { focalX, focalY, zoom, fit } = normalizeFramedMedia(input);
  return {
    objectFit: fit,
    objectPosition: `${focalX}% ${focalY}%`,
    transform: zoom !== 1 ? `scale(${zoom})` : undefined,
    transformOrigin: `${focalX}% ${focalY}%`,
  };
}

const preloadedUrlSet = new Set();

export function preloadImageUrls(urls = [], { highPriorityFirst = false } = {}) {
  if (typeof window === 'undefined') return;
  const unique = [...new Set(urls.map((u) => String(u || '').trim()).filter(Boolean))];

  unique.forEach((url, idx) => {
    if (preloadedUrlSet.has(url)) return;
    preloadedUrlSet.add(url);

    if (highPriorityFirst && idx === 0 && typeof document !== 'undefined') {
      const existing = document.head.querySelector(`link[rel="preload"][href="${url}"]`);
      if (!existing) {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = url;
        link.setAttribute('fetchpriority', 'high');
        document.head.appendChild(link);
      }
    }

    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  });
}
