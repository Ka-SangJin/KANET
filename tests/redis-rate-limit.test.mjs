
import test from 'node:test';

import assert from 'node:assert/strict';

import {
  createRedisRateLimiter,
  getRateLimitMode,
  getRateLimitKey,
  RATE_LIMIT_WINDOWS
} from '../server/redis-rate-limit.mjs';

test('로컬 메모리 모드 선택', () => {
  assert.equal(
    getRateLimitMode({}),
    'memory'
  );
});

test('Redis 모드 선택', () => {
  assert.equal(
    getRateLimitMode({
      UPSTASH_REDIS_REST_URL: 'test-url',
      UPSTASH_REDIS_REST_TOKEN: 'test-token'
    }),

    'redis'
  );
});

test('Redis 환경 변수 일부 누락 차단', () => {
  assert.equal(
    getRateLimitMode({
      UPSTASH_REDIS_REST_URL: 'test-url'
    }),

    'unavailable'
  );

  assert.equal(
    getRateLimitMode({
      UPSTASH_REDIS_REST_TOKEN: 'test-token'
    }),

    'unavailable'
  );
});

test('Vercel Redis 미설정 시 차단', () => {
  assert.equal(
    getRateLimitMode({
      VERCEL: '1'
    }),

    'unavailable'
  );
});

test('Production Redis 미설정 시 차단', () => {
  assert.equal(
    getRateLimitMode({
      NODE_ENV: 'production'
    }),

    'unavailable'
  );
});

test('로컬 및 배포 Redis 키 분리', () => {
  const local = getRateLimitKey({});

  const deployed = getRateLimitKey({
    VERCEL: '1'
  });

  assert.notEqual(local, deployed);

  assert.equal(
    deployed,
    getRateLimitKey({
      VERCEL: '1',
      VERCEL_ENV: 'preview'
    })
  );
});

test('Redis 호출 허용 응답 처리', async () => {
  const redis = {
    async eval(script, keys, args) {
      assert.ok(script.includes('ZADD'));

      assert.deepEqual(
        keys,
        ['kanet:test']
      );

      assert.equal(args[0], 5);
      assert.equal(args[1], 50);

      assert.equal(
        typeof args[2],
        'string'
      );

      return [
        1,
        'allowed',
        0,
        1,
        1
      ];
    }
  };

  const limiter = createRedisRateLimiter({
    redis,
    key: 'kanet:test'
  });

  const result = await limiter.consume();

  assert.equal(result.allowed, true);
  assert.equal(result.mode, 'redis');
  assert.equal(result.reason, null);
  assert.equal(result.usage.minute, 1);
  assert.equal(result.usage.day, 1);
});

test('Redis 분당 호출 제한 응답 처리', async () => {
  const redis = {
    async eval() {
      return [
        0,
        'minute-limit',
        30,
        5,
        10
      ];
    }
  };

  const limiter = createRedisRateLimiter({
    redis
  });

  const result = await limiter.consume();

  assert.equal(result.allowed, false);

  assert.equal(
    result.reason,
    'minute-limit'
  );

  assert.equal(result.retryAfter, 30);
  assert.equal(result.usage.minute, 5);
});

test('Redis 일일 호출 제한 응답 처리', async () => {
  const redis = {
    async eval() {
      return [
        0,
        'daily-limit',
        3600,
        2,
        50
      ];
    }
  };

  const limiter = createRedisRateLimiter({
    redis
  });

  const result = await limiter.consume();

  assert.equal(result.allowed, false);

  assert.equal(
    result.reason,
    'daily-limit'
  );

  assert.equal(result.retryAfter, 3600);
  assert.equal(result.usage.day, 50);
});

test('Redis 비정상 응답 차단', async () => {
  const redis = {
    async eval() {
      return null;
    }
  };

  const limiter = createRedisRateLimiter({
    redis
  });

  await assert.rejects(
    limiter.consume()
  );
});

test('Redis 비정상 수치 응답 차단', async () => {
  const redis = {
    async eval() {
      return [
        1,
        'allowed',
        0,
        -1,
        100
      ];
    }
  };

  const limiter = createRedisRateLimiter({
    redis
  });

  await assert.rejects(
    limiter.consume()
  );
});

test('Redis 연결 실패 전달', async () => {
  const redis = {
    async eval() {
      throw new Error('Connection failed');
    }
  };

  const limiter = createRedisRateLimiter({
    redis
  });

  await assert.rejects(
    limiter.consume(),
    /Connection failed/
  );
});

test('잘못된 호출 제한 설정 차단', () => {
  const redis = {
    async eval() {
      return [];
    }
  };

  assert.throws(() => {
    createRedisRateLimiter({
      redis,
      perMinute: 10,
      perDay: 5
    });
  });
});

test('호출 제한 시간 설정 확인', () => {
  assert.equal(
    RATE_LIMIT_WINDOWS.minute,
    60000
  );

  assert.equal(
    RATE_LIMIT_WINDOWS.day,
    86400000
  );
});
