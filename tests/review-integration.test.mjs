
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

import handler, {
  validateAIRequest,
  validateAIResponse,
  validateReviewResponse
} from '../api/gemini.mjs';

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

    history.record({
      routerId,
      command,
      modeBefore,

      modeAfter:
        lab.sessions[routerId].mode,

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

  function context() {
    return createReviewContext({
      lab,
      routerId,
      commandHistory: history
    });
  }

  return {
    lab,
    history,
    run,
    solve,
    context
  };
}

function createCompletedContext() {
  const env = createEnvironment();

  env.solve();

  return env.context();
}

function makeResponse() {
  return {
    statusCode: 200,

    headers: {},

    body: null,

    setHeader(name, value) {
      this.headers[name] = value;

      return this;
    },

    status(code) {
      this.statusCode = code;

      return this;
    },

    json(body) {
      this.body = body;

      return this;
    }
  };
}

async function requestReview(context) {
  const res = makeResponse();

  await handler({
    method: 'POST',

    body: {
      type: 'review',
      context
    }
  }, res);

  return res;
}

// =====================================
// API 요청 검증
// =====================================

test('01 - 완료된 업무 평가 API 요청 허용', () => {
  const context =
    createCompletedContext();

  const result =
    validateAIRequest({
      type: 'review',
      context
    });

  assert.equal(result.valid, true);

  assert.equal(result.type, 'review');

  assert.equal(
    result.context.evaluation.missionSolved,
    true
  );
});

test('02 - 평가 API 요청의 점수 유지', () => {
  const context =
    createCompletedContext();

  const result =
    validateAIRequest({
      type: 'review',
      context
    });

  assert.equal(result.valid, true);

  assert.equal(
    result.context.performance.score,
    context.performance.score
  );
});

test('03 - 미완료 업무 평가 API 요청 거부', () => {
  const env = createEnvironment();

  const result =
    validateAIRequest({
      type: 'review',

      context: env.context()
    });

  assert.equal(result.valid, false);
});

test('04 - 빈 업무 평가 컨텍스트 거부', () => {
  const result =
    validateAIRequest({
      type: 'review',
      context: {}
    });

  assert.equal(result.valid, false);
});

test('05 - 조작된 업무 평가 점수 거부', () => {
  const context =
    createCompletedContext();

  context.performance.score += 10;

  const result =
    validateAIRequest({
      type: 'review',
      context
    });

  assert.equal(result.valid, false);
});

test('06 - 평가 요청의 민감정보 제거', () => {
  const context =
    createCompletedContext();

  context.password =
    'PRIVATE_PASSWORD';

  context.feedback = {
    strengths: [
      'PRIVATE_INSTRUCTION'
    ],

    improvements: [],

    recommendedCommands: []
  };

  const result =
    validateAIRequest({
      type: 'review',
      context
    });

  assert.equal(result.valid, true);

  const serialized =
    JSON.stringify(result.context);

  assert.equal(
    serialized.includes('PRIVATE_PASSWORD'),
    false
  );

  assert.equal(
    serialized.includes('PRIVATE_INSTRUCTION'),
    false
  );
});

// =====================================
// 실제 API 핸들러 검증
// =====================================

test('07 - 잘못된 평가 요청은 HTTP 400 반환', async () => {
  const res =
    await requestReview({});

  assert.equal(res.statusCode, 400);

  assert.equal(res.body.success, false);
});

test('08 - 미완료 업무는 HTTP 400 반환', async () => {
  const env = createEnvironment();

  const res =
    await requestReview(
      env.context()
    );

  assert.equal(res.statusCode, 400);

  assert.equal(res.body.success, false);
});

test('09 - 조작된 평가 데이터는 HTTP 400 반환', async () => {
  const context =
    createCompletedContext();

  context.statistics.errors = -1;

  const res =
    await requestReview(context);

  assert.equal(res.statusCode, 400);

  assert.equal(res.body.success, false);
});

test('10 - 평가 API 응답 캐시 방지', async () => {
  const res =
    await requestReview({});

  assert.equal(
    res.headers['Cache-Control'],
    'no-store'
  );
});

// =====================================
// AI 평가 응답 검증
// =====================================

test('11 - 정상적인 AI 평가 응답 허용', () => {
  assert.equal(
    validateReviewResponse(
      '네트워크 장애를 정상적으로 해결했습니다. ' +
      '설정 변경 전 진단 과정을 수행한 점이 좋습니다.'
    ),

    true
  );
});

test('12 - 복습 명령어 포함 응답 허용', () => {
  assert.equal(
    validateReviewResponse(
      '앞으로 show ip route 명령어를 활용하여 ' +
      '라우팅 테이블을 분석하는 연습을 권장합니다.'
    ),

    true
  );
});

test('13 - 빈 응답 차단', () => {
  for (const value of [
    null,
    undefined,
    '',
    '   ',
    123
  ]) {
    assert.equal(
      validateReviewResponse(value),
      false
    );
  }
});

test('14 - 최대 응답 길이 제한', () => {
  assert.equal(
    validateReviewResponse(
      '가'.repeat(2001)
    ),

    false
  );
});

test('15 - 코드 블록 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '```\nshow ip route\n```'
    ),

    false
  );
});

test('16 - 마크다운 제목 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '# 업무 평가\n잘 처리했습니다.'
    ),

    false
  );
});

test('17 - JSON 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '{"score":100}'
    ),

    false
  );
});

test('18 - 배열 형식 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '["업무 평가"]'
    ),

    false
  );
});

test('19 - 스크립트 태그 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '<script>alert(1)</script>'
    ),

    false
  );
});

test('20 - iframe 태그 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      '<iframe src="example"></iframe>'
    ),

    false
  );
});

test('21 - JavaScript URL 응답 차단', () => {
  assert.equal(
    validateReviewResponse(
      'javascript:alert(1)'
    ),

    false
  );
});

test('22 - 기존 공통 AI 응답 검증 호환', () => {
  const text =
    '네트워크 연결 장애를 해결했습니다.';

  assert.equal(
    validateAIResponse(text),

    true
  );

  assert.equal(
    validateReviewResponse(text),

    true
  );
});

// =====================================
// 기존 AI 기능 호환성
// =====================================

test('23 - 기존 AI 업무 생성 요청 유지', () => {
  const result =
    validateAIRequest({
      type: 'mission',

      context: {
        missionId: 'test-mission',

        title: '네트워크 연결 장애',

        symptom: '사내 통신 장애 발생',

        difficulty: 1
      }
    });

  assert.equal(result.valid, true);

  assert.equal(result.type, 'mission');
});

test('24 - 평가 요청 검증 시 원본 데이터 유지', () => {
  const context =
    createCompletedContext();

  const before =
    JSON.stringify(context);

  validateAIRequest({
    type: 'review',
    context
  });

  assert.equal(
    JSON.stringify(context),
    before
  );
});

test('25 - 지원하지 않는 AI 유형 차단 유지', () => {
  const result =
    validateAIRequest({
      type: 'unknown',

      context: {}
    });

  assert.equal(result.valid, false);
});
