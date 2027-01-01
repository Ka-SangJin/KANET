export const DESKTOP_APPLICATIONS=Object.freeze([
  {id:'network',label:'네트워크 연결',icon:'IP',color:'#397f9e',tool:'server',group:'network'},
  {id:'dns',label:'DNS 관리자',icon:'DNS',color:'#6479a7',tool:'server',group:'dns'},
  {id:'dhcp',label:'DHCP 관리자',icon:'DHCP',color:'#397f83',tool:'server',group:'dhcp'},
  {id:'iis',label:'웹 서버 관리자',icon:'WEB',color:'#5579ac',tool:'server',group:'iis'},
  {id:'ftp',label:'FTP 관리자',icon:'FTP',color:'#aa8353',tool:'server',group:'ftp'},
  {id:'users',label:'로컬 사용자 및 그룹',icon:'USR',color:'#8e71a1',tool:'server',group:'users'},
  {id:'system',label:'시스템 관리',icon:'SYS',color:'#71828c',tool:'server',group:'system'},
  {id:'router',label:'라우터 콘솔',icon:'>_',color:'#405f73',tool:'router'},
  {id:'written',label:'답안 작성',icon:'TXT',color:'#77907d',tool:'written'},
  {id:'cable',label:'케이블 작업대',icon:'LAN',color:'#a17d55',tool:'cable'}
].map(Object.freeze));

export function getDesktopApp(id){
  return DESKTOP_APPLICATIONS.find(a=>a.id===id)??null;
}

export const DESKTOP_EXTRA_PAGES=Object.freeze([
  ['ftp','FTP 관리자','ftp-site','FTP 사이트 / 새 사이트'],
  ['ftp','FTP 관리자','ftp-access','FTP 사이트 / 접근 권한'],
  ['users','로컬 사용자 및 그룹','user-create','사용자 / 새 사용자'],
  ['users','로컬 사용자 및 그룹','group-member','그룹 / 구성원 추가'],
  ['iis','웹 서버 관리자','iis-site','사이트 / 새 웹 사이트']
].map(Object.freeze));

export const DESKTOP_PAGE_BY_ID=Object.freeze({
  'pr-dns-ptr':'dns-ptr',
  'pr-ftp-site':'ftp-site',
  'pr-user-create':'user-create',
  'pr-group-member':'group-member',
  'pr-service-startup':'services',
  'pr-iis-site':'iis-site'
});

export const DESKTOP_PRACTICAL_IDS=Object.freeze(
  Object.keys(DESKTOP_PAGE_BY_ID)
);

export const ADVANCED_DESKTOP_PAGE_BY_ID=Object.freeze({
  'pr-dns-zone-create':'dns-zone',
  'pr-dhcp-options':'dhcp-options',
  'pr-ftp-permission':'ftp-access',
  'pr-iis-logging':'iis-logs'
});

export const ADVANCED_DESKTOP_IDS=Object.freeze(
  Object.keys(ADVANCED_DESKTOP_PAGE_BY_ID)
);

export const ADVANCED_DESKTOP_PAGES=Object.freeze([
  ['dns','DNS 관리자','dns-zone','정방향 영역 / 새 영역'],
  ['dhcp','DHCP 관리자','dhcp-options','IPv4 / 범위 옵션']
].map(Object.freeze));

const field=(key,label,value,type='text',options=null)=>({
  key,label,value,type,...(options?{options}:{})
});

const opts=(...values)=>values.map(v=>[v,v]);

