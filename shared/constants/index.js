export const BUSINESS_INFO = {
  name: 'Nandini Opticals',
  location: 'Sircilla, Telangana, India',
  city: 'Sircilla',
  state: 'Telangana',
  country: 'India',
  establishedYear: 2000,
  tagline: 'Since 2000',
  positioning: '25+ Years of Excellence in Eye Care',
  whatsappNumber: '+91 8179103796',
  whatsappDigits: '918179103796',
  whatsappUrl: 'https://wa.me/918179103796',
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
    icon: 'Eye',
  },
  {
    id: 'reading_glasses',
    labelKey: 'lensUsage.readingGlasses',
    descKey: 'lensUsage.readingGlassesDesc',
    defaultLabel: 'Reading Glasses',
    defaultDesc: 'Near-vision lenses crafted for comfortable reading and close work.',
    requiresPrescription: true,
    icon: 'BookOpen',
  },
  {
    id: 'progressive_lenses',
    labelKey: 'lensUsage.progressiveLenses',
    descKey: 'lensUsage.progressiveLensesDesc',
    defaultLabel: 'Progressive Lenses',
    defaultDesc: 'Seamless multifocal lenses for distance, intermediate, and near vision.',
    requiresPrescription: true,
    icon: 'Layers',
  },
  {
    id: 'computer_glasses',
    labelKey: 'lensUsage.computerGlasses',
    descKey: 'lensUsage.computerGlassesDesc',
    defaultLabel: 'Computer Glasses',
    defaultDesc: 'Optimized for intermediate screen distance to reduce digital eye strain.',
    requiresPrescription: true,
    icon: 'Monitor',
  },
  {
    id: 'blue_light_filter',
    labelKey: 'lensUsage.blueLightFilter',
    descKey: 'lensUsage.blueLightFilterDesc',
    defaultLabel: 'Blue Light Filter',
    defaultDesc: 'Blocks high-energy blue light from digital screens with or without power.',
    requiresPrescription: false,
    icon: 'ShieldCheck',
  },
  {
    id: 'zero_power',
    labelKey: 'lensUsage.zeroPower',
    descKey: 'lensUsage.zeroPowerDesc',
    defaultLabel: 'Zero Power',
    defaultDesc: 'Non-prescription optical lenses for style, UV, or dust protection.',
    requiresPrescription: false,
    icon: 'Glasses',
  },
  {
    id: 'store_eye_test',
    labelKey: 'lensUsage.storeEyeTest',
    descKey: 'lensUsage.storeEyeTestDesc',
    defaultLabel: 'Visit Store for Eye Test',
    defaultDesc: 'Reserve this frame and complete your eye check-up at our Sircilla store.',
    requiresPrescription: false,
    icon: 'Store',
  },
];

export const PRESCRIPTION_METHODS = {
  MANUAL: 'manual',
  UPLOADED: 'uploaded',
  STORE_TEST: 'store_test',
};

export const ORDER_ENQUIRY_STATUSES = ['new', 'contacted', 'confirmed', 'cancelled'];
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
