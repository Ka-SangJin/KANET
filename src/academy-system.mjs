import {
  makeLab,execute,prompt
} from './engine.mjs';

export const COURSES=Object.freeze([
  {id:'basic',name:'01. CLI 기본 모드'},
  {id:'interface',name:'02. 인터페이스 설정'},
  {id:'address',name:'03. IP 주소 설정'},
  {id:'routing',name:'04. 라우팅 설정'},
  {id:'management',name:'05. 장비 관리'},
  {id:'subnet',name:'06. 서브넷 계산'},
  {id:'windows',name:'07. Windows Server 가상 설정'},
  {id:'tcpip',name:'08. TCP/IP 심화'},
  {id:'short',name:'09. 네트워크 단답형'},
  {id:'cable',name:'10. 랜 케이블 제작'}
]);

export function createQuestion(id,variant=10) {
  const n=Math.max(10,Math.min(200,
    Math.floor(Number(variant)||10)));

  const ip=`192.168.${n===20?201:n}.1`;
  const mask='255.255.255.0';
  const net=`172.16.${n}.0`;
  const via='192.168.20.10';

  const questions={
    enable:{
      category:'basic',
      title:'관리자 모드 진입',
      task:'라우터의 관리자 모드로 진입하시오.',
      commands:['enable'],
      explanation:'enable은 사용자 모드에서 관리자 모드로 전환합니다.',
      check:l=>l.sessions.R1.mode==='priv'
    },
    config:{
      category:'basic',
      title:'전역 설정 모드',
      task:'라우터의 전역 설정 모드로 진입하시오.',
      commands:['enable','configure terminal'],
      explanation:'전역 설정 모드에서 장비 설정을 변경할 수 있습니다.',
      check:l=>l.sessions.R1.mode==='config'
    },
    link:{
      category:'interface',
      title:'인터페이스 활성화',
      task:'GigabitEthernet 0/0 인터페이스를 활성화하고 저장하시오.',
      commands:['enable','configure terminal',
        'interface g0/0','no shutdown',
        'end','copy running-config startup-config'],
      explanation:'shutdown 상태인 포트를 no shutdown으로 활성화합니다.',
      check:l=>l.routers[0].ports[0].up&&
        l.routers[0].saved
    },
    shutdown:{
      category:'interface',
      title:'인터페이스 비활성화',
      task:'GigabitEthernet 0/1을 비활성화하고 저장하시오.',
      commands:['enable','configure terminal',
        'interface g0/1','shutdown',
        'end','copy running-config startup-config'],
      explanation:'shutdown은 인터페이스를 관리적으로 비활성화합니다.',
      check:l=>!l.routers[0].ports[1].up&&
        l.routers[0].saved
    },
    address:{
      category:'address',
      title:'인터페이스 IP 설정',
      task:`g0/0에 ${ip}, ${mask}를 설정하고 활성화한 후 저장하시오.`,
      commands:['enable','configure terminal',
        'interface g0/0',`ip address ${ip} ${mask}`,
        'no shutdown','end',
        'copy running-config startup-config'],
      explanation:'ip address는 인터페이스의 IP와 서브넷 마스크를 지정합니다.',
      check:l=>{
        const p=l.routers[0].ports[0];
        return p.ip===ip&&p.mask===mask&&p.up&&
          l.routers[0].saved;
      }
    },
    static:{
      category:'routing',
      title:'정적 경로 설정',
      task:`목적지 ${net}/24, 다음 홉 ${via}의 정적 경로를 설정하고 저장하시오.`,
      commands:['enable','configure terminal',
        `ip route ${net} ${mask} ${via}`,
        'end','copy running-config startup-config'],
      explanation:'ip route 뒤에는 목적지 네트워크, 마스크, 다음 홉 주소를 입력합니다.',
      check:l=>l.routers[0].saved&&
        l.routers[0].routes.some(r=>
          r.network===net&&r.mask===mask&&r.via===via)
    },
    default:{
      category:'routing',
      title:'기본 경로 설정',
      task:`다음 홉 ${via}를 사용하는 기본 경로를 설정하고 저장하시오.`,
      commands:['enable','configure terminal',
        `ip route 0.0.0.0 0.0.0.0 ${via}`,
        'end','copy running-config startup-config'],
      explanation:'기본 경로는 더 구체적인 목적지 경로가 없을 때 사용됩니다.',
      check:l=>l.routers[0].saved&&
        l.routers[0].routes.some(r=>
          r.network==='0.0.0.0'&&
          r.mask==='0.0.0.0'&&r.via===via)
    },
    hostname:{
      category:'management',
      title:'호스트 이름 설정',
      task:'라우터 이름을 KANET으로 변경하고 저장하시오.',
      commands:['enable','configure terminal',
        'hostname KANET','end',
        'copy running-config startup-config'],
      explanation:'hostname은 장비의 이름을 설정합니다.',
      check:l=>l.routers[0].hostname.toLowerCase()==='kanet'&&
        l.routers[0].saved
    },
    description:{
      category:'management',
      title:'인터페이스 설명 설정',
      task:'g0/0의 설명을 OFFICE-LAN으로 설정하고 저장하시오.',
      commands:['enable','configure terminal',
        'interface g0/0','description OFFICE-LAN',
        'end','copy running-config startup-config'],
      explanation:'description은 포트의 용도와 연결 대상을 기록합니다.',
      check:l=>l.routers[0].ports[0].description.toLowerCase()==='office-lan'&&
        l.routers[0].saved
    },
    subnet:{
      category:'subnet',
      title:'네트워크 주소 계산',
      task:`192.168.${n}.77/26의 네트워크 주소를 입력하시오.`,
      answer:`192.168.${n}.64`,
      explanation:'/26은 블록 크기가 64입니다. 77은 64~127 범위에 속합니다.'
    },
    broadcast:{
      category:'subnet',
      title:'브로드캐스트 주소 계산',
      task:`192.168.${n}.77/26의 브로드캐스트 주소를 입력하시오.`,
      answer:`192.168.${n}.127`,
      explanation:'64~127 서브넷에서 마지막 주소인 127이 브로드캐스트 주소입니다.'
    },
    hosts:{
      category:'subnet',
      title:'사용 가능한 호스트 수',
      task:'/27 서브넷의 일반적인 사용 가능 호스트 수를 입력하시오.',
      answer:'30',
      explanation:'호스트 비트 5개이므로 2^5-2=30입니다.'
    }
  };

  const q=Object.hasOwn(questions,id)?questions[id]:
    createAdvancedQuestion(id,n)||createExtraQuestion(id,n)||createCableQuestion(id);

  if(!q) return null;

  return {
    ...q,id,variant:n,
    source:'네트워크관리사 2급 대비 자체 제작 유형 문제'
  };
}

