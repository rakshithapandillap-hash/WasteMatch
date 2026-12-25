const AppError = require('../utils/AppError');

const SESSION_SECONDS = 60 * 60;
const TOKEN_OPTIONS = {
  algorithm: 'HS256',
  issuer: 'wastematch',
  audience: 'wastematch-web',
};

function validateAuthEnvironment(environment = process.env) {
  const secret = environment.JWT_SECRET?.trim();
  if (!secret || secret.length < 32 || new Set(secret).size < 12) {
    throw new Error(
      'JWT_SECRET must be a strong, randomly generated secret of at least 32 characters.',
    );
  }
  if (
    environment.NODE_ENV === 'production' &&
    !environment.CLIENT_URL?.startsWith('https://')
  ) {
    throw new Error('CLIENT_URL must use HTTPS in production.');
  }
}

function cookieSettings() {
  const secure = process.env.NODE_ENV === 'production';
  return {
    name: secure ? '__Host-wastematch_session' : 'wastematch_session',
    options: { httpOnly: true, secure, sameSite: 'lax', path: '/' },
  };
}

function requireTrustedOrigin(request, _response, next) {
  // CORS controls access to responses. Checking Origin also blocks cross-site writes.
  if (
    !process.env.CLIENT_URL ||
    request.get('origin') !== process.env.CLIENT_URL
  ) {
    return next(new AppError('Request origin is not allowed', 403));
  }
  return next();
}

module.exports = {
  SESSION_SECONDS,
  TOKEN_OPTIONS,
  validateAuthEnvironment,
  cookieSettings,
  requireTrustedOrigin,
};
