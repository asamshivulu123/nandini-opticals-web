const SUPPORTED_DIRECT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_SAFE_BYTES = 180 * 1024;
const MAX_DIMENSION = 1400;

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to read image "${file.name}". Please choose a JPG, PNG, or WebP image.`));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Ensures any admin-selected image fits within backend/storage limits (JPG/PNG/WebP, <4MB)
 * while preserving the original aspect ratio.
 */
export async function prepareImageForUpload(file) {
  if (!file) throw new Error('No image file selected.');

  if (SUPPORTED_DIRECT_TYPES.has(file.type) && file.size <= MAX_SAFE_BYTES) {
    return file;
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error(`Invalid image dimensions in "${file.name}".`);
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image processing.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputType = 'image/webp';
  const ext = '.webp';
  const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');

  for (const quality of [0.84, 0.74, 0.64]) {
    const blob = await canvasToBlob(canvas, outputType, quality);
    if (blob && blob.type === outputType && (blob.size <= MAX_SAFE_BYTES || quality === 0.64)) {
      return new File([blob], `${baseName}${ext}`, {
        type: outputType,
        lastModified: Date.now(),
      });
    }
  }

  for (const quality of [0.84, 0.74, 0.64]) {
    const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
    if (blob && (blob.size <= MAX_SAFE_BYTES || quality === 0.64)) {
      return new File([blob], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
    }
  }

  throw new Error(`Could not compress "${file.name}" below upload limit.`);
}

export async function prepareImagesForUpload(files) {
  return Promise.all(Array.from(files || []).map((file) => prepareImageForUpload(file)));
}