export const QUESTION_IDS=Object.freeze([
  'enable','config','link','shutdown',
  'address','static','default','hostname',
  'description','subnet','broadcast','hosts',
  'dual-interface','dual-address','address-description',
  'hostname-description','static-default','dual-static',
  'secure-unused-port','office-deployment',
  'branch-deployment','subnet-mask',
  'subnet-first-host','subnet-last-host',
  "win-ip",
  "win-dns-client",
  "win-dhcp-scope",
  "win-dns-a",
  "win-dhcp-reservation",
  "win-computer",
  "tcp-prefix",
  "tcp-wildcard",
  "tcp-min-prefix",
  "tcp-subnets",
  "tcp-network20",
  "tcp-broadcast20",
  "tcp-same-net",
  "tcp-p2p",
  "short-dns",
  "short-dhcp",
  "short-arp",
  "short-icmp",
  "short-tcp",
  "short-udp",
  "short-switch",
  "short-router",
  "short-https",
  "short-ssh",
  "cable-straight-a",
  "cable-straight-b",
  "cable-crossover",
  "cable-repair"
]);

export function createPractice(id,variant) {
  const question=createQuestion(id,variant);

  if(!question) return null;

  if(question.fields) return createWindowsPractice(question);

  const lab=question.commands?makeLab('link'):null;
  let answer='';

  return {
    question,
    lab,
    getPrompt:()=>lab?prompt(lab,'R1'):'정답',
    run(input){
      if(lab) return execute(lab,'R1',String(input));

      answer=String(input).trim();
      return ['답안 입력 완료'];
    },
    grade(){
      return Boolean(lab
        ?question.check(lab)
        :question.accepted
          ?question.accepted.some(a=>normalizeAnswer(a)===normalizeAnswer(answer))
          :answer===question.answer);
    }
  };
}

export function createAcademyStore(storage) {
  const key='kanet-academy-v1';
  let records={};

  try {
    const data=JSON.parse(storage.getItem(key)||'{}');

    for(const id of QUESTION_IDS) {
      const r=data[id];

      if(r&&Number.isInteger(r.attempts)&&
         Number.isInteger(r.correct)&&
         r.attempts>=r.correct&&r.correct>=0) {
        records[id]={
          attempts:r.attempts,
          correct:r.correct,
          lastCorrect:r.lastCorrect===true
        };
      }
    }
  } catch {}

  return {
    record(id,correct){
      if(!QUESTION_IDS.includes(id)) return false;

      const r=records[id]||{
        attempts:0,correct:0,lastCorrect:false
      };

      r.attempts++;
      if(correct) r.correct++;
      r.lastCorrect=Boolean(correct);
      records[id]=r;

      try {
        storage.setItem(key,JSON.stringify(records));
      } catch {
        return false;
      }

      return true;
    },
    get(id){
      return {...(records[id]||{
        attempts:0,correct:0,lastCorrect:false
      })};
    },
    wrong(){
      return QUESTION_IDS.filter(id=>
        records[id]?.attempts>0&&
        !records[id].lastCorrect);
    },
    summary(){
      const values=Object.values(records);

      return {
        completed:values.filter(r=>r.correct>0).length,
        total:QUESTION_IDS.length,
        attempts:values.reduce((s,r)=>s+r.attempts,0),
        correct:values.reduce((s,r)=>s+r.correct,0)
      };
    }
  };
}

