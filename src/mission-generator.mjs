import { makeLab } from './engine.mjs';
import { getRank } from './career.mjs';

function randomInt(min, max) {
  return Math.floor(
    Math.random() * (max - min + 1)
  ) + min;
}

function pick(items) {
  return items[randomInt(0, items.length - 1)];
}

function createMissionId() {
  return 'dynamic-' + crypto.randomUUID();
}

function createNetworks() {
  const a = randomInt(10, 240);

  let b;

  do {
    b = randomInt(10, 240);
  } while (a === b);

  return {
    left: `192.168.${a}`,
    right: `192.168.${b}`,
    transit: `10.${randomInt(1, 250)}.${randomInt(1, 250)}`
  };
}

function configureLANs(lab, networks) {
  const first = lab.routers[0];
  const last = lab.routers.at(-1);

  first.ports[0].ip = `${networks.left}.1`;
  last.ports[1].ip = `${networks.right}.1`;

  lab.hosts[0].ip = `${networks.left}.10`;
  lab.hosts[0].gateway = `${networks.left}.1`;

  lab.hosts[1].ip = `${networks.right}.10`;
  lab.hosts[1].gateway = `${networks.right}.1`;
}

function createLinkMission() {
  const lab = makeLab('link');
  const networks = createNetworks();

  configureLANs(lab, networks);

  const router = lab.routers[0];

  router.ports.forEach(port => {
    port.up = true;
  });

  const brokenPort = pick(router.ports);

  brokenPort.up = false;

  lab.title = '사내 네트워크 연결 장애';

  lab.brief =
    '사내 네트워크에서 연결 장애가 발생했습니다. ' +
    '라우터 인터페이스를 점검하고 통신을 복구하세요.';

  lab.objective =
    '비활성화된 인터페이스 복구 및 설정 저장';

  lab.hints = [
    'show ip interface brief로 포트 상태를 확인하세요.',
    'administratively down 상태의 포트를 찾으세요.',
    `conf t → int ${brokenPort.name} → no shut → end → wr`
  ];

  lab.requirements = {
    interfaces: [
      {
        routerId: 'R1',
        port: brokenPort.name,
        up: true
      }
    ]
  };

  lab.difficulty = 1;
  lab.xp = randomInt(100, 180);

  return lab;
}

function createAddressMission() {
  const lab = makeLab('address');
  const networks = createNetworks();

  configureLANs(lab, networks);

  const wrongAddress =
    `${networks.right}.${randomInt(2, 9)}`;

  lab.routers[0].ports[1].ip = wrongAddress;

  const correctAddress = `${networks.right}.1`;

  lab.title = '서버 게이트웨이 설정 오류';

  lab.brief =
    '서버의 기본 게이트웨이와 라우터 설정이 ' +
    '일치하지 않습니다. IP 주소를 수정하세요.';

  lab.objective =
    `서버망 인터페이스를 ${correctAddress}/24로 설정`;

  lab.hints = [
    '서버의 기본 게이트웨이를 확인하세요.',
    'R1 g0/1의 IP 주소를 점검하세요.',
    `conf t → int g0/1 → ip address ${correctAddress} 255.255.255.0 → end → wr`
  ];

  lab.requirements = {
    interfaces: [
      {
        routerId: 'R1',
        port: 'g0/1',
        ip: correctAddress,
        mask: '255.255.255.0',
        up: true
      }
    ]
  };

  lab.difficulty = 1;
  lab.xp = randomInt(180, 280);

  return lab;
}

