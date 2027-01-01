import multer from 'multer';
import {
  ALLOWED_PRESCRIPTION_MIME_TYPES,
  MAX_PRESCRIPTION_FILE_SIZE_BYTES,
  MAX_PRODUCT_IMAGE_SIZE_BYTES,
  MAX_PRODUCT_MODEL_SIZE_BYTES,
  MAX_PRODUCT_VIDEO_SIZE_BYTES,
} from '../../shared/index.js';
import { AppError } from '../utils/AppError.js';

const memoryStorage = multer.memoryStorage();

export function hasValidFileMagicBytes(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimetype === 'application/pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimetype === 'model/gltf-binary' || mimetype === 'application/octet-stream') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'glTF' &&
      buffer.readUInt32LE(4) === 2
    );
  }
  if (mimetype === 'video/mp4' || mimetype === 'video/quicktime') {
    return buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimetype === 'video/webm') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  return false;
}

function validateUploadedBuffers(req, res, next) {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);

  for (const file of files) {
    if (!hasValidFileMagicBytes(file.buffer, file.mimetype)) {
      return next(
        new AppError(
          'Uploaded file content does not match its declared file format.',
          400,
          'INVALID_FILE_CONTENT'
        )
      );
    }
  }
  return next();
}

const prescriptionMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRESCRIPTION_FILE_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PRESCRIPTION_MIME_TYPES.includes(file.mimetype)) {
      return cb(new AppError('Only JPG, JPEG, PNG, and PDF files are allowed for prescriptions.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('file');

const productImagesMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_IMAGE_SIZE_BYTES, files: 8 },
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, and WebP images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).array('images', 8);

const singleMediaMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_IMAGE_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, and WebP images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('file');

const productModelMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_MODEL_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase();
    const validExt = ext.endsWith('.glb');
    const validMime = ['model/gltf-binary', 'application/octet-stream', ''].includes(file.mimetype);
    if (!validExt && !validMime) {
      return cb(new AppError('Only .glb 3D model files are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('model');

function validateUploadedGlb(req, res, next) {
  const file = req.file;
  if (!file) return next();
  if (!hasValidFileMagicBytes(file.buffer, 'model/gltf-binary')) {
    return next(
      new AppError('Uploaded file is not a valid binary GLB (glTF 2.0) model.', 400, 'INVALID_FILE_CONTENT')
    );
  }
  return next();
}

const productVideoMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_VIDEO_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new AppError('Only MP4 and WebM product videos are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('video');

function validateUploadedVideo(req, res, next) {
  const file = req.file;
  if (!file) return next();
  if (!hasValidFileMagicBytes(file.buffer, file.mimetype)) {
    return next(
      new AppError('Uploaded video content does not match MP4 or WebM format.', 400, 'INVALID_FILE_CONTENT')
    );
  }
  return next();
}

export const uploadPrescriptionFile = [prescriptionMulter, validateUploadedBuffers];
export const uploadProductImages = [productImagesMulter, validateUploadedBuffers];
export const uploadSingleMedia = [singleMediaMulter, validateUploadedBuffers];
export const uploadProductModelFile = [productModelMulter, validateUploadedGlb];
export const uploadProductVideoFile = [productVideoMulter, validateUploadedVideo];
