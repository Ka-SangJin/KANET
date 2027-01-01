import {
  makeLab,traceForward,linkStatus,evaluate
} from './engine.mjs';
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


export const INCIDENT_TYPES=Object.freeze([
  Object.freeze({
    id:'reverse-path',
    title:'응답 경로 누락',
    difficulty:2,
    severity:'P2',
    xp:380,
    symptom:'서버로 요청은 전달되지만 응답 패킷이 돌아오지 않습니다.'
  }),
  Object.freeze({
    id:'wrong-next-hop',
    title:'잘못된 다음 홉 설정',
    difficulty:2,
    severity:'P2',
    xp:420,
    symptom:'라우팅 테이블에 경로가 있지만 지사 서버에 접속할 수 없습니다.'
  }),
  Object.freeze({
    id:'transit-mask',
    title:'전송 구간 서브넷 불일치',
    difficulty:2,
    severity:'P2',
    xp:400,
    symptom:'장비 포트는 활성화됐지만 라우터 사이의 IP 통신에 장애가 있습니다.'
  }),
  Object.freeze({
    id:'default-gateway',
    title:'외부망 기본 경로 누락',
    difficulty:2,
    severity:'P2',
    xp:410,
    symptom:'내부 연결은 유지되지만 협력사 네트워크에 접근할 수 없습니다.'
  }),
  Object.freeze({
    id:'shadow-route',
    title:'호스트 경로 충돌',
    difficulty:3,
    severity:'P1',
    xp:580,
    symptom:'정상 목적지 네트워크 경로가 있는데 특정 파일 서버의 통신만 실패합니다.'
  }),
  Object.freeze({
    id:'dual-interface',
    title:'복합 인터페이스 및 라우팅 장애',
    difficulty:3,
    severity:'P1',
    xp:720,
    symptom:'유지보수 이후 여러 네트워크 구간이 동시에 중단됐습니다.'
  }),
  Object.freeze({
    id:'core-address',
    title:'코어 라우터 설정 복합 장애',
    difficulty:4,
    severity:'P1',
    xp:980,
    symptom:'코어 네트워크 변경 작업 이후 본사와 지사 연결이 중단됐습니다.'
  })
]);

export const ADVANCED_INCIDENT_TYPES=Object.freeze([
  Object.freeze({
    id:'lan-gateway-mismatch',
    title:'본사·지사 게이트웨이 설정 불일치',
    difficulty:2,
    severity:'P2',
    xp:450,
    symptom:'네트워크 변경 이후 본사와 지사 단말이 기본 게이트웨이를 통해 통신하지 못합니다.'
  }),
  Object.freeze({
    id:'return-shadow',
    title:'응답 패킷 경로 충돌',
    difficulty:3,
    severity:'P1',
    xp:650,
    symptom:'서버에는 요청이 도착하지만 특정 클라이언트에 대한 응답이 전달되지 않습니다.'
  }),
  Object.freeze({
    id:'middle-route-loss',
    title:'중간 라우터 경로 정보 손실',
    difficulty:3,
    severity:'P1',
    xp:760,
    symptom:'중간 라우터의 설정 변경 이후 본사와 지사 사이 통신이 양방향으로 중단됐습니다.'
  }),
  Object.freeze({
    id:'core-link-split',
    title:'코어 전송 구간 복합 구성 장애',
    difficulty:4,
    severity:'P1',
    xp:1150,
    symptom:'코어 네트워크 유지보수 이후 전송 주소 및 라우팅 설정에 복합 장애가 발생했습니다.'
  })
]);

export function getAdvancedIncidentAccess(xp=0){
  const rank=getRank(xp);

  return ADVANCED_INCIDENT_TYPES.filter(
    item=>item.difficulty<=rank.difficulty
  );
}

export function getDepartmentIncidentAccess(xp=0){
  return [
    ...getIncidentAccess(xp),
    ...getAdvancedIncidentAccess(xp)
  ];
}

export function getIncidentAccess(xp=0){
  const rank=getRank(xp);

  return INCIDENT_TYPES.filter(
    item=>item.difficulty<=rank.difficulty
  );
}

function addIncidentRoutes(lab,excluded=()=>false){
  for(const router of lab.routers){
    router.routes=[];
  }

  for(const req of lab.requirements.routes??[]){
    if(excluded(req))continue;

    const router=lab.routers.find(r=>r.id===req.routerId);

    router.routes.push({
      network:req.network,
      mask:req.mask,
      via:req.via
    });
  }
}

function incidentPort(lab,id,name){
  return lab.routers.find(r=>r.id===id)
    .ports.find(p=>p.name===name);
}

