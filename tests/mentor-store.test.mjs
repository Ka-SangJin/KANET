
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createMentorContext
} from '../src/mentor-context.mjs';

import {
  createCommandHistory
} from '../src/command-history.mjs';

import {
  MENTOR_STORAGE_KEY,
  MENTOR_STORE_VERSION,
  MENTOR_TTL,
  MAX_MENTOR_RECORDS,
  createMentorCacheKey,
  createMentorStore
} from '../src/mentor-store.mjs';

function createStorage() {
  const data = new Map();

  return {
    getItem(key) {
      return data.get(key) ?? null;
    },

    setItem(key, value) {
      data.set(key, String(value));
    },

    removeItem(key) {
      data.delete(key);
    }
  };
}

function makeContext(hintLevel = 1) {
  return createMentorContext({
    lab: makeLab('link'),
    routerId: 'R1',
    hintLevel
  });
}

function makeKey(
  index = 1,
  missionId = 'link',
  level = 1
) {
  return (
    `${missionId}:${level}:` +
    index.toString(16).padStart(64, '0')
  );
}

function makeResult(
  text = '인터페이스 상태를 확인하세요.'
) {
  return {
    text,
    source: 'gemini'
  };
}

function createEnvironment(options = {}) {
  const storage = createStorage();

  let currentTime = 1800000000000;

  const settings = {
    storage,

    now: () => currentTime,

    ...options
  };

  const store = createMentorStore(settings);

  return {
    storage,
    store,

    advance(ms) {
      currentTime += ms;
    },

    reload() {
      return createMentorStore(settings);
    }
  };
}

// SHA-256 캐시 키 검증

test('SHA-256 캐시 키 생성', async () => {
  const key = await createMentorCacheKey(
    makeContext()
  );

  assert.match(
    key,
    /^link:1:[a-f0-9]{64}$/
  );
});

test('동일한 컨텍스트는 동일한 키 생성', async () => {
  const first = await createMentorCacheKey(
    makeContext()
  );

  const second = await createMentorCacheKey(
    makeContext()
  );

  assert.equal(first, second);
});

test('객체 속성 순서가 달라도 동일한 키 생성', async () => {
  const context = makeContext();

  const reordered = Object.fromEntries(
    Object.entries(context).reverse()
  );

  assert.equal(
    await createMentorCacheKey(context),

    await createMentorCacheKey(reordered)
  );
});

test('힌트 단계가 다르면 다른 키 생성', async () => {
  const keys = await Promise.all(
    [1, 2, 3].map(level =>
      createMentorCacheKey(
        makeContext(level)
      )
    )
  );

  assert.equal(
    new Set(keys).size,
    3
  );
});

test('미션 ID가 다르면 다른 키 생성', async () => {
  const first = makeContext();
  const second = makeContext();

  second.network.mission.id =
    'another-mission';

  assert.notEqual(
    await createMentorCacheKey(first),

    await createMentorCacheKey(second)
  );
});

test('네트워크 상태 변경 시 다른 키 생성', async () => {
  const lab = makeLab('link');

  const before = createMentorContext({
    lab,
    routerId: 'R1'
  });

  for (const command of [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end'
  ]) {
    execute(lab, 'R1', command);
  }

  const after = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.notEqual(
    await createMentorCacheKey(before),

    await createMentorCacheKey(after)
  );
});

test('CLI 기록 변경 시 다른 키 생성', async () => {
  const lab = makeLab('link');

  const history = createCommandHistory();

  const before = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  const modeBefore = lab.sessions.R1.mode;

  const output = execute(
    lab,
    'R1',
    'show interfaces'
  );

  history.record({
    routerId: 'R1',
    command: 'show interfaces',
    modeBefore,
    modeAfter: lab.sessions.R1.mode,
    output
  });

  const after = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  assert.notEqual(
    await createMentorCacheKey(before),

    await createMentorCacheKey(after)
  );
});

