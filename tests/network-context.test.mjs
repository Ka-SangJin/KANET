import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createNetworkContext
} from '../src/network-context.mjs';

test('네트워크 상태 수집', () => {
  const lab = makeLab('link');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(context.version, 1);
  assert.equal(context.mission.id, 'link');
  assert.equal(context.routers.length, 1);
  assert.equal(context.hosts.length, 2);
  assert.equal(context.links.length, 2);
});

test('비활성화된 인터페이스 감지', () => {
  const lab = makeLab('link');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  const port = context.routers[0]
    .interfaces.find(
      p => p.name === 'g0/0'
    );

  assert.equal(port.enabled, false);

  assert.equal(
    context.statistics.disabledInterfaces,
    1
  );
});

test('IP 주소 및 서브넷 마스크 수집', () => {
  const lab = makeLab('address');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  const port = context.routers[0]
    .interfaces.find(
      p => p.name === 'g0/1'
    );

  assert.equal(port.ip, '192.168.41.1');

  assert.equal(
    port.mask,
    '255.255.255.0'
  );
});

test('현재 정적 경로 수집', () => {
  const lab = makeLab('default-route');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  const router = context.routers.find(
    r => r.id === 'R2'
  );

  assert.equal(
    router.staticRoutes.length,
    1
  );

  assert.deepEqual(
    router.staticRoutes[0],
    {
      network: '192.168.70.0',
      mask: '255.255.255.0',
      nextHop: '10.0.1.1'
    }
  );
});

test('네트워크 링크 장애 감지', () => {
  const lab = makeLab('link');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    context.statistics.inactiveLinks,
    1
  );

  assert.equal(
    context.statistics.activeLinks,
    1
  );
});

test('현재 CLI 모드 수집', () => {
  const lab = makeLab('link');

  execute(lab, 'R1', 'enable');
  execute(lab, 'R1', 'configure terminal');
  execute(lab, 'R1', 'interface g0/0');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    context.activeSession.mode,
    'interface'
  );

  assert.equal(
    context.activeSession.selectedInterface,
    'g0/0'
  );
});

test('초기 통신 장애 감지', () => {
  const lab = makeLab('link');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    context.evaluation.connected,
    false
  );

  assert.equal(
    context.evaluation.missionSolved,
    false
  );
});

test('인터페이스 복구 후 통신 상태 변경', () => {
  const lab = makeLab('link');

  execute(lab, 'R1', 'en');
  execute(lab, 'R1', 'conf t');
  execute(lab, 'R1', 'int g0/0');
  execute(lab, 'R1', 'no shut');
  execute(lab, 'R1', 'end');

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    context.evaluation.connected,
    true
  );

  assert.equal(
    context.evaluation.configurationSaved,
    false
  );

  assert.equal(
    context.evaluation.missionSolved,
    false
  );
});

test('설정 저장 후 업무 완료 상태 감지', () => {
  const lab = makeLab('link');

  const commands = [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ];

  for (const command of commands) {
    execute(lab, 'R1', command);
  }

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    context.evaluation.connected,
    true
  );

  assert.equal(
    context.evaluation.configurationSaved,
    true
  );

  assert.equal(
    context.evaluation.missionSolved,
    true
  );
});

test('라우터 비밀번호 및 민감정보 제외', () => {
  const lab = makeLab('link');

  const router = lab.routers[0];

  router.enablePassword = 'SECRET_ENABLE';
  router.enableSecret = 'SECRET_PRIVILEGED';
  router.consolePassword = 'SECRET_CONSOLE';
  router.vtyPassword = 'SECRET_VTY';
  router.banner = 'SECRET_BANNER';

  router.startup = {
    password: 'SECRET_STARTUP'
  };

  router.ports[0].description =
    'SECRET_DESCRIPTION';

  const context = createNetworkContext(
    lab,
    'R1'
  );

  const serialized = JSON.stringify(context);

  assert.equal(
    serialized.includes('SECRET_'),
    false
  );
});

test('미션 정답 및 힌트 원문 제외', () => {
  const lab = makeLab('link');

  lab.objective = 'SECRET_OBJECTIVE';

  lab.hints = [
    'SECRET_HINT'
  ];

  lab.requirements = {
    answer: 'SECRET_ANSWER'
  };

  lab.brief = 'SECRET_BRIEF';

  const context = createNetworkContext(
    lab,
    'R1'
  );

  const serialized = JSON.stringify(context);

  assert.equal(
    serialized.includes('SECRET_'),
    false
  );

  assert.equal(
    Object.hasOwn(context, 'requirements'),
    false
  );

  assert.equal(
    Object.hasOwn(context, 'hints'),
    false
  );
});

test('네트워크 상태 수집 시 원본 변경 방지', () => {
  const lab = makeLab('routing');

  const before = JSON.stringify(lab);

  const context = createNetworkContext(
    lab,
    'R1'
  );

  assert.equal(
    JSON.stringify(lab),
    before
  );

  context.routers[0].interfaces[0].ip =
    '1.1.1.1';

  assert.equal(
    JSON.stringify(lab),
    before
  );
});

test('잘못된 네트워크 객체 거부', () => {
  assert.throws(
    () => createNetworkContext(null, 'R1'),
    /Invalid network lab/
  );

  assert.throws(
    () => createNetworkContext({}, 'R1'),
    /Invalid network lab/
  );
});

test('존재하지 않는 CLI 세션 처리', () => {
  const lab = makeLab('link');

  const context = createNetworkContext(
    lab,
    'UNKNOWN'
  );

  assert.equal(
    context.activeSession,
    null
  );
});

test('기본 미션 전체 데이터 수집 검증', () => {
  const missionIds = [
    'link',
    'address',
    'routing',
    'default-route',
    'wrong-route',
    'inventory'
  ];

  for (const id of missionIds) {
    const lab = makeLab(id);

    const context = createNetworkContext(
      lab,
      'R1'
    );

    assert.equal(
      context.mission.id,
      id
    );

    assert.ok(
      context.routers.length > 0
    );

    assert.ok(
      context.hosts.length > 0
    );

    assert.ok(
      JSON.stringify(context).length < 12000
    );
  }
});