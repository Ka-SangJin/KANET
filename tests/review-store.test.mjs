
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createCommandHistory
} from '../src/command-history.mjs';

import {
  createReviewContext
} from '../src/review-context.mjs';

import {
  REVIEW_STORAGE_KEY,
  REVIEW_STORE_VERSION,
  MAX_REVIEW_RECORDS,
  MAX_AI_REVIEW_LENGTH,
  createReviewId,
  createReviewStore
} from '../src/review-store.mjs';

// =====================================
// 테스트 환경
// =====================================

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
    },

    clear() {
      data.clear();
    }
  };
}

function createEnvironment(options = {}) {
  const storage = createMemoryStorage();

  let timestamp = 1000000;

  const now = () => timestamp;

  const store = createReviewStore({
    storage,
    now,
    ...options
  });

  function advance(ms = 1000) {
    timestamp += ms;
  }

  function reopen() {
    return createReviewStore({
      storage,
      now,
      ...options
    });
  }

  return {
    storage,
    store,
    advance,
    reopen,
    now
  };
}

function createContext({
  completed = true,
  missionId = null,
  missionType = null,
  historyComplete = true,
  withError = false,
  withDiagnosis = true
} = {}) {
  const lab = makeLab('link');

  const routerId = 'R1';

  const history =
    createCommandHistory();

  function run(command) {
    const modeBefore =
      lab.sessions[routerId].mode;

    const output = execute(
      lab,
      routerId,
      command
    );

    history.record({
      routerId,
      command,
      modeBefore,

      modeAfter:
        lab.sessions[routerId].mode,

      output
    });
  }

  if (completed) {
    run('en');

    if (withDiagnosis) {
      run('sh ip int br');
      run('sh ip route');
    }

    if (withError) {
      run('invalid-command');
    }

    run('conf t');
    run('int g0/0');
    run('no shut');
    run('end');
    run('wr');
  }

  const context =
    createReviewContext({
      lab,
      routerId,

      commandHistory: history,

      historyComplete
    });

  if (missionId !== null) {
    context.mission.id = missionId;
  }

  if (missionType !== null) {
    context.mission.type = missionType;
  }

  return context;
}

function createAIResponse(text) {
  return {
    success: true,

    source: 'gemini',

    text:
      text ??
      '업무를 정상적으로 해결했습니다. ' +
      '설정 변경 후 통신 검증을 권장합니다.'
  };
}

// =====================================
// 기본 설정
// =====================================

test('01 - 평가 저장소 버전 확인', () => {
  assert.equal(
    REVIEW_STORE_VERSION,
    1
  );
});

test('02 - 최대 평가 기록 500개 확인', () => {
  assert.equal(
    MAX_REVIEW_RECORDS,
    500
  );
});

test('03 - AI 평가 최대 길이 확인', () => {
  assert.equal(
    MAX_AI_REVIEW_LENGTH,
    2000
  );
});

test('04 - 고유 평가 ID 생성', () => {
  const ids = new Set();

  for (let i = 0; i < 100; i++) {
    const id = createReviewId();

    assert.match(
      id,
      /^[a-zA-Z0-9_.\/-]{1,80}$/
    );

    ids.add(id);
  }

  assert.equal(
    ids.size,
    100
  );
});

test('05 - 초기 저장소 통계 확인', () => {
  const { store } =
    createEnvironment();

  const stats =
    store.getStatistics();

  assert.equal(stats.total, 0);
  assert.equal(stats.aiReviewed, 0);
  assert.equal(stats.averageScore, null);
  assert.equal(stats.highestScore, null);
  assert.equal(stats.persistent, true);
});

// =====================================
// 평가 기록 생성 및 조회
// =====================================

test('06 - 정상적인 업무 평가 저장', () => {
  const { store } =
    createEnvironment();

  const context = createContext();

  const record =
    store.create(context);

  assert.equal(
    record.missionId,
    context.mission.id
  );

  assert.equal(
    record.context.performance.score,
    context.performance.score
  );

  assert.equal(
    record.context.performance.grade,
    context.performance.grade
  );

  assert.equal(
    record.aiReview,
    null
  );
});

