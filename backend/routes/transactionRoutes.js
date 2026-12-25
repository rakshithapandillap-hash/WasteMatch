const { Router } = require('express');
const {
  authenticate,
  requireApprovedBusiness,
} = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const transactions = require('../controllers/transactionController');
const reviews = require('../controllers/reviewController');
const { rules } = require('../utils/transactionLifecycle');

const router = Router();
router.use(authenticate, requireApprovedBusiness);
router.get('/summary', transactions.summary);
router.get('/quotation/:id', transactions.forQuotation);
router.get('/', transactions.list);
router.post('/', requireTrustedOrigin, transactions.create);
router.get('/:id/summary', transactions.detail);
router.get('/:id/reviews', reviews.transaction);
router.post('/:id/reviews', requireTrustedOrigin, reviews.create);
router.get('/:id', transactions.detail);
for (const action of Object.keys(rules))
  router.post('/:id/' + action, requireTrustedOrigin, transactions.act(action));
module.exports = router;
