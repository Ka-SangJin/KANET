import test from 'node:test';
import assert from 'node:assert/strict';

import {
  REVIEW_SESSION_VERSION,
  REVIEW_SESSION_STORAGE_KEY,
  MAX_REVIEW_SESSIONS,
  createReviewSessionKey,
  createReviewSessionStore
} from '../src/review-session.mjs';

function createMemoryStorage() {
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

function setup(options = {}) {
  const storage = createMemoryStorage();

  let time = 1000000;

  const store = createReviewSessionStore({
    storage,
    now: () => time++,
    ...options
  });

  function bind(
    mode = 'practice',
    missionId = 'link',
    reviewId = 'review-001'
  ) {
    return store.bind({
      mode,
      missionId,
      reviewId
    });
  }

  function reopen() {
    return createReviewSessionStore({
      storage,
      now: () => time++,
      ...options
    });
  }

  return {
    storage,
    store,
    bind,
    reopen
  };
}

// =====================================
// 기본 설정 및 세션 키
// =====================================

test('Session 01 - version', () => {
  assert.equal(REVIEW_SESSION_VERSION, 1);
});

test('Session 02 - maximum sessions', () => {
  assert.equal(MAX_REVIEW_SESSIONS, 500);
});

test('Session 03 - practice key', () => {
  assert.equal(
    createReviewSessionKey('practice', 'link'),
    'practice:link'
  );
});

test('Session 04 - training key', () => {
  assert.equal(
    createReviewSessionKey('training', 'link'),
    'training:link'
  );
});

test('Session 05 - dynamic key', () => {
  assert.equal(
    createReviewSessionKey('dynamic', 'mission-001'),
    'dynamic:mission-001'
  );
});

test('Session 06 - invalid mode', () => {
  assert.throws(() => {
    createReviewSessionKey('unknown', 'link');
  });
});

test('Session 07 - invalid mission ID', () => {
  assert.throws(() => {
    createReviewSessionKey('practice', '');
  });
});

test('Session 08 - invalid review ID', () => {
  const { bind } = setup();

  assert.throws(() => {
    bind('practice', 'link', '');
  });
});

// =====================================
// 등록 및 조회
// =====================================

test('Session 09 - empty store', () => {
  const { store } = setup();

  assert.equal(store.list().length, 0);
});

test('Session 10 - bind review', () => {
  const { bind } = setup();

  const session = bind();

  assert.equal(session.mode, 'practice');
  assert.equal(session.missionId, 'link');
  assert.equal(session.reviewId, 'review-001');
});

test('Session 11 - retrieve session', () => {
  const { store, bind } = setup();

  bind();

  assert.equal(
    store.get('practice', 'link').reviewId,
    'review-001'
  );
});

test('Session 12 - retrieve review ID', () => {
  const { store, bind } = setup();

  bind();

  assert.equal(
    store.getReviewId('practice', 'link'),
    'review-001'
  );
});

test('Session 13 - missing session', () => {
  const { store } = setup();

  assert.equal(
    store.get('practice', 'link'),
    null
  );
});

test('Session 14 - missing review ID', () => {
  const { store } = setup();

  assert.equal(
    store.getReviewId('practice', 'link'),
    null
  );
});

test('Session 15 - duplicate binding', () => {
  const { store, bind } = setup();

  const first = bind();
  const second = bind();

  assert.deepEqual(first, second);
  assert.equal(store.list().length, 1);
});

test('Session 16 - prevent overwrite', () => {
  const { bind, store } = setup();

  bind();

  assert.throws(() => {
    bind('practice', 'link', 'review-002');
  });

  assert.equal(
    store.getReviewId('practice', 'link'),
    'review-001'
  );
});

test('Session 17 - returned data isolation', () => {
  const { store, bind } = setup();

  const result = bind();

  result.reviewId = 'modified';

  assert.equal(
    store.getReviewId('practice', 'link'),
    'review-001'
  );
});

// =====================================
// 실습 유형 분리
// =====================================

test('Session 18 - practice and training separation', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');

  assert.equal(
    store.getReviewId('practice', 'link'),
    'review-001'
  );

  assert.equal(
    store.getReviewId('training', 'link'),
    'review-002'
  );
});

test('Session 19 - dynamic separation', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('dynamic', 'link', 'review-002');

  assert.equal(store.list().length, 2);
});

test('Session 20 - different missions', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('practice', 'address', 'review-002');

  assert.equal(store.list().length, 2);
});

// =====================================
// 저장 및 복원
// =====================================

test('Session 21 - restore after reopening', () => {
  const { bind, reopen } = setup();

  bind();

  const restored = reopen();

  assert.equal(
    restored.getReviewId('practice', 'link'),
    'review-001'
  );
});

test('Session 22 - restore multiple modes', () => {
  const { bind, reopen } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');
  bind('dynamic', 'mission-001', 'review-003');

  const restored = reopen();

  assert.equal(restored.list().length, 3);
});

test('Session 23 - storage format', () => {
  const { storage, bind } = setup();

  bind();

  const data = JSON.parse(
    storage.getItem(REVIEW_SESSION_STORAGE_KEY)
  );

  assert.equal(data.version, 1);
  assert.equal(data.sessions.length, 1);
});

test('Session 24 - refresh external changes', () => {
  const { store, bind, reopen } = setup();

  bind();

  const second = reopen();

  second.bind({
    mode: 'practice',
    missionId: 'address',
    reviewId: 'review-002'
  });

  assert.equal(store.list().length, 2);
});

