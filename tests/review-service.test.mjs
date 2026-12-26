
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
  createReviewStore
} from '../src/review-store.mjs';

import {
  REVIEW_SERVICE_VERSION,
  createReviewService
} from '../src/review-service.mjs';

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
    }
  };
}

function createMission({
  completed = true,
  withError = false
} = {}) {
  const lab = makeLab('link');

  const routerId = 'R1';

  const commandHistory =
    createCommandHistory();

  function run(command) {
    const modeBefore =
      lab.sessions[routerId].mode;

    const output = execute(
      lab,
      routerId,
      command
    );

    commandHistory.record({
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
    run('sh ip int br');
    run('sh ip route');

    if (withError) {
      run('invalid-command');
    }

    run('conf t');
    run('int g0/0');
    run('no shut');
    run('end');
    run('wr');
  }

  return {
    lab,
    routerId,
    commandHistory
  };
}

function createAIResponse(
  text = '업무를 성공적으로 해결했습니다.'
) {
  return {
    success: true,

    source: 'gemini',

    text,

    status: 200
  };
}

function createDeferred() {
  let resolve;
  let reject;

  const promise = new Promise(
    (res, rej) => {
      resolve = res;
      reject = rej;
    }
  );

  return {
    promise,
    resolve,
    reject
  };
}

function createEnvironment({
  requestAI
} = {}) {
  const storage =
    createMemoryStorage();

  let timestamp = 1000000;

  let calls = 0;

  const receivedContexts = [];

  const now = () => timestamp;

  const store =
    createReviewStore({
      storage,
      now
    });

  async function requester(context) {
    calls++;

    receivedContexts.push(
      JSON.parse(
        JSON.stringify(context)
      )
    );

    if (requestAI) {
      return requestAI(context);
    }

    return createAIResponse();
  }

  const service =
    createReviewService({
      store,

      requestAI: requester
    });

  function advance(ms = 1000) {
    timestamp += ms;
  }

  function reopen() {
    return createReviewService({
      store: createReviewStore({
        storage,
        now
      }),

      requestAI: requester
    });
  }

  function prepare(options = {}) {
    return service.prepareReview({
      ...createMission(),

      ...options
    });
  }

  return {
    storage,
    store,
    service,
    prepare,
    advance,
    reopen,
    receivedContexts,

    getCalls() {
      return calls;
    }
  };
}

// =====================================
// 서비스 초기화
// =====================================

test('01 - 평가 서비스 버전 확인', () => {
  assert.equal(
    REVIEW_SERVICE_VERSION,
    1
  );
});

test('02 - 잘못된 저장소 거부', () => {
  assert.throws(
    () => createReviewService({
      store: {}
    }),

    /invalid review store/i
  );
});

test('03 - 잘못된 AI 요청 함수 거부', () => {
  assert.throws(
    () => createReviewService({
      store: createReviewStore({
        storage: null
      }),

      requestAI: null
    }),

    /invalid ai review requester/i
  );
});

test('04 - 초기 요청 상태 확인', () => {
  const { service } =
    createEnvironment();

  assert.equal(
    service.getPendingCount(),
    0
  );

  assert.equal(
    service.getRequestStatus(
      'missing-review'
    ),

    'not-found'
  );
});

// =====================================
// 자체 평가 생성
// =====================================

test('05 - 완료된 업무 평가 생성', () => {
  const { prepare } =
    createEnvironment();

  const result = prepare();

  assert.equal(
    result.success,
    true
  );

  assert.ok(result.record);

  assert.equal(
    result.record.context
      .evaluation.missionSolved,

    true
  );
});

test('06 - 자체 평가 생성 시 AI 미호출', () => {
  const {
    prepare,
    getCalls
  } = createEnvironment();

  prepare();

  assert.equal(
    getCalls(),
    0
  );
});

test('07 - 미완료 업무 평가 생성 거부', () => {
  const {
    service,
    getCalls
  } = createEnvironment();

  const result =
    service.prepareReview(
      createMission({
        completed: false
      })
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'mission-incomplete'
  );

  assert.equal(
    service.getStatistics().total,
    0
  );

  assert.equal(
    getCalls(),
    0
  );
});

test('08 - 잘못된 업무 데이터 처리', () => {
  const { service } =
    createEnvironment();

  const result =
    service.prepareReview({
      lab: null
    });

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-creation-failed'
  );
});

test('09 - 지정된 평가 ID 사용', () => {
  const { prepare } =
    createEnvironment();

  const result = prepare({
    reviewId: 'review-fixed'
  });

  assert.equal(
    result.record.id,
    'review-fixed'
  );
});

test('10 - 동일 평가 ID 중복 생성 방지', () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const first = prepare({
    reviewId: 'review-fixed'
  });

  const second = prepare({
    reviewId: 'review-fixed'
  });

  assert.deepEqual(
    first.record,
    second.record
  );

  assert.equal(
    service.getStatistics().total,
    1
  );
});

