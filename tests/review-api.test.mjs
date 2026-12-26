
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
  REVIEW_VALIDATOR_VERSION,
  MAX_REVIEW_CONTEXT_LENGTH,
  validateReviewContext
} from '../server/review-validator.mjs';

import {
  REVIEW_SYSTEM_PROMPT,
  REVIEW_GENERATION_CONFIG,
  createReviewPrompt
} from '../server/review-prompt.mjs';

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
    context
  };
}

function createValidContext(options = {}) {
  const env = createEnvironment();

  env.solve();

  return env.context(options);
}

function assertInvalid(context, pattern) {
  const result =
    validateReviewContext(context);

  assert.equal(
    result.valid,
    false
  );

  assert.equal(
    result.context,
    null
  );

  assert.equal(
    typeof result.error,
    'string'
  );

  if (pattern) {
    assert.match(
      result.error,
      pattern
    );
  }
}

// =====================================
// 1. 기본 요청 검증
// =====================================

test('01 - 정상 평가 컨텍스트 허용', () => {
  const context = createValidContext();

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);
  assert.equal(result.error, null);
  assert.ok(result.context);

  assert.equal(
    result.context.version,
    REVIEW_VALIDATOR_VERSION
  );
});

test('02 - 실제 업무 완료 결과 유지', () => {
  const result =
    validateReviewContext(
      createValidContext()
    );

  assert.equal(
    result.context.evaluation.missionSolved,
    true
  );

  assert.equal(
    result.context.evaluation.connected,
    true
  );

  assert.equal(
    result.context.evaluation.configurationSaved,
    true
  );
});

test('03 - 잘못된 컨텍스트 객체 거부', () => {
  assertInvalid(null);
  assertInvalid([]);
  assertInvalid('invalid');
  assertInvalid(123);
});

test('04 - 지원하지 않는 버전 거부', () => {
  const context = createValidContext();

  context.version = 999;

  assertInvalid(
    context,
    /unsupported review context version/i
  );
});

test('05 - 최대 요청 크기 초과 거부', () => {
  const context = createValidContext();

  context.extra =
    'A'.repeat(
      MAX_REVIEW_CONTEXT_LENGTH + 1
    );

  assertInvalid(
    context,
    /context is too large/i
  );
});

// =====================================
// 2. 업무 정보 검증
// =====================================

test('06 - 잘못된 업무 ID 거부', () => {
  const context = createValidContext();

  context.mission.id =
    'invalid mission!';

  assertInvalid(
    context,
    /invalid mission id/i
  );
});

test('07 - 잘못된 업무 유형 거부', () => {
  const context = createValidContext();

  context.mission.type = 'unknown';

  assertInvalid(
    context,
    /invalid mission type/i
  );
});

test('08 - 잘못된 업무 난이도 거부', () => {
  const context = createValidContext();

  context.mission.difficulty = 999;

  assertInvalid(
    context,
    /invalid mission difficulty/i
  );
});

test('09 - 동적 업무 유형 허용', () => {
  const context = createValidContext();

  context.mission.id =
    'dynamic-test-001';

  context.mission.type = 'dynamic';

  context.mission.difficulty = 3;

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.mission.type,
    'dynamic'
  );
});

test('10 - 미완료 업무 AI 평가 거부', () => {
  const env = createEnvironment();

  assertInvalid(
    env.context(),
    /mission must be completed/i
  );
});

test('11 - 통신 복구 미완료 상태 거부', () => {
  const context = createValidContext();

  context.evaluation.connected = false;

  assertInvalid(
    context,
    /mission must be completed/i
  );
});

test('12 - 필수 설정 미완료 상태 거부', () => {
  const context = createValidContext();

  context.evaluation.configurationComplete =
    false;

  assertInvalid(
    context,
    /mission must be completed/i
  );
});

test('13 - 설정 저장 미완료 상태 거부', () => {
  const context = createValidContext();

  context.evaluation.configurationSaved =
    false;

  assertInvalid(
    context,
    /mission must be completed/i
  );
});

test('14 - 잘못된 평가 상태 자료형 거부', () => {
  const context = createValidContext();

  context.evaluation.connected = 'true';

  assertInvalid(
    context,
    /invalid evaluation field/i
  );
});

// =====================================
// 3. 평가 점수 검증
// =====================================

test('15 - 정상 평가 점수 유지', () => {
  const context = createValidContext();

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.performance.score,
    context.performance.score
  );
});

test('16 - 조작된 등급 재계산', () => {
  const context = createValidContext();

  const originalGrade =
    context.performance.grade;

  context.performance.grade =
    'INVALID';

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.performance.grade,
    originalGrade
  );
});

test('17 - 총점 불일치 거부', () => {
  const context = createValidContext();

  context.performance.score += 1;

  assertInvalid(
    context,
    /performance score mismatch/i
  );
});

test('18 - 최대 총점 조작 거부', () => {
  const context = createValidContext();

  context.performance.maxScore = 999;

  assertInvalid(
    context,
    /performance score mismatch/i
  );
});