export function createMockExam(count=10) {
  const ids=[...QUESTION_IDS];

  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }

  return ids.slice(0,Math.max(1,Math.min(ids.length,count)));
}
export function explainAcademyCommand(command) {
  const c=String(command).trim().toLowerCase();

  if(c==='enable')
    return '관리자 모드로 진입합니다.';

  if(c==='configure terminal')
    return '장비의 전역 설정 모드로 진입합니다.';

  if(c.startsWith('interface '))
    return '설정할 네트워크 인터페이스를 선택합니다.';

  if(c.startsWith('ip address '))
    return '인터페이스의 IP 주소와 서브넷 마스크를 설정합니다.';

  if(c==='no shutdown')
    return '인터페이스를 활성화합니다.';

  if(c==='shutdown')
    return '인터페이스를 비활성화합니다.';

  if(c.startsWith('ip route 0.0.0.0 0.0.0.0 '))
    return '일치하는 구체적인 경로가 없을 때 사용할 기본 경로입니다.';

  if(c.startsWith('ip route '))
    return '목적지 네트워크와 다음 홉을 지정합니다.';

  if(c.startsWith('no ip route '))
    return '지정한 정적 경로를 제거합니다.';

  if(c.startsWith('hostname '))
    return '라우터의 관리용 이름을 변경합니다.';

  if(c.startsWith('description '))
    return '인터페이스의 연결 대상과 용도를 기록합니다.';

  if(c==='exit')
    return '현재 설정 모드에서 한 단계 나갑니다.';

  if(c==='end')
    return '관리자 모드로 복귀합니다.';

  if(c==='copy running-config startup-config')
    return '현재 설정을 저장하여 재시작 후에도 유지합니다.';

  if(c.startsWith('show '))
    return '장비의 현재 상태를 조회합니다.';

  return '현재 실습에 필요한 장비 설정 명령입니다.';
}

export function getAcademyLesson(question) {
  if(!question) return [];

  if(question.fields){
    return question.fields.map((f,i)=>({
      step:i+1,
      command:null,
      explanation:f.label+': '+f.help
    }));
  }

  if(!question.commands){
    return [{
      step:1,
      command:null,
      explanation:question.explanation
    }];
  }

  return question.commands.map((command,index)=>({
    step:index+1,
    command,
    explanation:explainAcademyCommand(command)
  }));
}