test('11 - 다른 평가 데이터의 동일 ID 사용 거부', () => {
  const {
    service,
    prepare
  } = createEnvironment();

  prepare({
    reviewId: 'review-fixed'
  });

  const result =
    service.prepareReview({
      ...createMission({
        withError: true
      }),

      reviewId: 'review-fixed'
    });

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-creation-failed'
  );
});

test('12 - 힌트 사용 통계 전달', () => {
  const { prepare } =
    createEnvironment();

  const result = prepare({
    basicHintsUsed: 2,

    aiHintsUsed: 1
  });

  const statistics =
    result.record.context.statistics;

  assert.equal(
    statistics.basicHintsUsed,
    2
  );

  assert.equal(
    statistics.aiHintsUsed,
    1
  );
});

// =====================================
// AI 평가 요청
// =====================================

test('13 - 최초 Gemini 평가 요청 성공', async () => {
  const {
    service,
    prepare,
    getCalls
  } = createEnvironment();

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.source,
    'gemini'
  );

  assert.equal(
    getCalls(),
    1
  );
});

test('14 - Gemini 평가 결과 저장 확인', async () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  const stored =
    service.getReview(record.id);

  assert.equal(
    stored.aiReview.text,
    result.text
  );

  assert.equal(
    stored.aiReview.source,
    'gemini'
  );
});

test('15 - AI 요청에 평가 컨텍스트 전달', async () => {
  const {
    service,
    prepare,
    receivedContexts
  } = createEnvironment();

  const { record } = prepare();

  await service.requestReview(
    record.id
  );

  assert.deepEqual(
    receivedContexts[0],
    record.context
  );
});

test('16 - 존재하지 않는 평가 요청 차단', async () => {
  const {
    service,
    getCalls
  } = createEnvironment();

  const result =
    await service.requestReview(
      'missing-review'
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-not-found'
  );

  assert.equal(
    getCalls(),
    0
  );
});

test('17 - AI 평가 후 자체 점수 유지', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      ...createAIResponse(),

      score: 100,
      grade: 'S',
      xp: 999999
    })
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.deepEqual(
    result.record.context.performance,
    record.context.performance
  );

  assert.equal(
    result.record.xp,
    undefined
  );
});

// =====================================
// 중복 요청 방지
// =====================================

test('18 - 동일 평가의 동시 요청 공유', async () => {
  const deferred =
    createDeferred();

  const {
    service,
    prepare,
    getCalls
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const first =
    service.requestReview(record.id);

  const second =
    service.requestReview(record.id);

  assert.strictEqual(
    first,
    second
  );

  await Promise.resolve();

  assert.equal(
    getCalls(),
    1
  );

  deferred.resolve(
    createAIResponse()
  );

  const results =
    await Promise.all([
      first,
      second
    ]);

  assert.deepEqual(
    results[0],
    results[1]
  );
});

test('19 - 연속 10회 요청 시 API 1회 호출', async () => {
  const deferred =
    createDeferred();

  const {
    service,
    prepare,
    getCalls
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const requests = Array.from(
    { length: 10 },

    () => service.requestReview(
      record.id
    )
  );

  await Promise.resolve();

  assert.equal(
    getCalls(),
    1
  );

  deferred.resolve(
    createAIResponse()
  );

  const results =
    await Promise.all(requests);

  assert.ok(
    results.every(
      result =>
        result.success === true
    )
  );

  assert.equal(
    getCalls(),
    1
  );
});

test('20 - 서로 다른 평가 요청 독립 처리', async () => {
  const {
    service,
    prepare,
    getCalls
  } = createEnvironment();

  const first =
    prepare().record;

  const second =
    prepare().record;

  const results =
    await Promise.all([
      service.requestReview(first.id),

      service.requestReview(second.id)
    ]);

  assert.equal(
    getCalls(),
    2
  );

  assert.ok(
    results.every(
      result => result.success
    )
  );
});

test('21 - 저장된 AI 평가 재사용', async () => {
  const {
    service,
    prepare,
    getCalls
  } = createEnvironment();

  const { record } = prepare();

  const first =
    await service.requestReview(
      record.id
    );

  const second =
    await service.requestReview(
      record.id
    );

  assert.equal(
    first.source,
    'gemini'
  );

  assert.equal(
    second.source,
    'stored'
  );

  assert.equal(
    first.text,
    second.text
  );

  assert.equal(
    getCalls(),
    1
  );
});

test('22 - 서비스 재생성 후 AI 평가 재사용', async () => {
  const {
    service,
    prepare,
    reopen,
    getCalls
  } = createEnvironment();

  const { record } = prepare();

  await service.requestReview(
    record.id
  );

  const restored = reopen();

  const result =
    await restored.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.source,
    'stored'
  );

  assert.equal(
    getCalls(),
    1
  );
});

// =====================================
// 요청 상태 관리
// =====================================

test('23 - 평가 생성 직후 idle 상태', () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const { record } = prepare();

  assert.equal(
    service.getRequestStatus(record.id),

    'idle'
  );
});

