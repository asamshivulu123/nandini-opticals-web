import { Router } from 'express';
import {
  getAvailableAppointmentSlots,
  getProductByIdOrSlug,
  getSiteSettings,
  listApprovedReviews,
  listCategories,
  listLensOptions,
  listProducts,
} from '../controllers/publicController.js';

const router = Router();

router.get('/products', listProducts);
router.get('/products/:id', getProductByIdOrSlug);
router.get('/categories', listCategories);
router.get('/lens-options', listLensOptions);
router.get('/reviews', listApprovedReviews);
router.get('/site-settings', getSiteSettings);
router.get('/appointments/slots', getAvailableAppointmentSlots);

export default router;
