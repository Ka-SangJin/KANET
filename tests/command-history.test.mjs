import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  sanitizeCommand,
  classifyCommandResult,
  createCommandHistory
} from '../src/command-history.mjs';

test('일반 CLI 명령어 처리', () => {
  assert.equal(
    sanitizeCommand('enable', 'user'),
    'enable'
  );

  assert.equal(
    sanitizeCommand(
      'show ip interface brief',
      'priv'
    ),
    'show ip interface brief'
  );
});

test('CLI 축약 명령어 처리', () => {
  assert.equal(
    sanitizeCommand('en', 'user'),
    'enable'
  );

  assert.equal(
    sanitizeCommand('conf t', 'priv'),
    'conf t'
  );

  assert.equal(
    sanitizeCommand(
      'int g0/0',
      'config'
    ),
    'int g0/0'
  );

  assert.equal(
    sanitizeCommand(
      'no shut',
      'interface'
    ),
    'no shut'
  );
});

test('IP 주소 설정 명령어 처리', () => {
  const command =
    'ip address 192.168.10.1 255.255.255.0';

  assert.equal(
    sanitizeCommand(
      command,
      'interface'
    ),
    command
  );
});

test('정적 라우팅 명령어 처리', () => {
  const command =
    'ip route 192.168.20.0 255.255.255.0 10.0.0.2';

  assert.equal(
    sanitizeCommand(command, 'config'),
    command
  );
});

test('Enable 비밀번호 제거', () => {
  assert.equal(
    sanitizeCommand(
      'enable password SECRET123',
      'config'
    ),
    'enable credential [REDACTED]'
  );

  assert.equal(
    sanitizeCommand(
      'en p SECRET123',
      'config'
    ),
    'enable credential [REDACTED]'
  );
});

test('Enable Secret 제거', () => {
  assert.equal(
    sanitizeCommand(
      'enable secret SECRET123',
      'config'
    ),
    'enable credential [REDACTED]'
  );
});

test('Console 및 VTY 비밀번호 제거', () => {
  assert.equal(
    sanitizeCommand(
      'password SECRET123',
      'line'
    ),
    'password [REDACTED]'
  );

  assert.equal(
    sanitizeCommand(
      'p SECRET123',
      'line'
    ),
    'password [REDACTED]'
  );
});

test('인증 모드 입력 제외', () => {
  assert.equal(
    sanitizeCommand(
      'SECRET123',
      'auth'
    ),
    null
  );
});

test('사용자 작성 문자열 제외', () => {
  assert.equal(
    sanitizeCommand(
      'description SECRET_DESCRIPTION',
      'interface'
    ),
    'description [TEXT]'
  );

  assert.equal(
    sanitizeCommand(
      'hostname SECRET_HOSTNAME',
      'config'
    ),
    'hostname [NAME]'
  );

  assert.equal(
    sanitizeCommand(
      'banner SECRET_BANNER',
      'config'
    ),
    'banner [TEXT]'
  );
});

test('지원하지 않는 명령어 원문 제외', () => {
  assert.equal(
    sanitizeCommand(
      'random SECRET_TEXT',
      'config'
    ),
    '[UNSUPPORTED COMMAND]'
  );
});

test('do 명령어 처리', () => {
  assert.equal(
    sanitizeCommand(
      'do show ip route',
      'config'
    ),
    'do show ip route'
  );
});

test('잘못된 CLI 명령어 감지', () => {
  assert.equal(
    classifyCommandResult([
      '% Invalid or unsupported command.'
    ]),
    'error'
  );
});

test('통신 성공 및 실패 분류', () => {
  assert.equal(
    classifyCommandResult([
      'Success rate is 100 percent (5/5)'
    ]),
    'connectivity-success'
  );

  assert.equal(
    classifyCommandResult([
      'Success rate is 0 percent (0/5)'
    ]),
    'connectivity-failed'
  );
});

test('설정 저장 결과 분류', () => {
  assert.equal(
    classifyCommandResult([
      'Building configuration...',
      '[OK]'
    ]),
    'configuration-saved'
  );
});

test('인터페이스 변경 결과 분류', () => {
  assert.equal(
    classifyCommandResult([
      '%LINK-5-CHANGED: Interface g0/0 changed state'
    ]),
    'interface-changed'
  );
});

