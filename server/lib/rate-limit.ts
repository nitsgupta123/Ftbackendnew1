import type { FastifyReply, FastifyRequest } from "fastify";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function sweep(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Fixed-window in-memory limiter. Enough for a single API process. */
export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  if (existing.count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: limit - existing.count, retryAfterSeconds };
}

export function clientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const first = raw?.split(",")[0]?.trim();
  return first || request.ip || "unknown";
}

/**
 * Applies a rate limit and sends a 429 response when the caller exceeded it.
 * Returns the reply when blocked so callers can `return` it directly.
 */
export function enforceRateLimit(
  request: FastifyRequest,
  reply: FastifyReply,
  options: { scope: string; limit: number; windowMs: number; identifier?: string }
): FastifyReply | undefined {
  const identifier = options.identifier?.trim().toLowerCase() || clientIp(request);
  const result = consumeRateLimit(
    `${options.scope}:${identifier}`,
    options.limit,
    options.windowMs
  );

  if (result.allowed) return undefined;

  reply
    .header("Retry-After", String(result.retryAfterSeconds))
    .header("X-RateLimit-Remaining", "0");
  return reply.status(429).send({
    error: "Too many requests",
    message: "Too many attempts. Please wait and try again.",
    retryAfterSeconds: result.retryAfterSeconds,
  });
}