function createRoutingMission() {
  const lab = makeLab('routing');
  const networks = createNetworks();

  configureLANs(lab, networks);

  const r1 = lab.routers[0];
  const r2 = lab.routers[1];

  r1.ports[1].ip = `${networks.transit}.1`;
  r2.ports[0].ip = `${networks.transit}.2`;

  r1.routes = [];
  r2.routes = [];

  const leftNetwork = `${networks.left}.0`;
  const rightNetwork = `${networks.right}.0`;

  const r1NextHop = `${networks.transit}.2`;
  const r2NextHop = `${networks.transit}.1`;

  lab.title = '지사 간 라우팅 장애';

  lab.brief =
    '본사와 지사 사이의 통신이 중단되었습니다. ' +
    '양방향 정적 라우팅을 구성하세요.';

  lab.objective =
    'R1과 R2에 올바른 정적 경로 설정 및 저장';

  lab.hints = [
    '두 라우터에서 show ip route를 실행하세요.',
    '각 라우터에서 상대편 LAN의 네트워크 주소와 다음 홉을 확인하세요.',
    `R1: ip route ${rightNetwork} 255.255.255.0 ${r1NextHop}\n` +
    `R2: ip route ${leftNetwork} 255.255.255.0 ${r2NextHop}`
  ];

  lab.requirements = {
    routes: [
      {
        routerId: 'R1',
        network: rightNetwork,
        mask: '255.255.255.0',
        via: r1NextHop
      },
      {
        routerId: 'R2',
        network: leftNetwork,
        mask: '255.255.255.0',
        via: r2NextHop
      }
    ]
  };

  lab.difficulty = 2;
  lab.xp = randomInt(300, 450);

  return lab;
}
function createComplexMission() {
  const lab = createRoutingMission();

  lab.templateId = 'complex';

  const router = pick(lab.routers);
  const port = pick(router.ports);

  // 기존 라우팅 장애에 인터페이스 장애 추가
  port.up = false;

  lab.requirements.interfaces = [
    {
      routerId: router.id,
      port: port.name,
      up: true
    }
  ];

  lab.title = '복합 네트워크 통신 장애';

  lab.brief =
    '장비 유지보수 이후 본사와 지사 간 통신이 ' +
    '완전히 중단되었습니다. 여러 장애 원인이 ' +
    '동시에 존재할 수 있습니다.';

  lab.objective =
    '인터페이스 및 정적 라우팅 장애를 모두 복구하고 저장';

  lab.hints = [
    '모든 라우터의 인터페이스 상태를 확인하세요.',

    `${router.id}의 ${port.name} 상태를 확인하고 ` +
    '양쪽 라우터의 라우팅 테이블을 점검하세요.',

    `${router.id}: interface ${port.name} → no shutdown\n` +
    lab.requirements.routes.map(req =>
      `${req.routerId}: ip route ${req.network} ` +
      `${req.mask} ${req.via}`
    ).join('\n') +
    '\n모든 장비의 설정을 저장하세요.'
  ];

  lab.difficulty = 3;
  lab.xp = randomInt(450, 650);

  return lab;
}

function createMultiRouterMission(routerCount) {
  const lab = makeLab('routing');
  const networks = createNetworks();

  const mask = '255.255.255.0';
  const transitMask = '255.255.255.252';

  const transitBase = randomInt(1, 250);

  const routerTemplate = lab.routers[0];

  lab.routers = [];
  lab.links = [];
  lab.sessions = {};
  lab.required = [];

  lab.requirements = {
    interfaces: [],
    routes: []
  };

  // 라우터 생성
  for (let i = 0; i < routerCount; i++) {
    const id = `R${i + 1}`;

    const router = JSON.parse(
      JSON.stringify(routerTemplate)
    );

    router.id = id;
    router.hostname = id;
    router.routes = [];
    router.saved = false;
    router.startup = null;

    const leftIP = i === 0
      ? `${networks.left}.1`
      : `10.${transitBase}.${i}.2`;

    const rightIP = i === routerCount - 1
      ? `${networks.right}.1`
      : `10.${transitBase}.${i + 1}.1`;

    router.ports = [
      {
        name: 'g0/0',
        ip: leftIP,
        mask: i === 0 ? mask : transitMask,
        up: true,
        description: ''
      },
      {
        name: 'g0/1',
        ip: rightIP,
        mask: i === routerCount - 1
          ? mask
          : transitMask,
        up: true,
        description: ''
      }
    ];

    lab.routers.push(router);

    lab.sessions[id] = {
      mode: 'user',
      port: null
    };

    lab.required.push(id);
  }

  // PC와 서버 설정
  configureLANs(lab, networks);

  // PC와 첫 번째 라우터 연결
  lab.links.push([
    ['PC-A', 'eth0'],
    ['R1', 'g0/0']
  ]);

  // 라우터 간 연결
  for (let i = 1; i < routerCount; i++) {
    lab.links.push([
      [`R${i}`, 'g0/1'],
      [`R${i + 1}`, 'g0/0']
    ]);
  }

  // 마지막 라우터와 서버 연결
  lab.links.push([
    [`R${routerCount}`, 'g0/1'],
    ['FILE-SRV', 'eth0']
  ]);

  // 양방향 정적 라우팅 요구 조건
  for (let i = 0; i < routerCount; i++) {
    const routerId = `R${i + 1}`;

    if (i > 0) {
      lab.requirements.routes.push({
        routerId,
        network: `${networks.left}.0`,
        mask,
        via: `10.${transitBase}.${i}.1`
      });
    }

    if (i < routerCount - 1) {
      lab.requirements.routes.push({
        routerId,
        network: `${networks.right}.0`,
        mask,
        via: `10.${transitBase}.${i + 1}.2`
      });
    }
  }

  // 무작위 인터페이스 장애
  const brokenRouter = pick(lab.routers);
  const brokenPort = pick(brokenRouter.ports);

  brokenPort.up = false;

  lab.requirements.interfaces.push({
    routerId: brokenRouter.id,
    port: brokenPort.name,
    up: true
  });

  lab.templateId = `multi-${routerCount}`;

  lab.title = `${routerCount}개 라우터 구간 통신 장애`;

  lab.brief =
    '여러 네트워크 구간에서 통신 장애가 발생했습니다. ' +
    '전체 라우터의 인터페이스와 라우팅 설정을 점검하세요.';

  lab.objective =
    '전체 구간의 양방향 통신 복구 및 설정 저장';

  lab.hints = [
    '각 라우터의 인터페이스 상태를 확인하세요.',

    '비활성화된 포트를 복구하고 목적지별 다음 홉을 확인하세요.',

    `${brokenRouter.id}: int ${brokenPort.name} → no shut\n` +
    lab.requirements.routes.map(req =>
      `${req.routerId}: ip route ${req.network} ` +
      `${req.mask} ${req.via}`
    ).join('\n') +
    '\n모든 라우터의 설정을 저장하세요.'
  ];

  lab.difficulty = routerCount === 3 ? 3 : 4;

  lab.xp = routerCount === 3
    ? randomInt(600, 850)
    : randomInt(850, 1200);

  return lab;
}
export function generateMission(xp = 0) {
  const rank = getRank(xp);

  const generators = [
    createLinkMission,
    createAddressMission
  ];

  if (rank.difficulty >= 2) {
    generators.push(createRoutingMission);
  }

  if (rank.difficulty >= 3) {
    generators.push(createComplexMission);

    generators.push(
      () => createMultiRouterMission(3)
    );
  }

  if (rank.difficulty >= 4) {
    generators.push(
      () => createMultiRouterMission(4)
    );
  }

  const lab = pick(generators)();

  lab.templateId = lab.templateId ?? lab.id;
  lab.id = createMissionId();

  lab.dynamic = true;
  lab.completed = false;
  lab.level = rank.name;

  lab.money = lab.xp * 200;
  lab.createdAt = Date.now();

  return lab;
}

