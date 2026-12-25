const { Router } = require('express');
const { authenticate, requireRole } = require('../middleware/authenticate');
const { summary } = require('../controllers/dashboardController');

const router = Router();
router.get('/summary', authenticate, requireRole('business'), summary);
module.exports = router;
