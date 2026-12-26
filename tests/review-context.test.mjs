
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
  createPerformanceReview
} from '../src/review-engine.mjs';

import {
  REVIEW_CONTEXT_VERSION,
  MAX_REVIEW_CONTEXT_LENGTH,
  createReviewContext,
  createReviewContextFromResult
} from '../src/review-context.mjs';

// =====================================
// 테스트 환경
// =====================================

function createEnvironment() {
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

    const modeAfter =
      lab.sessions[routerId].mode;

    history.record({
      routerId,
      command,
      modeBefore,
      modeAfter,
      output
    });

    return output;
  }

  function solve() {
    const commands = [
      'en',
      'sh ip int br',
      'sh ip route',
      'conf t',
      'int g0/0',
      'no shut',
      'end',
      'wr'
    ];

    for (const command of commands) {
      run(command);
    }
  }

  function review(options = {}) {
    return createPerformanceReview({
      lab,
      routerId,
      commandHistory: history,
      ...options
    });
  }

  function context(options = {}) {
    return createReviewContext({
      lab,
      routerId,
      commandHistory: history,
      ...options
    });
  }

  return {
    lab,
    routerId,
    history,
    run,
    solve,
    review,
    context
  };
}

function createSolvedReview() {
  const env = createEnvironment();

  env.solve();

  return env.review();
}

// =====================================
// 기본 컨텍스트 생성
// =====================================

test('평가 컨텍스트 버전 확인', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.equal(
    context.version,
    REVIEW_CONTEXT_VERSION
  );
});

test('필수 컨텍스트 구조 생성', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.ok(context.mission);
  assert.ok(context.performance);
  assert.ok(context.evaluation);
  assert.ok(context.statistics);
  assert.ok(context.feedback);

  assert.ok(
    Array.isArray(context.limitations)
  );
});

test('기존 평가 결과에서 컨텍스트 생성', () => {
  const review = createSolvedReview();

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.performance.score,
    review.score
  );
});

test('교육용 업무 유형 확인', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.equal(
    context.mission.type,
    'training'
  );
});

test('동적 업무 유형 확인', () => {
  const review = createSolvedReview();

  review.missionType = 'dynamic';

  review.missionId =
    'dynamic-test-001';

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.mission.type,
    'dynamic'
  );

  assert.equal(
    context.mission.id,
    'dynamic-test-001'
  );
});

test('업무 완료 상태 유지', () => {
  const env = createEnvironment();

  env.solve();

  const context = env.context();

  assert.equal(
    context.evaluation.missionSolved,
    true
  );

  assert.equal(
    context.evaluation.connected,
    true
  );
});

test('업무 미완료 상태 유지', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.equal(
    context.evaluation.missionSolved,
    false
  );
});

// =====================================
// 점수 및 등급 검증
// =====================================

test('평가 점수 합계 유지', () => {
  const review = createSolvedReview();

  const context =
    createReviewContextFromResult(
      review
    );

  const total =
    context.performance.scores.reduce(
      (sum, item) => sum + item.score,
      0
    );

  assert.equal(
    total,
    context.performance.score
  );
});

test('최대 평가 점수 100점 유지', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.equal(
    context.performance.maxScore,
    100
  );
});

test('평가 항목 다섯 개 유지', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.equal(
    context.performance.scores.length,
    5
  );
});

test('조작된 등급은 자체 점수로 재계산', () => {
  const review = createSolvedReview();

  const originalGrade = review.grade;

  review.grade = 'INVALID';

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.performance.grade,
    originalGrade
  );
});

test('조작된 최대 배점 제거', () => {
  const review = createSolvedReview();

  review.scores[0].maxScore = 999;

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.performance.scores[0].maxScore,
    40
  );
});

test('총점 불일치 거부', () => {
  const review = createSolvedReview();

  review.score += 1;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /total score mismatch/i
  );
});

test('음수 평가 점수 거부', () => {
  const review = createSolvedReview();

  review.scores[0].score = -1;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid score/i
  );
});

test('최대 배점을 초과한 점수 거부', () => {
  const review = createSolvedReview();

  review.scores[0].score = 41;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid score/i
  );
});

