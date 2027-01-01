import {
  DESKTOP_PRACTICAL_IDS,DESKTOP_EXTRA_PAGES,DESKTOP_PAGE_BY_ID,
  ADVANCED_DESKTOP_IDS,ADVANCED_DESKTOP_PAGES,ADVANCED_DESKTOP_PAGE_BY_ID,
  getDesktopApp,getDesktopQuestion,desktopExpectedApplication,getNeutralDesktopFields
} from './practical-desktop-system.mjs';
import {
  QUESTION_IDS,createQuestion,createPractice,getAcademyExamGroup,WIRE_COLORS
} from './academy-system.mjs';
import {makeLab,execute,prompt,ping,inspectRouter,ipNumber,prefix} from './engine.mjs';

export const PRACTICAL_TOOLS=Object.freeze([
  {id:'router',label:'라우터 콘솔',description:'네트워크 장비 · IOS 스타일 CLI'},
  {id:'server',label:'서버 관리실',description:'가상 네트워크 및 서버 관리 도구'},
  {id:'written',label:'답안 작성실',description:'계산 · 단답 · 서술'},
  {id:'cable',label:'케이블 작업대',description:'RJ45 결선 · 압착 · 연결 검사'}
].map(Object.freeze));
export const EXAM_QUOTAS=Object.freeze({router:3,server:8,written:6,cable:1});
export const EXAM_MINUTES=60;
const source='KANET 자체 제작 실기 대비 문제 (공식 기출 원문 아님)';
const clampVariant=value=>Math.max(10,Math.min(200,Math.floor(Number(value)||10)));
const copy=value=>JSON.parse(JSON.stringify(value));
const same=(a,b)=>String(a??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'')===String(b??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
const field=(key,label,value,type='text',accepted)=>({key,label,value,type,accepted});
const MASK='255.255.255.0';
const NEW_ROUTER=['pr-router-dual','pr-router-recovery','pr-router-default','pr-router-standard'];
export const ADVANCED_ROUTER_IDS=Object.freeze([
  'pr-router-transit-repair',
  'pr-router-route-migration',
  'pr-router-lan-recovery'
]);

const isCustomRouter=id=>
  NEW_ROUTER.includes(id)||ADVANCED_ROUTER_IDS.includes(id);

const NEW_SERVER=['pr-dns-cname','pr-dns-mx','pr-dhcp-exclusion','pr-iis-binding'];
const NEW_WRITTEN=['pr-written-arp','pr-written-tcp','pr-written-dhcp','pr-written-subnet'];
export const NEW_PRACTICAL_IDS=Object.freeze([...NEW_ROUTER,...NEW_SERVER,...NEW_WRITTEN]);
export const PRACTICAL_IDS=Object.freeze([...QUESTION_IDS,...NEW_PRACTICAL_IDS]);
export const ALL_PRACTICAL_IDS=Object.freeze([...PRACTICAL_IDS,...DESKTOP_PRACTICAL_IDS]);

export const ADVANCED_PRACTICAL_IDS=Object.freeze([
  ...ADVANCED_ROUTER_IDS,
  ...ADVANCED_DESKTOP_IDS
]);

export const COMPLETE_PRACTICAL_IDS=Object.freeze([
  ...ALL_PRACTICAL_IDS,
  ...ADVANCED_PRACTICAL_IDS
]);
const WINDOWS_PAGES=Object.freeze([
  ['network','네트워크 연결','ipv4','IPv4 속성'],
  ['network','네트워크 연결','dns-client','DNS 서버 주소'],
  ['system','시스템 관리','computer','컴퓨터 이름 / 작업 그룹'],
  ['system','시스템 관리','services','서비스 상태'],
  ['dns','DNS 관리자','dns-a','정방향 영역 / 새 호스트 (A)'],
  ['dns','DNS 관리자','dns-cname','정방향 영역 / 새 별칭 (CNAME)'],
  ['dns','DNS 관리자','dns-mx','정방향 영역 / 새 메일 교환기 (MX)'],
  ['dns','DNS 관리자','dns-ptr','역방향 영역 / PTR'],
  ['dhcp','DHCP 관리자','dhcp-scope','IPv4 / 새 범위'],
  ['dhcp','DHCP 관리자','dhcp-reservation','IPv4 / 예약'],
  ['dhcp','DHCP 관리자','dhcp-exclusion','IPv4 / 주소 풀 / 제외 범위'],
  ['dhcp','DHCP 관리자','dhcp-leases','IPv4 / 임대 목록'],
  ['iis','웹 서버 관리자','iis-binding','사이트 / 바인딩'],
  ['iis','웹 서버 관리자','iis-logs','사이트 / 로그'],
  ...DESKTOP_EXTRA_PAGES,
  ...ADVANCED_DESKTOP_PAGES
].map(Object.freeze));
export {WINDOWS_PAGES};
const WINDOW_PAGE={
  ...DESKTOP_PAGE_BY_ID,
  ...ADVANCED_DESKTOP_PAGE_BY_ID,
  'win-ip':'ipv4','win-dns-client':'dns-client','win-computer':'computer',
  'win-dns-a':'dns-a','win-dhcp-scope':'dhcp-scope','win-dhcp-reservation':'dhcp-reservation',
  'pr-dns-cname':'dns-cname','pr-dns-mx':'dns-mx','pr-dhcp-exclusion':'dhcp-exclusion','pr-iis-binding':'iis-binding'
};
const toolForGroup={cli:'router',windows:'server',cable:'cable',tcpip:'written',short:'written'};
function routerDefinition(id,n){
  // Isolated two-router lab. Addresses never overlap, including variant 20.
  const a='172.20.'+n+'.', b='172.21.'+n+'.', t='10.200.'+n+'.';
  const lab=makeLab('routing');
  const [r1,r2]=lab.routers;
  Object.assign(r1.ports[0],{ip:a+'1',mask:MASK,up:true});
  Object.assign(r1.ports[1],{ip:t+'1',mask:'255.255.255.252',up:true});
  Object.assign(r2.ports[0],{ip:t+'2',mask:'255.255.255.252',up:true});
  Object.assign(r2.ports[1],{ip:b+'1',mask:MASK,up:true});
  Object.assign(lab.hosts[0],{ip:a+'10',gateway:a+'1',mask:MASK});
  Object.assign(lab.hosts[1],{ip:b+'10',gateway:b+'1',mask:MASK});
  r1.routes=[];r2.routes=[];
  const route1={network:b+'0',mask:MASK,via:t+'2'}, route2={network:a+'0',mask:MASK,via:t+'1'};
  const def={network:'0.0.0.0',mask:'0.0.0.0',via:t+'2'};
  const cmd=r=>'ip route '+r.network+' '+r.mask+' '+r.via;
  const wrap=lines=>['enable','configure terminal',...lines,'end','write memory'];
  const has=(r,route)=>r.routes.some(v=>v.network===route.network&&v.mask===route.mask&&v.via===route.via);
  let title,task,explanation,commands,check;
  if(id==='pr-router-dual'){
    title='본사·지사 간 양방향 정적 경로';
    task='R1에는 '+b+'0/24, R2에는 '+a+'0/24 정적 경로를 각각 상대 라우터를 다음 홉으로 지정하고 두 장비에 저장하시오.';
    explanation='양쪽 목적지의 정적 경로가 필요하며 설정 저장과 PC 간 왕복 연결을 확인합니다.';
    commands={R1:wrap([cmd(route1)]),R2:wrap([cmd(route2)])};
    check=()=>has(r1,route1)&&has(r2,route2);
  }else if(id==='pr-router-recovery'){
    title='포트 장애 및 잘못된 경로 복구';
    r1.ports[0].up=false;r2.ports[1].ip=b+'254';
    const bad={...route1,via:t+'3'};r1.routes=[bad];
    task='R1 g0/0 활성화, R2 g0/1 '+b+'1/24 복구, R1의 잘못된 정적 경로 제거 후 양쪽 목적지 정적 경로 설정 및 두 장비 저장.';
    explanation='물리 포트 상태, 목적지 LAN 게이트웨이, 양방향 라우팅을 함께 확인합니다.';
    commands={R1:wrap(['int g0/0','no shut','exit','no '+cmd(bad),cmd(route1)]),
      R2:wrap(['int g0/1','ip address '+b+'1 '+MASK,'no shut','exit',cmd(route2)])};
    check=()=>r1.ports[0].up&&r2.ports[1].ip===b+'1'&&r2.ports[1].mask===MASK&&has(r1,route1)&&!has(r1,bad)&&has(r2,route2);
  }else if(id==='pr-router-default'){
    title='기본 경로와 지사 반환 경로';
    r2.ports[0].up=false;
    task='R1에는 상대 라우터를 다음 홉으로 하는 기본 경로만 설정하고, R2 g0/0을 활성화한 후 '+a+'0/24 정적 경로를 설정하시오. 두 장비에 저장하시오.';
    explanation='기본 경로는 구체적인 경로가 없을 때 사용하며, 반환 경로도 필요합니다.';
    commands={R1:wrap([cmd(def)]),R2:wrap(['int g0/0','no shut','exit',cmd(route2)])};
    check=()=>has(r1,def)&&r1.routes.length===1&&r2.ports[0].up&&has(r2,route2);
  }else if(id==='pr-router-standard'){
    title='이중 장비 관리 설정';
    r1.routes=[route1];r2.routes=[route2];
    task='R1 이름 HQ-R'+n+', R2 이름 BR-R'+n+'로 변경하시오. R1 g0/0 설명 HQ-LAN, R2 g0/1 설명 BR-LAN을 설정하고, 양쪽 enable secret을 연습용 LAB'+n+'로 지정하여 두 장비 설정을 저장하시오.';
    explanation='장비마다 식별 이름, 설명, 관리자 인증 설정을 개별 적용합니다. 연습용 값은 실제 비밀번호로 사용하지 마세요.';
    commands={R1:wrap(['hostname HQ-R'+n,'enable secret LAB'+n,'int g0/0','description HQ-LAN']),
      R2:wrap(['hostname BR-R'+n,'enable secret LAB'+n,'int g0/1','description BR-LAN'])};
    check=()=>same(r1.hostname,'HQ-R'+n)&&same(r2.hostname,'BR-R'+n)&&same(r1.ports[0].description,'HQ-LAN')&&same(r2.ports[1].description,'BR-LAN')&&r1.enableSecret==='LAB'+n&&r2.enableSecret==='LAB'+n;
  }else if(id==='pr-router-transit-repair'){
    title='라우터 간 연결 장애 복구';

    r1.ports[1].ip=t+'5';
    r2.ports[0].up=false;
    r1.routes=[route1];
    r2.routes=[route2];

    task='라우터 간 연결에 장애가 발생했습니다. R1 g0/1을 '+
      t+'1/30으로 복구하고 R2 g0/0을 활성화하세요. 두 장비 설정을 저장하세요.';

    explanation='라우터 사이 인터페이스의 주소, 마스크, 활성 상태를 확인한 뒤 종단 간 연결을 검사합니다.';

    commands={
      R1:wrap([
        'int g0/1',
        'ip address '+t+'1 255.255.255.252',
        'no shut',
        'exit'
      ]),
      R2:wrap([
        'int g0/0',
        'no shut',
        'exit'
      ])
    };

    check=()=>r1.ports[1].up&&
      r1.ports[1].ip===t+'1'&&
      r1.ports[1].mask==='255.255.255.252'&&
      r2.ports[0].up&&has(r1,route1)&&has(r2,route2);

  }else if(id==='pr-router-route-migration'){
    title='기존 정적 경로 제거 및 교체';

    const obsolete1={
      network:'172.22.'+n+'.0',
      mask:MASK,
      via:t+'2'
    };

    const obsolete2={
      network:'172.23.'+n+'.0',
      mask:MASK,
      via:t+'1'
    };

    r1.routes=[obsolete1];
    r2.routes=[obsolete2];

    task='R1의 '+obsolete1.network+
      '/24 경로와 R2의 '+obsolete2.network+
      '/24 경로를 제거하세요. R1에는 '+b+'0/24, R2에는 '+
      a+'0/24 정적 경로를 상대 라우터를 통해 설정하세요. 두 장비에 저장하세요.';

    explanation='폐기된 경로를 제거하고 현재 목적지와 반환 경로를 정확히 구성해야 합니다.';

    commands={
      R1:wrap(['no '+cmd(obsolete1),cmd(route1)]),
      R2:wrap(['no '+cmd(obsolete2),cmd(route2)])
    };

    check=()=>has(r1,route1)&&has(r2,route2)&&
      !has(r1,obsolete1)&&!has(r2,obsolete2)&&
      r1.routes.length===1&&r2.routes.length===1;

  }else if(id==='pr-router-lan-recovery'){
    title='본사 및 지사 LAN 인터페이스 복구';

    Object.assign(r1.ports[0],{
      ip:a+'254',mask:'255.255.255.128',up:false
    });

    Object.assign(r2.ports[1],{
      ip:b+'254',mask:'255.255.255.128',up:false
    });

    r1.routes=[route1];
    r2.routes=[route2];

    task='R1 g0/0의 주소를 '+a+'1/24, R2 g0/1의 주소를 '+
      b+'1/24로 복구하고 두 인터페이스를 활성화하세요. 양쪽 설정을 저장하세요.';

    explanation='호스트 기본 게이트웨이와 라우터 LAN 주소가 일치해야 하며 서브넷 마스크와 포트 상태도 중요합니다.';

    commands={
      R1:wrap([
        'int g0/0',
        'ip address '+a+'1 '+MASK,
        'no shut',
        'exit'
      ]),
      R2:wrap([
        'int g0/1',
        'ip address '+b+'1 '+MASK,
        'no shut',
        'exit'
      ])
    };

    check=()=>r1.ports[0].up&&r2.ports[1].up&&
      r1.ports[0].ip===a+'1'&&
      r2.ports[1].ip===b+'1'&&
      r1.ports[0].mask===MASK&&
      r2.ports[1].mask===MASK&&
      has(r1,route1)&&has(r2,route2);

  }else return null;

  if(ADVANCED_ROUTER_IDS.includes(id)){
    for(const r of lab.routers)r.saved=false;
  }

  const goal=()=>check()&&lab.routers.every(r=>r.saved===true)&&ping(lab,'PC-A',lab.hosts[1].ip).ok;
  const solution=Object.entries(commands).map(([r,lines])=>r+'\n'+lines.join('\n')).join('\n\n');
  return {question:{id,variant:n,tool:'router',category:'routing',title,task:task+'\n주소 정보: 본사 '+a+'0/24 · 지사 '+b+'0/24 · R1-R2 '+t+'1 ↔ '+t+'2 (/30).',source,explanation,solution},lab,commands,configuration:check,grade:goal};
}
function extraServer(id,n){
  const base='192.168.'+n+'.';
  const bank={
    'pr-dns-cname':['별칭 레코드 등록','kanet.test 영역에 intranet 별칭을 web.kanet.test.로 연결하는 CNAME 레코드를 생성하시오.',[
      field('zone','영역','kanet.test'),field('alias','별칭','intranet'),field('target','정규 이름','web.kanet.test.','text',['web.kanet.test'])
    ],'CNAME은 이름을 다른 정규 도메인 이름으로 연결합니다.'],
    'pr-dns-mx':['메일 교환기 레코드','kanet.test 영역에 mail.kanet.test.를 우선순위 10인 메일 교환기로 등록하시오.',[
      field('zone','영역','kanet.test'),field('exchange','메일 서버','mail.kanet.test.','text',['mail.kanet.test']),field('priority','우선순위','10','number')
    ],'MX는 메일 서버와 우선순위를 지정합니다. 숫자가 낮을수록 우선합니다.'],
    'pr-dhcp-exclusion':['DHCP 제외 범위 설정','이미 존재하는 OFFICE 범위에서 '+base+'110부터 '+base+'119까지를 자동 임대 대상에서 제외하시오.',[
      field('scope','범위 이름','OFFICE'),field('start','제외 시작 IP',base+'110','ip'),field('end','제외 끝 IP',base+'119','ip')
    ],'제외 범위는 DHCP 풀의 특정 주소를 동적 임대하지 않도록 합니다.'],
    'pr-iis-binding':['사내 웹 사이트 바인딩','기존 intranet 사이트에 HTTP, '+base+'10, 포트 8080, 호스트 이름 intranet.kanet.test 바인딩을 적용하시오.',[
      field('site','사이트','intranet'),field('protocol','프로토콜','http'),field('address','IP 주소',base+'10','ip'),field('port','포트','8080','number'),field('host','호스트 이름','intranet.kanet.test')
    ],'HTTP 바인딩은 IP, 포트, 호스트 이름으로 웹 사이트의 요청을 구분합니다.']
  };
  if(!Object.hasOwn(bank,id))return null;
  const [title,task,fields,explanation]=bank[id];
  return {id,variant:n,tool:'server',category:'windows',source,title,task,fields,explanation,solution:fields.map(f=>f.label+': '+f.value).join('\n')};
}
function extraWritten(id,n){
  const bank={
    'pr-written-arp':['동일 네트워크 통신 과정','송신지가 같은 LAN에 있는 목적지로 IPv4 패킷을 보내려 한다. 대상 MAC 주소를 알아내는 프로토콜과 ARP 요청의 전송 방식을 각각 입력하시오.',[
      field('protocol','프로토콜','ARP','text',['Address Resolution Protocol']),
      field('method','전송 방식','브로드캐스트','text',['broadcast','브로드캐스트전송','방송'])
    ],'ARP 요청은 브로드캐스트로 전달되며 대상이 자신의 MAC 주소로 응답합니다.'],
    'pr-written-tcp':['TCP 신뢰성 개념','TCP 연결 설정 방식을 입력하고, 손실된 데이터의 복구 방법을 입력하시오.',[
      field('setup','연결 설정 방식','3-way handshake','text',['3 way handshake','three-way handshake','3웨이핸드셰이크','3단계핸드셰이크','3단계연결설정']),
      field('loss','손실 복구 방법','재전송','text',['retransmission','데이터재전송','손실데이터재전송'])
    ],'TCP는 3-way handshake로 연결을 설정하며 손실된 세그먼트를 재전송합니다.'],
    'pr-written-dhcp':['DHCP 주소 임대 과정','IPv4 DHCP의 초기 주소 임대에서 클라이언트와 서버가 주고받는 네 메시지를 순서대로 입력하시오.',[
      field('one','1단계','DISCOVER','text',['DHCPDISCOVER']),field('two','2단계','OFFER','text',['DHCPOFFER']),
      field('three','3단계','REQUEST','text',['DHCPREQUEST']),field('four','4단계','ACK','text',['DHCPACK'])
    ],'일반적인 신규 주소 임대는 Discover → Offer → Request → ACK 순서입니다.'],
    'pr-written-subnet':['서브넷 정보 산출','192.168.'+n+'.145/27의 네트워크 주소, 브로드캐스트 주소와 일반적인 사용 가능 호스트 수를 입력하시오.',[
      field('network','네트워크 주소','192.168.'+n+'.128','ip'),field('broadcast','브로드캐스트 주소','192.168.'+n+'.159','ip'),field('hosts','호스트 수','30','number',['30개','30대'])
    ],'/27은 블록 크기가 32이며 128~159 블록의 양 끝은 예약되어 있습니다.']
  };
  if(!Object.hasOwn(bank,id))return null;
  const [title,task,fields,explanation]=bank[id];
  return {id,variant:n,tool:'written',category:'short',source,title,task,fields,explanation,solution:fields.map(f=>f.label+': '+f.value).join('\n')};
}
export function getPracticalQuestion(id,variant=10){
  const n=clampVariant(variant);
  if(DESKTOP_PRACTICAL_IDS.includes(id)||
     ADVANCED_DESKTOP_IDS.includes(id))return getDesktopQuestion(id,n);
  if(isCustomRouter(id))return routerDefinition(id,n).question;
  if(NEW_SERVER.includes(id))return extraServer(id,n);
  if(NEW_WRITTEN.includes(id))return extraWritten(id,n);
  const q=createQuestion(id,n);
  if(!q)return null;
  const tool=toolForGroup[getAcademyExamGroup(id)];
  return {...q,tool,solution:q.commands?q.commands.join('\n'):q.fields?q.fields.map(f=>f.label+': '+f.value).join('\n'):q.answer};
}
export function makeExamPlan(random=Math.random){
  function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));[a[i],a[j]]=[a[j],a[i]];}return a;}
  const groups={router:[],server:[],written:[],cable:[]};
  for(const id of PRACTICAL_IDS)groups[getPracticalQuestion(id).tool].push(id);
  const advanced=shuffle(NEW_ROUTER).slice(0,2);
  const selected=[...advanced,...shuffle(groups.router.filter(id=>!advanced.includes(id))).slice(0,1),
    ...shuffle(groups.server).slice(0,EXAM_QUOTAS.server),
    ...shuffle(groups.written).slice(0,EXAM_QUOTAS.written),
    ...shuffle(groups.cable).slice(0,EXAM_QUOTAS.cable)];
  return shuffle(selected).map(id=>({id,variant:10+Math.max(0,Math.min(190,Math.floor(random()*191)))}));
}
export function expectedPracticalApp(id){
  const q=getPracticalQuestion(id);
  return desktopExpectedApplication(q,WINDOW_PAGE[id],WINDOWS_PAGES);
}

