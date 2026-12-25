const { Router } = require('express');
const { authenticate, requireRole } = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const admin = require('../controllers/adminController');
const { download } = require('../controllers/adminExport');

const router = Router();
router.use(authenticate, requireRole('admin'));
router.get('/overview', admin.overview);
router.get('/reports/:directory.csv', download);
router.get('/:directory', admin.list);
router.get('/:directory/:id', admin.detail);
router.patch(
  '/:directory/:id/moderation',
  requireTrustedOrigin,
  admin.moderate,
);
module.exports = router;
