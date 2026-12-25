import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute,
  MISSIONS
} from '../src/engine.mjs';

import {
  createCommandHistory
} from '../src/command-history.mjs';

import {
  createMentorContext,
  analyzeNetworkContext,
  MAX_HINT_LEVEL,
  MAX_MENTOR_CONTEXT_LENGTH
} from '../src/mentor-context.mjs';

import {
  createNetworkContext
} from '../src/network-context.mjs';

function hasFinding(context, type) {
  return context.findings.some(
    finding => finding.type === type
  );
}

function runCommands(
  lab,
  routerId,
  commands,
  history
) {
  for (const command of commands) {
    const modeBefore =
      lab.sessions[routerId].mode;

    const output = execute(
      lab,
      routerId,
      command
    );

    const modeAfter =
      lab.sessions[routerId].mode;

    if (history) {
      history.record({
        routerId,
        command,
        modeBefore,
        modeAfter,
        output
      });
    }
  }
}

test('AI 분석 컨텍스트 생성', () => {
  const lab = makeLab('link');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.equal(context.version, 1);
  assert.equal(context.hintLevel, 1);

  assert.equal(
    context.network.mission.id,
    'link'
  );

  assert.ok(
    Array.isArray(context.findings)
  );

  assert.ok(
    Array.isArray(
      context.history.recentCommands
    )
  );
});

test('힌트 단계 1~3 허용', () => {
  const lab = makeLab('link');

  for (
    let level = 1;
    level <= MAX_HINT_LEVEL;
    level++
  ) {
    const context = createMentorContext({
      lab,
      routerId: 'R1',
      hintLevel: level
    });

    assert.equal(
      context.hintLevel,
      level
    );
  }
});

test('잘못된 힌트 단계 거부', () => {
  const lab = makeLab('link');

  for (const level of [0, 4, -1, 1.5, '2']) {
    assert.throws(
      () => createMentorContext({
        lab,
        routerId: 'R1',
        hintLevel: level
      }),
      /Invalid hint level/
    );
  }
});

test('비활성화된 인터페이스 분석', () => {
  const lab = makeLab('link');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  const finding = context.findings.find(
    item =>
      item.type === 'interface-disabled'
  );

  assert.ok(finding);

  assert.equal(
    finding.routerId,
    'R1'
  );

  assert.equal(
    finding.interface,
    'g0/0'
  );

  assert.equal(
    finding.priority,
    'high'
  );
});

test('IP 주소 누락 분석', () => {
  const lab = makeLab('link');

  lab.routers[0].ports[0].ip = null;
  lab.routers[0].ports[0].mask = null;

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'interface-address-missing'
    )
  );
});

test('네트워크 링크 장애 분석', () => {
  const lab = makeLab('link');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(context, 'link-down')
  );
});

test('서브넷 불일치 분석', () => {
  const lab = makeLab('address');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'subnet-mismatch'
    )
  );
});

test('기본 게이트웨이 불일치 분석', () => {
  const lab = makeLab('address');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  const finding = context.findings.find(
    item =>
      item.type === 'gateway-mismatch'
  );

  assert.ok(finding);

  assert.equal(
    finding.hostId,
    'FILE-SRV'
  );

  assert.equal(
    finding.routerId,
    'R1'
  );
});

test('다음 홉 네트워크 접근 불가 분석', () => {
  const lab = makeLab('routing');

  lab.routers[0].routes.push({
    network: '192.168.60.0',
    mask: '255.255.255.0',
    via: '172.16.99.1'
  });

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'next-hop-unreachable'
    )
  );
});

test('잘못된 다음 홉 응답 실패 분석', () => {
  const lab = makeLab('wrong-route');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'next-hop-no-response'
    )
  );
});

test('정상적인 다음 홉은 장애로 분류하지 않음', () => {
  const lab = makeLab('default-route');

  const context = createMentorContext({
    lab,
    routerId: 'R2'
  });

  assert.equal(
    hasFinding(
      context,
      'next-hop-unreachable'
    ),
    false
  );

  assert.equal(
    hasFinding(
      context,
      'next-hop-no-response'
    ),
    false
  );
});

test('통신 실패 상태 분석', () => {
  const lab = makeLab('routing');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'connectivity-failed'
    )
  );
});

test('필수 설정 미완료 분석', () => {
  const lab = makeLab('address');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'configuration-incomplete'
    )
  );
});

