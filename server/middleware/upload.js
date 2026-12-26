import multer from 'multer';
import {
  ALLOWED_PRESCRIPTION_MIME_TYPES,
  MAX_PRESCRIPTION_FILE_SIZE_BYTES,
  MAX_PRODUCT_IMAGE_SIZE_BYTES,
} from '../../shared/index.js';
import { AppError } from '../utils/AppError.js';

const memoryStorage = multer.memoryStorage();

export const uploadPrescriptionFile = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRESCRIPTION_FILE_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PRESCRIPTION_MIME_TYPES.includes(file.mimetype)) {
      return cb(new AppError('Only JPG, JPEG, PNG, and PDF files are allowed for prescriptions.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('file');

export const uploadProductImages = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_IMAGE_SIZE_BYTES, files: 8 },
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, and WebP images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).array('images', 8);

export const uploadSingleMedia = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_PRODUCT_IMAGE_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, and WebP images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
}).single('file');
