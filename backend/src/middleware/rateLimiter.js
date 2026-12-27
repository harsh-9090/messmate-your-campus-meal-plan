import rateLimit from "express-rate-limit";

function createMemoryStore(windowMs) {
  const entries = new Map();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of entries) {
      if (v.resetAt <= now) entries.delete(k);
    }
  }, Math.max(windowMs, 60_000));
  cleanup.unref?.();

  return {
    increment(key) {
      const now = Date.now();
      const entry = entries.get(key);
      if (!entry || entry.resetAt <= now) {
        const next = { hits: 1, resetAt: now + windowMs };
        entries.set(key, next);
        return { totalHits: 1, resetTime: new Date(next.resetAt) };
      }
      entry.hits += 1;
      return { totalHits: entry.hits, resetTime: new Date(entry.resetAt) };
    },

    decrement(key) {
      const entry = entries.get(key);
      if (entry && entry.hits > 0) entry.hits -= 1;
    },

    resetKey(key) {
      entries.delete(key);
    },
  };
}

const createMemoryLimiter = (windowMs, max, keyGenerator) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    store: createMemoryStore(windowMs),
  });

const userOrIpKey = (req) => req.user?.sub || req.ip;
const authIdentifierKey = (req) => {
  const identifier = typeof req.body?.memberId === "string" ? req.body.memberId.trim().toLowerCase() : "";
  return identifier ? `${req.ip}:${identifier}` : req.ip;
};

export const scanLimiter = createMemoryLimiter(60_000, 60, userOrIpKey);
export const qrLimiter = createMemoryLimiter(60_000, 30, userOrIpKey);
export const authIpCeilingLimiter = createMemoryLimiter(15 * 60_000, 200);
export const authLimiter = createMemoryLimiter(15 * 60_000, 20, authIdentifierKey);
