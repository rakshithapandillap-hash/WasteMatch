const { Router } = require('express');
const {
  authenticate,
  requireRole,
  requireApprovedBusiness,
} = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const controller = require('../controllers/requirementController');

const router = Router();
router.use(authenticate, requireRole('business'));
router.get('/mine', (request, response) =>
  controller.list(request, response, true),
);
router.get('/', requireApprovedBusiness, (request, response) =>
  controller.list(request, response, false),
);
router.post(
  '/',
  requireTrustedOrigin,
  requireApprovedBusiness,
  controller.create,
);
router.get('/:id/matches', (request, response) =>
  controller.matches(request, response, true),
);
router.get(
  '/:id/supplier-matches',
  requireApprovedBusiness,
  (request, response) => controller.matches(request, response, false),
);
router.get('/:id', controller.detail);
router.patch(
  '/:id',
  requireTrustedOrigin,
  requireApprovedBusiness,
  controller.update,
);
router.delete(
  '/:id',
  requireTrustedOrigin,
  requireApprovedBusiness,
  controller.cancel,
);
module.exports = router;
