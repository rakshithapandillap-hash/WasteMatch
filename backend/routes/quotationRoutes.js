const { Router } = require('express');
const {
  authenticate,
  requireApprovedBusiness,
} = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const controller = require('../controllers/quotationController');

const router = Router();
router.use(authenticate, requireApprovedBusiness);
router.get('/summary', controller.summary);
router.get('/', controller.list);
router.post('/', requireTrustedOrigin, controller.create);
router.get('/:id', controller.detail);
for (const action of ['counteroffer', 'accept', 'reject', 'cancel']) {
  router.post('/:id/' + action, requireTrustedOrigin, controller.act(action));
}
module.exports = router;
