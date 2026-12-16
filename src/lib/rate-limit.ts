import { NextRequest } from "next/server";

/**
 * Simple fixed-window in-memory rate limiter.
 *
 * The app runs as a single PM2 fork process, so in-memory state is shared by
 * all requests. Counters reset on restart, which is acceptable: nginx
 * limit_req provides a second, per-IP layer in front of the auth routes.
 */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

// Periodic cleanup so the map can't grow without bound
const cleanup = setInterval(() => {
  const now = Date.now();
  Array.from(buckets.entries()).forEach(([key, b]) => {
    if (b.resetAt <= now) buckets.delete(key);
  });
}, 5 * 60 * 1000);
cleanup.unref?.();

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

/** Count one hit against `key`; ok=false once more than `limit` hits occur in `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count++;
  return {
    ok: bucket.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Client IP as seen by nginx. nginx sets X-Real-IP to $remote_addr, which the
 * client can't spoof (unlike the first entry of X-Forwarded-For).
 */
export function getClientIp(req: NextRequest): string | null {
  return req.headers.get("x-real-ip") || null;
}
