const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=value=>JSON.parse(JSON.stringify(value));

const specs=[];

function define(
  id,mapId,title,label,task,help,difficulty,
  initial,checks,execute
){
  const index=specs.filter(s=>s.definition.mapId===mapId).length;

  specs.push({
    definition:Object.freeze({
      id,mapId,title,label,task,difficulty,
      xp:[0,25,40,50][difficulty],
      x:[152,312,800][index],
      y:448,
      help:Object.freeze(['status',...help,'verify'])
    }),
    initial,checks,execute
  });
}

function search(values,target,algorithm){
  let comparisons=0;

  if(algorithm==='linear'){
    for(let i=0;i<values.length;i++){
      comparisons++;
      if(values[i]===target)return {index:i,comparisons};
    }
  }else if(algorithm==='binary'){
    let left=0,right=values.length-1;

    while(left<=right){
      const mid=Math.floor((left+right)/2);
      comparisons++;

      if(values[mid]===target)return {index:mid,comparisons};

      if(values[mid]<target)left=mid+1;
      else right=mid-1;
    }
  }

  return {index:-1,comparisons};
}

const searchCases=[
  {values:Array.from({length:64},(_,i)=>i*2),target:126},
  {values:Array.from({length:64},(_,i)=>i*2),target:63},
  {values:[2,4,8,16,32],target:4},
  {values:[],target:1}
];

const softwareCases={
  normal:{input:8,expected:true},
  boundary:{input:0,expected:true},
  invalid:{input:-1,expected:false},
  empty:{input:null,expected:false}
};

const pipelineSource=[
  {id:1,units:3,price:1200},
  {id:2,units:2,price:2500},
  {id:3,units:5,price:800}
];

const pipelineExpected=pipelineSource.map(r=>({
  id:r.id,total:r.units*r.price
}));

// STEP 506-510: Linux and system operations.

define(
  'linux-process','hq-cloud',
  'Linux 프로세스 장애 분석','프로세스 관리',
  '프로세스 상태를 조회하고 CPU를 과도하게 사용하는 오류 프로세스 job-stuck만 종료하세요. web과 scheduler는 보존하세요.',
  ['ps','process stop PID','process restart web'],
  2,
  ()=>({
    processes:[
      {pid:42,name:'web',cpu:20},
      {pid:77,name:'job-stuck',cpu:85},
      {pid:91,name:'scheduler',cpu:5}
    ]
  }),
  s=>[
    ['오류 프로세스 종료',!s.processes.some(p=>p.pid===77)],
    ['웹 서비스 보존',s.processes.some(p=>p.pid===42)],
    ['스케줄러 보존',s.processes.some(p=>p.pid===91)],
    ['CPU 부하 정상',s.processes.reduce((a,p)=>a+p.cpu,0)<=30]
  ],
  (s,c,change)=>{
    if(c==='ps')return JSON.stringify(s.processes,null,2);

    const m=c.match(/^process stop (42|77|91)$/);

    if(m){
      const pid=Number(m[1]);

      if(!s.processes.some(p=>p.pid===pid))return '% Process not found';

      return change(()=>{
        s.processes=s.processes.filter(p=>p.pid!==pid);
      });
    }

    if(c==='process restart web'){
      return change(()=>{
        s.processes=s.processes.filter(p=>p.pid!==42);
        s.processes.push({pid:42,name:'web',cpu:20});
      });
    }

    return null;
  }
);

define(
  'linux-disk','hq-cloud',
  '디스크 공간 부족 해결','디스크 관리',
  '가상 디스크의 app.log를 압축하고 cache.tmp를 정리하세요. archive.zip을 보존하며 여유 공간을 40% 이상 확보하세요.',
  ['df','du','disk rotate app.log','disk clean cache.tmp'],
  2,
  ()=>({
    capacity:1500,
    files:{'app.log':700,'cache.tmp':200,'archive.zip':400}
  }),
  s=>[
    ['로그 압축',s.files['app.log']===100],
    ['캐시 정리',s.files['cache.tmp']===0],
    ['아카이브 보존',s.files['archive.zip']===400],
    ['여유 공간 확보',
      s.capacity-Object.values(s.files).reduce((a,b)=>a+b,0)>=600]
  ],
  (s,c,change)=>{
    if(c==='df'){
      const used=Object.values(s.files).reduce((a,b)=>a+b,0);

      return 'Used: '+used+' MiB / Free: '+(s.capacity-used)+' MiB';
    }

    if(c==='du')return JSON.stringify(s.files,null,2);

    if(c==='disk rotate app.log'){
      return change(()=>{s.files['app.log']=100;});
    }

    if(c==='disk clean cache.tmp'){
      return change(()=>{s.files['cache.tmp']=0;});
    }

    if(c==='disk remove archive.zip'){
      return change(()=>{delete s.files['archive.zip'];});
    }

    return null;
  }
);