export function makeDesktopExamPlan(random=Math.random){
  const plan=makeExamPlan(random);
  const extra=[...DESKTOP_PRACTICAL_IDS];

  for(let i=extra.length-1;i>0;i--){
    const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));
    [extra[i],extra[j]]=[extra[j],extra[i]];
  }

  let cursor=0;

  return plan.map(p=>{
    if(getPracticalQuestion(p.id).tool==='server'&&cursor<3){
      return {...p,id:extra[cursor++]};
    }

    return p;
  });
}

export function makeAdvancedExamPlan(random=Math.random){
  const plan=makeDesktopExamPlan(random);

  function shuffle(list){
    const result=[...list];

    for(let i=result.length-1;i>0;i--){
      const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));
      [result[i],result[j]]=[result[j],result[i]];
    }

    return result;
  }

  const router=shuffle(ADVANCED_ROUTER_IDS)[0];
  const servers=shuffle(ADVANCED_DESKTOP_IDS);

  let routerAdded=false;
  let serverCount=0;

  return plan.map(p=>{
    const tool=getPracticalQuestion(p.id).tool;

    if(tool==='router'&&!routerAdded){
      routerAdded=true;
      return {...p,id:router};
    }

    if(tool==='server'&&
       !DESKTOP_PRACTICAL_IDS.includes(p.id)&&
       serverCount<2){
      return {...p,id:servers[serverCount++]};
    }

    return p;
  });
}

