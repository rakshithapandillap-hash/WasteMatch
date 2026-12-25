const { Router } = require('express');
const {
  authenticate,
  requireApprovedBusiness,
} = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const materialUpload = require('../middleware/materialUpload');
const authRateLimit = require('../middleware/authRateLimit');
const {
  listPublic,
  getPublic,
  listOwned,
  getOwned,
  createListing,
  updateListing,
  withdrawListing,
} = require('../controllers/materialController');

const router = Router();
const manage = [authenticate, requireApprovedBusiness];
const uploadLimit = authRateLimit(60);
router.get('/', listPublic);
router.get('/mine', manage, listOwned);
router.get('/mine/:id', manage, getOwned);
router.get(
  '/:id/reviews',
  require('../controllers/reviewController').forMaterial,
);
router.get(
  '/:id/contact',
  manage,
  require('../utils/businessContact').listingContact,
);
router.get('/:id', getPublic);
router.post(
  '/',
  requireTrustedOrigin,
  manage,
  uploadLimit,
  materialUpload,
  createListing,
);
router.patch(
  '/:id',
  requireTrustedOrigin,
  manage,
  uploadLimit,
  materialUpload,
  updateListing,
);
router.delete('/:id', requireTrustedOrigin, manage, withdrawListing);
module.exports = router;