define(
  'linux-service-chain','hq-cloud',
  '서비스 의존성 복구','의존성 복구',
  '데이터베이스를 먼저 실행하고 애플리케이션을 시작하세요. 두 서비스의 정상 응답을 각각 검증하세요.',
  ['service start db','service start app','service stop db|app',
   'probe db','probe app'],
  3,
  ()=>({db:false,app:false,probes:{}}),
  s=>[
    ['DB 실행',s.db],
    ['애플리케이션 실행',s.app],
    ['DB 응답 검증',s.probes.db===true],
    ['앱 응답 검증',s.probes.app===true]
  ],
  (s,c,change)=>{
    const m=c.match(/^service (start|stop) (db|app)$/);

    if(m){
      const start=m[1]==='start',service=m[2];

      if(start&&service==='app'&&!s.db){
        return '% Database dependency unavailable';
      }

      return change(()=>{
        s[service]=start;

        if(!s.db)s.app=false;

        s.probes={};
      });
    }

    const probe=c.match(/^probe (db|app)$/);

    if(probe){
      const valid=probe[1]==='db'?s.db:s.db&&s.app;

      return change(()=>{
        s.probes[probe[1]]=valid;
      },valid?'PASS: Service responding':'FAIL: Service unavailable');
    }

    return null;
  }
);

// STEP 511-520: algorithms, debugging and testing.

define(
  'algorithm-search','hq-development',
  '이진 탐색 성능 최적화','알고리즘',
  '정렬된 배열을 탐색하는 프로그램이 느립니다. 알고리즘을 선택하고 4개 테스트를 실행해 최대 비교 횟수를 7회 이하로 줄이세요.',
  ['algo choose linear|binary','algo test'],
  2,
  ()=>({algorithm:'linear',results:[]}),
  s=>[
    ['전체 테스트 실행',s.results.length===searchCases.length],
    ['검색 결과 정확',
      s.results.length===searchCases.length&&s.results.every((r,i)=>
        r.index===searchCases[i].values.indexOf(searchCases[i].target))],
    ['비교 횟수 최적화',
      s.results.length===searchCases.length&&
      s.results.every(r=>r.comparisons<=7)]
  ],
  (s,c,change)=>{
    const m=c.match(/^algo choose (linear|binary)$/);

    if(m){
      return change(()=>{
        s.algorithm=m[1];
        s.results=[];
      });
    }

    if(c==='algo test'){
      return change(()=>{
        s.results=searchCases.map(t=>
          search(t.values,t.target,s.algorithm));
      },()=>JSON.stringify(s.results,null,2));
    }

    return null;
  }
);

define(
  'software-debug','hq-development',
  '할인 계산 경계값 디버깅','디버깅',
  '10000원 이상 구매 시 10% 할인이 적용되어야 합니다. 경계값 오류를 수정하고 4개 가격 테스트를 통과하세요.',
  ['code show','code comparison gt|gte','test run'],
  2,
  ()=>({comparison:'gt',results:[]}),
  s=>[
    ['경계 조건 수정',s.comparison==='gte'],
    ['전체 단위 테스트 성공',
      same(s.results,[9999,9000,18000,0])]
  ],
  (s,c,change)=>{
    if(c==='code show'){
      return 'discount = amount '+(s.comparison==='gt'?'>':'>=')+' 10000';
    }

    const m=c.match(/^code comparison (gt|gte)$/);

    if(m){
      return change(()=>{
        s.comparison=m[1];
        s.results=[];
      });
    }

    if(c==='test run'){
      return change(()=>{
        s.results=[9999,10000,20000,0].map(amount=>{
          const discount=s.comparison==='gt'?amount>10000:amount>=10000;

          return discount?Math.floor(amount*0.9):amount;
        });
      },()=>JSON.stringify(s.results));
    }

    return null;
  }
);

