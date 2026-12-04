import { fail } from '../utils/response.js';

export function createRateLimiter({
  windowMs = 60_000,
  max = 20,
  message = 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.',
  keyGenerator,
} = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const key = keyGenerator ? keyGenerator(req) : (req.user?.sub || req.ip || 'anonymous');
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      return next();
    }

    if (entry.count >= max) {
      return fail(res, 429, message);
    }

    entry.count += 1;
    return next();
  };
}