test('07 - 평가 ID로 기록 조회', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.deepEqual(
    store.get(record.id),
    record
  );
});

test('08 - 존재하지 않는 기록 조회', () => {
  const { store } =
    createEnvironment();

  assert.equal(
    store.get('missing-review'),
    null
  );
});

test('09 - 미완료 업무 저장 거부', () => {
  const { store } =
    createEnvironment();

  assert.throws(
    () => store.create(
      createContext({
        completed: false
      })
    ),

    /invalid or incomplete/i
  );
});

test('10 - 잘못된 평가 ID 거부', () => {
  const { store } =
    createEnvironment();

  assert.throws(
    () => store.create(
      createContext(),

      {
        id: 'invalid review !'
      }
    ),

    /invalid review id/i
  );
});

test('11 - 동일한 업무의 여러 평가 저장', () => {
  const { store, advance } =
    createEnvironment();

  const context = createContext();

  const first =
    store.create(context);

  advance();

  const second =
    store.create(context);

  assert.notEqual(
    first.id,
    second.id
  );

  assert.equal(
    store.list({
      missionId: context.mission.id
    }).length,

    2
  );
});

test('12 - 동일한 평가 ID 중복 생성 방지', () => {
  const { store } =
    createEnvironment();

  const context = createContext();

  const first =
    store.create(context, {
      id: 'review-fixed'
    });

  const second =
    store.create(context, {
      id: 'review-fixed'
    });

  assert.deepEqual(
    first,
    second
  );

  assert.equal(
    store.getStatistics().total,
    1
  );
});

test('13 - 동일 ID의 다른 평가 덮어쓰기 방지', () => {
  const { store } =
    createEnvironment();

  store.create(
    createContext(),

    {
      id: 'review-fixed'
    }
  );

  assert.throws(
    () => store.create(
      createContext({
        withError: true
      }),

      {
        id: 'review-fixed'
      }
    ),

    /already exists/i
  );
});

test('14 - 최신 업무 평가 조회', () => {
  const { store, advance } =
    createEnvironment();

  const context = createContext();

  store.create(context);

  advance();

  const latest =
    store.create(context);

  assert.equal(
    store.getLatest(
      context.mission.id
    ).id,

    latest.id
  );
});

test('15 - 평가 생성 시간 기록', () => {
  const { store, now } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.equal(
    record.createdAt,
    now()
  );

  assert.equal(
    record.updatedAt,
    now()
  );
});

// =====================================
// 영구 저장 및 복원
// =====================================

test('16 - 저장소 재생성 후 평가 복원', () => {
  const { store, reopen } =
    createEnvironment();

  const record =
    store.create(createContext());

  const restored = reopen();

  assert.deepEqual(
    restored.get(record.id),
    record
  );
});

test('17 - 실제 저장 데이터 구조 확인', () => {
  const { store, storage } =
    createEnvironment();

  store.create(createContext());

  const raw = storage.getItem(
    REVIEW_STORAGE_KEY
  );

  const data = JSON.parse(raw);

  assert.equal(
    data.version,
    REVIEW_STORE_VERSION
  );

  assert.equal(
    data.records.length,
    1
  );
});

test('18 - 장기간 경과 후 평가 기록 유지', () => {
  const {
    store,
    advance,
    reopen
  } = createEnvironment();

  const record =
    store.create(createContext());

  advance(
    365 * 24 * 60 * 60 * 1000
  );

  assert.deepEqual(
    reopen().get(record.id),
    record
  );
});

test('19 - 여러 저장소 인스턴스 간 기록 동기화', () => {
  const { store, reopen } =
    createEnvironment();

  const secondStore = reopen();

  const record =
    store.create(createContext());

  assert.deepEqual(
    secondStore.get(record.id),
    record
  );
});