// =====================================
// 재실습 및 초기화
// =====================================

test('Session 25 - remove binding', () => {
  const { store, bind } = setup();

  bind();

  assert.equal(
    store.remove('practice', 'link'),
    true
  );

  assert.equal(store.list().length, 0);
});

test('Session 26 - remove missing binding', () => {
  const { store } = setup();

  assert.equal(
    store.remove('practice', 'link'),
    false
  );
});

test('Session 27 - expected review ID matches', () => {
  const { store, bind } = setup();

  bind();

  assert.equal(
    store.remove('practice', 'link', {
      expectedReviewId: 'review-001'
    }),
    true
  );
});

test('Session 28 - expected review ID mismatch', () => {
  const { store, bind } = setup();

  bind();

  assert.equal(
    store.remove('practice', 'link', {
      expectedReviewId: 'review-999'
    }),
    false
  );

  assert.equal(store.list().length, 1);
});

test('Session 29 - new attempt after reset', () => {
  const { store, bind } = setup();

  bind();

  store.remove('practice', 'link');

  bind('practice', 'link', 'review-002');

  assert.equal(
    store.getReviewId('practice', 'link'),
    'review-002'
  );
});

test('Session 30 - reset persists', () => {
  const { store, bind, reopen } = setup();

  bind();

  store.remove('practice', 'link');

  assert.equal(
    reopen().getReviewId('practice', 'link'),
    null
  );
});

test('Session 31 - practice reset preserves training', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');

  assert.equal(store.clearMode('practice'), 1);

  assert.equal(
    store.getReviewId('training', 'link'),
    'review-002'
  );
});

test('Session 32 - practice reset preserves dynamic', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('dynamic', 'mission-001', 'review-002');

  store.clearMode('practice');

  assert.equal(
    store.getReviewId('dynamic', 'mission-001'),
    'review-002'
  );
});

test('Session 33 - clear all sessions', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');

  assert.equal(store.clear(), 2);
  assert.equal(store.list().length, 0);
});

// =====================================
// 목록 및 통계
// =====================================

test('Session 34 - filter by mode', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');

  assert.equal(
    store.list({ mode: 'practice' }).length,
    1
  );
});

test('Session 35 - filter by mission', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('practice', 'address', 'review-002');

  assert.equal(
    store.list({ missionId: 'link' }).length,
    1
  );
});

test('Session 36 - list limit', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('practice', 'address', 'review-002');

  assert.equal(
    store.list({ limit: 1 }).length,
    1
  );
});

test('Session 37 - session statistics', () => {
  const { store, bind } = setup();

  bind('practice', 'link', 'review-001');
  bind('training', 'link', 'review-002');
  bind('dynamic', 'mission-001', 'review-003');

  const stats = store.getStatistics();

  assert.equal(stats.total, 3);
  assert.equal(stats.practice, 1);
  assert.equal(stats.training, 1);
  assert.equal(stats.dynamic, 1);
  assert.equal(stats.persistent, true);
});

test('Session 38 - maximum session limit', () => {
  const { store, bind } = setup({
    maxSessions: 2
  });

  bind('practice', 'link', 'review-001');
  bind('practice', 'address', 'review-002');
  bind('practice', 'routing', 'review-003');

  assert.equal(store.list().length, 2);

  assert.equal(
    store.getReviewId('practice', 'link'),
    null
  );
});

// =====================================
// 오류 대응
// =====================================

test('Session 39 - corrupted JSON', () => {
  const { storage, reopen } = setup();

  storage.setItem(
    REVIEW_SESSION_STORAGE_KEY,
    '{broken'
  );

  assert.equal(reopen().list().length, 0);
});

test('Session 40 - unsupported version', () => {
  const { storage, reopen } = setup();

  storage.setItem(
    REVIEW_SESSION_STORAGE_KEY,
    JSON.stringify({
      version: 999,
      sessions: []
    })
  );

  assert.equal(reopen().list().length, 0);
});

test('Session 41 - corrupted individual session', () => {
  const { storage, bind, reopen } = setup();

  bind();

  const data = JSON.parse(
    storage.getItem(REVIEW_SESSION_STORAGE_KEY)
  );

  data.sessions.push({
    mode: 'invalid'
  });

  storage.setItem(
    REVIEW_SESSION_STORAGE_KEY,
    JSON.stringify(data)
  );

  assert.equal(reopen().list().length, 1);
});

test('Session 42 - memory fallback', () => {
  const store = createReviewSessionStore({
    storage: null
  });

  store.bind({
    mode: 'practice',
    missionId: 'link',
    reviewId: 'review-001'
  });

  assert.equal(store.list().length, 1);
  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

test('Session 43 - storage write failure', () => {
  const store = createReviewSessionStore({
    storage: {
      getItem() {
        return null;
      },

      setItem() {
        throw new Error('Quota exceeded');
      }
    }
  });

  store.bind({
    mode: 'practice',
    missionId: 'link',
    reviewId: 'review-001'
  });

  assert.equal(store.list().length, 1);

  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

test('Session 44 - invalid storage limit', () => {
  assert.throws(() => {
    createReviewSessionStore({
      maxSessions: 0
    });
  });
});

test('Session 45 - invalid timestamp', () => {
  const { bind } = setup({
    now: () => -1
  });

  assert.throws(() => {
    bind();
  });
});