test('동적 미션 UUID 캐시 키 생성', async () => {
  const context = makeContext();

  const missionId =
    'dynamic-12345678-1234-1234-1234-123456789abc';

  context.network.mission.id = missionId;

  const key = await createMentorCacheKey(
    context
  );

  assert.ok(
    key.startsWith(`${missionId}:1:`)
  );
});

test('잘못된 미션 ID 거부', async () => {
  const context = makeContext();

  context.network.mission.id =
    'invalid mission !';

  await assert.rejects(
    createMentorCacheKey(context),
    /Invalid mission ID/
  );
});

test('잘못된 힌트 단계 거부', async () => {
  const context = makeContext();

  context.hintLevel = 4;

  await assert.rejects(
    createMentorCacheKey(context),
    /Invalid hint level/
  );
});

test('과도하게 큰 컨텍스트 거부', async () => {
  const context = makeContext();

  context.extra = 'x'.repeat(13000);

  await assert.rejects(
    createMentorCacheKey(context),
    /too large/
  );
});

// 저장 및 복원 검증

test('AI 힌트 정상 저장 및 조회', () => {
  const { store } = createEnvironment();

  const key = makeKey();

  assert.equal(
    store.save(key, makeResult()),
    true
  );

  const record = store.get(key);

  assert.equal(record.key, key);

  assert.equal(
    record.text,
    '인터페이스 상태를 확인하세요.'
  );

  assert.equal(record.source, 'gemini');
  assert.equal(record.missionId, 'link');
  assert.equal(record.hintLevel, 1);
});

test('저장되지 않은 힌트는 null 반환', () => {
  const { store } = createEnvironment();

  assert.equal(
    store.get(makeKey()),
    null
  );
});

test('게임 재실행 후 AI 힌트 복원', () => {
  const env = createEnvironment();

  const key = makeKey();

  env.store.save(key, makeResult());

  const restored = env.reload();

  assert.equal(
    restored.get(key).text,
    '인터페이스 상태를 확인하세요.'
  );
});

test('동일한 키 중복 저장 방지', () => {
  const { store } = createEnvironment();

  const key = makeKey();

  store.save(key, makeResult('첫 번째 조언'));

  store.save(key, makeResult('두 번째 조언'));

  assert.equal(
    store.list().length,
    1
  );

  assert.equal(
    store.get(key).text,
    '두 번째 조언'
  );
});

test('다른 미션의 힌트 독립 저장', () => {
  const { store } = createEnvironment();

  const first = makeKey(1, 'link');
  const second = makeKey(1, 'address');

  store.save(first, makeResult('연결 점검'));

  store.save(second, makeResult('주소 점검'));

  assert.equal(store.list().length, 2);

  assert.equal(
    store.get(first).text,
    '연결 점검'
  );

  assert.equal(
    store.get(second).text,
    '주소 점검'
  );
});

test('힌트 단계별 독립 저장', () => {
  const { store } = createEnvironment();

  for (const level of [1, 2, 3]) {
    store.save(
      makeKey(1, 'link', level),

      makeResult(`${level}단계 조언`)
    );
  }

  assert.equal(
    store.list().length,
    3
  );
});

test('저장된 기록 복사본 수정 시 원본 유지', () => {
  const { store } = createEnvironment();

  const key = makeKey();

  store.save(key, makeResult());

  const record = store.get(key);

  record.text = '변경된 내용';

  assert.equal(
    store.get(key).text,
    '인터페이스 상태를 확인하세요.'
  );
});

// 만료 및 저장 용량 검증

test('기본 보관 기간 7일 확인', () => {
  const { store } = createEnvironment();

  const key = makeKey();

  store.save(key, makeResult());

  const record = store.get(key);

  assert.equal(
    record.expiresAt - record.createdAt,
    MENTOR_TTL
  );

  assert.equal(
    MENTOR_TTL,
    604800000
  );
});