function createAdvancedQuestion(id,n){
  const mask='255.255.255.0';
  const ip=`192.168.${n===20?201:n}.1`;
  const ip2='192.168.20.1';
  const net=`172.16.${n}.0`;
  const net2=`10.${n}.0.0`;
  const via='192.168.20.10';

  const begin=['enable','configure terminal'];
  const save=['end','copy running-config startup-config'];

  const port0=[
    'interface g0/0',
    `ip address ${ip} ${mask}`,
    'no shutdown'
  ];

  const port1=[
    'interface g0/1',
    `ip address ${ip2} ${mask}`,
    'no shutdown'
  ];

  const route=`ip route ${net} ${mask} ${via}`;
  const route2=`ip route ${net2} ${mask} ${via}`;
  const defaultRoute=`ip route 0.0.0.0 0.0.0.0 ${via}`;

  const router=l=>l.routers[0];
  const p0=l=>router(l).ports[0];
  const p1=l=>router(l).ports[1];

  const saved=l=>router(l).saved===true;

  const address0=l=>
    p0(l).ip===ip&&p0(l).mask===mask&&p0(l).up;

  const address1=l=>
    p1(l).ip===ip2&&p1(l).mask===mask&&p1(l).up;

  const hasRoute=(l,network,m=mask)=>
    router(l).routes.some(r=>
      r.network===network&&r.mask===m&&r.via===via
    );

  const description=(l,text)=>
    String(p0(l).description).toLowerCase()===
    text.toLowerCase();

  const hostname=(l,text)=>
    router(l).hostname.toLowerCase()===
    text.toLowerCase();

  const cli=(category,title,task,commands,check,explanation)=>({
    category,title,task,
    commands:[...begin,...commands,...save],
    check:l=>saved(l)&&check(l),
    explanation,
    difficulty:'advanced'
  });

  const questions={
    'dual-interface':cli(
      'interface',
      '두 인터페이스 활성화',
      'g0/0과 g0/1을 모두 활성화하고 저장하시오.',
      ['interface g0/0','no shutdown','exit',
       'interface g0/1','no shutdown'],
      l=>p0(l).up&&p1(l).up,
      '각 인터페이스를 선택하여 활성화한 후 설정을 저장합니다.'
    ),

    'dual-address':cli(
      'address',
      '두 인터페이스 IP 설정',
      `g0/0에 ${ip}/24, g0/1에 ${ip2}/24를 설정하고 활성화한 후 저장하시오.`,
      [...port0,'exit',...port1],
      l=>address0(l)&&address1(l),
      '인터페이스마다 독립적인 IP 설정이 필요합니다.'
    ),

    'address-description':cli(
      'address',
      'IP 및 인터페이스 설명',
      `g0/0에 ${ip}/24와 LAN-USER 설명을 설정하고 활성화한 후 저장하시오.`,
      [...port0,'description LAN-USER'],
      l=>address0(l)&&description(l,'LAN-USER'),
      'IP 설정과 설명을 함께 관리하면 유지보수가 편리합니다.'
    ),

    'hostname-description':cli(
      'management',
      '장비 표준화',
      '호스트 이름을 KANET-R1, g0/0 설명을 OFFICE-LAN으로 설정하고 저장하시오.',
      ['hostname KANET-R1','interface g0/0',
       'description OFFICE-LAN'],
      l=>hostname(l,'KANET-R1')&&description(l,'OFFICE-LAN'),
      '장비 이름과 포트 설명을 표준화합니다.'
    ),

    'static-default':cli(
      'routing',
      '정적 경로와 기본 경로',
      `${net}/24 정적 경로와 기본 경로를 모두 ${via}로 설정하고 저장하시오.`,
      [route,defaultRoute],
      l=>hasRoute(l,net)&&hasRoute(l,'0.0.0.0','0.0.0.0'),
      '구체적인 경로가 기본 경로보다 우선합니다.'
    ),

    'dual-static':cli(
      'routing',
      '복수 목적지 정적 라우팅',
      `${net}/24와 ${net2}/24의 다음 홉을 ${via}로 설정하고 저장하시오.`,
      [route,route2],
      l=>hasRoute(l,net)&&hasRoute(l,net2),
      '목적지 네트워크별 정적 경로를 등록합니다.'
    ),

    'secure-unused-port':cli(
      'interface',
      '미사용 포트 보안',
      'g0/0을 활성화하고 g0/1을 비활성화한 후 저장하시오.',
      ['interface g0/0','no shutdown','exit',
       'interface g0/1','shutdown'],
      l=>p0(l).up&&!p1(l).up,
      '사용하지 않는 인터페이스를 비활성화합니다.'
    ),

    'office-deployment':cli(
      'management',
      '신규 사무실 라우터 배치',
      `이름 OFFICE-R1, g0/0 ${ip}/24, 설명 OFFICE-LAN, 포트 활성화를 설정하고 저장하시오.`,
      ['hostname OFFICE-R1',...port0,'description OFFICE-LAN'],
      l=>hostname(l,'OFFICE-R1')&&address0(l)&&
         description(l,'OFFICE-LAN'),
      '장비 식별, 주소, 인터페이스 활성화를 함께 수행합니다.'
    ),

    'branch-deployment':cli(
      'routing',
      '지사 라우터 복합 설정',
      `이름 BRANCH-R1, g0/0 ${ip}/24 활성화, ${net}/24 및 기본 경로의 다음 홉 ${via}를 설정하고 저장하시오.`,
      ['hostname BRANCH-R1',...port0,'exit',
       route,defaultRoute],
      l=>hostname(l,'BRANCH-R1')&&address0(l)&&
         hasRoute(l,net)&&hasRoute(l,'0.0.0.0','0.0.0.0'),
      '장비 초기 설정과 라우팅을 통합하는 실습입니다.'
    ),

    'subnet-mask':{
      category:'subnet',
      title:'CIDR 서브넷 마스크',
      task:'/26의 서브넷 마스크를 10진수로 입력하시오.',
      answer:'255.255.255.192',
      explanation:'마지막 옥텟의 상위 2비트가 1이므로 192입니다.',
      difficulty:'advanced'
    },

    'subnet-first-host':{
      category:'subnet',
      title:'첫 번째 사용 가능 주소',
      task:`192.168.${n}.77/26의 첫 번째 사용 가능 호스트 주소를 입력하시오.`,
      answer:`192.168.${n}.65`,
      explanation:'네트워크 주소 64에 1을 더하면 65입니다.',
      difficulty:'advanced'
    },

    'subnet-last-host':{
      category:'subnet',
      title:'마지막 사용 가능 주소',
      task:`192.168.${n}.77/26의 마지막 사용 가능 호스트 주소를 입력하시오.`,
      answer:`192.168.${n}.126`,
      explanation:'브로드캐스트 주소 127에서 1을 빼면 126입니다.',
      difficulty:'advanced'
    }
  };

  return Object.hasOwn(questions,id)?questions[id]:null;
}