test('24 - 요청 진행 중 loading 상태', async () => {
  const deferred =
    createDeferred();

  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const pending =
    service.requestReview(record.id);

  assert.equal(
    service.isPending(record.id),
    true
  );

  assert.equal(
    service.getRequestStatus(record.id),

    'loading'
  );

  assert.equal(
    service.getPendingCount(),
    1
  );

  deferred.resolve(
    createAIResponse()
  );

  await pending;
});

test('25 - 평가 완료 후 completed 상태', async () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const { record } = prepare();

  await service.requestReview(
    record.id
  );

  assert.equal(
    service.getRequestStatus(record.id),

    'completed'
  );

  assert.equal(
    service.isPending(record.id),
    false
  );

  assert.equal(
    service.getPendingCount(),
    0
  );
});

test('26 - 진행 중인 요청 통계 확인', async () => {
  const deferred =
    createDeferred();

  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const pending =
    service.requestReview(record.id);

  assert.equal(
    service.getStatistics()
      .pendingRequests,

    1
  );

  deferred.resolve(
    createAIResponse()
  );

  await pending;

  assert.equal(
    service.getStatistics()
      .pendingRequests,

    0
  );
});

// =====================================
// AI 요청 실패 및 재시도
// =====================================

test('27 - AI 요청 실패 처리', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: false,

      error: 'AI 서버 오류',

      status: 500
    })
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.error,
    'AI 서버 오류'
  );

  assert.equal(
    result.status,
    500
  );
});

test('28 - AI 실패 후 자체 평가 유지', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: false
    })
  });

  const { record } = prepare();

  await service.requestReview(
    record.id
  );

  assert.deepEqual(
    service.getReview(record.id),
    record
  );
});

test('29 - 요청 실패 후 pending 상태 해제', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: false
    })
  });

  const { record } = prepare();

  await service.requestReview(
    record.id
  );

  assert.equal(
    service.getPendingCount(),
    0
  );

  assert.equal(
    service.getRequestStatus(record.id),

    'idle'
  );
});

test('30 - 실패한 AI 요청 재시도 성공', async () => {
  let attempts = 0;

  const {
    service,
    prepare,
    getCalls
  } = createEnvironment({
    requestAI: async () => {
      attempts++;

      if (attempts === 1) {
        return {
          success: false,

          error: '일시적 서버 오류'
        };
      }

      return createAIResponse();
    }
  });

  const { record } = prepare();

  const first =
    await service.requestReview(
      record.id
    );

  const second =
    await service.requestReview(
      record.id
    );

  assert.equal(
    first.success,
    false
  );

  assert.equal(
    second.success,
    true
  );

  assert.equal(
    getCalls(),
    2
  );
});

test('31 - API 사용량 제한 정보 전달', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: false,

      error: '요청 한도 초과',

      reason: 'gemini-rate-limit',

      status: 429,

      retryAfter: '60'
    })
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.status,
    429
  );

  assert.equal(
    result.reason,
    'gemini-rate-limit'
  );

  assert.equal(
    result.retryAfter,
    '60'
  );
});

test('32 - API 시간 초과 정보 전달', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: false,

      error: 'AI 분석 시간 초과',

      reason: 'timeout',

      status: 504
    })
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'timeout'
  );

  assert.equal(
    result.status,
    504
  );
});

test('33 - AI 요청 함수 예외 처리', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => {
      throw new Error(
        'Network failure'
      );
    }
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-request-error'
  );

  assert.equal(
    service.getPendingCount(),
    0
  );
});

test('34 - 잘못된 AI 응답 출처 거부', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () => ({
      success: true,

      source: 'local',

      text: '로컬 평가'
    })
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'invalid-ai-source'
  );
});

test('35 - 빈 AI 평가 응답 저장 거부', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () =>
      createAIResponse('   ')
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-save-failed'
  );
});

