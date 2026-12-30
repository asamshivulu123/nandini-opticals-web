import { z } from 'zod';

const isQuarterStep = (val) => {
  if (val === '' || val === null || val === undefined) return true;
  const num = Number(val);
  if (Number.isNaN(num)) return false;
  return Math.abs(Math.round(num * 4) - num * 4) < 1e-6;
};

const optionalOpticalStep = (min, max, label) =>
  z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((val) => (val === '' || val === null || val === undefined ? null : Number(val)))
    .refine((val) => val === null || (!Number.isNaN(val) && val >= min && val <= max), {
      message: `${label} must be between ${min} and ${max}`,
    })
    .refine((val) => isQuarterStep(val), {
      message: `${label} must be in 0.25 increments`,
    });

const eyePrescriptionSchema = z
  .object({
    sph: optionalOpticalStep(-20, 20, 'SPH'),
    cyl: optionalOpticalStep(-10, 10, 'CYL'),
    axis: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .transform((val) => (val === '' || val === null || val === undefined ? null : Number(val)))
      .refine((val) => val === null || (Number.isInteger(val) && val >= 1 && val <= 180), {
        message: 'AXIS must be a whole number between 1 and 180',
      }),
    add: optionalOpticalStep(0, 4, 'ADD'),
    pd: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .transform((val) => (val === '' || val === null || val === undefined ? null : Number(val)))
      .refine((val) => val === null || (!Number.isNaN(val) && val >= 20 && val <= 80), {
        message: 'PD must be between 20 and 80 mm',
      }),
  })
  .superRefine((eye, ctx) => {
    if (eye.cyl !== null && eye.cyl !== 0 && (eye.axis === null || eye.axis === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['axis'],
        message: 'AXIS (1-180) is required when CYL is non-zero',
      });
    }
  });

export const manualPrescriptionSchema = z.object({
  rightEye: eyePrescriptionSchema,
  leftEye: eyePrescriptionSchema,
  consentToStore: z.boolean().refine((val) => val === true, {
    message: 'Please confirm consent to store your prescription securely',
  }),
  includeInWhatsApp: z.boolean().optional().default(false),
});

export const customerDetailsSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10-digit mobile number'),
    email: z.string().trim().email('Enter a valid email address'),
    deliveryMethod: z.enum(['store_pickup', 'home_delivery']),
    houseNumber: z.string().trim().max(120).optional().default(''),
    streetLocality: z.string().trim().max(200).optional().default(''),
    cityVillage: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    pinCode: z.string().trim().max(10).optional().default(''),
    landmark: z.string().trim().max(160).optional().default(''),
    additionalInstructions: z.string().trim().max(500).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.deliveryMethod === 'home_delivery') {
      if (!data.houseNumber) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['houseNumber'], message: 'House or building number is required for home delivery' });
      }
      if (!data.streetLocality) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['streetLocality'], message: 'Street or locality is required for home delivery' });
      }
      if (!data.cityVillage) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cityVillage'], message: 'City or village is required for home delivery' });
      }
      if (!data.district) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['district'], message: 'District is required for home delivery' });
      }
      if (!/^[1-9][0-9]{5}$/.test(data.pinCode || '')) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['pinCode'], message: 'Enter a valid 6-digit PIN code' });
      }
    }
  });

export const orderEnquiryItemSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  quantity: z.number().int().min(1).max(10).default(1),
  lensUsage: z.string().trim().min(1, 'Lens usage is required'),
  lensOptionId: z.string().uuid().nullable().optional(),
  coatingIds: z.array(z.string().uuid()).optional().default([]),
  prescriptionMethod: z.enum(['manual', 'uploaded', 'store_test']),
  prescriptionId: z.string().uuid().nullable().optional(),
  manualPrescription: manualPrescriptionSchema.nullable().optional(),
  includePrescriptionInWhatsApp: z.boolean().optional().default(false),
});

export const createOrderEnquirySchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(100),
  customer: customerDetailsSchema,
  items: z.array(orderEnquiryItemSchema).min(1, 'At least one frame is required'),
  fromCart: z.boolean().optional().default(false),
});

export const verifyRazorpayPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, 'Razorpay order ID is required'),
  razorpayPaymentId: z.string().trim().min(1, 'Razorpay payment ID is required'),
  razorpaySignature: z.string().trim().min(1, 'Razorpay payment signature is required'),
  fromCart: z.boolean().optional().default(false),
});

export const razorpayFailureSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, 'Razorpay order ID is required'),
  reason: z.string().trim().max(500).optional().default(''),
});

export const reviewSubmissionSchema = z.object({
  customerName: z.string().trim().min(2, 'Name is required').max(100),
  rating: z.number().int().min(1, 'Select a rating').max(5),
  comment: z.string().trim().min(10, 'Review must be at least 10 characters').max(1200),
  language: z.enum(['en', 'te']).default('en'),
});

export const appointmentBookingSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(120),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid mobile number'),
  email: z.string().trim().email('Enter a valid email address').or(z.literal('')).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  slotId: z.string().uuid('Select a valid time slot'),
  reason: z.string().trim().min(2, 'Please specify reason for visit').max(200),
  notes: z.string().trim().max(500).optional().default(''),
});

export const contactEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid mobile number'),
  subject: z.string().trim().min(2, 'Subject is required').max(160),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(1500),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2, 'Frame name must be at least 2 characters').max(160),
  nameTe: z.string().trim().max(160).optional().default(''),
  slug: z.string().trim().max(180).optional(),
  sku: z.string().trim().min(1, 'SKU is required').max(60),
  brandId: z.string().uuid().nullable().optional(),
  brandName: z.string().trim().max(100).optional().default(''),
  categoryId: z.string().uuid('Please select a valid category'),
  description: z.string().trim().max(2500).optional().default(''),
  descriptionTe: z.string().trim().max(2500).optional().default(''),
  shortDescription: z.string().trim().max(300).optional().default(''),
  shortDescriptionTe: z.string().trim().max(300).optional().default(''),
  frameShape: z.string().trim().min(1, 'Frame shape is required').max(60),
  frameColor: z.string().trim().min(1, 'Frame colour is required').max(60),
  frameMaterial: z.string().trim().min(1, 'Frame material is required').max(80),
  dimensions: z
    .object({
      lensWidth: z.union([z.string(), z.number()]).optional(),
      bridgeWidth: z.union([z.string(), z.number()]).optional(),
      templeLength: z.union([z.string(), z.number()]).optional(),
      frameWidth: z.union([z.string(), z.number()]).optional(),
    })
    .optional()
    .default({}),
  originalPrice: z.coerce.number().min(0),
  discountedPrice: z.coerce.number().min(0),
  stockQuantity: z.coerce.number().int().min(0),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  warrantyInfo: z.string().trim().max(500).optional().default(''),
  careInstructions: z.string().trim().max(500).optional().default(''),
});

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email address'),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10-digit mobile number'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the Privacy Policy and Terms & Conditions',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