function normalizeAnswer(value){
  return String(value)
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g,'');
}

function createExtraQuestion(id,n){
  const base='192.168.'+n+'.';
  const block=Math.floor(n/16)*16;
  const required=[50,100,200][n%3];
  const prefix=[26,25,24][n%3];
  const same=n%2===0;

  const qa=(
    category,title,task,answer,explanation,accepted=[]
  )=>({
    category,title,task,answer,explanation,
    accepted:[answer,...accepted],
    difficulty:'advanced'
  });

  const tcp=(...args)=>qa('tcpip',...args);
  const short=(...args)=>qa('short',...args);

  const field=(key,label,value,help,type='text')=>({
    key,label,value,help,type
  });

  const ip=(key,label,value,help)=>
    field(key,label,value,help,'ip');

  function windows(title,task,fields,explanation){
    return {
      category:'windows',
      title,task,fields,explanation,
      difficulty:'advanced',
      answer:fields.map(
        f=>f.key+'='+f.value
      ).join('; ')
    };
  }

  const bank={

    'win-ip':windows(
      '서버 IPv4 고정 설정',
      'IPv4 주소 '+base+'10, 마스크 255.255.255.0, 게이트웨이 '+base+'1, DNS '+base+'53을 설정하시오.',
      [
        ip('address','IPv4 주소',base+'10',
          '서버에 할당할 고정 주소입니다.'),

        ip('mask','서브넷 마스크','255.255.255.0',
          '/24 마스크를 지정합니다.'),

        ip('gateway','기본 게이트웨이',base+'1',
          '다른 네트워크로 전달할 라우터 주소입니다.'),

        ip('dns','기본 DNS 서버',base+'53',
          '이름을 해석할 DNS 서버를 지정합니다.')
      ],
      '네트워크 어댑터의 IPv4 속성에서 네 가지 값을 설정합니다.'
    ),

    'win-dns-client':windows(
      'DNS 클라이언트 설정',
      '기본 DNS '+base+'53, 보조 DNS '+base+'54를 설정하시오.',
      [
        ip('primary','기본 DNS',base+'53',
          '우선 사용할 DNS 서버입니다.'),

        ip('secondary','보조 DNS',base+'54',
          '다른 DNS 서버의 주소를 지정합니다.')
      ],
      '기본 DNS와 보조 DNS 주소는 서로 달라야 합니다.'
    ),

    'win-dhcp-scope':windows(
      'DHCP 범위 생성',
      '범위 이름 OFFICE, 시작 '+base+'100, 끝 '+base+'150, 마스크 255.255.255.0, 라우터 '+base+'1, DNS '+base+'53, 범위 활성화(yes)를 설정하시오.',
      [
        field('name','범위 이름','OFFICE',
          '관리하기 쉬운 범위 이름을 설정합니다.'),

        ip('start','시작 IP',base+'100',
          '할당 범위의 첫 주소입니다.'),

        ip('end','끝 IP',base+'150',
          '할당 범위의 마지막 주소입니다.'),

        ip('mask','서브넷 마스크','255.255.255.0',
          '클라이언트의 네트워크 마스크입니다.'),

        ip('gateway','라우터 옵션 003',base+'1',
          '기본 게이트웨이 옵션입니다.'),

        ip('dns','DNS 옵션 006',base+'53',
          'DNS 서버 옵션입니다.'),

        field('active','활성화 (yes/no)','yes',
          '범위를 활성화해야 주소를 임대합니다.')
      ],
      'DHCP 범위와 옵션을 설정한 후 범위를 활성화합니다.'
    ),

    'win-dns-a':windows(
      'DNS A 레코드 등록',
      '정방향 영역 kanet.test에 files 호스트의 A 레코드로 '+base+'10을 등록하시오.',
      [
        field('zone','정방향 영역','kanet.test',
          '레코드가 속한 DNS 영역입니다.'),

        field('host','호스트 이름','files',
          '영역 내부의 호스트 이름입니다.'),

        ip('address','IPv4 주소',base+'10',
          'A 레코드가 가리킬 IPv4 주소입니다.')
      ],
      'A 레코드는 호스트 이름을 IPv4 주소와 연결합니다.'
    ),

    'win-dhcp-reservation':windows(
      'DHCP 예약 설정',
      '예약 이름 PRINTER, MAC 02-00-00-00-00-25, 예약 IP '+base+'125를 설정하시오. 범위는 이미 구성되어 있습니다.',
      [
        field('name','예약 이름','PRINTER',
          '예약 장치를 식별하는 이름입니다.'),

        field('mac','MAC 주소','02-00-00-00-00-25',
          '장치의 하드웨어 주소입니다.','mac'),

        ip('address','예약 IP',base+'125',
          'DHCP 범위 안의 고정 예약 주소입니다.')
      ],
      'DHCP 예약은 특정 장치에 지정된 IP를 임대합니다.'
    ),

    'win-computer':windows(
      '서버 이름과 작업 그룹',
      '컴퓨터 이름 KANET-SRV, 작업 그룹 KANET-LAB을 설정하시오.',
      [
        field('hostname','컴퓨터 이름','KANET-SRV',
          '서버의 관리용 이름입니다.'),

        field('workgroup','작업 그룹','KANET-LAB',
          '도메인 대신 사용할 작업 그룹입니다.')
      ],
      '실제 Windows에서는 이름 변경 후 재시작이 필요할 수 있습니다.'
    ),

    'tcp-prefix':tcp(
      '마스크에서 CIDR 변환',
      '255.255.255.224의 CIDR 접두사 길이를 입력하시오.',
      '/27',
      '224는 11100000이므로 전체 27비트입니다.',
      ['27']
    ),

    'tcp-wildcard':tcp(
      '와일드카드 마스크',
      '255.255.255.192의 와일드카드 마스크를 입력하시오.',
      '0.0.0.63',
      '각 옥텟을 255에서 빼면 됩니다.'
    ),

    'tcp-min-prefix':tcp(
      '최소 서브넷 선택',
      '일반적인 IPv4 서브넷에서 호스트 '+required+'대를 수용하는 가장 작은 주소 블록의 CIDR을 입력하시오.',
      '/'+prefix,
      '2의 호스트 비트 제곱에서 2를 뺀 값이 요구량 이상이어야 합니다.',
      [String(prefix)]
    ),

    'tcp-subnets':tcp(
      '서브넷 분할 수',
      '/24 네트워크를 /27로 분할하면 서브넷은 몇 개입니까?',
      '8',
      '추가 네트워크 비트 3개이므로 2^3=8입니다.'
    ),

    'tcp-network20':tcp(
      '옥텟 경계를 넘는 네트워크',
      '172.16.'+n+'.130/20의 네트워크 주소를 입력하시오.',
      '172.16.'+block+'.0',
      '/20은 세 번째 옥텟의 블록 크기가 16입니다.'
    ),

    'tcp-broadcast20':tcp(
      '옥텟 경계 브로드캐스트',
      '172.16.'+n+'.130/20의 브로드캐스트 주소를 입력하시오.',
      '172.16.'+(block+15)+'.255',
      '세 번째 옥텟 블록의 마지막 값과 마지막 옥텟 255를 사용합니다.'
    ),

    'tcp-same-net':tcp(
      '동일 서브넷 판별',
      base+'65/26와 '+base+(same?'126':'129')+'/26는 같은 서브넷입니까? yes 또는 no로 입력하시오.',
      same?'yes':'no',
      '/26의 블록은 0~63, 64~127, 128~191, 192~255입니다.',
      same?['예','같다','네']:['아니오','아니요','다르다']
    ),

    'tcp-p2p':tcp(
      '점대점 링크 주소',
      base+'8/30의 마지막 사용 가능 호스트 주소를 입력하시오.',
      base+'10',
      '/30 블록은 4개 주소이며 8은 네트워크, 11은 브로드캐스트입니다.'
    ),

    'short-dns':short(
      '이름 해석 프로토콜',
      '도메인 이름을 IP 주소로 해석하는 시스템의 약어는?',
      'DNS',
      'Domain Name System입니다.',
      ['Domain Name System']
    ),

    'short-dhcp':short(
      '동적 주소 할당',
      '클라이언트의 IP 설정을 자동으로 임대하는 프로토콜은?',
      'DHCP',
      'Dynamic Host Configuration Protocol입니다.',
      ['Dynamic Host Configuration Protocol']
    ),

    'short-arp':short(
      'IPv4 주소 해석',
      '로컬 링크에서 IPv4 주소에 대응하는 MAC 주소를 찾는 프로토콜은?',
      'ARP',
      'Address Resolution Protocol입니다.',
      ['Address Resolution Protocol']
    ),

    'short-icmp':short(
      '네트워크 진단',
      'IPv4 ping의 Echo 메시지에 사용하는 프로토콜은?',
      'ICMP',
      'Internet Control Message Protocol입니다.',
      ['Internet Control Message Protocol']
    ),

    'short-tcp':short(
      '연결 지향 전송',
      '순서 보장, 재전송, 연결 지향 특성을 갖는 전송 계층 프로토콜은?',
      'TCP',
      'Transmission Control Protocol입니다.',
      ['Transmission Control Protocol']
    ),

    'short-udp':short(
      '비연결 전송',
      '연결 설정 없이 데이터그램을 전달하는 전송 계층 프로토콜은?',
      'UDP',
      'User Datagram Protocol입니다.',
      ['User Datagram Protocol']
    ),

    'short-switch':short(
      '스위치 계층',
      '일반적인 L2 이더넷 스위치는 OSI 몇 계층 장비입니까?',
      '2',
      '데이터 링크 계층에서 MAC 주소를 기반으로 전달합니다.',
      ['2계층','L2','데이터 링크','데이터 링크 계층']
    ),

    'short-router':short(
      '라우터 장비',
      'IP 주소와 라우팅 테이블을 사용해 서로 다른 네트워크를 연결하는 장비는?',
      '라우터',
      '라우터는 네트워크 계층에서 패킷을 전달합니다.',
      ['router']
    ),

    'short-https':short(
      'HTTPS 기본 포트',
      'HTTPS의 기본 서버 포트 번호는?',
      '443',
      'HTTPS의 기본 포트는 443입니다.'
    ),

    'short-ssh':short(
      'SSH 기본 포트',
      'SSH의 기본 서버 TCP 포트 번호는?',
      '22',
      'SSH의 기본 TCP 포트는 22입니다.'
    )
  };

  return Object.hasOwn(bank,id)?bank[id]:null;
}