test('20 - 반환된 평가 수정 시 원본 유지', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  const originalScore =
    record.context.performance.score;

  record.context.performance.score = 0;

  assert.equal(
    store.get(record.id)
      .context.performance.score,

    originalScore
  );
});

// =====================================
// AI 평가 저장
// =====================================

test('21 - Gemini 평가 정상 저장', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  const response =
    createAIResponse();

  const updated =
    store.saveAIReview(
      record.id,
      response
    );

  assert.equal(
    updated.aiReview.source,
    'gemini'
  );

  assert.equal(
    updated.aiReview.text,
    response.text
  );
});

test('22 - AI 평가 생성 시간 기록', () => {
  const {
    store,
    advance,
    now
  } = createEnvironment();

  const record =
    store.create(createContext());

  advance();

  const updated =
    store.saveAIReview(
      record.id,
      createAIResponse()
    );

  assert.equal(
    updated.aiReview.generatedAt,
    now()
  );

  assert.equal(
    updated.updatedAt,
    now()
  );

  assert.equal(
    updated.createdAt,
    record.createdAt
  );
});

test('23 - 저장된 AI 평가 재실행 후 복원', () => {
  const { store, reopen } =
    createEnvironment();

  const record =
    store.create(createContext());

  const updated =
    store.saveAIReview(
      record.id,
      createAIResponse()
    );

  assert.deepEqual(
    reopen().get(record.id),
    updated
  );
});

test('24 - 기존 AI 평가 덮어쓰기 방지', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  const first =
    store.saveAIReview(
      record.id,
      createAIResponse('첫 번째 평가')
    );

  const second =
    store.saveAIReview(
      record.id,
      createAIResponse('두 번째 평가')
    );

  assert.deepEqual(
    first,
    second
  );

  assert.equal(
    second.aiReview.text,
    '첫 번째 평가'
  );
});

test('25 - 존재하지 않는 평가에 AI 응답 저장 거부', () => {
  const { store } =
    createEnvironment();

  assert.equal(
    store.saveAIReview(
      'missing-review',
      createAIResponse()
    ),

    null
  );
});

test('26 - 실패한 AI 응답 저장 거부', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.equal(
    store.saveAIReview(
      record.id,

      {
        success: false,
        source: 'gemini',
        text: '실패한 응답'
      }
    ),

    null
  );
});

test('27 - 로컬 응답 AI 평가 저장 거부', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.equal(
    store.saveAIReview(
      record.id,

      {
        success: true,
        source: 'local',
        text: '로컬 평가'
      }
    ),

    null
  );
});

test('28 - 빈 AI 평가 응답 저장 거부', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  for (const text of ['', '   ']) {
    assert.equal(
      store.saveAIReview(
        record.id,
        createAIResponse(text)
      ),

      null
    );
  }
});

test('29 - 최대 길이 초과 AI 평가 저장 거부', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.equal(
    store.saveAIReview(
      record.id,

      createAIResponse(
        '가'.repeat(2001)
      )
    ),

    null
  );
});

test('30 - AI 평가 저장 시 자체 점수 변경 방지', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  const updated =
    store.saveAIReview(
      record.id,

      {
        ...createAIResponse(),

        score: 100,
        grade: 'S',
        xp: 999999
      }
    );

  assert.deepEqual(
    updated.context.performance,
    record.context.performance
  );

  assert.equal(
    updated.xp,
    undefined
  );
});

// =====================================
// 목록 및 통계
// =====================================

test('31 - 최신 평가 우선 정렬', () => {
  const { store, advance } =
    createEnvironment();

  const first =
    store.create(createContext());

  advance();

  const second =
    store.create(createContext());

  assert.deepEqual(
    store.list().map(
      record => record.id
    ),

    [
      second.id,
      first.id
    ]
  );
});