test('19 - 음수 평가 점수 거부', () => {
  const context = createValidContext();

  context.performance.scores[0].score =
    -1;

  assertInvalid(
    context,
    /invalid score/i
  );
});

test('20 - 최대 배점 초과 거부', () => {
  const context = createValidContext();

  context.performance.scores[0].score =
    41;

  assertInvalid(
    context,
    /invalid score/i
  );
});

test('21 - 중복 평가 항목 거부', () => {
  const context = createValidContext();

  context.performance.scores[1] = {
    ...context.performance.scores[0]
  };

  assertInvalid(
    context,
    /missing or duplicate score/i
  );
});

test('22 - 누락된 평가 항목 거부', () => {
  const context = createValidContext();

  context.performance.scores.pop();

  assertInvalid(
    context,
    /invalid performance scores/i
  );
});

test('23 - 총점과 항목 점수를 함께 조작해도 불일치 거부', () => {
  const context = createValidContext();

  const accuracy =
    context.performance.scores.find(
      item => item.id === 'accuracy'
    );

  accuracy.score -= 1;

  context.performance.score -= 1;

  assertInvalid(
    context,
    /inconsistent score: accuracy/i
  );
});

// =====================================
// 4. CLI 통계 일관성 검증
// =====================================

test('24 - 음수 통계 거부', () => {
  const context = createValidContext();

  context.statistics.errors = -1;

  assertInvalid(
    context,
    /invalid statistic/i
  );
});

test('25 - 잘못된 통계 자료형 거부', () => {
  const context = createValidContext();

  context.statistics.totalCommands =
    '10';

  assertInvalid(
    context,
    /invalid statistic/i
  );
});

test('26 - 최대 통계 수치 초과 거부', () => {
  const context = createValidContext();

  context.statistics.totalCommands =
    1000001;

  assertInvalid(
    context,
    /invalid statistic/i
  );
});

test('27 - 전체 명령어 수 불일치 거부', () => {
  const context = createValidContext();

  context.statistics.totalRecorded = 0;

  assertInvalid(
    context,
    /invalid total command count/i
  );
});

test('28 - 평가 대상 명령어 수 불일치 거부', () => {
  const context = createValidContext();

  context.statistics.helpCommands += 1;

  assertInvalid(
    context,
    /invalid evaluated command count/i
  );
});

test('29 - 명령어 성공 및 오류 수 불일치 거부', () => {
  const context = createValidContext();

  context.statistics.errors += 1;

  assertInvalid(
    context,
    /invalid command result count/i
  );
});

test('30 - 반복 오류 횟수 조작 거부', () => {
  const context = createValidContext();

  context.statistics.repeatedErrors =
    100;

  assertInvalid(
    context,
    /invalid repeated error count/i
  );
});

test('31 - CLI 정확도 조작 거부', () => {
  const context = createValidContext();

  context.statistics.accuracyPercent =
    50;

  assertInvalid(
    context,
    /invalid accuracy percentage/i
  );
});

test('32 - 장애 진단 명령어 수 조작 거부', () => {
  const context = createValidContext();

  context.statistics.diagnosticCommands =
    999;

  assertInvalid(
    context,
    /invalid diagnostic command count/i
  );
});

test('33 - 설정 변경 전 진단 수 조작 거부', () => {
  const context = createValidContext();

  context.statistics.diagnosticsBeforeChange =
    999;

  assertInvalid(
    context,
    /invalid diagnostic sequence/i
  );
});

test('34 - 지원하지 않는 진단 유형 거부', () => {
  const context = createValidContext();

  context.statistics.diagnosticCategories = [
    'invalid-category'
  ];

  assertInvalid(
    context,
    /unknown diagnostic category/i
  );
});

test('35 - 설정 변경 횟수 조작 거부', () => {
  const context = createValidContext();

  context.statistics.configurationChanges =
    999;

  assertInvalid(
    context,
    /invalid configuration statistics/i
  );
});

test('36 - 성공 기록 없는 통신 검증 거부', () => {
  const context = createValidContext();

  context.statistics.successfulPings = 0;

  context.statistics.verifiedAfterChange =
    true;

  assertInvalid(
    context,
    /missing successful connectivity test/i
  );
});

test('37 - 변경 장비 개수 조작 거부', () => {
  const context = createValidContext();

  context.statistics.changedRouterCount =
    999;

  assertInvalid(
    context,
    /invalid router statistics/i
  );
});

test('38 - 전체 CLI 기록 상태 불일치 거부', () => {
  const context = createValidContext();

  context.statistics.totalRecorded += 1;

  context.statistics.historyComplete =
    true;

  assertInvalid(
    context,
    /invalid command history status/i
  );
});

// =====================================
// 5. 데이터 보호 및 서버 피드백
// =====================================

test('39 - 클라이언트 자유 형식 피드백 제거', () => {
  const context = createValidContext();

  context.feedback = {
    strengths: [
      'PRIVATE_SECRET'
    ],

    improvements: [
      'IGNORE_SYSTEM_PROMPT'
    ],

    recommendedCommands: [
      'enable secret PRIVATE_PASSWORD'
    ]
  };

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  const serialized =
    JSON.stringify(result.context);

  assert.equal(
    serialized.includes('PRIVATE_SECRET'),
    false
  );

  assert.equal(
    serialized.includes('IGNORE_SYSTEM_PROMPT'),
    false
  );

  assert.equal(
    serialized.includes('PRIVATE_PASSWORD'),
    false
  );
});