function createWindowsPractice(question){
  const state=Object.create(null);

  for(const f of question.fields){
    if(f.initial!==undefined){
      state[f.key]=f.initial;
    }
  }

  function setField(key,value){
    if(!question.fields.some(f=>f.key===key)){
      return false;
    }

    state[key]=String(value??'').trim();
    return true;
  }

  function normal(field,value){
    const v=String(value??'').trim();

    if(field.type==='ip'){
      const parts=v.split('.');

      if(
        parts.length!==4||
        parts.some(p=>
          !/^(0|[1-9][0-9]{0,2})$/.test(p)||
          Number(p)>255
        )
      ) return null;

      return parts.join('.');
    }

    if(field.type==='mac'){
      if(
        !/^([0-9a-f]{12}|(?:[0-9a-f]{2}-){5}[0-9a-f]{2}|(?:[0-9a-f]{2}:){5}[0-9a-f]{2})$/i.test(v)
      ) return null;

      return v.replace(/[:-]/g,'').toLowerCase();
    }

    return v.toLowerCase();
  }

  return {
    question,
    lab:null,

    getPrompt:()=>question.category==='cable'?'RJ45 (가상)':'Windows Server (가상)',

    setField,

    getState:()=>({...state}),

    run(input){
      const pairs=String(input)
        .split(/[;\n]+/)
        .map(x=>x.trim())
        .filter(Boolean);

      const parsed=new Map();

      for(const pair of pairs){
        const i=pair.indexOf('=');
        const key=pair.slice(0,i).trim();

        if(
          i<1||
          parsed.has(key)||
          !question.fields.some(f=>f.key===key)
        ){
          return ['잘못된 설정 항목입니다.'];
        }

        parsed.set(key,pair.slice(i+1).trim());
      }

      for(const [key,value] of parsed){
        setField(key,value);
      }

      return ['가상 설정 적용 완료'];
    },

    grade(){
      return question.fields.every(f=>
        Object.hasOwn(state,f.key)&&
        normal(f,state[f.key])===normal(f,f.value)
      );
    }
  };
}


