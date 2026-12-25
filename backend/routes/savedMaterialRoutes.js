const { Router } = require('express');
const { authenticate, requireRole } = require('../middleware/authenticate');
const { requireTrustedOrigin } = require('../config/auth');
const {
  listSaved,
  batchStatus,
  savedStatus,
  saveMaterial,
  removeSaved,
} = require('../controllers/savedMaterialController');

const router = Router();
router.use(authenticate, requireRole('business'));
router.get('/', listSaved);
router.get('/status', batchStatus);
router.get('/:id', savedStatus);
router.put('/:id', requireTrustedOrigin, saveMaterial);
router.delete('/:id', requireTrustedOrigin, removeSaved);
module.exports = router;