function incidentTransit29(lab){
  incidentPort(lab,'R1','g0/1').mask='255.255.255.248';
  incidentPort(lab,'R2','g0/0').mask='255.255.255.248';
}

export function generateDepartmentIncident(
  xp=0,type=null
){
  const available=getIncidentAccess(xp);

  if(!available.length&&type===null)
    return generateMission(xp);

  const def=type===null
    ?pick(available)
    :available.find(d=>d.id===type);

  if(!def)
    throw Error('Incident unavailable for current rank');

  return buildDepartmentIncident(xp,def);
}

// Department assignments include both legacy and advanced types.
export function generateDepartmentWork(xp=0,type=null){
  const available=getDepartmentIncidentAccess(xp);

  if(!available.length&&type===null){
    return generateMission(xp);
  }

  const def=type===null?
    pick(available):
    available.find(item=>item.id===type);

  if(!def){
    throw Error('Incident unavailable for current rank');
  }

  return buildDepartmentIncident(xp,def);
}

function buildDepartmentIncident(xp,def){
  let lab;

  if(['dual-interface','middle-route-loss'].includes(def.id)){
    lab=createMultiRouterMission(3);
  }else if(['core-address','core-link-split'].includes(def.id)){
    lab=createMultiRouterMission(4);
  }else{
    lab=createRoutingMission();
  }

  lab.templateId=lab.templateId??lab.id;

  const requirements=lab.requirements;

  requirements.interfaces??=[];
  requirements.routes??=[];

  switch(def.id){

    case 'reverse-path':{
      // Forward route exists, return route does not.
      addIncidentRoutes(lab,r=>r.routerId==='R2');
      break;
    }

    case 'wrong-next-hop':{
      incidentTransit29(lab);
      addIncidentRoutes(lab);

      const r1=lab.routers[0];
      const via=r1.ports[1].ip
        .split('.').slice(0,3).join('.')+'.3';

      r1.routes[0].via=via;
      break;
    }

    case 'transit-mask':{
      addIncidentRoutes(lab);

      const port=incidentPort(lab,'R1','g0/1');
      const originalMask=port.mask;

      requirements.interfaces.push({
        routerId:'R1',
        port:'g0/1',
        ip:port.ip,
        mask:originalMask,
        up:true
      });

      port.mask='255.255.255.255';
      break;
    }

    case 'default-gateway':{
      const forward=requirements.routes.find(
        r=>r.routerId==='R1'
      );

      requirements.routes=requirements.routes
        .filter(r=>r.routerId!=='R1');

      requirements.routes.push({
        routerId:'R1',
        network:'0.0.0.0',
        mask:'0.0.0.0',
        via:forward.via
      });

      addIncidentRoutes(lab,r=>r.routerId==='R1');
      break;
    }

    case 'shadow-route':{
      incidentTransit29(lab);
      addIncidentRoutes(lab);

      const host=lab.hosts.find(h=>h.id==='FILE-SRV');

      const via=incidentPort(lab,'R1','g0/1').ip
        .split('.').slice(0,3).join('.')+'.3';

      const wrong={
        network:host.ip,
        mask:'255.255.255.255',
        via
      };

      lab.routers[0].routes.push(wrong);

      requirements.absentRoutes=[{
        routerId:'R1',
        network:wrong.network,
        mask:wrong.mask
      }];

      break;
    }

    case 'dual-interface':{
      for(const r of lab.routers){
        for(const p of r.ports)p.up=true;
      }

      addIncidentRoutes(lab,r=>
        r.routerId==='R2'&&
        r.network===lab.hosts[1].ip
          .split('.').slice(0,3).join('.')+'.0'
      );

      const faults=[
        {routerId:'R1',port:'g0/0',up:true},
        {routerId:'R3',port:'g0/1',up:true}
      ];

      requirements.interfaces=faults;

      for(const fault of faults){
        incidentPort(
          lab,fault.routerId,fault.port
        ).up=false;
      }

      break;
    }

    case 'lan-gateway-mismatch':{
      addIncidentRoutes(lab);

      const faults=[
        ['R1','g0/0'],
        ['R2','g0/1']
      ];

      requirements.interfaces=[];

      for(const [routerId,name] of faults){
        const port=incidentPort(lab,routerId,name);

        requirements.interfaces.push({
          routerId,
          port:name,
          ip:port.ip,
          mask:port.mask,
          up:true
        });

        port.ip=port.ip.split('.')
          .slice(0,3).join('.')+'.254';
      }

      break;
    }

    case 'return-shadow':{
      incidentTransit29(lab);
      addIncidentRoutes(lab);

      const host=lab.hosts.find(h=>h.id==='PC-A');

      const via=incidentPort(lab,'R2','g0/0').ip
        .split('.').slice(0,3).join('.')+'.3';

      const wrong={
        network:host.ip,
        mask:'255.255.255.255',
        via
      };

      lab.routers.find(r=>r.id==='R2').routes.push(wrong);

      requirements.absentRoutes=[{
        routerId:'R2',
        network:wrong.network,
        mask:wrong.mask
      }];

      break;
    }

    case 'middle-route-loss':{
      for(const router of lab.routers){
        for(const port of router.ports){
          port.up=true;
        }
      }

      requirements.interfaces=[];

      addIncidentRoutes(lab,r=>r.routerId==='R2');

      break;
    }

    case 'core-link-split':{
      for(const router of lab.routers){
        for(const port of router.ports){
          port.up=true;
        }
      }

      requirements.interfaces=[];

      const first=incidentPort(lab,'R2','g0/1');
      const second=incidentPort(lab,'R3','g0/0');

      for(const [routerId,port] of [
        ['R2',first],
        ['R3',second]
      ]){
        requirements.interfaces.push({
          routerId,
          port:port.name,
          ip:port.ip,
          mask:port.mask,
          up:true
        });
      }

      const destination=lab.hosts[1].ip
        .split('.').slice(0,3).join('.')+'.0';

      const omitted=requirements.routes.find(
        r=>r.routerId==='R3'&&r.network===destination
      );

      addIncidentRoutes(lab,r=>r===omitted);

      first.mask='255.255.255.255';
      second.ip='10.255.254.2';

      break;
    }

    case 'core-address':{
      for(const r of lab.routers){
        for(const p of r.ports)p.up=true;
      }

      const omitted=requirements.routes.find(
        r=>r.routerId==='R3'
      );

      addIncidentRoutes(lab,r=>r===omitted);

      const port=incidentPort(lab,'R2','g0/1');

      requirements.interfaces=[{
        routerId:'R2',
        port:'g0/1',
        ip:port.ip,
        mask:port.mask,
        up:true
      }];

      port.ip='10.255.254.1';

      break;
    }
  }

  lab.id=createMissionId();
  lab.dynamic=true;
  lab.completed=false;

  lab.incident={
    id:def.id,
    severity:def.severity,
    title:def.title
  };

  lab.title=def.title;

  lab.brief=def.symptom+
    ' 실제 인터페이스와 라우팅 상태를 점검하여 원인을 찾아 복구하세요.';

  lab.objective=
    '장애 원인 제거, 양방향 통신 복원 및 모든 필수 장비 설정 저장';

  lab.difficulty=def.difficulty;
  lab.level=getRank(xp).name;
  lab.xp=def.xp;
  lab.money=lab.xp*200;
  lab.createdAt=Date.now();

  const solutions=[];

  for(const req of requirements.interfaces??[]){
    solutions.push(
      req.routerId+': interface '+req.port
    );

    if(req.ip&&req.mask){
      solutions.push(
        'ip address '+req.ip+' '+req.mask
      );
    }

    if(req.up)solutions.push('no shutdown');
  }

  for(const req of requirements.absentRoutes??[]){
    const r=lab.routers.find(r=>r.id===req.routerId);

    for(const route of r.routes){
      if(route.network===req.network&&route.mask===req.mask){
        solutions.push(
          req.routerId+': no ip route '+
          route.network+' '+route.mask+' '+route.via
        );
      }
    }
  }

  for(const req of requirements.routes??[]){
    solutions.push(
      req.routerId+': ip route '+
      req.network+' '+req.mask+' '+req.via
    );
  }

  lab.hints=[
    'show ip interface brief와 show ip route를 확인하고 양방향 패킷 경로를 비교하세요.',
    ['shadow-route','return-shadow'].includes(def.id)
      ?'더 구체적인 목적지 경로가 정상 네트워크 경로보다 우선되는지 확인하세요.'
      :'직접 연결 주소, 서브넷 및 원격 네트워크의 다음 홉을 확인하세요.',
    solutions.join('\n')+'\n모든 필수 라우터에서 write memory'
  ];

  for(const r of lab.routers){
    r.saved=false;
    r.startup=null;
  }

  if(evaluate(lab).connected){
    throw Error('Incident must start disconnected: '+def.id);
  }

  return lab;
}