test('통신 복구 후 설정 저장 필요 분석', () => {
  const lab = makeLab('link');

  runCommands(lab, 'R1', [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end'
  ]);

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.equal(
    context.network.evaluation.connected,
    true
  );

  assert.equal(
    hasFinding(context, 'interface-disabled'),
    false
  );

  assert.equal(
    hasFinding(context, 'connectivity-failed'),
    false
  );

  const finding = context.findings.find(
    item =>
      item.type === 'configuration-not-saved'
  );

  assert.ok(finding);

  assert.equal(
    finding.priority,
    'high'
  );
});

test('업무 해결 완료 상태 분석', () => {
  const lab = makeLab('link');

  runCommands(lab, 'R1', [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ]);

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.equal(
    context.network.evaluation.missionSolved,
    true
  );

  assert.deepEqual(
    context.findings,
    [
      {
        type: 'mission-solved',
        priority: 'info'
      }
    ]
  );
});

test('반복적인 CLI 오류 분석', () => {
  const lab = makeLab('link');

  const history = createCommandHistory();

  runCommands(
    lab,
    'R1',
    [
      'invalid-command',
      'invalid-command',
      'invalid-command'
    ],
    history
  );

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  const finding = context.findings.find(
    item =>
      item.type === 'repeated-command-errors'
  );

  assert.ok(finding);
  assert.equal(finding.count, 3);
});

test('마지막 CLI 통신 시험 실패 분석', () => {
  const lab = makeLab('routing');

  const history = createCommandHistory();

  runCommands(
    lab,
    'R1',
    [
      'en',
      'ping 192.168.60.10'
    ],
    history
  );

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  assert.ok(
    hasFinding(
      context,
      'last-connectivity-test-failed'
    )
  );
});

test('CLI 기록이 없는 상태 분석', () => {
  const lab = makeLab('link');

  const context = createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.ok(
    hasFinding(
      context,
      'no-command-history'
    )
  );
});

test('장애 분석 우선순위 정렬', () => {
  const lab = makeLab('link');

  const network = createNetworkContext(
    lab,
    'R1'
  );

  const findings =
    analyzeNetworkContext(network);

  const priorities = {
    high: 0,
    medium: 1,
    low: 2,
    info: 3
  };

  for (let i = 1; i < findings.length; i++) {
    assert.ok(
      priorities[findings[i - 1].priority] <=
      priorities[findings[i].priority]
    );
  }
});

test('AI 요청 크기 및 기록 개수 제한', () => {
  const lab = makeLab('routing');

  const history = createCommandHistory();

  for (let i = 0; i < 100; i++) {
    history.record({
      routerId: 'R1',
      command: 'show ip route',
      modeBefore: 'priv',
      modeAfter: 'priv'
    });
  }

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  assert.ok(
    context.history.recentCommands.length <= 15
  );

  assert.ok(
    context.findings.length <= 12
  );

  assert.ok(
    JSON.stringify(context).length <=
    MAX_MENTOR_CONTEXT_LENGTH
  );
});

test('AI 분석 시 비밀번호 및 정답 제외', () => {
  const lab = makeLab('link');

  lab.routers[0].enableSecret =
    'PRIVATE_SECRET';

  lab.routers[0].consolePassword =
    'PRIVATE_CONSOLE';

  lab.objective = 'PRIVATE_OBJECTIVE';

  lab.hints = ['PRIVATE_HINT'];

  lab.requirements = {
    answer: 'PRIVATE_ANSWER'
  };

  const history = createCommandHistory();

  history.record({
    routerId: 'R1',
    command: 'enable secret PRIVATE_PASSWORD',
    modeBefore: 'config',
    modeAfter: 'config'
  });

  const context = createMentorContext({
    lab,
    routerId: 'R1',
    commandHistory: history
  });

  assert.equal(
    JSON.stringify(context).includes('PRIVATE_'),
    false
  );
});

test('AI 분석 시 원본 네트워크 상태 유지', () => {
  const lab = makeLab('wrong-route');

  const before = JSON.stringify(lab);

  createMentorContext({
    lab,
    routerId: 'R1'
  });

  assert.equal(
    JSON.stringify(lab),
    before
  );
});

test('기본 미션 전체 AI 분석 검증', () => {
  for (const mission of MISSIONS) {
    const lab = makeLab(mission.id);

    const context = createMentorContext({
      lab,
      routerId: lab.routers[0].id
    });

    assert.equal(
      context.network.mission.id,
      mission.id
    );

    assert.ok(
      context.findings.length > 0
    );

    assert.ok(
      JSON.stringify(context).length <=
      MAX_MENTOR_CONTEXT_LENGTH
    );
  }
});