function isValidField(f,value){
  if(f.type==='ip')return /^(0|[1-9][0-9]{0,2})(\.(0|[1-9][0-9]{0,2})){3}$/.test(value)&&ipNumber(value)!==null;
  if(f.type==='mac')return /^([0-9a-f]{12}|(?:[0-9a-f]{2}-){5}[0-9a-f]{2}|(?:[0-9a-f]{2}:){5}[0-9a-f]{2})$/i.test(value);
  if(f.type==='number')return /^\d+$/.test(value)&&Number(value)<=65535;
  return Boolean(value.trim());
}
const fieldMatch=(f,value)=>[f.value,...(f.accepted||[])].some(v=>same(v,value));
const normalizeValue=value=>String(value??'').trim().slice(0,200);

export function getPracticalPageFields(page){
  const id=COMPLETE_PRACTICAL_IDS.find(
    id=>WINDOW_PAGE[id]===page
  );

  const fields=id?getPracticalQuestion(id)?.fields:null;

  if(!fields)return getNeutralDesktopFields(page);

  return fields.map(f=>({
    key:f.key,
    label:f.label,
    type:f.type??'text',
    ...(f.options?{
      options:f.options.map(option=>[...option])
    }:{})
  }));
}

export function validatePracticalFields(fields,draft){
  const values=Object.fromEntries(
    fields.map(f=>[f.key,normalizeValue(draft[f.key])])
  );

  if(!fields.length||
     !fields.every(f=>isValidField(f,values[f.key]))){
    return {
      ok:false,
      message:'비어 있거나 형식이 잘못된 항목이 있습니다.'
    };
  }

  if(Object.hasOwn(values,'start')&&
     Object.hasOwn(values,'end')&&
     ipNumber(values.start)>ipNumber(values.end)){
    return {
      ok:false,
      message:'시작 IP는 종료 IP보다 작거나 같아야 합니다.'
    };
  }

  if(fields.some(f=>f.key==='mask'&&prefix(values.mask)===null)){
    return {
      ok:false,
      message:'연속된 서브넷 마스크를 입력하세요.'
    };
  }

  if(fields.some(f=>
    (f.options&&!f.options.some(o=>o[0]===values[f.key]))||
    (f.key==='port'&&Number(values[f.key])<1)
  )){
    return {
      ok:false,
      message:'설정 항목의 값을 확인하세요.'
    };
  }

  return {
    ok:true,
    message:'가상 서버에 설정을 적용했습니다.'
  };
}