test('중복 평가 항목 거부', () => {
  const review = createSolvedReview();

  review.scores[1] = {
    ...review.scores[0]
  };

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /missing or duplicate/i
  );
});

test('누락된 평가 항목 거부', () => {
  const review = createSolvedReview();

  review.scores.pop();

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid review score count/i
  );
});

// =====================================
// 입력 데이터 검증
// =====================================

test('잘못된 평가 객체 거부', () => {
  assert.throws(
    () =>
      createReviewContextFromResult(null)
  );

  assert.throws(
    () =>
      createReviewContextFromResult([])
  );
});

test('잘못된 업무 ID 거부', () => {
  const review = createSolvedReview();

  review.missionId = 'invalid mission!';

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid review mission id/i
  );
});

test('지원하지 않는 업무 유형 거부', () => {
  const review = createSolvedReview();

  review.missionType = 'unknown';

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid review mission type/i
  );
});

test('잘못된 난이도 안전 처리', () => {
  const review = createSolvedReview();

  review.difficulty = 999;

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.mission.difficulty,
    null
  );
});

test('업무 완료 상태 불일치 거부', () => {
  const review = createSolvedReview();

  review.completed = false;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /completion mismatch/i
  );
});

test('필수 조건 미충족 완료 상태 거부', () => {
  const review = createSolvedReview();

  review.evaluation.connected = false;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /inconsistent mission completion/i
  );
});

test('잘못된 평가 상태 자료형 거부', () => {
  const review = createSolvedReview();

  review.evaluation.connected = 'true';

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid evaluation field/i
  );
});

test('통계 객체 누락 거부', () => {
  const review = createSolvedReview();

  delete review.statistics;

  assert.throws(
    () =>
      createReviewContextFromResult(
        review
      ),

    /invalid review statistics/i
  );
});

// =====================================
// 통계 필터링
// =====================================

test('기본 힌트와 AI 힌트 통계 유지', () => {
  const env = createEnvironment();

  const context = env.context({
    basicHintsUsed: 2,
    aiHintsUsed: 3
  });

  assert.equal(
    context.statistics.basicHintsUsed,
    2
  );

  assert.equal(
    context.statistics.aiHintsUsed,
    3
  );
});

test('음수 및 잘못된 통계 안전 처리', () => {
  const review = createSolvedReview();

  review.statistics.errors = -10;

  review.statistics.aiHintsUsed = '10';

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.statistics.errors,
    0
  );

  assert.equal(
    context.statistics.aiHintsUsed,
    0
  );
});

test('지나치게 큰 통계 수치 제한', () => {
  const review = createSolvedReview();

  review.statistics.totalCommands =
    999999999;

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.statistics.totalCommands,
    1000000
  );
});

test('CLI 정확도 범위 제한', () => {
  const review = createSolvedReview();

  review.statistics.accuracyPercent =
    999;

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.statistics.accuracyPercent,
    100
  );
});

test('지원하지 않는 진단 유형 제거', () => {
  const review = createSolvedReview();

  review.statistics.diagnosticCategories = [
    'interfaces',
    'routing',
    'interfaces',
    'invalid-category'
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.deepEqual(
    context.statistics.diagnosticCategories,
    [
      'interfaces',
      'routing'
    ]
  );
});

test('라우터 ID 대신 장비 개수만 전달', () => {
  const review = createSolvedReview();

  review.statistics.changedRouters = [
    'R1',
    'R2',
    'R2'
  ];

  review.statistics.savedRouters = [
    'R1'
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.statistics.changedRouterCount,
    2
  );

  assert.equal(
    context.statistics.savedRouterCount,
    1
  );

  assert.equal(
    'changedRouters' in context.statistics,
    false
  );

  assert.equal(
    'savedRouters' in context.statistics,
    false
  );
});

// =====================================
// 개인정보 및 불필요한 데이터 제거
// =====================================

test('원본 네트워크 데이터 제외', () => {
  const review = createSolvedReview();

  review.network = {
    routers: [
      {
        password: 'PRIVATE_SECRET'
      }
    ]
  };

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    'network' in context,
    false
  );

  assert.equal(
    JSON.stringify(context).includes(
      'PRIVATE_SECRET'
    ),
    false
  );
});

