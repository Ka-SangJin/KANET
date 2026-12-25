
import { Redis } from '@upstash/redis';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

import {
  createRedisRateLimiter
} from '../server/redis-rate-limit.mjs';

const url =
  process.env.UPSTASH_REDIS_REST_URL;

const token =
  process.env.UPSTASH_REDIS_REST_TOKEN;

if (!url || !token) {
  console.error('Redis configuration missing');
  process.exit(1);
}

const redis = new Redis({
  url,
  token,
  retry: false
});

const testId = randomUUID();

const minuteKey =
  `kanet:test:minute:${testId}`;

const dayKey =
  `kanet:test:day:${testId}`;

console.log('====================================');
console.log(' KANET Redis Rate Limit Test');
console.log('====================================');

try {
  // 1. 여러 서버의 동시 요청 재현

  const limiters = Array.from(
    { length: 10 },
    () => createRedisRateLimiter({
      redis,
      key: minuteKey,
      perMinute: 5,
      perDay: 50
    })
  );

  const results = await Promise.all(
    limiters.map(
      limiter => limiter.consume()
    )
  );

  const allowed = results.filter(
    result => result.allowed
  );

  const blocked = results.filter(
    result => !result.allowed
  );

  console.log('');
  console.log('[Minute Limit Test]');
  console.log('Total requests:', results.length);
  console.log('Allowed:', allowed.length);
  console.log('Blocked:', blocked.length);

  assert.equal(allowed.length, 5);
  assert.equal(blocked.length, 5);

  assert.ok(
    blocked.every(
      result =>
        result.reason === 'minute-limit'
    )
  );

  console.log('Minute limit: PASS');

  // 2. 새로운 제한 모듈에서 기록 유지 확인

  const newLimiter =
    createRedisRateLimiter({
      redis,
      key: minuteKey,
      perMinute: 5,
      perDay: 50
    });

  const persistentResult =
    await newLimiter.consume();

  assert.equal(
    persistentResult.allowed,
    false
  );

  assert.equal(
    persistentResult.reason,
    'minute-limit'
  );

  console.log('Shared state: PASS');

  // 3. 일일 호출 제한 확인
  // 테스트 시간을 줄이기 위해
  // 별도 테스트 키에서 한도를 5회로 설정

  const dayLimiter =
    createRedisRateLimiter({
      redis,
      key: dayKey,
      perMinute: 5,
      perDay: 5
    });

  const dayResults = await Promise.all(
    Array.from(
      { length: 8 },
      () => dayLimiter.consume()
    )
  );

  const dayAllowed = dayResults.filter(
    result => result.allowed
  );

  const dayBlocked = dayResults.filter(
    result => !result.allowed
  );

  console.log('');
  console.log('[Daily Limit Test]');
  console.log('Total requests:', dayResults.length);
  console.log('Allowed:', dayAllowed.length);
  console.log('Blocked:', dayBlocked.length);

  assert.equal(dayAllowed.length, 5);
  assert.equal(dayBlocked.length, 3);

  assert.ok(
    dayBlocked.every(
      result =>
        result.reason === 'daily-limit'
    )
  );

  console.log('Daily limit: PASS');

  // 4. 자동 만료 확인

  const ttl = await redis.ttl(minuteKey);

  assert.ok(ttl > 0);
  assert.ok(ttl <= 86400);

  console.log('');
  console.log('TTL:', ttl, 'seconds');
  console.log('Expiration: PASS');

  console.log('');
  console.log('====================================');
  console.log(' ALL RATE LIMIT TESTS PASSED');
  console.log('====================================');

} catch (error) {
  console.error('');
  console.error('Rate limit test: FAILED');
  console.error('Error type:', error.name);

  if (error.name === 'AssertionError') {
    console.error(error.message);
  }

  process.exitCode = 1;

} finally {
  try {
    await redis.del(minuteKey, dayKey);

    console.log('Test data cleanup: SUCCESS');

  } catch {
    console.warn(
      'Test data will expire automatically.'
    );

    process.exitCode = 1;
  }
}
