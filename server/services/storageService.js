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