export const WIRE_COLORS=Object.freeze([
  ['흰색/주황','#eb802b',true],
  ['주황','#eb802b',false],
  ['흰색/초록','#279556',true],
  ['초록','#279556',false],
  ['흰색/파랑','#2374d1',true],
  ['파랑','#2374d1',false],
  ['흰색/갈색','#865535',true],
  ['갈색','#865535',false]
].map(Object.freeze));

export const CABLE_STANDARDS=Object.freeze({
  A:Object.freeze(
    [2,3,0,5,4,1,6,7].map(i=>WIRE_COLORS[i][0])
  ),

  B:Object.freeze(
    [0,1,2,5,4,3,6,7].map(i=>WIRE_COLORS[i][0])
  )
});

function createCableQuestion(id){

  const tasks={
    'cable-straight-a':[
      'T568A 다이렉트 케이블',
      '양쪽 커넥터를 T568A로 제작하시오.',
      'A','A'
    ],

    'cable-straight-b':[
      'T568B 다이렉트 케이블',
      '양쪽 커넥터를 T568B로 제작하시오.',
      'B','B'
    ],

    'cable-crossover':[
      '100BASE-TX 크로스 케이블',
      'A 단자는 T568A, B 단자는 T568B로 제작하시오. Auto MDI-X를 사용하지 않는 환경을 가정합니다.',
      'A','B'
    ],

    'cable-repair':[
      '잘못 결선된 케이블 복구',
      '양쪽이 T568B인 다이렉트 케이블이 되도록 잘못 결선된 핀을 수정하시오.',
      'B','B'
    ]
  };

  if(!Object.hasOwn(tasks,id)) return null;

  const [title,task,a,b]=tasks[id];
  const fields=[];

  for(const [side,std] of [['a',a],['b',b]]){

    const order=CABLE_STANDARDS[std];
    const initial=[...order];

    if(id==='cable-repair'&&side==='b'){
      [initial[2],initial[5]]=[
        initial[5],initial[2]
      ];
    }

    order.forEach((value,i)=>{

      const f={
        key:side+(i+1),
        label:side.toUpperCase()+' 단자 핀 '+(i+1),
        type:'wire',
        value,
        help:'핀 1~8의 '+std+' 표준 색상 순서를 확인합니다.'
      };

      if(id==='cable-repair'){
        f.initial=initial[i];
      }

      fields.push(f);
    });
  }

  return {
    category:'cable',
    title,
    task:task+' 핀 번호 1~8을 기준으로 색상을 선택하세요.',
    fields,
    difficulty:'advanced',
    answer:fields.map(
      f=>f.key+'='+f.value
    ).join('; '),

    explanation:'다이렉트는 양쪽 같은 결선 규격, 고전적인 10/100Mbps 크로스는 A-B 결선을 사용합니다. 모든 핀의 순서가 일치해야 통과합니다.'
  };
}

