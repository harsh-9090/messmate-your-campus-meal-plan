const MAX_ENTRIES = 500;
const store = new Map();

function pruneExpired(now = Date.now()) {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }
}

export function l1Get(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

export function l1Set(key, value, ttlMs) {
  if (ttlMs <= 0) return;
  const now = Date.now();
  if (store.size >= MAX_ENTRIES && !store.has(key)) {
    pruneExpired(now);
    if (store.size >= MAX_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
  }
  store.set(key, { value, expiresAt: now + ttlMs });
}

export function l1Del(keys) {
  const list = Array.isArray(keys) ? keys : [keys];
  for (const key of list) {
    store.delete(key);
  }
}

export function l1DelPrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

export function l1Clear() {
  store.clear();
}

// Lightweight in-memory revoked access-token cache (zero Redis round trips per request)
const revokedAccessTokens = new Map();

export function revokeAccessTokenLocal(token, ttlSeconds) {
  if (!token || ttlSeconds <= 0) return;
  const now = Date.now();
  if (revokedAccessTokens.size >= 2000) {
    for (const [k, exp] of revokedAccessTokens) {
      if (exp <= now) revokedAccessTokens.delete(k);
    }
    if (revokedAccessTokens.size >= 2000) {
      const oldest = revokedAccessTokens.keys().next().value;
      if (oldest !== undefined) revokedAccessTokens.delete(oldest);
    }
  }
  revokedAccessTokens.set(token, now + ttlSeconds * 1000);
}

export function isAccessTokenRevokedLocal(token) {
  const exp = revokedAccessTokens.get(token);
  if (exp === undefined) return false;
  if (exp <= Date.now()) {
    revokedAccessTokens.delete(token);
    return false;
  }
  return true;
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  pruneExpired(now);
  for (const [k, exp] of revokedAccessTokens) {
    if (exp <= now) revokedAccessTokens.delete(k);
  }
}, 5 * 60_000);
cleanupTimer.unref?.();
