const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_KEYS = 10000;

function authRateLimit(limit) {
  const entries = new Map();
  let nextCleanup = 0;
  return (request, response, next) => {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const [key, entry] of entries) {
        if (entry.resetAt <= now) entries.delete(key);
      }
      nextCleanup = now + 60000;
    }
    const key = request.ip;
    let entry = entries.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && entries.size >= MAX_TRACKED_KEYS) {
        return response
          .status(429)
          .json({ success: false, message: 'Try again later' });
      }
      entry = { attempts: 0, resetAt: now + WINDOW_MS };
      entries.set(key, entry);
    }
    entry.attempts += 1;
    if (entry.attempts > limit) {
      response.set(
        'Retry-After',
        String(Math.ceil((entry.resetAt - now) / 1000)),
      );
      return response.status(429).json({
        success: false,
        message: 'Too many attempts. Try again later',
      });
    }
    return next();
  };
}

module.exports = authRateLimit;
