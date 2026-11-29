// RPC guard for GenLayer Studio. Serializes reads, caches, dedupes, and backs off on rate limits.

const LIMITS = {
  minGapMs: 7500,    // 500 req/hour = ~1 per 7.2s; stay safely under
  backoffMs: 5000,
  maxRetries: 4,
  maxCacheKeys: 128
};

export const READ_TTL_MS = 10000;
const RATE_LIMIT = /\b429\b|rate.?limit|too many requests|quota|limit exceeded/i;

export function isRateLimitError(err) {
  const msg = err && err.message ? err.message : String(err || '');
  return RATE_LIMIT.test(msg);
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

let nextSlot = 0;
function reserveSlot() {
  const start = Math.max(Date.now(), nextSlot);
  nextSlot = start + LIMITS.minGapMs;
  const wait = start - Date.now();
  return wait <= 0 ? Promise.resolve() : sleep(wait);
}

export async function rpcGate(run) {
  for (let attempt = 0; ; attempt++) {
    await reserveSlot();
    try {
      return await run();
    } catch (err) {
      if (attempt >= LIMITS.maxRetries || !isRateLimitError(err)) throw err;
      await sleep(LIMITS.backoffMs * Math.pow(2, attempt) + Math.random() * 500);
    }
  }
}

const cache = new Map();
const inFlight = new Map();

function pruneCache(now) {
  if (cache.size <= LIMITS.maxCacheKeys) return;
  for (const [k, v] of cache) { if (v.expires <= now) cache.delete(k); }
  for (const k of cache.keys()) { if (cache.size <= LIMITS.maxCacheKeys) break; cache.delete(k); }
}

export function readKey(functionName, args) {
  return functionName + '(' + (args || []).map(function (a) { return String(a); }).join(',') + ')';
}

export function rpcRead(key, ttlMs, run) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return Promise.resolve(hit.value);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const call = rpcGate(run)
    .then(function (value) {
      if (ttlMs > 0) { cache.set(key, { expires: Date.now() + ttlMs, value: value }); pruneCache(Date.now()); }
      return value;
    })
    .finally(function () { inFlight.delete(key); });
  inFlight.set(key, call);
  return call;
}

export function rpcClear() { cache.clear(); }
