
import { Redis } from '@upstash/redis';
import { randomUUID } from 'node:crypto';

import {
  AI_LIMITS,
  aiRateLimiter
} from './rate-limit.mjs';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const RATE_LIMIT_SCRIPT = `
local key = KEYS[1]

local perMinute = tonumber(ARGV[1])
local perDay = tonumber(ARGV[2])
local member = ARGV[3]

local minuteMs = 60000
local dayMs = 86400000

local redisTime = redis.call('TIME')

local now =
  tonumber(redisTime[1]) * 1000 +
  math.floor(tonumber(redisTime[2]) / 1000)

local minuteStart = now - minuteMs
local dayStart = now - dayMs

redis.call(
  'ZREMRANGEBYSCORE',
  key,
  '-inf',
  dayStart
)

local dayCount = redis.call(
  'ZCARD',
  key
)

local minuteCount = redis.call(
  'ZCOUNT',
  key,
  '(' .. minuteStart,
  '+inf'
)

if dayCount >= perDay then
  local oldest = redis.call(
    'ZRANGE',
    key,
    0,
    0,
    'WITHSCORES'
  )

  local retryAfter = math.max(
    1,
    math.ceil(
      (tonumber(oldest[2]) + dayMs - now) / 1000
    )
  )

  return {
    0,
    'daily-limit',
    retryAfter,
    minuteCount,
    dayCount
  }
end

if minuteCount >= perMinute then
  local oldest = redis.call(
    'ZRANGEBYSCORE',
    key,
    '(' .. minuteStart,
    '+inf',
    'WITHSCORES',
    'LIMIT',
    0,
    1
  )

  local retryAfter = math.max(
    1,
    math.ceil(
      (tonumber(oldest[2]) + minuteMs - now) / 1000
    )
  )

  return {
    0,
    'minute-limit',
    retryAfter,
    minuteCount,
    dayCount
  }
end

redis.call(
  'ZADD',
  key,
  now,
  member
)

redis.call(
  'PEXPIRE',
  key,
  dayMs
)

return {
  1,
  'allowed',
  0,
  minuteCount + 1,
  dayCount + 1
}
`;

export function getRateLimitMode(
  env = process.env
) {
  const hasURL = Boolean(
    env.UPSTASH_REDIS_REST_URL
  );

  const hasToken = Boolean(
    env.UPSTASH_REDIS_REST_TOKEN
  );

  if (hasURL && hasToken) {
    return 'redis';
  }

  if (
    hasURL ||
    hasToken ||
    env.VERCEL === '1' ||
    env.NODE_ENV === 'production'
  ) {
    return 'unavailable';
  }

  return 'memory';
}

export function getRateLimitKey(
  env = process.env
) {
  if (env.VERCEL === '1') {
    return 'kanet:ai:rate-limit:deployed:v1';
  }

  return 'kanet:ai:rate-limit:local:v1';
}

export function createRedisRateLimiter({
  redis,

  key = getRateLimitKey(),

  perMinute = AI_LIMITS.perMinute,

  perDay = AI_LIMITS.perDay
} = {}) {
  if (!redis || typeof redis.eval !== 'function') {
    throw new Error('Redis client is required');
  }

  if (
    !Number.isInteger(perMinute) ||
    !Number.isInteger(perDay) ||
    perMinute < 1 ||
    perDay < perMinute
  ) {
    throw new Error('Invalid rate limits');
  }

  async function consume() {
    const result = await redis.eval(
      RATE_LIMIT_SCRIPT,

      [key],

      [
        perMinute,
        perDay,
        randomUUID()
      ]
    );

    if (
      !Array.isArray(result) ||
      result.length !== 5
    ) {
      throw new Error(
        'Invalid Redis rate limit response'
      );
    }

    const [
      allowed,
      reason,
      retryAfter,
      minute,
      day
    ] = result;

    const allowedValue = Number(allowed);
    const retryValue = Number(retryAfter);
    const minuteValue = Number(minute);
    const dayValue = Number(day);

    const validReason =
      allowedValue === 1
        ? reason === 'allowed'
        : reason === 'minute-limit' ||
          reason === 'daily-limit';

    if (
      ![0, 1].includes(allowedValue) ||
      !validReason ||
      !Number.isInteger(retryValue) ||
      retryValue < 0 ||
      !Number.isInteger(minuteValue) ||
      minuteValue < 0 ||
      minuteValue > perMinute ||
      !Number.isInteger(dayValue) ||
      dayValue < minuteValue ||
      dayValue > perDay ||
      (allowedValue === 1 && retryValue !== 0) ||
      (allowedValue === 0 && retryValue < 1)
    ) {
      throw new Error(
        'Invalid Redis rate limit values'
      );
    }

    return {
      allowed: allowedValue === 1,

      reason:
        allowedValue === 1
          ? null
          : String(reason),

      retryAfter: retryValue,

      mode: 'redis',

      usage: {
        minute: minuteValue,
        day: dayValue,
        minuteLimit: perMinute,
        dayLimit: perDay
      }
    };
  }

  return {
    consume
  };
}

let redisLimiter = null;

function unavailableResult() {
  return {
    allowed: false,
    reason: 'limiter-unavailable',
    retryAfter: 0,
    mode: 'unavailable',
    usage: null
  };
}

export async function consumeAIRequest() {
  const mode = getRateLimitMode();

  if (mode === 'unavailable') {
    return unavailableResult();
  }

  if (mode === 'memory') {
    const result = aiRateLimiter.consume();

    return {
      ...result,
      mode: 'memory',
      usage: aiRateLimiter.getUsage()
    };
  }

  try {
    if (!redisLimiter) {
      const redis = new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,

        token: process.env.UPSTASH_REDIS_REST_TOKEN,

        retry: false,

        signal: () => AbortSignal.timeout(3000)
      });

      redisLimiter = createRedisRateLimiter({
        redis
      });
    }

    return await redisLimiter.consume();

  } catch (error) {
    console.error(
      '[KANET Redis] Rate limiter failed:',
      error.name
    );

    return unavailableResult();
  }
}

export const RATE_LIMIT_WINDOWS =
  Object.freeze({
    minute: MINUTE_MS,
    day: DAY_MS
  });