// ========================================
// STEP 274: Live diagnosis snapshot
// ========================================

export function getIncidentDiagnostics(lab){
  const [a,b]=lab.endpoints;

  const left=lab.hosts.find(h=>h.id===a);
  const right=lab.hosts.find(h=>h.id===b);

  const forward=traceForward(lab,a,right.ip);
  const reverse=traceForward(lab,b,left.ip);
  const evaluation=evaluate(lab);

  const devices=lab.routers.map(r=>({
    id:r.id,
    hostname:r.hostname||r.id,
    interfaces:r.ports.length,
    active:r.ports.filter(p=>p.up).length,
    addresses:r.ports.filter(p=>p.ip&&p.mask).length,
    routes:r.routes.length,
    saved:r.saved===true,
    ports:r.ports.map(p=>({
      name:p.name,
      ip:p.ip??null,
      mask:p.mask??null,
      up:p.up===true
    }))
  }));

  return {
    incident:lab.incident??null,
    devices,
    links:lab.links.length,
    activeLinks:lab.links.filter(
      link=>linkStatus(lab,link)==='up'
    ).length,
    linkDetails:lab.incident?lab.links.map(link=>({
      from:link[0].join(' / '),
      to:link[1].join(' / '),
      status:linkStatus(lab,link)
    })):[],
    phase:!evaluation.connected?'diagnose':
      !evaluation.configOK?'configuration':
      !evaluation.saved?'save':'verified',
    forward,
    reverse,
    connected:evaluation.connected,
    configOK:evaluation.configOK,
    saved:evaluation.saved,
    success:evaluation.success
  };
}