define(
  'software-regression','hq-development',
  '자동화 회귀 테스트 설계','회귀 테스트',
  '정상, 경계값, 음수, 빈 입력 테스트를 등록하세요. 기존 버그를 테스트로 재현한 후 수정하고 전체 테스트를 통과하세요.',
  ['test add normal|boundary|invalid|empty','test run','test patch'],
  3,
  ()=>({cases:[],fixed:false,detected:false,results:[]}),
  s=>[
    ['4개 테스트 설계',Object.keys(softwareCases).every(k=>s.cases.includes(k))],
    ['기존 결함 재현',s.detected],
    ['결함 수정',s.fixed],
    ['전체 테스트 통과',
      s.results.length===4&&s.results.every(r=>r.passed)]
  ],
  (s,c,change)=>{
    const m=c.match(/^test add (normal|boundary|invalid|empty)$/);

    if(m){
      return change(()=>{
        if(!s.cases.includes(m[1]))s.cases.push(m[1]);
        s.results=[];
      });
    }

    if(c==='test run'){
      return change(()=>{
        s.results=s.cases.map(id=>{
          const t=softwareCases[id];

          const actual=Number.isInteger(t.input)&&
            (s.fixed?t.input>=0:t.input>0);

          return {id,actual,expected:t.expected,passed:actual===t.expected};
        });

        if(!s.fixed&&s.results.some(r=>!r.passed))s.detected=true;
      },()=>JSON.stringify(s.results,null,2));
    }

    if(c==='test patch'){
      if(!s.detected)return '% Reproduce the defect first';

      return change(()=>{
        s.fixed=true;
        s.results=[];
      });
    }

    return null;
  }
);

// STEP 521-525: data engineering and pipeline operations.

define(
  'data-clean','hq-data',
  '데이터 중복 및 결측 정제','데이터 정제',
  '중복 고객 ID와 결측 데이터 행을 제거하고 정상적인 3개 기록을 유지하세요.',
  ['clean dedup','clean missing'],
  1,
  ()=>({
    rows:[
      {id:1,value:12},{id:2,value:20},
      {id:2,value:20},{id:3,value:30},
      {id:4,value:null}
    ]
  }),
  s=>[
    ['중복 제거',new Set(s.rows.map(r=>r.id)).size===s.rows.length],
    ['결측 제거',s.rows.every(r=>r.value!==null)],
    ['정상 기록 보존',same(s.rows,[
      {id:1,value:12},{id:2,value:20},{id:3,value:30}
    ])]
  ],
  (s,c,change)=>{
    if(c==='clean dedup'){
      return change(()=>{
        s.rows=[...new Map(s.rows.map(r=>[r.id,r])).values()];
      });
    }

    if(c==='clean missing'){
      return change(()=>{
        s.rows=s.rows.filter(r=>r.value!==null);
      });
    }

    return null;
  }
);

define(
  'data-validation','hq-data',
  '데이터 품질 검증','품질 검증',
  'ID 필수 조건과 점수 0~100 범위 규칙을 설정하세요. 정상 기록 a,c를 통과시키고 b,d를 거부하세요.',
  ['validate required id','validate range MIN MAX','validate run'],
  2,
  ()=>({
    rows:[
      {row:'a',id:1,score:40},
      {row:'b',id:2,score:120},
      {row:'c',id:3,score:0},
      {row:'d',id:null,score:50}
    ],
    required:false,range:null,result:null
  }),
  s=>[
    ['필수 필드 적용',s.required===true],
    ['유효 범위 적용',same(s.range,[0,100])],
    ['정상 기록 통과',same(s.result?.accepted,['a','c'])],
    ['오류 기록 거부',same(s.result?.rejected,['b','d'])]
  ],
  (s,c,change)=>{
    if(c==='validate required id'){
      return change(()=>{s.required=true;s.result=null;});
    }

    const m=c.match(/^validate range (\d{1,3}) (\d{1,3})$/);

    if(m){
      const min=Number(m[1]),max=Number(m[2]);

      if(min>max)return '% Invalid range';

      return change(()=>{
        s.range=[min,max];s.result=null;
      });
    }

    if(c==='validate run'){
      return change(()=>{
        const accepted=[],rejected=[];

        for(const row of s.rows){
          const valid=(!s.required||Number.isInteger(row.id))&&
            (!s.range||(row.score>=s.range[0]&&row.score<=s.range[1]));

          (valid?accepted:rejected).push(row.row);
        }

        s.result={accepted,rejected};
      },()=>JSON.stringify(s.result,null,2));
    }

    return null;
  }
);