test('32 - 업무 ID별 평가 필터링', () => {
  const { store } =
    createEnvironment();

  store.create(
    createContext({
      missionId: 'mission-a'
    })
  );

  store.create(
    createContext({
      missionId: 'mission-b'
    })
  );

  const records = store.list({
    missionId: 'mission-a'
  });

  assert.equal(
    records.length,
    1
  );

  assert.equal(
    records[0].missionId,
    'mission-a'
  );
});

test('33 - 교육용 및 동적 업무 필터링', () => {
  const { store } =
    createEnvironment();

  store.create(
    createContext({
      missionType: 'training'
    })
  );

  store.create(
    createContext({
      missionType: 'dynamic'
    })
  );

  assert.equal(
    store.list({
      missionType: 'training'
    }).length,

    1
  );

  assert.equal(
    store.list({
      missionType: 'dynamic'
    }).length,

    1
  );
});

test('34 - 평가 등급별 필터링', () => {
  const { store } =
    createEnvironment();

  const record =
    store.create(createContext());

  const grade =
    record.context.performance.grade;

  assert.equal(
    store.list({ grade }).length,
    1
  );
});

test('35 - 평가 목록 조회 개수 제한', () => {
  const { store } =
    createEnvironment();

  for (let i = 0; i < 5; i++) {
    store.create(createContext());
  }

  assert.equal(
    store.list({
      limit: 2
    }).length,

    2
  );

  assert.equal(
    store.list({
      limit: 0
    }).length,

    0
  );
});

test('36 - 평균 점수 및 최고 점수 계산', () => {
  const { store } =
    createEnvironment();

  const first =
    store.create(createContext());

  const second =
    store.create(
      createContext({
        withError: true,
        withDiagnosis: false
      })
    );

  const scores = [
    first.context.performance.score,

    second.context.performance.score
  ];

  const stats =
    store.getStatistics();

  assert.equal(
    stats.averageScore,

    Math.round(
      (
        scores[0] +
        scores[1]
      ) / 2 * 10
    ) / 10
  );

  assert.equal(
    stats.highestScore,
    Math.max(...scores)
  );
});

test('37 - 평가 등급 분포 계산', () => {
  const { store } =
    createEnvironment();

  for (let i = 0; i < 3; i++) {
    store.create(createContext());
  }

  const stats =
    store.getStatistics();

  const total = Object.values(
    stats.grades
  ).reduce(
    (sum, count) =>
      sum + count,

    0
  );

  assert.equal(total, 3);
});

test('38 - AI 평가 완료 개수 계산', () => {
  const { store } =
    createEnvironment();

  const first =
    store.create(createContext());

  store.create(createContext());

  store.saveAIReview(
    first.id,
    createAIResponse()
  );

  const stats =
    store.getStatistics();

  assert.equal(stats.total, 2);
  assert.equal(stats.aiReviewed, 1);
  assert.equal(stats.withoutAIReview, 1);
});

test('39 - 불완전한 CLI 기록 개수 계산', () => {
  const { store } =
    createEnvironment();

  store.create(
    createContext({
      historyComplete: false
    })
  );

  assert.equal(
    store.getStatistics()
      .incompleteHistory,

    1
  );
});

// =====================================
// 저장 용량 및 손상 복구
// =====================================

test('40 - 최대 기록 개수 제한', () => {
  const { store, advance } =
    createEnvironment({
      maxRecords: 3
    });

  const first =
    store.create(createContext());

  for (let i = 0; i < 3; i++) {
    advance();

    store.create(createContext());
  }

  assert.equal(
    store.list().length,
    3
  );

  assert.equal(
    store.get(first.id),
    null
  );
});

test('41 - 손상된 JSON 데이터 복구', () => {
  const { storage, reopen } =
    createEnvironment();

  storage.setItem(
    REVIEW_STORAGE_KEY,

    '{invalid-json'
  );

  const restored = reopen();

  assert.equal(
    restored.list().length,
    0
  );

  restored.create(createContext());

  assert.equal(
    restored.list().length,
    1
  );
});

