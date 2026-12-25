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

const API_URL =
  'http://localhost:5173/api/gemini';

const REQUEST_TIMEOUT = 30000;

const lab = makeLab('link');

const history = createCommandHistory();

let requestCount = 0;
let geminiCount = 0;
let localCount = 0;

function printDivider() {
  console.log(
    '\n' + '='.repeat(65)
  );
}

function runCommand(command) {
  const routerId = 'R1';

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

  console.log(
    `CLI: ${command}`
  );

  if (Array.isArray(output)) {
    for (const line of output) {
      console.log(`  ${line}`);
    }
  }
}

function runCommands(commands) {
  for (const command of commands) {
    runCommand(command);
  }
}

function printContext(context) {
  const evaluation =
    context.network.evaluation;

  console.log('\n[네트워크 상태]');

  console.log(
    '통신 상태:',
    evaluation.connected
      ? '정상'
      : '장애'
  );

  console.log(
    '필수 설정:',
    evaluation.configurationComplete
      ? '충족'
      : '미충족'
  );

  console.log(
    '설정 저장:',
    evaluation.configurationSaved
      ? '완료'
      : '미완료'
  );

  console.log(
    '업무 해결:',
    evaluation.missionSolved
      ? '완료'
      : '진행 중'
  );

  console.log('\n[자체 장애 분석]');

  for (const finding of context.findings) {
    console.log(
      `- [${finding.priority}]`,
      finding.type,

      finding.routerId ?? '',

      finding.interface ?? ''
    );
  }

  console.log('\n[CLI 기록]');

  const recent =
    context.history.recentCommands;

  if (recent.length === 0) {
    console.log('아직 기록 없음');
  }

  for (const entry of recent) {
    console.log(
      `- ${entry.command}`,
      `(${entry.result})`
    );
  }

  console.log(
    '\n요청 데이터 크기:',
    JSON.stringify(context).length,
    'characters'
  );
}

async function requestHint(
  title,
  hintLevel,
  expectedSource = 'gemini'
) {
  printDivider();

  console.log(title);

  console.log(
    `힌트 단계: ${hintLevel}/3`
  );

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history,
    hintLevel
  });

  const validation =
    validateMentorContext(context);

  assert.equal(
    validation.valid,
    true,
    validation.error
  );

  printContext(context);

  console.log('\n[AI 분석 요청 중...]');

  const startedAt = Date.now();

  requestCount++;

  const response = await fetch(
    API_URL,
    {
      method: 'POST',

      headers: {
        'Content-Type':
          'application/json'
      },

      signal:
        AbortSignal.timeout(
          REQUEST_TIMEOUT
        ),

      body: JSON.stringify({
        type: 'hint',
        context
      })
    }
  );

  const elapsed =
    Date.now() - startedAt;

  const data = await response.json();

  console.log(
    '\nHTTP Status:',
    response.status
  );

  console.log(
    '응답 시간:',
    `${elapsed}ms`
  );

  if (!response.ok || !data.success) {
    console.error(
      'AI 요청 실패:',
      data.error
    );

    const retryAfter =
      response.headers.get(
        'Retry-After'
      );

    if (retryAfter) {
      console.error(
        `재시도 가능 시간: ${retryAfter}초 후`
      );
    }

    throw new Error(
      data.error ??
      'AI request failed'
    );
  }

  assert.equal(
    data.type,
    'hint'
  );

  assert.equal(
    data.source,
    expectedSource
  );

  assert.equal(
    typeof data.text,
    'string'
  );

  assert.ok(
    data.text.trim().length > 0
  );

  if (data.source === 'gemini') {
    geminiCount++;
  }

  if (data.source === 'local') {
    localCount++;
  }

  console.log(
    '응답 출처:',
    data.source
  );

  console.log(
    '\n[AI 선임 엔지니어]'
  );

  console.log(data.text);

  console.log('\nPASS');

  return data;
}

async function main() {
  printDivider();

  console.log(
    'KANET AI Mentor Integration Test'
  );

  console.log(
    'API:',
    API_URL
  );

  console.log(
    '최대 Gemini 요청: 3회'
  );

  // TEST 1
  // 초기 네트워크 장애

  await requestHint(
    'TEST 1 — 초기 네트워크 장애',
    1
  );

  // TEST 2
  // 반복적인 CLI 오류

  printDivider();

  console.log(
    '[CLI 오류 상황 생성]'
  );

  runCommands([
    'invalid-command',
    'invalid-command',
    'invalid-command'
  ]);

  await requestHint(
    'TEST 2 — 반복적인 CLI 오류',
    2
  );

  // TEST 3
  // 인터페이스 복구 후 저장하지 않은 상태

  printDivider();

  console.log(
    '[네트워크 장애 복구]'
  );

  runCommands([
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end'
  ]);

  const recovered =
    createMentorContext({
      lab,
      routerId: 'R1',
      commandHistory: history,
      hintLevel: 3
    });

  assert.equal(
    recovered.network.evaluation.connected,
    true
  );

  assert.equal(
    recovered.network.evaluation.configurationSaved,
    false
  );

  await requestHint(
    'TEST 3 — 통신 복구 후 설정 저장 필요',
    3
  );

  // TEST 4
  // 업무 해결 완료

  printDivider();

  console.log(
    '[네트워크 설정 저장]'
  );

  runCommand('wr');

  const solved =
    createMentorContext({
      lab,
      routerId: 'R1',
      commandHistory: history
    });

  assert.equal(
    solved.network.evaluation.missionSolved,
    true
  );

  await requestHint(
    'TEST 4 — 업무 해결 완료',
    3,
    'local'
  );

  // 최종 결과

  printDivider();

  console.log(
    'KANET AI Mentor Test Result'
  );

  console.log(
    '전체 API 요청:',
    requestCount
  );

  console.log(
    'Gemini 성공 응답:',
    geminiCount
  );

  console.log(
    '로컬 완료 안내:',
    localCount
  );

  assert.equal(requestCount, 4);
  assert.equal(geminiCount, 3);
  assert.equal(localCount, 1);

  console.log(
    '\nALL TESTS PASSED'
  );

  printDivider();
}

main().catch(error => {
  console.error(
    '\nTEST FAILED:',
    error.message
  );

  console.error(
    '실패 전 API 요청:',
    requestCount
  );

  console.error(
    'Gemini 성공 응답:',
    geminiCount
  );

  process.exitCode = 1;
});