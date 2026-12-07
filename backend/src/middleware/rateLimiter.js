import rateLimit from "express-rate-limit";
import { client, isRedisConnected } from "../db/redis.js";

function createHybridRedisStore(prefix, windowMs) {
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const fallback = new Map();

  return {
    async increment(key) {
      if (isRedisConnected()) {
        try {
          const redisKey = `messmate:rl:${prefix}:${key}`;
          const totalHits = await client.incr(redisKey);
          if (totalHits === 1) {
            await client.expire(redisKey, windowSec);
          }
          const ttl = await client.ttl(redisKey);
          return {
            totalHits,
            resetTime: new Date(Date.now() + Math.max(1, ttl) * 1000),
          };
        } catch (err) {
          console.error(`[RateLimit] Redis error for ${prefix}:`, err.message);
        }
      }

      const now = Date.now();
      const entry = fallback.get(key);
      if (!entry || entry.resetAt <= now) {
        const next = { hits: 1, resetAt: now + windowMs };
        fallback.set(key, next);
        return { totalHits: 1, resetTime: new Date(next.resetAt) };
      }
      entry.hits += 1;
      return { totalHits: entry.hits, resetTime: new Date(entry.resetAt) };
    },

    async decrement(key) {
      if (isRedisConnected()) {
        try {
          await client.decr(`messmate:rl:${prefix}:${key}`);
          return;
        } catch {}
      }
      const entry = fallback.get(key);
      if (entry && entry.hits > 0) entry.hits -= 1;
    },

    async resetKey(key) {
      if (isRedisConnected()) {
        try {
          await client.del(`messmate:rl:${prefix}:${key}`);
        } catch {}
      }
      fallback.delete(key);
    },
  };
}

const createRedisLimiter = (prefix, windowMs, max) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: createHybridRedisStore(prefix, windowMs),
  });
};

export const scanLimiter = createRedisLimiter("scan", 60_000, 30);
export const qrLimiter = createRedisLimiter("qr", 60_000, 30);
export const authLimiter = createRedisLimiter("auth", 15 * 60_000, 30);