export const EXECUTIVE_MISSIONS = Object.freeze([
  Object.freeze({
    id: 'emergency',
    title: '긴급 인프라 복구',
    requiredXP: 1900,
    requiredAffinity: 0,
    routers: 4,
    difficulty: 4,
    xp: 1200,
    money: 280000
  }),
  Object.freeze({
    id: 'expansion',
    title: '복합 네트워크 구축',
    requiredXP: 4000,
    requiredAffinity: 30,
    routers: 5,
    difficulty: 5,
    xp: 1800,
    money: 420000
  }),
  Object.freeze({
    id: 'enterprise',
    title: '전사 네트워크 설계',
    requiredXP: 8000,
    requiredAffinity: 30,
    routers: 6,
    difficulty: 5,
    xp: 2500,
    money: 600000
  })
]);

export function getExecutiveMissionAccess(
  id,
  xp,
  affinity
) {
  const mission = EXECUTIVE_MISSIONS.find(
    item => item.id === id
  );

  if (
    !mission ||
    !Number.isSafeInteger(xp) ||
    xp < 0 ||
    !Number.isInteger(affinity) ||
    affinity < 0 ||
    affinity > 100
  ) {
    return {
      allowed: false,
      reason: 'invalid-state'
    };
  }

  if (xp < mission.requiredXP) {
    return {
      allowed: false,
      reason: 'rank-required',
      requiredXP: mission.requiredXP
    };
  }

  if (affinity < mission.requiredAffinity) {
    return {
      allowed: false,
      reason: 'affinity-required',
      requiredAffinity: mission.requiredAffinity
    };
  }

  return { allowed: true };
}

export function generateExecutiveMission(
  id,
  xp,
  affinity
) {
  const access = getExecutiveMissionAccess(
    id, xp, affinity
  );

  if (!access.allowed) {
    throw new Error(access.reason);
  }

  const definition = EXECUTIVE_MISSIONS.find(
    item => item.id === id
  );

  const lab = createMultiRouterMission(
    definition.routers
  );

  lab.id = createMissionId();
  lab.executive = true;
  lab.executiveType = id;
  lab.requesterId = 'ceo';

  lab.title = definition.title;

  lab.brief =
    '가상진 대표이사의 특별 업무입니다. ' +
    `${definition.routers}개 라우터로 구성된 ` +
    '네트워크의 장애를 복구하고 양방향 통신을 확보하세요.';

  lab.difficulty = definition.difficulty;
  lab.xp = definition.xp;
  lab.money = definition.money;
  lab.dynamic = true;
  lab.completed = false;
  lab.level = getRank(xp).name;
  lab.createdAt = Date.now();

  return lab;
}