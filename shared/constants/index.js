export const BUSINESS_INFO = {
  name: 'Nandini Opticals',
  location: 'Sircilla, Telangana, India',
  city: 'Sircilla',
  state: 'Telangana',
  country: 'India',
  establishedYear: 2001,
  tagline: 'Since 2001',
  positioning: '25+ Years of Excellence in Eye Care',
  whatsappNumber: '+91 8142772048',
  whatsappDigits: '918142772048',
  whatsappUrl: 'https://wa.me/918142772048',
  businessType: 'Optical retail store',
  supportedLanguages: ['en', 'te'],
};

export const BRAND_COLORS = {
  primary: '#14213D',
  accent: '#C9A227',
  background: '#FFFFFF',
  secondaryBackground: '#F7F8FA',
  bodyText: '#4B5563',
  border: '#E5E7EB',
};

export const DEFAULT_FRAME_SHAPES = [
  'Round',
  'Rectangle',
  'Square',
  'Oval',
  'Cat Eye',
  'Aviator',
];

export const LENS_USAGES = [
  {
    id: 'distance_vision',
    labelKey: 'lensUsage.distanceVision',
    descKey: 'lensUsage.distanceVisionDesc',
    defaultLabel: 'Distance Vision',
    defaultDesc: 'Single vision lenses for clear far-away sight and driving.',
    requiresPrescription: true,
    showAddPd: false,
    icon: 'Eye',
  },
  {
    id: 'progressive_lenses',
    labelKey: 'lensUsage.progressiveLenses',
    descKey: 'lensUsage.progressiveLensesDesc',
    defaultLabel: 'Progressive',
    defaultDesc: 'Seamless multifocal lenses for distance, intermediate, and near vision.',
    requiresPrescription: true,
    showAddPd: true,
    icon: 'Layers',
  },
  {
    id: 'zero_power',
    labelKey: 'lensUsage.zeroPower',
    descKey: 'lensUsage.zeroPowerDesc',
    defaultLabel: 'Zero Power',
    defaultDesc: 'Non-prescription optical lenses for blue-light, UV, and everyday protection.',
    requiresPrescription: false,
    showAddPd: false,
    icon: 'Glasses',
  },
];

export const PRESCRIPTION_METHODS = {
  MANUAL: 'manual',
  UPLOADED: 'uploaded',
  STORE_TEST: 'store_test',
};

export const ORDER_ENQUIRY_STATUSES = [
  'awaiting_payment',
  'pending',
  'confirmed',
  'dispatched',
  'cancelled',
];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
export const REVIEW_STATUSES = ['pending', 'approved', 'rejected', 'hidden'];
export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

export const ALLOWED_PRESCRIPTION_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
];

export const MAX_PRESCRIPTION_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_PRODUCT_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_PRODUCT_MODEL_SIZE_BYTES = 25 * 1024 * 1024; // 25MB
export const MAX_PRODUCT_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25MB