test('만료 이전 힌트 정상 조회', () => {
  const env = createEnvironment();

  const key = makeKey();

  env.store.save(key, makeResult());

  env.advance(MENTOR_TTL - 1);

  assert.ok(env.store.get(key));
});

test('7일 경과 시 만료 처리', () => {
  const env = createEnvironment();

  const key = makeKey();

  env.store.save(key, makeResult());

  env.advance(MENTOR_TTL);

  assert.equal(
    env.store.get(key),
    null
  );

  assert.equal(
    env.store.list().length,
    0
  );
});

test('재조회해도 보관 기간 연장하지 않음', () => {
  const env = createEnvironment();

  const key = makeKey();

  env.store.save(key, makeResult());

  const first = env.store.get(key);

  env.advance(10000);

  const second = env.store.get(key);

  assert.equal(
    first.expiresAt,
    second.expiresAt
  );

  assert.ok(
    second.lastUsedAt > first.lastUsedAt
  );
});

test('최대 100개 저장 제한', () => {
  const env = createEnvironment();

  for (
    let index = 1;
    index <= 110;
    index++
  ) {
    env.advance(1);

    env.store.save(
      makeKey(index),
      makeResult()
    );
  }

  assert.equal(
    env.store.list().length,
    MAX_MENTOR_RECORDS
  );

  assert.equal(
    env.store.get(makeKey(1)),
    null
  );

  assert.ok(
    env.store.get(makeKey(110))
  );
});

test('최근 사용 기록 우선 보존', () => {
  const env = createEnvironment({
    maxRecords: 3
  });

  for (let index = 1; index <= 3; index++) {
    env.advance(1);

    env.store.save(
      makeKey(index),
      makeResult()
    );
  }

  env.advance(1);

  env.store.get(makeKey(1));

  env.advance(1);

  env.store.save(
    makeKey(4),
    makeResult()
  );

  assert.ok(
    env.store.get(makeKey(1))
  );

  assert.equal(
    env.store.get(makeKey(2)),
    null
  );

  assert.equal(
    env.store.list().length,
    3
  );
});

// 비정상 응답 및 데이터 검증

test('로컬 완료 안내 저장 제외', () => {
  const { store } = createEnvironment();

  assert.equal(
    store.save(makeKey(), {
      text: '업무 완료',
      source: 'local'
    }),

    false
  );

  assert.equal(store.list().length, 0);
});

test('비어 있거나 너무 긴 응답 저장 차단', () => {
  const { store } = createEnvironment();

  for (const text of [
    '',
    '   ',
    'x'.repeat(2001)
  ]) {
    assert.equal(
      store.save(
        makeKey(),
        makeResult(text)
      ),

      false
    );
  }
});

test('잘못된 캐시 키 저장 차단', () => {
  const { store } = createEnvironment();

  assert.equal(
    store.save(
      'invalid-key',
      makeResult()
    ),

    false
  );
});

test('손상된 JSON 데이터 복구', () => {
  const storage = createStorage();

  storage.setItem(
    MENTOR_STORAGE_KEY,
    '{invalid-json'
  );

  const store = createMentorStore({
    storage
  });

  assert.equal(
    store.list().length,
    0
  );

  assert.equal(
    store.save(
      makeKey(),
      makeResult()
    ),

    true
  );

  assert.equal(
    store.list().length,
    1
  );
});

test('지원하지 않는 저장 버전 무시', () => {
  const storage = createStorage();

  storage.setItem(
    MENTOR_STORAGE_KEY,

    JSON.stringify({
      version: 999,
      records: []
    })
  );

  const store = createMentorStore({
    storage
  });

  assert.equal(
    store.list().length,
    0
  );
});

test('손상된 개별 기록 제거', () => {
  const env = createEnvironment();

  const key = makeKey();

  env.store.save(key, makeResult());

  const data = JSON.parse(
    env.storage.getItem(
      MENTOR_STORAGE_KEY
    )
  );

  data.records.push({
    key: 'invalid',
    text: '손상된 기록'
  });

  env.storage.setItem(
    MENTOR_STORAGE_KEY,
    JSON.stringify(data)
  );

  const restored = env.reload();

  assert.equal(
    restored.list().length,
    1
  );

  assert.ok(restored.get(key));
});

