import { Router } from 'express';
import { productInputSchema } from '../../shared/index.js';
import {
  adminAddHoliday,
  adminAddProductExternalImage,
  adminCreateCategory,
  adminCreateProduct,
  adminCreateProductModelUploadUrl,
  adminCreateProductVideoUploadUrl,
  adminDeleteAppointment,
  adminDeleteCategory,
  adminDeleteContactEnquiry,
  adminDeleteHoliday,
  adminDeleteLensCoating,
  adminDeleteLensOption,
  adminDeletePrescription,
  adminDeleteProduct,
  adminDeleteProductImage,
  adminDeleteProductModel,
  adminDeleteProductVideo,
  adminDeleteReview,
  adminGetDailyReport,
  adminGetPrescriptionSignedUrl,
  adminListAppointments,
  adminListAuditLogs,
  adminListCategories,
  adminListContactEnquiries,
  adminListCustomers,
  adminListLensConfig,
  adminListOrderEnquiries,
  adminListPrescriptions,
  adminListProducts,
  adminListReviews,
  adminListSavedDailyReports,
  adminModerateReview,
  adminResolveExploreReel,
  adminSaveDailyReport,
  adminSaveProductModel,
  adminSaveProductVideo,
  adminSetPrimaryImage,
  adminToggleReviewEligibility,
  adminUpdateAppointment,
  adminUpdateCategory,
  adminUpdateContactEnquiry,
  adminUpdateHomepageSection,
  adminUpdateOrderEnquiry,
  adminUpdateProduct,
  adminUpdateSiteSettings,
  adminUploadProductImages,
  adminUploadProductModel,
  adminUploadProductVideo,
  adminUploadSiteMedia,
  adminUpsertAppointmentSlot,
  adminUpsertLensCoating,
  adminUpsertLensOption,
  getAdminProfile,
  getDashboardStats,
} from '../controllers/adminController.js';
import { requireAdmin, requireSupabaseAdminAuth } from '../middleware/auth.js';
import {
  uploadProductImages,
  uploadProductModelFile,
  uploadProductVideoFile,
  uploadSingleMedia,
} from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireSupabaseAdminAuth, requireAdmin);

router.get('/profile', getAdminProfile);
router.get('/dashboard', getDashboardStats);

router.get('/products', adminListProducts);
router.post('/products', validateBody(productInputSchema), adminCreateProduct);
router.patch('/products/:id', adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

router.post('/product-images', uploadProductImages, adminUploadProductImages);
router.post('/product-images/external', adminAddProductExternalImage);
router.delete('/product-images/:id', adminDeleteProductImage);
router.patch('/product-images/:id/primary', adminSetPrimaryImage);

router.post('/product-3d-model/upload-url', adminCreateProductModelUploadUrl);
router.post('/product-3d-model', uploadProductModelFile, adminUploadProductModel);
router.patch('/products/:id/3d-model', adminSaveProductModel);
router.delete('/products/:id/3d-model', adminDeleteProductModel);

router.post('/product-video/upload-url', adminCreateProductVideoUploadUrl);
router.post('/product-video', uploadProductVideoFile, adminUploadProductVideo);
router.patch('/products/:id/video', adminSaveProductVideo);
router.delete('/products/:id/video', adminDeleteProductVideo);

router.get('/categories', adminListCategories);
router.post('/categories', adminCreateCategory);
router.patch('/categories/:id', adminUpdateCategory);
router.delete('/categories/:id', adminDeleteCategory);

router.get('/lens-options', adminListLensConfig);
router.post('/lens-options', adminUpsertLensOption);
router.patch('/lens-options/:id', adminUpsertLensOption);
router.delete('/lens-options/:id', adminDeleteLensOption);
router.post('/lens-coatings', adminUpsertLensCoating);
router.patch('/lens-coatings/:id', adminUpsertLensCoating);
router.delete('/lens-coatings/:id', adminDeleteLensCoating);

router.get('/order-enquiries', adminListOrderEnquiries);
router.patch('/order-enquiries/:id', adminUpdateOrderEnquiry);

router.get('/reports/daily', adminGetDailyReport);
router.post('/reports/daily/save', adminSaveDailyReport);
router.get('/reports/saved', adminListSavedDailyReports);

router.get('/prescriptions', adminListPrescriptions);
router.get('/prescriptions/:id/signed-url', adminGetPrescriptionSignedUrl);
router.delete('/prescriptions/:id', adminDeletePrescription);

router.get('/reviews', adminListReviews);
router.patch('/reviews/:id', adminModerateReview);
router.delete('/reviews/:id', adminDeleteReview);

router.get('/appointments', adminListAppointments);
router.patch('/appointments/:id', adminUpdateAppointment);
router.delete('/appointments/:id', adminDeleteAppointment);
router.post('/appointment-slots', adminUpsertAppointmentSlot);
router.patch('/appointment-slots/:id', adminUpsertAppointmentSlot);
router.post('/appointment-holidays', adminAddHoliday);
router.delete('/appointment-holidays/:id', adminDeleteHoliday);

router.get('/customers', adminListCustomers);
router.patch('/customers/:id/review-eligibility', adminToggleReviewEligibility);

router.get('/contact-enquiries', adminListContactEnquiries);
router.patch('/contact-enquiries/:id', adminUpdateContactEnquiry);
router.delete('/contact-enquiries/:id', adminDeleteContactEnquiry);

router.patch('/site-settings', adminUpdateSiteSettings);
router.patch('/homepage-sections/:sectionKey', adminUpdateHomepageSection);
router.post('/site-media', uploadSingleMedia, adminUploadSiteMedia);
router.post('/explore/resolve', adminResolveExploreReel);

router.get('/audit-logs', adminListAuditLogs);

export default router;
