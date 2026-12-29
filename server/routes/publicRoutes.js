import { Router } from 'express';
import {
  getAvailableAppointmentSlots,
  getExploreReelMedia,
  getProductByIdOrSlug,
  getProductsByIds,
  getSiteSettings,
  listApprovedReviews,
  listCategories,
  listLensOptions,
  listProducts,
  streamExploreReelThumbnail,
  streamExploreReelVideo,
} from '../controllers/publicController.js';

const router = Router();

router.get('/products', listProducts);
router.get('/products/by-ids', getProductsByIds);
router.get('/products/:id', getProductByIdOrSlug);
router.get('/categories', listCategories);
router.get('/lens-options', listLensOptions);
router.get('/reviews', listApprovedReviews);
router.get('/site-settings', getSiteSettings);
router.get('/appointments/slots', getAvailableAppointmentSlots);
router.get('/explore-reels/media', getExploreReelMedia);
router.get('/explore-reels/stream', streamExploreReelVideo);
router.get('/explore-reels/thumbnail', streamExploreReelThumbnail);

export default router;