test('명령어 실행 기록 저장', () => {
  const history = createCommandHistory();

  const entry = history.record({
    routerId: 'R1',
    command: 'enable',
    modeBefore: 'user',
    modeAfter: 'priv',
    output: []
  });

  assert.equal(entry.sequence, 1);
  assert.equal(entry.routerId, 'R1');
  assert.equal(entry.command, 'enable');
  assert.equal(entry.modeBefore, 'user');
  assert.equal(entry.modeAfter, 'priv');
  assert.equal(entry.result, 'executed');
});

test('명령어 기록 최대 개수 제한', () => {
  const history = createCommandHistory({
    maxRecords: 3
  });

  for (let i = 0; i < 10; i++) {
    history.record({
      routerId: 'R1',
      command: 'show ip route',
      modeBefore: 'priv',
      modeAfter: 'priv'
    });
  }

  const records = history.getRecords();

  assert.equal(records.length, 3);
  assert.equal(records[0].sequence, 8);
  assert.equal(records[2].sequence, 10);

  assert.equal(
    history.getStatistics().totalRecorded,
    10
  );
});

test('AI 전달용 최근 기록 15개 제한', () => {
  const history = createCommandHistory();

  for (let i = 0; i < 30; i++) {
    history.record({
      routerId: 'R1',
      command: 'show ip route',
      modeBefore: 'priv',
      modeAfter: 'priv'
    });
  }

  const context = history.getAIContext();

  assert.equal(
    context.recentCommands.length,
    15
  );

  assert.equal(
    context.recentCommands[0].sequence,
    16
  );

  assert.equal(
    context.statistics.total,
    30
  );
});

test('인증 정보 기록 방지', () => {
  const history = createCommandHistory();

  history.record({
    routerId: 'R1',
    command: 'SECRET_PASSWORD',
    modeBefore: 'auth',
    modeAfter: 'priv'
  });

  history.record({
    routerId: 'R1',
    command: 'enable secret SECRET_PASSWORD',
    modeBefore: 'config',
    modeAfter: 'config'
  });

  const context = history.getAIContext();

  assert.equal(
    context.recentCommands.length,
    1
  );

  assert.equal(
    JSON.stringify(context).includes(
      'SECRET_PASSWORD'
    ),
    false
  );
});

test('터미널 출력 원문 저장 방지', () => {
  const history = createCommandHistory();

  history.record({
    routerId: 'R1',
    command: 'show running-config',
    modeBefore: 'priv',
    modeAfter: 'priv',
    output: [
      'SECRET_TERMINAL_OUTPUT'
    ]
  });

  assert.equal(
    JSON.stringify(
      history.getAIContext()
    ).includes('SECRET_TERMINAL_OUTPUT'),
    false
  );
});

test('기록 복사본 수정 시 원본 유지', () => {
  const history = createCommandHistory();

  history.record({
    routerId: 'R1',
    command: 'enable',
    modeBefore: 'user',
    modeAfter: 'priv'
  });

  const records = history.getRecords();

  records[0].command = 'modified';

  assert.equal(
    history.getRecords()[0].command,
    'enable'
  );
});

test('명령어 기록 초기화', () => {
  const history = createCommandHistory();

  history.record({
    routerId: 'R1',
    command: 'enable',
    modeBefore: 'user',
    modeAfter: 'priv'
  });

  history.clear();

  assert.equal(
    history.getRecords().length,
    0
  );

  assert.equal(
    history.getStatistics().totalRecorded,
    0
  );
});

test('실제 네트워크 엔진과 CLI 기록 연동', () => {
  const lab = makeLab('link');

  const history = createCommandHistory();

  const commands = [
    'en',
    'show ip interface brief',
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

    const modeAfter =
      lab.sessions.R1.mode;

    history.record({
      routerId: 'R1',
      command,
      modeBefore,
      modeAfter,
      output
    });
  }

  const statistics = history.getStatistics();

  assert.equal(statistics.total, 7);
  assert.equal(statistics.errors, 0);

  assert.equal(
    statistics.interfaceChanges,
    1
  );

  assert.equal(
    statistics.configurationSaves,
    1
  );

  assert.equal(
    lab.routers[0].ports[0].up,
    true
  );

  assert.equal(
    lab.routers[0].saved,
    true
  );
});