export function getAcademyExamGroup(id){

  const q=createQuestion(id);

  if(!q) return null;

  if(q.commands) return 'cli';

  if(q.category==='subnet'||q.category==='tcpip'){
    return 'tcpip';
  }

  return q.category;
}

export function createTypedMockExam(mode='balanced'){

  const pool=createMockExam(QUESTION_IDS.length);

  if(mode==='mixed'){
    return pool.slice(0,10);
  }

  const groups=[
    'cli','windows','tcpip','short','cable'
  ];

  if(groups.includes(mode)){
    return pool.filter(
      id=>getAcademyExamGroup(id)===mode
    ).slice(0,10);
  }

  if(mode!=='balanced') return [];

  const quotas={
    cli:3,
    windows:2,
    tcpip:2,
    short:2,
    cable:1
  };

  return pool.filter(id=>{

    const group=getAcademyExamGroup(id);

    if(!(quotas[group]>0)) return false;

    quotas[group]--;

    return true;
  });
}

export function getMissionStudyPlan(mission){

  if(!mission||typeof mission!=='object'){
    return null;
  }

  const plans={

    sales_network:[
      'link','shutdown','cable-straight-b'
    ],

    server_network:[
      'address','dual-address','win-ip'
    ],

    branch_network:[
      'static','dual-static','branch-deployment'
    ],

    internet_network:[
      'default','static-default','tcp-wildcard'
    ],

    routing_error:[
      'static','dual-static','branch-deployment'
    ],

    device_inventory:[
      'hostname','description','hostname-description'
    ],

    link:[
      'link','dual-interface','cable-repair'
    ],

    address:[
      'address','dual-address','subnet'
    ],

    routing:[
      'static','dual-static','branch-deployment'
    ],

    'default-route':[
      'default','static-default','short-router'
    ],

    'wrong-route':[
      'static','dual-static','branch-deployment'
    ],

    inventory:[
      'hostname','description','hostname-description'
    ],

    complex:[
      'office-deployment','branch-deployment','tcp-network20'
    ],

    'multi-3':[
      'dual-static','branch-deployment','tcp-same-net'
    ],

    'multi-4':[
      'dual-static','branch-deployment','tcp-same-net'
    ]
  };

  const keys=[
    mission.id,
    mission.type,
    mission.kind,
    mission.scenario,
    mission.labId,
    mission.missionId
  ];

  const key=keys.find(k=>
    typeof k==='string'&&
    Object.hasOwn(plans,k)
  );

  const ids=key
    ?plans[key]
    :['link','address','static','branch-deployment'];

  return {
    title:typeof mission.title==='string'
      ?mission.title
      :'진행 중인 업무',

    matched:Boolean(key),

    ids:ids.filter(
      id=>QUESTION_IDS.includes(id)
    )
  };
}
