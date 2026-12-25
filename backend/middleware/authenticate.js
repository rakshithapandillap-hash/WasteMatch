const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { TOKEN_OPTIONS, cookieSettings } = require('../config/auth');

async function authenticate(request, response, next) {
  response.set('Cache-Control', 'no-store');
  const { name } = cookieSettings();
  const prefix = `${name}=`;
  const cookie = request
    .get('cookie')
    ?.split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix));
  let subject;
  let sessionVersion;
  try {
    const payload = jwt.verify(
      cookie?.slice(prefix.length),
      process.env.JWT_SECRET,
      {
        algorithms: [TOKEN_OPTIONS.algorithm],
        issuer: TOKEN_OPTIONS.issuer,
        audience: TOKEN_OPTIONS.audience,
      },
    );
    if (typeof payload.exp === 'number') subject = payload.sub;
    sessionVersion = payload.sessionVersion ?? 0;
  } catch {
    throw new AppError('Sign in to continue', 401);
  }
  if (!mongoose.isObjectIdOrHexString(subject))
    throw new AppError('Sign in to continue', 401);
  const user = await User.findById(subject).select('+sessionVersion');
  if (!user || sessionVersion !== (user.sessionVersion ?? 0))
    throw new AppError('Sign in to continue', 401);
  if (!user.isActive) throw new AppError('Account is inactive', 403);
  request.user = user;
  next();
}

function requireRole(role) {
  return (request, _response, next) => {
    if (request.user?.role !== role)
      return next(new AppError('Access is restricted', 403));
    return next();
  };
}

const requireApprovedBusiness = [
  requireRole('business'),
  (request, _response, next) => {
    if (request.user.reviewStatus !== 'approved') {
      return next(new AppError('Business profile approval is required', 403));
    }
    return next();
  },
];

module.exports = { authenticate, requireRole, requireApprovedBusiness };