define(
  'data-pipeline','hq-data',
  'ETL 데이터 처리 파이프라인','ETL 파이프라인',
  '원본 주문 데이터를 추출하고 수량과 단가로 주문 총액을 계산하세요. 결과를 적재하고 원본과 집계 데이터의 정합성을 검증하세요.',
  ['pipeline extract','pipeline transform total','pipeline load','pipeline reconcile'],
  3,
  ()=>({source:clone(pipelineSource),extracted:null,transformed:null,target:null,reconciled:false}),
  s=>[
    ['원본 데이터 추출',same(s.extracted,pipelineSource)],
    ['주문 금액 변환',same(s.transformed,pipelineExpected)],
    ['데이터 적재',same(s.target,pipelineExpected)],
    ['원본과 집계 검증',s.reconciled]
  ],
  (s,c,change)=>{
    if(c==='pipeline extract'){
      return change(()=>{
        s.extracted=clone(s.source);
        s.transformed=null;
        s.target=null;
        s.reconciled=false;
      });
    }

    if(c==='pipeline transform total'){
      if(!s.extracted)return '% Extract first';

      return change(()=>{
        s.transformed=s.extracted.map(r=>({id:r.id,total:r.units*r.price}));
        s.target=null;
        s.reconciled=false;
      });
    }

    if(c==='pipeline load'){
      if(!s.transformed)return '% Transform first';

      return change(()=>{
        s.target=clone(s.transformed);
        s.reconciled=false;
      });
    }

    if(c==='pipeline reconcile'){
      return change(()=>{
        const total=s.source.reduce((a,r)=>a+r.units*r.price,0);

        s.reconciled=Boolean(
          s.target&&s.target.length===s.source.length&&
          s.target.reduce((a,r)=>a+r.total,0)===total
        );
      },()=>s.reconciled?'PASS: Reconciled':'FAIL: Data mismatch');
    }

    return null;
  }
);

// STEP 526-530: cloud design and incident response.

define(
  'cloud-segmentation','hq-security',
  '가상 클라우드 망 분리','클라우드 망 분리',
  '앱을 공개 서브넷, DB를 비공개 서브넷에 배치하세요. 외부→앱과 앱→DB는 허용하고 외부→DB 접근은 차단한 뒤 검증하세요.',
  ['subnet set app|db public|private',
   'route allow public app','route allow app db','route revoke public db',
   'probe public app','probe app db','probe public db'],
  3,
  ()=>({
    subnets:{app:'private',db:'public'},
    rules:['public db'],probes:{}
  }),
  s=>[
    ['공개 앱 서브넷',s.subnets.app==='public'],
    ['비공개 DB 서브넷',s.subnets.db==='private'],
    ['허용 경로 유지',s.rules.includes('public app')&&s.rules.includes('app db')],
    ['DB 직접 접근 규칙 제거',!s.rules.includes('public db')],
    ['양방향 서비스 정책 검증',s.probes['public app']===true&&
      s.probes['app db']===true&&s.probes['public db']===false]
  ],
  (s,c,change)=>{
    let m=c.match(/^subnet set (app|db) (public|private)$/);

    if(m){
      return change(()=>{s.subnets[m[1]]=m[2];s.probes={};});
    }

    m=c.match(/^route (allow|revoke) (public app|app db|public db)$/);

    if(m){
      return change(()=>{
        s.rules=s.rules.filter(r=>r!==m[2]);
        if(m[1]==='allow')s.rules.push(m[2]);
        s.probes={};
      });
    }

    m=c.match(/^probe (public app|app db|public db)$/);

    if(m){
      const pair=m[1];
      const [from,to]=pair.split(' ');

      const reachable=s.rules.includes(pair)&&
        (from!=='public'||s.subnets[to]==='public');

      return change(()=>{
        s.probes[pair]=reachable;
      },reachable?'REACHABLE':'BLOCKED');
    }

    return null;
  }
);