export function getIncidentRecoveryReport(original,current){
  if(!original?.incident||!current?.incident||
     original.id!==current.id||
     original.incident.id!==current.incident.id){
    return null;
  }

  const before=getIncidentDiagnostics(original);
  const after=getIncidentDiagnostics(current);

  const summarize=state=>({
    activeLinks:state.activeLinks,
    links:state.links,
    forward:state.forward.ok,
    reverse:state.reverse.ok,
    connected:state.connected,
    configOK:state.configOK,
    saved:state.saved
  });

  const routeKeys=lab=>new Set(
    lab.routers.flatMap(router=>
      router.routes.map(route=>JSON.stringify([
        router.id,route.network,route.mask,route.via
      ]))
    )
  );

  const oldRoutes=routeKeys(original);
  const newRoutes=routeKeys(current);

  const portSnapshot=port=>JSON.stringify([
    port.ip??null,
    port.mask??null,
    port.up===true
  ]);

  let changedInterfaces=0;

  for(const router of current.routers){
    const oldRouter=original.routers.find(
      r=>r.id===router.id
    );

    for(const port of router.ports){
      const oldPort=oldRouter?.ports.find(
        p=>p.name===port.name
      );

      if(oldPort&&portSnapshot(oldPort)!==portSnapshot(port)){
        changedInterfaces++;
      }
    }
  }

  return {
    incidentId:current.incident.id,
    before:summarize(before),
    after:summarize(after),
    changedInterfaces,
    addedRoutes:[...newRoutes].filter(
      route=>!oldRoutes.has(route)
    ).length,
    removedRoutes:[...oldRoutes].filter(
      route=>!newRoutes.has(route)
    ).length,
    verified:after.success
  };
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

export function generateClientMission(xp=0,sequence=0){
  const rank=getRank(xp);

  const types=[
    ['link',createLinkMission,'고객사 접속 장애'],
    ['address',createAddressMission,'고객사 서버 주소 오류']
  ];

  if(rank.difficulty>=2){
    types.push([
      'routing',createRoutingMission,'고객사 지사 연결 장애'
    ]);
  }

  if(rank.difficulty>=3){
    types.push(
      ['complex',createComplexMission,'고객사 복합 장애'],
      ['multi-3',()=>createMultiRouterMission(3),'고객사 3개 라우터 장애']
    );
  }

  if(rank.difficulty>=4){
    types.push([
      'multi-4',()=>createMultiRouterMission(4),'고객사 4개 라우터 장애'
    ]);
  }

  const index=Number.isSafeInteger(sequence)&&sequence>=0
    ?sequence%types.length:0;

  const [type,generate,title]=types[index];
  const lab=generate();

  lab.templateId=type;
  lab.id=createMissionId();
  lab.dynamic=true;
  lab.completed=false;
  lab.clientId='sky-tower';
  lab.requesterId='tower_client';
  lab.level=rank.name;

  lab.title='[SKY TOWER] '+title;

  lab.brief='SKY TOWER 네트워크 담당자의 요청입니다. '+
    lab.brief+
    ' 고객사 서버실에서 장비를 복구한 뒤 담당자에게 보고하세요.';

  lab.money=lab.xp*250;
  lab.createdAt=Date.now();

  return lab;
}
