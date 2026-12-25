const { Router } = require('express');
const { authenticate, requireRole } = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const authRateLimit = require('../middleware/authRateLimit');
const { me } = require('../controllers/authController');
const {
  updateOwnProfile,
  deactivateOwnProfile,
  listCustomers,
  getCustomer,
  reviewCustomer,
} = require('../controllers/customerController');

const router = Router();
router.use(authenticate);
const businessOnly = requireRole('business');
const adminOnly = requireRole('admin');
router.get('/me', businessOnly, me);
router.patch('/me', requireTrustedOrigin, businessOnly, updateOwnProfile);
router.delete(
  '/me',
  requireTrustedOrigin,
  businessOnly,
  authRateLimit(8),
  deactivateOwnProfile,
);
router.get('/', adminOnly, listCustomers);
router.get('/:id', adminOnly, getCustomer);
router.patch('/:id/review', requireTrustedOrigin, adminOnly, reviewCustomer);
module.exports = router;