test('42 - 지원하지 않는 저장 버전 무시', () => {
  const { storage, reopen } =
    createEnvironment();

  storage.setItem(
    REVIEW_STORAGE_KEY,

    JSON.stringify({
      version: 999,
      records: []
    })
  );

  assert.equal(
    reopen().list().length,
    0
  );
});

test('43 - 손상된 개별 기록만 제거', () => {
  const {
    store,
    storage,
    reopen
  } = createEnvironment();

  const valid =
    store.create(createContext());

  const data = JSON.parse(
    storage.getItem(
      REVIEW_STORAGE_KEY
    )
  );

  data.records.push({
    id: 'invalid-record',
    context: {}
  });

  storage.setItem(
    REVIEW_STORAGE_KEY,

    JSON.stringify(data)
  );

  const restored = reopen();

  assert.equal(
    restored.list().length,
    1
  );

  assert.equal(
    restored.get(valid.id).id,
    valid.id
  );
});

test('44 - 손상된 AI 평가만 제거', () => {
  const {
    store,
    storage,
    reopen
  } = createEnvironment();

  const record =
    store.create(createContext());

  const data = JSON.parse(
    storage.getItem(
      REVIEW_STORAGE_KEY
    )
  );

  data.records[0].aiReview = {
    source: 'unknown',
    text: '잘못된 평가',
    generatedAt: 1000000
  };

  storage.setItem(
    REVIEW_STORAGE_KEY,

    JSON.stringify(data)
  );

  const restored =
    reopen().get(record.id);

  assert.ok(restored);

  assert.equal(
    restored.aiReview,
    null
  );
});

test('45 - 원본 네트워크 및 CLI 데이터 저장 제외', () => {
  const { store, storage } =
    createEnvironment();

  const context = createContext();

  context.password =
    'PRIVATE_PASSWORD';

  context.network = {
    secret: 'PRIVATE_NETWORK'
  };

  context.commandHistory = [
    'PRIVATE_COMMAND'
  ];

  store.create(context);

  const raw = storage.getItem(
    REVIEW_STORAGE_KEY
  );

  assert.equal(
    raw.includes('PRIVATE_PASSWORD'),
    false
  );

  assert.equal(
    raw.includes('PRIVATE_NETWORK'),
    false
  );

  assert.equal(
    raw.includes('PRIVATE_COMMAND'),
    false
  );
});

// =====================================
// 메모리 저장 및 삭제
// =====================================

test('46 - localStorage 미지원 시 메모리 저장', () => {
  const store =
    createReviewStore({
      storage: null
    });

  const record =
    store.create(createContext());

  assert.ok(
    store.get(record.id)
  );

  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

test('47 - 저장 공간 오류 시 메모리 기록 유지', () => {
  const storage = {
    getItem() {
      return null;
    },

    setItem() {
      throw new Error(
        'Quota exceeded'
      );
    }
  };

  const store =
    createReviewStore({
      storage
    });

  const record =
    store.create(createContext());

  assert.ok(
    store.get(record.id)
  );

  assert.equal(
    store.getStatistics().persistent,
    false
  );
});

test('48 - 특정 평가 기록 삭제', () => {
  const { store, reopen } =
    createEnvironment();

  const record =
    store.create(createContext());

  assert.equal(
    store.remove(record.id),
    true
  );

  assert.equal(
    reopen().get(record.id),
    null
  );
});

test('49 - 전체 평가 기록 초기화', () => {
  const { store, reopen } =
    createEnvironment();

  store.create(createContext());
  store.create(createContext());

  store.clear();

  assert.equal(
    store.list().length,
    0
  );

  assert.equal(
    reopen().list().length,
    0
  );
});

test('50 - 잘못된 저장소 설정 거부', () => {
  for (const maxRecords of [
    0,
    -1,
    501,
    1.5,
    '100'
  ]) {
    assert.throws(
      () => createReviewStore({
        storage: null,
        maxRecords
      }),

      /invalid review storage limit/i
    );
  }

  assert.throws(
    () => createReviewStore({
      storage: null,
      now: 123
    }),

    /invalid review clock/i
  );
});
