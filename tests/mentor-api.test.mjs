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
  createMentorContext
} from '../src/mentor-context.mjs';

import {
  validateMentorContext
} from '../server/mentor-validator.mjs';

import {
  MENTOR_SYSTEM_PROMPT,
  MENTOR_GENERATION_CONFIG,
  createMentorPrompt
} from '../server/mentor-prompt.mjs';

import handler, {
  validateAIRequest,
  validateHintResponse
} from '../api/gemini.mjs';

function makeContext(hintLevel = 1) {
  const lab = makeLab('link');

  return createMentorContext({
    lab,
    routerId: 'R1',
    hintLevel
  });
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

// 데이터 검증

test('정상적인 AI 분석 데이터 허용', () => {
  const result = validateMentorContext(
    makeContext()
  );

  assert.equal(result.valid, true);
  assert.equal(result.context.version, 1);
  assert.equal(result.context.hintLevel, 1);
});

test('힌트 단계 1~3 허용', () => {
  for (const level of [1, 2, 3]) {
    const result = validateMentorContext(
      makeContext(level)
    );

    assert.equal(result.valid, true);

    assert.equal(
      result.context.hintLevel,
      level
    );
  }
});

test('잘못된 힌트 단계 거부', () => {
  for (const level of [0, 4, -1, '1']) {
    const context = makeContext();

    context.hintLevel = level;

    assert.equal(
      validateMentorContext(context).valid,
      false
    );
  }
});

test('잘못된 데이터 버전 거부', () => {
  const context = makeContext();

  context.version = 99;

  assert.equal(
    validateMentorContext(context).valid,
    false
  );
});

test('네트워크 정보 누락 거부', () => {
  const context = makeContext();

  delete context.network;

  assert.equal(
    validateMentorContext(context).valid,
    false
  );
});

test('라우터 정보 누락 거부', () => {
  const context = makeContext();

  context.network.routers = [];

  assert.equal(
    validateMentorContext(context).valid,
    false
  );
});

test('잘못된 평가 데이터 거부', () => {
  const context = makeContext();

  context.network.evaluation.connected =
    'true';

  assert.equal(
    validateMentorContext(context).valid,
    false
  );
});

test('잘못된 업무 식별자 거부', () => {
  const context = makeContext();

  context.network.mission.id =
    'invalid mission !';

  assert.equal(
    validateMentorContext(context).valid,
    false
  );
});

// 민감정보 보호

test('추가된 비밀번호 필드 제거', () => {
  const context = makeContext();

  const router =
    context.network.routers[0];

  router.enableSecret =
    'PRIVATE_SECRET';

  router.consolePassword =
    'PRIVATE_CONSOLE';

  router.vtyPassword =
    'PRIVATE_VTY';

  router.startup = {
    password: 'PRIVATE_STARTUP'
  };

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    JSON.stringify(result.context)
      .includes('PRIVATE_'),
    false
  );
});

test('미션 정답 및 기존 힌트 필드 제거', () => {
  const context = makeContext();

  context.network.mission.objective =
    'PRIVATE_OBJECTIVE';

  context.network.requirements = {
    answer: 'PRIVATE_ANSWER'
  };

  context.network.hints = [
    'PRIVATE_HINT'
  ];

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    JSON.stringify(result.context)
      .includes('PRIVATE_'),
    false
  );
});

test('CLI 비밀번호 서버 측 재필터링', () => {
  const context = makeContext();

  context.history.recentCommands = [
    {
      sequence: 1,
      routerId: 'R1',
      command: 'enable secret PRIVATE_SECRET',
      modeBefore: 'config',
      modeAfter: 'config',
      result: 'executed'
    }
  ];

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.history
      .recentCommands[0].command,

    'enable credential [REDACTED]'
  );

  assert.equal(
    JSON.stringify(result.context)
      .includes('PRIVATE_SECRET'),
    false
  );
});

test('인증 모드 명령어 제거', () => {
  const context = makeContext();

  context.history.recentCommands = [
    {
      sequence: 1,
      routerId: 'R1',
      command: 'PRIVATE_PASSWORD',
      modeBefore: 'auth',
      modeAfter: 'priv',
      result: 'executed'
    }
  ];

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.history
      .recentCommands.length,
    0
  );
});

test('사용자 지정 호스트 이름 제거', () => {
  const context = makeContext();

  context.network.routers[0].hostname =
    'PRIVATE_HOSTNAME';

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.network.routers[0]
      .hostname,
    'R1'
  );
});

test('허용되지 않은 장애 분석 유형 제거', () => {
  const context = makeContext();

  context.findings = [
    {
      type: 'unknown-finding',
      priority: 'high',
      message: 'PRIVATE_MESSAGE'
    }
  ];

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.findings.length,
    0
  );
});

test('CLI 기록 최대 15개 제한', () => {
  const context = makeContext();

  context.history.recentCommands =
    Array.from(
      { length: 30 },
      (_, index) => ({
        sequence: index + 1,
        routerId: 'R1',
        command: 'show ip route',
        modeBefore: 'priv',
        modeAfter: 'priv',
        result: 'executed'
      })
    );

  const result =
    validateMentorContext(context);

  assert.equal(result.valid, true);

  assert.equal(
    result.context.history
      .recentCommands.length,
    15
  );
});

// API 요청 검증