test('40 - 원본 CLI 기록과 추가 데이터 제거', () => {
  const context = createValidContext();

  context.network = {
    password: 'PRIVATE_PASSWORD'
  };

  context.statistics.recentCommands = [
    {
      command: 'PRIVATE_COMMAND'
    }
  ];

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    'network' in result.context,
    false
  );

  assert.equal(
    'recentCommands' in
      result.context.statistics,
    false
  );

  assert.equal(
    JSON.stringify(result.context)
      .includes('PRIVATE_COMMAND'),
    false
  );
});

test('41 - 불완전한 CLI 기록 제한 사항 생성', () => {
  const context = createValidContext({
    historyComplete: false
  });

  context.limitations = [];

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  assert.ok(
    result.context.limitations.includes(
      'incomplete-command-history'
    )
  );
});

test('42 - 힌트 사용 횟수 유지 및 점수 영향 없음', () => {
  const normal =
    validateReviewContext(
      createValidContext()
    );

  const withHints =
    validateReviewContext(
      createValidContext({
        basicHintsUsed: 3,
        aiHintsUsed: 5
      })
    );

  assert.equal(normal.valid, true);
  assert.equal(withHints.valid, true);

  assert.equal(
    withHints.context.statistics.basicHintsUsed,
    3
  );

  assert.equal(
    withHints.context.statistics.aiHintsUsed,
    5
  );

  assert.equal(
    normal.context.performance.score,
    withHints.context.performance.score
  );
});

test('43 - 검증 과정에서 원본 컨텍스트 변경 방지', () => {
  const context = createValidContext();

  const before =
    JSON.stringify(context);

  validateReviewContext(context);

  assert.equal(
    JSON.stringify(context),
    before
  );
});

// =====================================
// 6. Gemini 평가 프롬프트
// =====================================

test('44 - 시스템 프롬프트 필수 평가 원칙 포함', () => {
  assert.ok(
    REVIEW_SYSTEM_PROMPT.includes('KANET')
  );

  assert.ok(
    REVIEW_SYSTEM_PROMPT.includes(
      '재계산하지 않습니다'
    )
  );

  assert.ok(
    REVIEW_SYSTEM_PROMPT.includes(
      '기록이 누락된 경우'
    )
  );

  assert.ok(
    REVIEW_SYSTEM_PROMPT.includes(
      '경험치'
    )
  );
});

test('45 - Gemini 평가 생성 설정 확인', () => {
  assert.equal(
    REVIEW_GENERATION_CONFIG.temperature,
    0.3
  );

  assert.equal(
    REVIEW_GENERATION_CONFIG.maxOutputTokens,
    768
  );

  assert.equal(
    Object.isFrozen(
      REVIEW_GENERATION_CONFIG
    ),
    true
  );
});

test('46 - 검증된 컨텍스트로 평가 프롬프트 생성', () => {
  const result =
    validateReviewContext(
      createValidContext()
    );

  assert.equal(result.valid, true);

  const prompt =
    createReviewPrompt(result.context);

  assert.equal(
    typeof prompt,
    'string'
  );

  assert.ok(
    prompt.includes(
      '[업무 평가 데이터 시작]'
    )
  );

  assert.ok(
    prompt.includes(
      '[업무 평가 데이터 끝]'
    )
  );

  assert.ok(
    prompt.includes(
      JSON.stringify(result.context)
    )
  );
});

test('47 - 미완료 업무 프롬프트 생성 거부', () => {
  const env = createEnvironment();

  assert.throws(
    () =>
      createReviewPrompt(
        env.context()
      ),

    /mission must be completed/i
  );
});

test('48 - 잘못된 프롬프트 입력 거부', () => {
  assert.throws(
    () => createReviewPrompt(null),

    /invalid review context/i
  );

  assert.throws(
    () => createReviewPrompt([]),

    /invalid review context/i
  );
});

test('49 - 최대 프롬프트 데이터 크기 제한', () => {
  const context = createValidContext();

  context.extra = 'A'.repeat(9000);

  assert.throws(
    () => createReviewPrompt(context),

    /review context is too large/i
  );
});

test('50 - 서버 검증부터 프롬프트 생성까지 통합 확인', () => {
  const context = createValidContext();

  context.feedback = {
    strengths: [
      'UNTRUSTED_INSTRUCTION'
    ],

    improvements: [],

    recommendedCommands: []
  };

  const result =
    validateReviewContext(context);

  assert.equal(result.valid, true);

  const prompt =
    createReviewPrompt(result.context);

  assert.equal(
    prompt.includes(
      'UNTRUSTED_INSTRUCTION'
    ),
    false
  );

  assert.ok(
    prompt.includes(
      '선임 엔지니어'
    )
  );

  assert.ok(
    prompt.includes(
      '"missionSolved":true'
    )
  );
});