export function practicalCheckLabels(q){
  const labels={tool:'필요한 실습 도구 사용'};

  if(q.tool==='router'){
    labels.configuration='라우터 설정 조건';

    if(isCustomRouter(q.id)){
      labels.saved='양쪽 장비 설정 저장';
      labels.connectivity='PC 간 연결 검사';
    }
  }
  else if(q.tool==='server'){
    labels.applied='설정 적용 여부';
    labels.clean='미적용 변경 사항 없음';

    if(QUESTION_IDS.includes(q.id)){
      labels.configuration='서버 설정 조건';
    }
    else{
      for(const f of q.fields){
        labels['field:'+f.key]=f.label+' 설정';
      }
    }
  }
  else{
    labels.result='과제 채점 조건';
  }

  return labels;
}

export function createPracticalTask(id,variant=10,canEdit=()=>true){
  const q=getPracticalQuestion(id,variant);
  if(!q)return null;
  const base=QUESTION_IDS.includes(id)?createPractice(id,q.variant):null;
  const custom=isCustomRouter(id)?routerDefinition(id,q.variant):null;
  const lab=custom?.lab||base?.lab||null;
  let activeTool=null,firstTool=null,selectedRouter=lab?.routers[0]?.id??null;
  let menuGroup=null,menuPage=null,firstPage=null,usedCorrectTool=false;
  let activeApp=null,firstApp=null;
  let windowsApplied=false,windowsDirty=false,answer='',tester=null;
  let draft=Object.create(null),committed=Object.create(null);
  const wires={a:Array(8).fill(''),b:Array(8).fill('')};
  const stripped={a:false,b:false},crimped={a:false,b:false};
  const logs=Object.create(null);
  if(q.tool==='cable')for(const f of q.fields)if(f.initial)wires[f.key[0]][Number(f.key.slice(1))-1]=f.initial;
  const allow=tool=>canEdit()&&activeTool===tool&&q.tool===tool;
  const validMenu=()=>menuPage===WINDOW_PAGE[id];
  function record(command){
    const label=prompt(lab,selectedRouter);
    const out=execute(lab,selectedRouter,command);
    logs[selectedRouter]=((logs[selectedRouter]||'')+'\n'+label+' '+(label==='Password:'?'••••':command)+'\n'+out.join('\n')).slice(-18000);
    return out;
  }
  function grade(){
    if(!usedCorrectTool)return false;
    if(q.tool==='router')return Boolean(custom?custom.grade():base.grade());
    if(q.tool==='server')return windowsApplied&&!windowsDirty&&Boolean(base?base.grade():q.fields.every(f=>fieldMatch(f,committed[f.key])));
    if(q.tool==='written')return q.fields?q.fields.every(f=>fieldMatch(f,draft[f.key])):base.grade();
    if(q.tool==='cable')return Boolean(crimped.a&&crimped.b&&tester?.complete&&base.grade());
    return false;
  }

  function feedback(){
    const rows=[{key:'tool',ok:usedCorrectTool}];

    const add=(key,ok)=>rows.push({
      key,
      ok:Boolean(ok)
    });

    if(q.tool==='router'){
      add('configuration',custom?custom.configuration():base.grade());

      if(custom){
        add('saved',lab.routers.every(r=>r.saved===true));
        add('connectivity',ping(lab,'PC-A',lab.hosts[1].ip).ok);
      }
    }
    else if(q.tool==='server'){
      add('applied',windowsApplied);
      add('clean',windowsApplied&&!windowsDirty);

      if(base){
        add('configuration',windowsApplied&&base.grade());
      }
      else{
        for(const f of q.fields){
          add('field:'+f.key,
            windowsApplied&&fieldMatch(f,committed[f.key])
          );
        }
      }
    }
    else{
      add('result',grade());
    }

    return rows;
  }

  return {
    question:q,lab,
    get state(){return {activeTool,firstTool,activeApp,firstApp,usedCorrectTool,selectedRouter,menuGroup,menuPage,firstPage,
      draft:{...draft},committed:{...committed},windowsApplied,windowsDirty,answer,
      wires:copy(wires),stripped:{...stripped},crimped:{...crimped},tester:tester?copy(tester):null};},
    selectTool(tool){if(!canEdit()||!PRACTICAL_TOOLS.some(t=>t.id===tool))return false;
      if(firstTool===null)firstTool=tool;activeTool=tool;activeApp=null;if(tool===q.tool)usedCorrectTool=true;return true;},
    selectApplication(id){
      const app=getDesktopApp(id);

      if(!canEdit()||!app)return false;

      if(firstApp===null)firstApp=id;
      if(firstTool===null)firstTool=app.tool;

      activeApp=id;
      activeTool=app.tool;
      menuGroup=app.group??null;
      menuPage=null;

      if(app.tool===q.tool)usedCorrectTool=true;

      return true;
    },
    leaveTool(){if(!canEdit())return false;activeTool=null;activeApp=null;return true;},
    selectRouter(router){if(!allow('router')||!lab.routers.some(r=>r.id===router))return false;selectedRouter=router;return true;},
    getPrompt:()=>lab?prompt(lab,selectedRouter):'',
    getLog:()=>logs[selectedRouter]||'KANET Console · '+selectedRouter,
    runCLI(input){const c=String(input??'').trim();if(!allow('router')||!c||c.length>200)return false;return record(c);},
    inspect:()=>lab?inspectRouter(lab,selectedRouter):null,
    testNetwork:()=>lab?ping(lab,lab.hosts[0].id,lab.hosts[1].ip):null,
    openMenu(group){if(!canEdit()||activeTool!=='server'||(activeApp&&getDesktopApp(activeApp)?.group!==group)||!WINDOWS_PAGES.some(r=>r[0]===group))return false;menuGroup=group;menuPage=null;return true;},
    openPage(page){if(!canEdit()||activeTool!=='server'||!WINDOWS_PAGES.some(r=>r[0]===menuGroup&&r[2]===page))return false;
      if(firstPage===null)firstPage=page;menuPage=page;return true;},
    menuMatches:()=>q.tool==='server'&&validMenu(),
    setField(key,value){if(!(allow('server')&&validMenu()||allow('written')))return false;
      const f=q.fields?.find(f=>f.key===key);if(!f)return false;
      const v=normalizeValue(value);if(q.tool==='server'&&(draft[key]??'')!==v)windowsDirty=true;
      draft[key]=v;return true;},
    applyWindows(){
      if(!allow('server')||!validMenu())return {ok:false,message:'현재 메뉴에서 설정할 수 없습니다.'};
      const validation=validatePracticalFields(q.fields,draft);
      if(!validation.ok)return validation;

       if(base)for(const f of q.fields)base.setField(f.key,draft[f.key]);
      committed={...draft};windowsApplied=true;windowsDirty=false;
      return {ok:true,message:'가상 서버에 설정을 적용했습니다.'};
    },
    setAnswer(value){if(!allow('written')||q.fields)return false;answer=normalizeValue(value);base.run(answer);return true;},
    strip(side){if(!allow('cable')||!Object.hasOwn(wires,side)||crimped[side])return false;stripped[side]=true;tester=null;return true;},
    wire(side,pin,color){if(!allow('cable')||!Object.hasOwn(wires,side)||!stripped[side]||crimped[side]||!Number.isInteger(pin)||pin<1||pin>8||color!==''&&!WIRE_COLORS.some(c=>c[0]===color))return false;
      wires[side][pin-1]=color;tester=null;return true;},
    crimp(side){if(!allow('cable')||!Object.hasOwn(wires,side)||!stripped[side]||wires[side].some(v=>!v)||new Set(wires[side]).size!==8)return false;
      crimped[side]=true;tester=null;return true;},
    redo(side){if(!allow('cable')||!Object.hasOwn(wires,side))return false;crimped[side]=false;stripped[side]=false;tester=null;return true;},
    testCable(){if(!allow('cable')||!crimped.a||!crimped.b)return null;
      const map=wires.a.map(color=>wires.b.indexOf(color)+1);
      for(const side of ['a','b'])wires[side].forEach((v,i)=>base.setField(side+(i+1),v));
      tester={complete:map.every(n=>n>0)&&new Set(map).size===8,map};return copy(tester);},
    grade,
    result(includeChecks=false){
      const answered=q.tool==='router'?Object.values(logs).some(Boolean):q.tool==='server'?windowsApplied:
        q.tool==='written'?(q.fields?Object.values(draft).some(Boolean):Boolean(answer)):Boolean(tester);
      return {id,variant:q.variant,tool:q.tool,title:q.title,firstTool,firstPage,correct:grade(),answered,
        toolCorrect:firstTool===q.tool,menuCorrect:q.tool==='server'?firstPage===WINDOW_PAGE[id]:null,
        ...(firstApp?{firstApp,applicationCorrect:firstApp===expectedPracticalApp(id)}:{}),
        ...(includeChecks?{checks:feedback()}:{} )};
    }
  };
}

