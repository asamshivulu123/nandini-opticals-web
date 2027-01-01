import crypto from 'crypto';
import path from 'path';
import { AppError } from '../utils/AppError.js';

function getSafeExtension(file) {
  const map = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
  };
  return map[file.mimetype] || path.extname(file.originalname || '').toLowerCase() || '.bin';
}

export async function uploadPrivatePrescriptionFile(supabase, userId, file) {
  const ext = getSafeExtension(file);
  const filePath = `${userId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  const { error } = await supabase.storage
    .from('prescriptions')
    .upload(filePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    throw new AppError(`Failed to upload prescription securely: ${error.message}`, 500, 'UPLOAD_FAILED');
  }

  return filePath;
}

export async function createShortLivedPrescriptionUrl(supabase, filePath, expiresInSeconds = 120) {
  if (!filePath) return null;
  const { data, error } = await supabase.storage
    .from('prescriptions')
    .createSignedUrl(filePath, expiresInSeconds);

  if (error) {
    throw new AppError('Unable to generate secure prescription link', 500, 'SIGNED_URL_FAILED');
  }
  return data?.signedUrl || null;
}

export async function uploadPublicBucketImage(supabase, bucket, folder, file) {
  const ext = getSafeExtension(file);
  const filePath = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(filePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    throw new AppError(`Image upload failed: ${error.message}`, 500, 'UPLOAD_FAILED');
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return {
    storagePath: filePath,
    publicUrl: data.publicUrl,
  };
}

export const PRODUCT_MODELS_BUCKET = 'product-models';

export async function ensureProductModelsBucket(supabase) {
  const { data: existing } = await supabase.storage.getBucket(PRODUCT_MODELS_BUCKET);
  if (existing) return existing;

  const { data, error } = await supabase.storage.createBucket(PRODUCT_MODELS_BUCKET, {
    public: true,
    fileSizeLimit: 26214400,
    allowedMimeTypes: ['model/gltf-binary', 'application/octet-stream'],
  });
  if (error && !String(error.message || '').toLowerCase().includes('already exists')) {
    throw new AppError(`Unable to initialize 3D model storage: ${error.message}`, 500, 'STORAGE_ERROR');
  }
  return data;
}

export async function createProductModelSignedUpload(supabase, productId) {
  await ensureProductModelsBucket(supabase);
  const filePath = `products/${productId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.glb`;
  const { data, error } = await supabase.storage
    .from(PRODUCT_MODELS_BUCKET)
    .createSignedUploadUrl(filePath);

  if (error) {
    throw new AppError(`Failed to prepare 3D model upload: ${error.message}`, 500, 'UPLOAD_URL_FAILED');
  }

  const { data: pub } = supabase.storage.from(PRODUCT_MODELS_BUCKET).getPublicUrl(filePath);
  return {
    path: filePath,
    token: data.token,
    signedUrl: data.signedUrl,
    publicUrl: pub.publicUrl,
  };
}

export async function uploadProductModelBuffer(supabase, productId, buffer) {
  await ensureProductModelsBucket(supabase);
  const filePath = `products/${productId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.glb`;

  const { error } = await supabase.storage
    .from(PRODUCT_MODELS_BUCKET)
    .upload(filePath, buffer, {
      contentType: 'model/gltf-binary',
      upsert: false,
    });

  if (error) {
    throw new AppError(`3D model upload failed: ${error.message}`, 500, 'UPLOAD_FAILED');
  }

  const { data } = supabase.storage.from(PRODUCT_MODELS_BUCKET).getPublicUrl(filePath);
  return {
    storagePath: filePath,
    publicUrl: data.publicUrl,
  };
}