test('AI 힌트 API 요청 허용', () => {
  const result = validateAIRequest({
    type: 'hint',
    context: makeContext()
  });

  assert.equal(result.valid, true);
  assert.equal(result.type, 'hint');
});

test('잘못된 AI 힌트 API 요청 거부', () => {
  const result = validateAIRequest({
    type: 'hint',
    context: {}
  });

  assert.equal(result.valid, false);
});

test('기존 AI 업무 생성 요청 호환', () => {
  const result = validateAIRequest({
    type: 'mission',

    context: {
      missionId: 'test-mission',
      title: '사내 네트워크 연결 장애',
      symptom: '사내 통신 장애 발생',
      difficulty: 1
    }
  });

  assert.equal(result.valid, true);
  assert.equal(result.type, 'mission');
});

test('과도하게 큰 요청 데이터 거부', () => {
  const context = makeContext();

  context.extra = 'x'.repeat(13000);

  const result = validateAIRequest({
    type: 'hint',
    context
  });

  assert.equal(result.valid, false);
});

// AI 프롬프트 검증

test('선임 엔지니어 프롬프트 생성', () => {
  const prompt = createMentorPrompt(
    makeContext(2)
  );

  assert.equal(typeof prompt, 'string');

  assert.ok(
    prompt.includes('"hintLevel":2')
  );

  assert.ok(
    prompt.includes('네트워크 상태')
  );
});

test('힌트 단계별 시스템 프롬프트 확인', () => {
  for (const level of [1, 2, 3]) {
    assert.ok(
      MENTOR_SYSTEM_PROMPT.includes(
        `hintLevel이 ${level}인 경우`
      )
    );
  }
});

test('AI 생성 설정 확인', () => {
  assert.equal(
    MENTOR_GENERATION_CONFIG.temperature,
    0.2
  );

  assert.equal(
    MENTOR_GENERATION_CONFIG.maxOutputTokens,
    512
  );
});

// AI 응답 검증

test('정상적인 교육용 힌트 허용', () => {
  assert.equal(
    validateHintResponse(
      '라우터 인터페이스 상태를 확인해 보세요.'
    ),
    true
  );
});

test('조회 명령어를 포함한 힌트 허용', () => {
  assert.equal(
    validateHintResponse(
      'show ip interface brief 명령어로 상태를 확인하세요.'
    ),
    true
  );
});

test('인터페이스 복구 정답 명령어 차단', () => {
  assert.equal(
    validateHintResponse(
      'no shutdown 명령어를 입력하세요.'
    ),
    false
  );

  assert.equal(
    validateHintResponse(
      'no shut 명령어를 입력하세요.'
    ),
    false
  );
});

test('IP 주소 설정 정답 명령어 차단', () => {
  assert.equal(
    validateHintResponse(
      'ip address 192.168.40.1 255.255.255.0'
    ),
    false
  );
});

test('정적 라우팅 정답 명령어 차단', () => {
  assert.equal(
    validateHintResponse(
      'ip route 192.168.60.0 255.255.255.0 10.0.0.2'
    ),
    false
  );
});

test('비밀번호 설정 명령어 차단', () => {
  assert.equal(
    validateHintResponse(
      'enable secret password123'
    ),
    false
  );
});

test('코드 블록 응답 차단', () => {
  assert.equal(
    validateHintResponse(
      '```\nshow ip route\n```'
    ),
    false
  );
});

test('비어 있거나 너무 긴 응답 차단', () => {
  for (const value of [
    null,
    '',
    '   ',
    'x'.repeat(2001)
  ]) {
    assert.equal(
      validateHintResponse(value),
      false
    );
  }
});

// 실제 API 핸들러 검증
// Gemini 및 Redis를 호출하지 않는 요청만 테스트

test('GET 요청 차단', async () => {
  const res = makeResponse();

  await handler({
    method: 'GET'
  }, res);

  assert.equal(res.statusCode, 405);
  assert.equal(res.body.success, false);
});

test('잘못된 JSON 요청 차단', async () => {
  const res = makeResponse();

  await handler({
    method: 'POST',
    body: '{invalid-json'
  }, res);

  assert.equal(res.statusCode, 400);
});

test('잘못된 힌트 요청 차단', async () => {
  const res = makeResponse();

  await handler({
    method: 'POST',

    body: {
      type: 'hint',
      context: {}
    }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test('잘못된 업무 평가 API 요청 차단', async () => {
  const res = makeResponse();

  await handler({
    method: 'POST',

    body: {
      type: 'review',
      context: {}
    }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test('해결된 업무는 Gemini 호출 없이 응답', async () => {
  const lab = makeLab('link');

  const history = createCommandHistory();

  const commands = [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ];

  for (const command of commands) {
    const modeBefore =
      lab.sessions.R1.mode;

    const output = execute(
      lab,
      'R1',
      command
    );

    history.record({
      routerId: 'R1',
      command,
      modeBefore,
      modeAfter: lab.sessions.R1.mode,
      output
    });
  }

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  assert.equal(
    context.network.evaluation.missionSolved,
    true
  );

  const res = makeResponse();

  await handler({
    method: 'POST',

    body: {
      type: 'hint',
      context
    }
  }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.source, 'local');

  assert.ok(
    res.body.text.includes(
      '업무 완료 조건'
    )
  );
});