function summarize(rows){
  const counts=Object.fromEntries(PRACTICAL_TOOLS.map(t=>[t.id,{total:0,correct:0,firstTool:0}]));
  for(const row of rows){
    const g=counts[row.tool];g.total++;
    if(row.correct)g.correct++;if(row.toolCorrect)g.firstTool++;
  }
  return {counts,score:Math.round(100*rows.filter(r=>r.correct).length/rows.length)};
}
function cleanHistory(entry){
  if(!entry||typeof entry.sessionId!=='string'||!Number.isFinite(entry.finishedAt)||!['practice','exam'].includes(entry.mode)||
    !Array.isArray(entry.results)||!entry.results.length||entry.results.length>18||
    !entry.results.every(r=>r&&COMPLETE_PRACTICAL_IDS.includes(r.id)&&Number.isInteger(r.variant)&&r.variant>=10&&r.variant<=200&&typeof r.correct==='boolean')||
    new Set(entry.results.map(r=>r.id)).size!==entry.results.length)return null;
  const rows=entry.results.map(r=>{
    const q=getPracticalQuestion(r.id,r.variant);
    const firstTool=PRACTICAL_TOOLS.some(t=>t.id===r.firstTool)?r.firstTool:null;
    const firstPage=WINDOWS_PAGES.some(p=>p[2]===r.firstPage)?r.firstPage:null;
    const firstApp=getDesktopApp(r.firstApp)?.id??null;

    const checks=[];
    const labels=practicalCheckLabels(q);

    if(Array.isArray(r.checks)){
      for(const key of Object.keys(labels)){
        const check=r.checks.slice(0,32).find(c=>
          c?.key===key&&typeof c.ok==='boolean'
        );

        if(check)checks.push({key,ok:check.ok});
      }
    }
    return {id:r.id,variant:r.variant,title:q.title,tool:q.tool,firstTool,firstPage,
      correct:r.correct,answered:r.answered===true,toolCorrect:firstTool===q.tool,
      menuCorrect:q.tool==='server'?firstPage===WINDOW_PAGE[r.id]:null,
      ...(firstApp?{firstApp,applicationCorrect:firstApp===expectedPracticalApp(r.id)}:{}),
      ...(checks.length?{checks}:{})};
  });
  return {sessionId:entry.sessionId,mode:entry.mode,finishedAt:entry.finishedAt,
    reason:['submitted','timeout','closed'].includes(entry.reason)?entry.reason:'submitted',
    results:rows,...summarize(rows),legacySaved:entry.legacySaved!==false,historySaved:entry.historySaved!==false};
}
export const PRACTICAL_HISTORY_KEY='kanet-practical-history-v1';
export function createPracticalHistory(storage){
  let entries=[];
  try{
    const raw=JSON.parse(storage.getItem(PRACTICAL_HISTORY_KEY)||'[]');
    if(Array.isArray(raw))entries=raw.slice(0,100).map(cleanHistory).filter(Boolean).slice(0,30);
  }catch{}
  return {
    list:()=>copy(entries),
    save(result){
      const clean=cleanHistory(result);if(!clean)return false;
      if(entries.some(e=>e.sessionId===clean.sessionId))return true;
      entries=[clean,...entries].slice(0,30);
      try{storage.setItem(PRACTICAL_HISTORY_KEY,JSON.stringify(entries));return true;}catch{return false;}
    },
    applicationWrong(){
      const seen=new Set(),result=[];

      for(const entry of entries){
        for(const row of entry.results){
          if(!row.firstApp||seen.has(row.id))continue;
          seen.add(row.id);

          if(row.applicationCorrect===false){
            result.push({...row});
          }
        }
      }

      return copy(result);
    },
    wrong(){const seen=new Set(),result=[];for(const entry of entries)for(const row of entry.results){
      if(seen.has(row.id))continue;seen.add(row.id);if(!row.correct)result.push({...row});
    }return copy(result);}
  };
}
export function createPracticalSession({plan,mode='practice',now=Date.now,legacyStore=null,history=null,sessionId=null}={}){
  if(!['practice','exam'].includes(mode)||!Array.isArray(plan)||!plan.length||plan.length>18||mode==='practice'&&plan.length!==1||new Set(plan.map(x=>x?.id)).size!==plan.length||!plan.every(x=>x&&COMPLETE_PRACTICAL_IDS.includes(x.id)))throw Error('Invalid practical plan');
  const start=now(),deadline=mode==='exam'?start+EXAM_MINUTES*60000:null;
  let result=null;
  const active=()=>!result&&(deadline===null||now()<deadline);
  const tasks=plan.map(p=>createPracticalTask(p.id,p.variant,active));
  const uniqueId=sessionId||'pr-'+start+'-'+Math.random().toString(36).slice(2,12);
  return {
    mode,deadline,tasks,
    remaining:()=>deadline===null?null:Math.max(0,Math.ceil((deadline-now())/1000)),
    active,
    finish(reason='submitted'){
      if(result)return copy(result);
      const rows=tasks.map(t=>t.result(true));
      result={sessionId:uniqueId,mode,finishedAt:now(),reason:deadline!==null&&now()>=deadline?'timeout':reason,
        results:rows,...summarize(rows),legacySaved:true,historySaved:true};
      if(legacyStore)for(const r of rows)if(QUESTION_IDS.includes(r.id)&&!legacyStore.record(r.id,r.correct))result.legacySaved=false;
      if(history)result.historySaved=history.save(result);
      return copy(result);
    }
  };
}