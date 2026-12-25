
import test from 'node:test';

import assert from 'node:assert/strict';

import {
  createRateLimiter
} from '../server/rate-limit.mjs';

import {
  validateAIRequest,
  validateAIResponse,
  sanitizeMissionContext
} from '../api/gemini.mjs';

import {
  createMissionContext,
  getMissionSymptom
} from '../src/mission-ai.mjs';

test('AI 분당 호출 제한', () => {
  let time = 0;

  const limiter = createRateLimiter({
    perMinute: 5,
    perDay: 50,
    now: () => time
  });

  for (let i = 0; i < 5; i++) {
    assert.equal(
      limiter.consume().allowed,
      true
    );
  }

  const blocked = limiter.consume();

  assert.equal(blocked.allowed, false);

  assert.equal(
    blocked.reason,
    'minute-limit'
  );

  assert.equal(
    blocked.retryAfter,
    60
  );

  time += 60000;

  assert.equal(
    limiter.consume().allowed,
    true
  );
});

test('AI 일일 호출 제한', () => {
  let time = 0;

  const limiter = createRateLimiter({
    perMinute: 5,
    perDay: 10,
    now: () => time
  });

  for (let i = 0; i < 10; i++) {
    assert.equal(
      limiter.consume().allowed,
      true
    );

    time += 60000;
  }

  const blocked = limiter.consume();

  assert.equal(blocked.allowed, false);

  assert.equal(
    blocked.reason,
    'daily-limit'
  );

  time += 86400000;

  assert.equal(
    limiter.consume().allowed,
    true
  );
});

test('AI 호출 횟수 확인', () => {
  const limiter = createRateLimiter();

  limiter.consume();
  limiter.consume();

  const usage = limiter.getUsage();

  assert.equal(usage.minute, 2);
  assert.equal(usage.day, 2);
});

test('정상 AI 요청 검증', () => {
  const result = validateAIRequest({
    type: 'mission',

    context: {
      title: '서버망 장애',
      symptom: '서버에 접속할 수 없습니다.',
      difficulty: 2
    }
  });

  assert.equal(result.valid, true);
});

test('지원하지 않는 AI 요청 차단', () => {
  const result = validateAIRequest({
    type: 'unknown',
    context: {}
  });

  assert.equal(result.valid, false);
});

test('잘못된 요청 데이터 차단', () => {
  assert.equal(
    validateAIRequest(null).valid,
    false
  );

  assert.equal(
    validateAIRequest({
      type: 'mission',
      context: []
    }).valid,
    false
  );
});

test('필수 업무 정보 누락 차단', () => {
  const result = validateAIRequest({
    type: 'mission',

    context: {
      title: '네트워크 장애'
    }
  });

  assert.equal(result.valid, false);
});

test('과도하게 큰 요청 차단', () => {
  const result = validateAIRequest({
    type: 'mission',

    context: {
      title: '네트워크 장애',
      symptom: 'A'.repeat(13000)
    }
  });

  assert.equal(result.valid, false);
});

test('AI 업무 정보 필터링', () => {
  const result = sanitizeMissionContext({
    title: '서버망 장애',
    symptom: '통신 장애',
    difficulty: 2,

    objective: '정답 명령어',
    password: 'test-password',
    requirements: ['정답 설정'],
    brief: '기존 업무 설명'
  });

  assert.equal(
    result.title,
    '서버망 장애'
  );

  assert.equal(
    result.symptom,
    '통신 장애'
  );

  assert.equal(
    result.objective,
    undefined
  );

  assert.equal(
    result.password,
    undefined
  );

  assert.equal(
    result.requirements,
    undefined
  );

  assert.equal(
    result.brief,
    undefined
  );
});

test('AI 응답 검증', () => {
  assert.equal(
    validateAIResponse('업무 요청입니다.'),
    true
  );

  assert.equal(
    validateAIResponse(''),
    false
  );

  assert.equal(
    validateAIResponse('   '),
    false
  );

  assert.equal(
    validateAIResponse(null),
    false
  );

  assert.equal(
    validateAIResponse('A'.repeat(2001)),
    false
  );
});

test('업무 유형별 장애 증상 생성', () => {
  assert.ok(
    getMissionSymptom('link').length > 0
  );

  assert.ok(
    getMissionSymptom('address').length > 0
  );

  assert.ok(
    getMissionSymptom('unknown').length > 0
  );
});

test('AI 업무 컨텍스트 정답 정보 제외', () => {
  const quest = {
    requester: '이서연 사원',
    department: '개발부'
  };

  const record = {
    id: 'dynamic-test',
    title: '서버망 장애',
    difficulty: 2,
    templateId: 'address',

    original: {
      objective: '정답 명령어',
      brief: '정답 IP 주소',
      requirements: ['정답 설정']
    }
  };

  const context = createMissionContext(
    quest,
    record
  );

  assert.equal(
    context.missionId,
    'dynamic-test'
  );

  assert.ok(context.symptom);

  assert.equal(
    context.objective,
    undefined
  );

  assert.equal(
    context.brief,
    undefined
  );

  assert.equal(
    context.requirements,
    undefined
  );
});