export function getDesktopQuestion(id,n){
  if(!DESKTOP_PRACTICAL_IDS.includes(id)&&
     !ADVANCED_DESKTOP_IDS.includes(id))return null;

  n=Math.max(10,Math.min(200,Math.floor(Number(n)||10)));

  const address='192.168.'+n+'.10';

  const bank={
    'pr-dns-zone-create':{
      title:'DNS 정방향 조회 영역 생성',
      task:'branch'+n+'.kanet.test 영역을 표준 주 영역으로 생성하세요.',
      fields:[
        field('zone','영역 이름','branch'+n+'.kanet.test'),
        field('zoneType','영역 유형','primary','text',[
          ['primary','주 영역'],
          ['secondary','보조 영역'],
          ['stub','스텁 영역']
        ])
      ],
      explanation:'주 영역은 DNS 영역 데이터를 관리하는 기본 영역입니다.'
    },
    'pr-dhcp-options':{
      title:'DHCP 범위 옵션 구성',
      task:'OFFICE'+n+' 범위의 기본 게이트웨이를 192.168.'+n+
        '.1, DNS 서버를 192.168.'+n+'.10으로 설정하세요.',
      fields:[
        field('scope','범위 이름','OFFICE'+n),
        field('gateway','003 라우터','192.168.'+n+'.1','ip'),
        field('dns','006 DNS 서버','192.168.'+n+'.10','ip')
      ],
      explanation:'DHCP 범위 옵션으로 클라이언트에 기본 게이트웨이와 DNS 주소를 제공합니다.'
    },
    'pr-ftp-permission':{
      title:'FTP 사용자 접근 권한 설정',
      task:'FTP 사용자 netuser'+n+'에게 읽기 및 쓰기 권한을 부여하세요.',
      fields:[
        field('username','사용자','netuser'+n),
        field('access','접근 권한','both','text',[
          ['read','읽기'],
          ['write','쓰기'],
          ['both','읽기 및 쓰기']
        ])
      ],
      explanation:'FTP 접근 권한은 사용자별 파일 읽기 및 쓰기 작업을 제어합니다.'
    },
    'pr-iis-logging':{
      title:'IIS 웹 사이트 로그 구성',
      task:'WEB'+n+' 사이트의 로그 형식을 W3C로 지정하고 로그 디렉터리를 C:\\Logs\\WEB'+n+'로 설정하세요.',
      fields:[
        field('site','사이트 이름','WEB'+n),
        field('path','로그 경로','C:\\Logs\\WEB'+n),
        field('format','로그 형식','w3c','text',[
          ['w3c','W3C'],
          ['iis','IIS'],
          ['ncsa','NCSA']
        ])
      ],
      explanation:'웹 서버 로그는 요청 기록을 보관하여 장애 및 접근 문제 분석에 활용할 수 있습니다.'
    },
    'pr-dns-ptr':{
      title:'역방향 DNS 레코드',
      task:'IP 주소 '+address+
        '의 역방향 조회 결과가 host'+n+'.kanet.test가 되도록 설정하세요.',
      fields:[
        field('ip','IP 주소',address,'ip'),
        field('hostname','호스트 이름','host'+n+'.kanet.test')
      ],
      explanation:'DNS PTR 레코드는 IP 주소를 호스트 이름으로 역방향 조회할 때 사용합니다.'
    },
    'pr-ftp-site':{
      title:'FTP 사이트 구성',
      task:'FTP'+n+' 사이트를 생성하세요. 주소 '+address+
        ', 포트 21, 경로 C:\\Data\\FTP'+n+
        ', 익명 인증 비활성화, 읽기 권한으로 설정하세요.',
      fields:[
        field('name','사이트 이름','FTP'+n),
        field('ip','바인딩 IP',address,'ip'),
        field('port','포트','21','number'),
        field('path','실제 경로','C:\\Data\\FTP'+n),
        field('anonymous','익명 인증','no','text',[
          ['yes','활성화'],['no','비활성화']
        ]),
        field('access','권한','read','text',[
          ['read','읽기'],['write','쓰기'],['both','읽기 및 쓰기']
        ])
      ],
      explanation:'FTP 사이트에는 바인딩 주소, 서비스 포트, 실제 경로 및 접근 권한이 필요합니다.'
    },
    'pr-user-create':{
      title:'로컬 사용자 생성',
      task:'사용자 계정 netuser'+n+
        '을 생성하고 표시 이름을 Network User '+n+
        '으로 설정하세요. 계정 활성화 및 다음 로그인 시 암호 변경을 설정하세요.',
      fields:[
        field('username','사용자 이름','netuser'+n),
        field('displayName','전체 이름','Network User '+n),
        field('active','계정 상태','yes','text',[
          ['yes','활성화'],['no','비활성화']
        ]),
        field('changePassword','다음 로그인 시 암호 변경','yes','text',[
          ['yes','사용'],['no','사용 안 함']
        ])
      ],
      explanation:'로컬 사용자 관리에서 계정과 로그인 정책을 구성할 수 있습니다.'
    },
    'pr-group-member':{
      title:'로컬 그룹 구성원',
      task:'사용자 netuser'+n+
        '을 Remote Desktop Users 그룹의 구성원으로 추가하세요.',
      fields:[
        field('group','그룹','Remote Desktop Users','text',opts(
          'Administrators','Users','Guests','Remote Desktop Users'
        )),
        field('username','추가할 사용자','netuser'+n)
      ],
      explanation:'그룹 구성원으로 등록하면 해당 그룹에 부여된 권한을 사용할 수 있습니다.'
    },
    'pr-service-startup':{
      title:'서비스 시작 유형',
      task:'Print Spooler 서비스의 시작 유형을 수동으로 변경하고 현재 서비스를 중지하세요.',
      fields:[
        field('service','서비스 이름','Print Spooler','text',opts(
          'Print Spooler','DNS Client','DHCP Client','Windows Time'
        )),
        field('startup','시작 유형','manual','text',[
          ['automatic','자동'],['manual','수동'],['disabled','사용 안 함']
        ]),
        field('status','서비스 상태','stopped','text',[
          ['running','실행 중'],['stopped','중지됨']
        ])
      ],
      explanation:'서비스 시작 유형과 현재 실행 상태는 서로 다른 설정입니다.'
    },
    'pr-iis-site':{
      title:'웹 사이트 생성',
      task:'WEB'+n+' 웹 사이트를 생성하세요. IP '+address+
        ', HTTP 포트 8080, 실제 경로 C:\\Web\\Site'+n+
        ', 호스트 이름 web'+n+'.kanet.test를 사용하세요.',
      fields:[
        field('name','사이트 이름','WEB'+n),
        field('ip','IP 주소',address,'ip'),
        field('protocol','프로토콜','http','text',[
          ['http','HTTP'],['https','HTTPS']
        ]),
        field('port','포트','8080','number'),
        field('path','실제 경로','C:\\Web\\Site'+n),
        field('hostname','호스트 이름','web'+n+'.kanet.test')
      ],
      explanation:'웹 사이트는 프로토콜, IP, 포트, 호스트 이름 및 실제 파일 경로를 통해 구성됩니다.'
    }
  };

  const q=bank[id];

  return {
    ...q,
    id,
    variant:n,
    tool:'server',
    category:'windows',
    source:'KANET 자체 제작 가상 실습 문제',
    solution:q.fields.map(f=>f.label+': '+f.value).join('\n')
  };
}