test('원본 CLI 실행 기록 제외', () => {
  const review = createSolvedReview();

  review.statistics.recentCommands = [
    {
      command: 'PRIVATE_COMMAND'
    }
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    'recentCommands' in context.statistics,
    false
  );

  assert.equal(
    JSON.stringify(context).includes(
      'PRIVATE_COMMAND'
    ),
    false
  );
});

test('허용되지 않은 추천 명령어 제거', () => {
  const review = createSolvedReview();

  review.recommendedCommands = [
    'show ip route',
    'enable secret PRIVATE_SECRET',
    'show ip route',
    'show interfaces'
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.deepEqual(
    context.feedback.recommendedCommands,
    [
      'show ip route',
      'show interfaces'
    ]
  );
});

test('추천 명령어 최대 여섯 개 제한', () => {
  const review = createSolvedReview();

  review.recommendedCommands = [
    'show ip interface brief',
    'show interfaces',
    'show running-config',
    'show startup-config',
    'show ip route',
    'ping <destination-ip>',
    'copy running-config startup-config',
    '?'
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.feedback.recommendedCommands.length,
    6
  );
});

test('피드백 문장 최대 길이 제한', () => {
  const review = createSolvedReview();

  review.strengths = [
    'A'.repeat(1000)
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.feedback.strengths[0].length,
    200
  );
});

test('피드백 항목 최대 열 개 제한', () => {
  const review = createSolvedReview();

  review.improvements = Array.from(
    { length: 30 },

    (_, index) => `개선 사항 ${index}`
  );

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.feedback.improvements.length,
    10
  );
});

test('피드백 제어 문자 제거', () => {
  const review = createSolvedReview();

  review.strengths = [
    '정상\u0000업무\n처리'
  ];

  const context =
    createReviewContextFromResult(
      review
    );

  assert.equal(
    context.feedback.strengths[0],
    '정상 업무 처리'
  );
});

// =====================================
// 기록 누락 및 분석 제한 사항
// =====================================

test('불완전한 CLI 기록 제한 표시', () => {
  const env = createEnvironment();

  const context = env.context({
    historyComplete: false
  });

  assert.ok(
    context.limitations.includes(
      'incomplete-command-history'
    )
  );
});

test('CLI 기록 부족 제한 표시', () => {
  const env = createEnvironment();

  const context = env.context();

  assert.ok(
    context.limitations.includes(
      'insufficient-command-history'
    )
  );
});

test('알 수 없는 명령어 결과 제한 표시', () => {
  const review = createSolvedReview();

  review.statistics.unknownResults = 1;

  const context =
    createReviewContextFromResult(
      review
    );

  assert.ok(
    context.limitations.includes(
      'unknown-command-results'
    )
  );
});

test('정상 업무 기록은 제한 사항 없음', () => {
  const env = createEnvironment();

  env.solve();

  const context = env.context();

  assert.deepEqual(
    context.limitations,
    []
  );
});

// =====================================
// 컨텍스트 무결성
// =====================================

test('컨텍스트 최대 크기 제한 확인', () => {
  const env = createEnvironment();

  env.solve();

  const context = env.context();

  assert.ok(
    JSON.stringify(context).length <=
      MAX_REVIEW_CONTEXT_LENGTH
  );
});

test('컨텍스트 JSON 변환 가능', () => {
  const env = createEnvironment();

  const context = env.context();

  const restored = JSON.parse(
    JSON.stringify(context)
  );

  assert.deepEqual(
    restored,
    context
  );
});

test('원본 평가 결과 변경 방지', () => {
  const review = createSolvedReview();

  const before =
    JSON.stringify(review);

  createReviewContextFromResult(
    review
  );

  assert.equal(
    JSON.stringify(review),
    before
  );
});

test('동일한 평가 결과는 동일한 컨텍스트 반환', () => {
  const review = createSolvedReview();

  assert.deepEqual(
    createReviewContextFromResult(
      review
    ),

    createReviewContextFromResult(
      review
    )
  );
});
