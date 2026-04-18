import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Rate limit configuration options
 */
export interface RateLimitConfig {
  /** Redis instance URL */
  redisUrl?: string;
  /** Redis token */
  redisToken?: string;
  /** Number of requests allowed */
  limit: number;
  /** Time window in seconds */
  window: number;
}

/**
 * Predefined rate limit configurations
 */
export const RateLimitPresets = {
  /** General API: 10 requests per 10 seconds */
  general: {
    limit: 10,
    window: 10,
  },
  /** Auth endpoints: 5 requests per 10 seconds (stricter) */
  auth: {
    limit: 5,
    window: 10,
  },
} as const;

/**
 * Creates a rate limiter instance using Upstash Redis
 * @param config - Rate limit configuration
 * @returns Ratelimit instance
 */
export function createRateLimiter(config: RateLimitConfig): Ratelimit {
  // Use environment variables if not provided
  const redisUrl = config.redisUrl || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = config.redisToken || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    throw new Error(
      "Redis URL and token are required. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN environment variables or pass them in config."
    );
  }

  const redis = new Redis({
    url: redisUrl,
    token: redisToken,
  });

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(config.limit, `${config.window}s`),
    analytics: true,
    prefix: "ratelimit",
  });
}

/**
 * Convenience function to create a general API rate limiter
 * Default: 10 requests per 10 seconds
 */
export function createGeneralRateLimiter(
  redisUrl?: string,
  redisToken?: string
): Ratelimit {
  return createRateLimiter({
    ...RateLimitPresets.general,
    redisUrl,
    redisToken,
  });
}

/**
 * Convenience function to create an auth endpoint rate limiter
 * Default: 5 requests per 10 seconds (stricter)
 */
export function createAuthRateLimiter(
  redisUrl?: string,
  redisToken?: string
): Ratelimit {
  return createRateLimiter({
    ...RateLimitPresets.auth,
    redisUrl,
    redisToken,
  });
}

/**
 * Rate limit result type
 */
export interface RateLimitResult {
  /** Whether the request is allowed */
  success: boolean;
  /** Remaining requests in the current window */
  limit: number;
  /** Number of requests remaining */
  remaining: number;
  /** Unix timestamp when the rate limit resets */
  reset: number;
}

/**
 * Helper to check rate limit and return standardized result
 * @param rateLimiter - Ratelimit instance
 * @param identifier - Unique identifier for the rate limit (e.g., IP, user ID)
 * @returns Rate limit result
 */
export async function checkRateLimit(
  rateLimiter: Ratelimit,
  identifier: string
): Promise<RateLimitResult> {
  const { success, limit, remaining, reset } = await rateLimiter.limit(
    identifier
  );

  return {
    success,
    limit,
    remaining,
    reset,
  };
}