export function desktopExpectedApplication(question,page,windowsPages){
  if(!question)return null;

  if(question.tool!=='server'){
    return getDesktopApp(question.tool)?.id??null;
  }

  const group=windowsPages.find(p=>p[2]===page)?.[0];

  return DESKTOP_APPLICATIONS.find(a=>a.group===group)?.id??null;
}

export function desktopMenuEntries(pages,group,path=[]){
  const entries=new Map();

  for(const p of pages){
    if(p[0]!==group)continue;

    const parts=p[3].split(' / ');

    if(path.some((part,i)=>parts[i]!==part))continue;
    if(path.length>=parts.length)continue;

    const label=parts[path.length];

    if(path.length===parts.length-1){
      entries.set('page:'+p[2],{
        kind:'page',label,id:p[2]
      });
    }
    else{
      entries.set('folder:'+label,{
        kind:'folder',label,path:[...path,label]
      });
    }
  }

  return [...entries.values()];
}

const neutralFields={
  ipv4:[['ip','IP 주소'],['mask','서브넷 마스크'],['gateway','기본 게이트웨이']],
  'dns-client':[['primary','기본 DNS'],['secondary','보조 DNS']],
  computer:[['name','컴퓨터 이름'],['group','작업 그룹']],
  services:[['name','서비스 이름'],['startup','시작 유형'],['status','상태']],
  'dns-a':[['name','이름'],['ip','IP 주소']],
  'dns-cname':[['alias','별칭'],['target','대상 이름']],
  'dns-mx':[['name','메일 서버'],['priority','우선순위']],
  'dns-ptr':[['ip','IP 주소'],['hostname','호스트 이름']],
  'dhcp-scope':[['name','범위 이름'],['start','시작 IP'],['end','종료 IP'],['mask','서브넷 마스크']],
  'dhcp-reservation':[['name','예약 이름'],['ip','IP 주소'],['mac','MAC 주소']],
  'dhcp-exclusion':[['start','시작 IP'],['end','종료 IP']],
  'dhcp-leases':[['ip','임대 IP'],['client','클라이언트 이름']],
  'iis-binding':[['protocol','프로토콜'],['ip','IP 주소'],['port','포트'],['hostname','호스트 이름']],
  'iis-logs':[['path','로그 경로'],['format','로그 형식']],
  'iis-site':[['name','사이트 이름'],['ip','IP 주소'],['protocol','프로토콜'],['port','포트'],['path','실제 경로'],['hostname','호스트 이름']],
  'ftp-site':[['name','사이트 이름'],['ip','바인딩 IP'],['port','포트'],['path','실제 경로'],['anonymous','익명 인증'],['access','권한']],
  'ftp-access':[['username','사용자'],['access','접근 권한']],
  'user-create':[['username','사용자 이름'],['displayName','전체 이름'],['active','계정 상태'],['changePassword','암호 변경']],
  'group-member':[['group','그룹'],['username','추가할 사용자']]
};

export function getNeutralDesktopFields(page){
  return (neutralFields[page]??[]).map(([key,label])=>({
    key,label,type:'text'
  }));
}
