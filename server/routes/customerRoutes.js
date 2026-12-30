import { Router } from 'express';
import {
  appointmentBookingSchema,
  contactEnquirySchema,
  createOrderEnquirySchema,
  razorpayFailureSchema,
  reviewSubmissionSchema,
  verifyRazorpayPaymentSchema,
} from '../../shared/index.js';
import {
  addCartItem,
  bookAppointment,
  createAddress,
  createPrescription,
  createRazorpayCheckoutOrder,
  deleteAddress,
  getCart,
  getMyOrders,
  getPrescriptionSignedUrl,
  getProfile,
  handleRazorpayWebhook,
  recordRazorpayFailure,
  removeCartItem,
  submitContactEnquiry,
  submitReview,
  syncClerkUser,
  toggleWishlist,
  updateCartItem,
  updateProfile,
  verifyRazorpayPayment,
} from '../controllers/customerController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { uploadPrescriptionFile } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/auth/sync', requireAuth, syncClerkUser);
router.get('/profile', requireAuth, getProfile);
router.patch('/profile', requireAuth, updateProfile);
router.post('/addresses', requireAuth, createAddress);
router.delete('/addresses/:id', requireAuth, deleteAddress);
router.post('/wishlist/toggle', requireAuth, toggleWishlist);

router.get('/cart', requireAuth, getCart);
router.post('/cart/items', requireAuth, addCartItem);
router.patch('/cart/items/:id', requireAuth, updateCartItem);
router.delete('/cart/items/:id', requireAuth, removeCartItem);

router.post('/prescriptions', requireAuth, uploadPrescriptionFile, createPrescription);
router.get('/prescriptions/:id/signed-url', requireAuth, getPrescriptionSignedUrl);

router.post(
  '/payments/razorpay/create-order',
  requireAuth,
  validateBody(createOrderEnquirySchema),
  createRazorpayCheckoutOrder
);
router.post(
  '/payments/razorpay/verify',
  requireAuth,
  validateBody(verifyRazorpayPaymentSchema),
  verifyRazorpayPayment
);
router.post(
  '/payments/razorpay/failed',
  requireAuth,
  validateBody(razorpayFailureSchema),
  recordRazorpayFailure
);
router.post('/payments/razorpay/webhook', handleRazorpayWebhook);
router.get('/orders', requireAuth, getMyOrders);

router.post('/reviews', requireAuth, validateBody(reviewSubmissionSchema), submitReview);
router.post('/appointments', requireAuth, validateBody(appointmentBookingSchema), bookAppointment);
router.post('/contact', optionalAuth, validateBody(contactEnquirySchema), submitContactEnquiry);

export default router;