test('36 - 최대 길이 초과 AI 응답 거부', async () => {
  const {
    service,
    prepare
  } = createEnvironment({
    requestAI: async () =>
      createAIResponse(
        '가'.repeat(2001)
      )
  });

  const { record } = prepare();

  const result =
    await service.requestReview(
      record.id
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-save-failed'
  );
});

// =====================================
// 요청 중 기록 변경 대응
// =====================================

test('37 - 요청 중 평가 기록 삭제 대응', async () => {
  const deferred =
    createDeferred();

  const {
    store,
    service,
    prepare
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const pending =
    service.requestReview(record.id);

  await Promise.resolve();

  store.remove(record.id);

  deferred.resolve(
    createAIResponse()
  );

  const result = await pending;

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-not-found'
  );

  assert.equal(
    store.get(record.id),
    null
  );
});

test('38 - 요청 중 동일 ID의 평가 교체 대응', async () => {
  const deferred =
    createDeferred();

  const {
    store,
    service,
    prepare,
    advance
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare({
    reviewId: 'review-fixed'
  });

  const pending =
    service.requestReview(record.id);

  await Promise.resolve();

  store.remove(record.id);

  advance();

  service.prepareReview({
    ...createMission({
      withError: true
    }),

    reviewId: record.id
  });

  deferred.resolve(
    createAIResponse()
  );

  const result = await pending;

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.reason,
    'review-changed'
  );

  assert.equal(
    store.get(record.id).aiReview,
    null
  );
});

test('39 - 요청 중 다른 곳에서 저장한 평가 유지', async () => {
  const deferred =
    createDeferred();

  const {
    store,
    service,
    prepare
  } = createEnvironment({
    requestAI: () =>
      deferred.promise
  });

  const { record } = prepare();

  const pending =
    service.requestReview(record.id);

  await Promise.resolve();

  store.saveAIReview(
    record.id,

    createAIResponse(
      '먼저 저장된 평가'
    )
  );

  deferred.resolve(
    createAIResponse(
      '나중에 도착한 평가'
    )
  );

  const result = await pending;

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.source,
    'stored'
  );

  assert.equal(
    result.text,
    '먼저 저장된 평가'
  );
});

// =====================================
// 평가 조회 및 통계
// =====================================

test('40 - 개별 평가 조회', () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const { record } = prepare();

  assert.deepEqual(
    service.getReview(record.id),

    record
  );
});

test('41 - 업무별 최신 평가 조회', () => {
  const {
    service,
    prepare,
    advance
  } = createEnvironment();

  prepare();

  advance();

  const latest =
    prepare().record;

  assert.equal(
    service.getLatestReview(
      latest.missionId
    ).id,

    latest.id
  );
});

test('42 - 평가 목록 조회', () => {
  const {
    service,
    prepare
  } = createEnvironment();

  prepare();
  prepare();
  prepare();

  assert.equal(
    service.listReviews().length,
    3
  );

  assert.equal(
    service.listReviews({
      limit: 1
    }).length,

    1
  );
});

test('43 - AI 평가 완료 통계 확인', async () => {
  const {
    service,
    prepare
  } = createEnvironment();

  const first =
    prepare().record;

  prepare();

  await service.requestReview(
    first.id
  );

  const stats =
    service.getStatistics();

  assert.equal(stats.total, 2);
  assert.equal(stats.aiReviewed, 1);
  assert.equal(stats.withoutAIReview, 1);
  assert.equal(stats.pendingRequests, 0);
});

test('44 - 불완전한 CLI 기록 상태 유지', () => {
  const { prepare } =
    createEnvironment();

  const result = prepare({
    historyComplete: false
  });

  assert.equal(
    result.record.context
      .statistics.historyComplete,

    false
  );
});

test('45 - 평가 저장부터 복원까지 전체 흐름', async () => {
  const {
    service,
    prepare,
    reopen,
    getCalls
  } = createEnvironment();

  const prepared = prepare({
    reviewId: 'review-final'
  });

  assert.equal(
    prepared.success,
    true
  );

  assert.equal(
    getCalls(),
    0
  );

  const generated =
    await service.requestReview(
      prepared.record.id
    );

  assert.equal(
    generated.success,
    true
  );

  const restored = reopen();

  const reused =
    await restored.requestReview(
      prepared.record.id
    );

  assert.equal(
    reused.source,
    'stored'
  );

  assert.equal(
    reused.text,
    generated.text
  );

  assert.deepEqual(
    reused.record.context.performance,

    prepared.record.context.performance
  );

  assert.equal(
    getCalls(),
    1
  );

  assert.equal(
    restored.getStatistics().total,
    1
  );

  assert.equal(
    restored.getStatistics().aiReviewed,
    1
  );
});
