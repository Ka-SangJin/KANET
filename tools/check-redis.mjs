
import { Redis } from '@upstash/redis';
import { randomUUID } from 'node:crypto';

const url =
  process.env.UPSTASH_REDIS_REST_URL;

const token =
  process.env.UPSTASH_REDIS_REST_TOKEN;

console.log('====================================');
console.log(' KANET Redis Diagnostic');
console.log('====================================');

console.log(
  'REST URL:',
  url ? 'Configured' : 'Missing'
);

console.log(
  'REST Token:',
  token ? 'Configured' : 'Missing'
);

if (!url || !token) {
  console.error(
    'Redis 환경 변수 설정이 필요합니다.'
  );

  process.exit(1);
}

const redis = new Redis({
  url,
  token
});

const testKey =
  `kanet:diagnostic:${randomUUID()}`;

let created = false;

try {
  // 1. 연결 확인
  const pong = await redis.ping();

  console.log('');
  console.log('Connection:', pong);

  if (pong !== 'PONG') {
    throw new Error('Redis connection failed');
  }

  // 2. 데이터 저장 확인
  await redis.set(testKey, 1, {
    ex: 60
  });

  created = true;

  console.log('Write test: SUCCESS');

  // 3. 데이터 읽기 확인
  const value = await redis.get(testKey);

  if (Number(value) !== 1) {
    throw new Error('Redis read test failed');
  }

  console.log('Read test: SUCCESS');

  // 4. 호출 횟수 증가 테스트
  const count = await redis.incr(testKey);

  if (count !== 2) {
    throw new Error('Redis counter test failed');
  }

  console.log('Counter test: SUCCESS');

  // 5. 데이터 만료 시간 확인
  const ttl = await redis.ttl(testKey);

  if (ttl <= 0) {
    throw new Error('Redis TTL test failed');
  }

  console.log('TTL test: SUCCESS');
  console.log('Remaining TTL:', ttl, 'seconds');

  // 6. 테스트 데이터 삭제
  await redis.del(testKey);

  created = false;

  console.log('Cleanup: SUCCESS');

  console.log('');
  console.log('====================================');
  console.log(' Redis Diagnostic: ALL PASSED');
  console.log('====================================');

} catch (error) {
  console.error('');
  console.error(
    'Redis Diagnostic: FAILED'
  );

  console.error(
    'Error type:',
    error.name
  );

  process.exitCode = 1;

} finally {
  if (created) {
    try {
      await redis.del(testKey);
    } catch {
      console.warn(
        '테스트 데이터는 만료 시간 이후 삭제됩니다.'
      );
    }
  }
}