test('네트워크 원본 및 CLI 기록 저장 제외', async () => {
  const env = createEnvironment();

  const context = makeContext();

  const key = await createMentorCacheKey(
    context
  );

  env.store.save(key, {
    ...makeResult(),

    network: context.network,

    history: context.history,

    privateData: 'PRIVATE_TEST_DATA'
  });

  const raw = env.storage.getItem(
    MENTOR_STORAGE_KEY
  );

  const data = JSON.parse(raw);

  assert.equal(
    data.version,
    MENTOR_STORE_VERSION
  );

  assert.equal(
    raw.includes('PRIVATE_TEST_DATA'),
    false
  );

  assert.equal(
    Object.hasOwn(data.records[0], 'network'),
    false
  );

  assert.equal(
    Object.hasOwn(data.records[0], 'history'),
    false
  );
});

// 저장소 장애 대응

test('localStorage 미지원 시 메모리 저장', () => {
  const store = createMentorStore({
    storage: null
  });

  const key = makeKey();

  store.save(key, makeResult());

  assert.ok(store.get(key));

  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

test('저장 공간 오류 시 메모리 저장 유지', () => {
  const storage = {
    getItem() {
      return null;
    },

    setItem() {
      throw new Error('QuotaExceededError');
    },

    removeItem() {}
  };

  const store = createMentorStore({
    storage
  });

  const key = makeKey();

  assert.equal(
    store.save(key, makeResult()),
    true
  );

  assert.ok(store.get(key));

  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

// 기록 관리

test('특정 AI 힌트 삭제', () => {
  const { store } = createEnvironment();

  const key = makeKey();

  store.save(key, makeResult());

  assert.equal(store.remove(key), true);

  assert.equal(store.get(key), null);

  assert.equal(store.remove(key), false);
});

test('특정 미션의 AI 힌트만 삭제', () => {
  const { store } = createEnvironment();

  store.save(
    makeKey(1, 'link'),
    makeResult()
  );

  store.save(
    makeKey(2, 'link'),
    makeResult()
  );

  store.save(
    makeKey(1, 'address'),
    makeResult()
  );

  assert.equal(
    store.clearMission('link'),
    2
  );

  assert.equal(
    store.list().length,
    1
  );

  assert.ok(
    store.get(makeKey(1, 'address'))
  );
});

test('전체 AI 힌트 삭제 및 재실행 검증', () => {
  const env = createEnvironment();

  env.store.save(
    makeKey(),
    makeResult()
  );

  env.store.clear();

  assert.equal(
    env.store.list().length,
    0
  );

  assert.equal(
    env.reload().list().length,
    0
  );

  assert.equal(
    env.storage.getItem(MENTOR_STORAGE_KEY),
    null
  );
});

test('AI 저장소 통계 확인', () => {
  const { store } = createEnvironment();

  store.save(
    makeKey(1, 'link'),
    makeResult()
  );

  store.save(
    makeKey(1, 'address'),
    makeResult()
  );

  const stats = store.getStatistics();

  assert.equal(stats.total, 2);
  assert.equal(stats.missions, 2);
  assert.equal(stats.maxRecords, 100);
  assert.equal(stats.persistent, true);
  assert.equal(stats.ttl, MENTOR_TTL);
});

test('잘못된 저장소 설정 거부', () => {
  for (const maxRecords of [0, -1, 101, 1.5]) {
    assert.throws(
      () => createMentorStore({ maxRecords }),
      /Invalid mentor store limit/
    );
  }

  for (const ttl of [0, -1, MENTOR_TTL + 1]) {
    assert.throws(
      () => createMentorStore({ ttl }),
      /Invalid mentor store TTL/
    );
  }
});