define(
  'cloud-ha','hq-security',
  '고가용성 및 장애 전환','고가용성',
  '로드밸런서에 서버 b를 추가하고 상태 확인을 활성화하세요. 서버 a 장애 시 b로 전환되는지 확인하고 a를 복구하세요.',
  ['lb add b','lb health on|off','node stop a|b','node start a|b','lb probe'],
  3,
  ()=>({
    registered:['a'],nodes:{a:true,b:true},
    health:false,failover:false,last:[]
  }),
  s=>[
    ['이중 서버 등록',s.registered.includes('a')&&s.registered.includes('b')],
    ['상태 확인 활성화',s.health],
    ['실제 장애 전환 확인',s.failover],
    ['서버 이중화 복구',s.nodes.a&&s.nodes.b],
    ['복구 후 정상 서비스',same(s.last,['a','b'])]
  ],
  (s,c,change)=>{
    if(c==='lb add b'){
      return change(()=>{
        if(!s.registered.includes('b'))s.registered.push('b');
        s.last=[];
      });
    }

    let m=c.match(/^lb health (on|off)$/);

    if(m){
      return change(()=>{s.health=m[1]==='on';s.last=[];});
    }

    m=c.match(/^node (start|stop) (a|b)$/);

    if(m){
      return change(()=>{s.nodes[m[2]]=m[1]==='start';s.last=[];});
    }

    if(c==='lb probe'){
      return change(()=>{
        s.last=s.health
          ?s.registered.filter(id=>s.nodes[id]).sort()
          :s.registered.every(id=>s.nodes[id])?[...s.registered].sort():[];

        if(s.health&&!s.nodes.a&&same(s.last,['b'])){
          s.failover=true;
        }
      },()=>s.last.length?'HEALTHY: '+s.last.join(', '):'FAIL: Unavailable');
    }

    return null;
  }
);

define(
  'cloud-incident','hq-security',
  '복합 클라우드 운영 장애 대응','종합 장애 대응',
  '가상 장애 로그를 조사하세요. 공개 관리 접근을 제거하고 API 서비스를 복구한 후 정상 서비스와 관리 접근 차단을 검증하고 보고서를 제출하세요.',
  ['incident inspect','policy revoke admin','service restart api',
   'probe api','probe admin','report incident'],
  3,
  ()=>({
    logs:['API health check failed','Public management access enabled'],
    inspected:false,adminPublic:true,api:false,
    probes:{},reported:false
  }),
  s=>[
    ['장애 로그 조사',s.inspected],
    ['공개 관리 접근 차단',!s.adminPublic],
    ['API 서비스 복구',s.api],
    ['정상 서비스와 접근 정책 확인',
      s.probes.api===true&&s.probes.admin===false],
    ['장애 보고서 작성',s.reported]
  ],
  (s,c,change)=>{
    if(c==='incident inspect'){
      return change(()=>{
        s.inspected=true;
      },()=>s.logs.join('\n'));
    }

    if(c==='policy revoke admin'){
      return change(()=>{
        s.adminPublic=false;s.probes={};s.reported=false;
      });
    }

    if(c==='service restart api'){
      return change(()=>{
        s.api=true;s.probes={};s.reported=false;
      });
    }

    if(c==='probe api'||c==='probe admin'){
      const target=c.slice(6);
      const reachable=target==='api'?s.api:s.adminPublic;

      return change(()=>{
        s.probes[target]=reachable;
      },reachable?'REACHABLE':'BLOCKED');
    }

    if(c==='report incident'){
      if(!s.inspected||s.adminPublic||!s.api||
        s.probes.api!==true||s.probes.admin!==false){
        return '% Investigation and verification incomplete';
      }

      return change(()=>{s.reported=true;});
    }

    return null;
  }
);

// STEP 531-535: common state verification.

const find=id=>specs.find(s=>s.definition.id===id);

export const EXPANDED_WORK_LABS=Object.freeze(
  specs.map(s=>s.definition)
);

export function makeExpandedWorkState(id){
  return find(id)?.initial()??null;
}

export function gradeExpandedWorkChecks(lab){
  const spec=find(lab.id);

  if(!spec)return null;

  return [
    ...spec.checks(lab.state),
    ['현재 상태의 최종 검증',lab.verified===true]
  ];
}

export function executeExpandedWork(lab,command){
  const spec=find(lab.id);

  if(!spec)return null;

  const s=lab.state;

  if(command==='status'){
    return JSON.stringify(s,null,2);
  }

  if(command==='verify'){
    const checks=spec.checks(s);

    lab.verified=checks.every(([,passed])=>Boolean(passed));

    return (lab.verified?'PASS':'FAIL')+'\n'+checks.map(
      ([label,passed])=>(passed?'[OK] ':'[X] ')+label
    ).join('\n');
  }

  function change(update,message='OK: Virtual state updated'){
    update();
    lab.verified=false;

    return typeof message==='function'?message():message;
  }

  return spec.execute(s,command,change)??'% Unknown virtual command';
}