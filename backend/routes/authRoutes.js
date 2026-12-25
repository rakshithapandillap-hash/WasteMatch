const { Router } = require('express');
const {
  register,
  login,
  logout,
  me,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/authenticate');
const authRateLimit = require('../middleware/authRateLimit');
const { requireTrustedOrigin } = require('../config/auth');

const router = Router();
router.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});
router.post('/register', requireTrustedOrigin, authRateLimit(8), register);
router.post('/login', requireTrustedOrigin, authRateLimit(15), login);
router.post('/logout', requireTrustedOrigin, logout);
router.get('/me', authenticate, me);
module.exports = router;
