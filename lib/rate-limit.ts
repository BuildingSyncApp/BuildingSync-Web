import "server-only";

// Fixed-window rate limiter for credential + abuse-prone endpoints.
//
// Backend: Upstash Redis over its REST API (plain fetch, no SDK) when
// UPSTASH_REDIS_REST_URL/TOKEN are set — free tier is plenty at launch
// volume. Without them it falls back to a per-instance in-memory window,
// which is real protection in dev/single-node but WEAK on serverless
// (every lambda instance has its own memory). Set the Upstash env vars
// in production; this module logs a one-time warning if they're absent.
//
// Fail-open by design: if Redis errors or times out, the request goes
// through — availability of login beats strictness of the limiter.

const REST_URL = process.env.UPSTASH_REDIS_REST_URL;
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

let warnedFallback = false;

type Entry = { count: number; resetAt: number };
const mem = new Map<string, Entry>();
const MEM_MAX_KEYS = 10_000;

function memoryLimit(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  if (mem.size > MEM_MAX_KEYS) {
    for (const [k, v] of mem) if (v.resetAt < now) mem.delete(k);
  }
  const entry = mem.get(key);
  if (!entry || entry.resetAt < now) {
    mem.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/** Returns true when the request is allowed. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (REST_URL && REST_TOKEN) {
    try {
      const res = await fetch(`${REST_URL}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${REST_TOKEN}`, "Content-Type": "application/json" },
        // INCR then set the TTL only when the key is new (NX) — a fixed
        // window that self-expires.
        body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(windowSeconds), "NX"]]),
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        return Number(data?.[0]?.result ?? 0) <= limit;
      }
    } catch (err) {
      console.error("[rate-limit] upstash unreachable — failing open", err);
      return true;
    }
  }
  if (!warnedFallback && process.env.NODE_ENV === "production") {
    warnedFallback = true;
    console.warn("[rate-limit] UPSTASH_REDIS_REST_URL not set — per-instance fallback only");
  }
  return memoryLimit(key, limit, windowSeconds);
}

export const RATE_LIMITED_MESSAGE = "Too many attempts. Wait a few minutes and try again.";
