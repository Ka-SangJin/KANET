
const catalog=[
  [
    'sql-index','hq-data','SQL 인덱스 최적화','SQL 인덱스',
    'tickets 테이블의 status 컬럼에 인덱스를 생성하고 EXPLAIN으로 조회 계획을 확인하세요.',
    [
      "EXPLAIN SELECT * FROM tickets WHERE status='open';",
      'CREATE INDEX idx_tickets_status ON tickets(status);',
      'DROP INDEX idx_tickets_status;'
    ],152
  ],
  [
    'sql-transaction','hq-data','데이터베이스 트랜잭션','SQL 트랜잭션',
    '재고 20개 중 3개를 예약하세요. 하나의 트랜잭션에서 available을 3 감소시키고 reserved를 3 증가시킨 뒤 커밋하고 조회하세요.',
    [
      'BEGIN;',
      'UPDATE inventory SET available=available-3 WHERE id=1;',
      'UPDATE inventory SET reserved=reserved+3 WHERE id=1;',
      'COMMIT;',
      'ROLLBACK;',
      'SELECT available,reserved FROM inventory WHERE id=1;'
    ],312
  ],
  [
    'ai-data-split','hq-data','AI 학습 데이터 분할','AI 데이터',
    '12개 데이터를 중복 없이 학습용 8개와 평가용 4개로 분리한 뒤 데이터 누수를 검사하세요.',
    [
      'ml dataset status',
      'ml split --seed 42',
      'ml check leakage'
    ],800
  ],
  [
    'ai-model-release','hq-data','AI 모델 평가 및 배포','AI 모델',
    '정확도 90% 이상, 응답 지연 100ms 이하인 모델을 평가하고 선택하세요. 배포 후 상태를 확인하세요.',
    [
      'ml models',
      'ml evaluate MODEL',
      'ml select MODEL',
      'ml release',
      'ml smoke-test'
    ],960
  ],
  [
    'security-rbac','hq-security','최소 접근 권한 설정','접근 권한',
    'analyst 계정에는 read 권한만 남기고 read, write, admin 접근을 모두 검증하세요.',
    [
      'iam show analyst',
      'iam allow analyst PERMISSION',
      'iam revoke analyst PERMISSION',
      'iam test analyst PERMISSION'
    ],152
  ],
  [
    'security-audit','hq-security','가상 보안 로그 분석','로그 분석',
    '감사 로그에서 이상 계정을 확인하고 접근 및 세션을 차단하세요. 정상 직원의 접근은 유지해야 합니다.',
    [
      'audit show',
      'audit inspect ACCOUNT',
      'iam disable ACCOUNT',
      'iam enable ACCOUNT',
      'session revoke ACCOUNT',
      'audit verify'
    ],312
  ],
  [
    'security-config','hq-security','서비스 보안 설정 점검','보안 설정',
    'TLS 최소 버전을 1.2 이상으로 설정하고 외부 관리 접근을 비활성화하세요. 로그 보존 기간을 30일로 설정하세요.',
    [
      'config show',
      'config set tls-min 1.2',
      'config set remote-admin disabled',
      'config set log-retention 30',
      'config verify'
    ],800
  ],
  [
    'security-integrity','hq-security','파일 무결성 검사 및 복구','무결성 검사',
    '가상 파일의 변경 여부를 검사하고 변조된 설정을 기준 상태로 복구한 뒤 재검사 및 보고하세요.',
    [
      'integrity status',
      'integrity scan',
      'integrity restore FILE',
      'integrity report'
    ],960
  ]
];

export const DATA_SECURITY_LABS=Object.freeze(
  catalog.map(([id,mapId,title,label,task,help,x])=>
    Object.freeze({
      id,mapId,title,label,task,
      help:Object.freeze(help),x,y:288
    })
  )
);

const models=Object.freeze({
  'model-a':Object.freeze({accuracy:94,latency:180}),
  'model-b':Object.freeze({accuracy:92,latency:85}),
  'model-c':Object.freeze({accuracy:84,latency:60})
});

const permissions=['read','write','admin'];
const accounts=['temp-07','employee-01'];

export function makeDataSecurityState(id){
  switch(id){
    case 'sql-index':
      return {indexed:false,plan:null};

    case 'sql-transaction':
      return {
        committed:{available:20,reserved:0},
        transaction:null,
        committedOnce:false
      };

    case 'ai-data-split':
      return {
        source:Array.from({length:12},(_,i)=>i+1),
        train:[1,2,3,4,5,6,7,8],
        evaluation:[8,9,10,11]
      };

    case 'ai-model-release':
      return {evaluated:[],selected:null,released:null};

    case 'security-rbac':
      return {permissions:['read','write','admin']};

    case 'security-audit':
      return {
        inspected:[],
        disabled:[],
        sessions:['temp-07','employee-01']
      };

    case 'security-config':
      return {
        tlsMin:'1.0',
        remoteAdmin:'enabled',
        retention:7
      };

    case 'security-integrity':
      return {
        baseline:{'app.conf':'hash-good','policy.conf':'hash-policy'},
        files:{'app.conf':'hash-unexpected','policy.conf':'hash-policy'},
        detected:false,restored:false,lastScan:null
      };

    default:return null;
  }
}

function splitValid(s){
  const combined=[...s.train,...s.evaluation];

  return s.train.length===8&&s.evaluation.length===4&&
    new Set(combined).size===12&&
    combined.every(id=>s.source.includes(id));
}

function modelValid(id){
  return Object.hasOwn(models,id)&&
    models[id].accuracy>=90&&models[id].latency<=100;
}

function auditValid(s){
  return s.inspected.includes('temp-07')&&
    s.disabled.includes('temp-07')&&
    !s.disabled.includes('employee-01')&&
    !s.sessions.includes('temp-07')&&
    s.sessions.includes('employee-01');
}

function configValid(s){
  return Number(s.tlsMin)>=1.2&&
    s.remoteAdmin==='disabled'&&s.retention===30;
}

function integrityChanged(s){
  return Object.keys(s.baseline).filter(
    file=>s.files[file]!==s.baseline[file]
  );
}

function dirty(lab){
  lab.verified=false;
  lab.probes={};
}

export function gradeDataSecurityChecks(lab){
  const s=lab.state;

  switch(lab.id){
    case 'sql-index':
      return [
        ['인덱스 생성',s.indexed===true],
        ['인덱스 조회 계획',s.plan==='INDEX SCAN'],
        ['실행 계획 확인',lab.verified===true]
      ];

    case 'sql-transaction':
      return [
        ['트랜잭션 커밋',s.committedOnce&&!s.transaction],
        ['가용 재고 17개',s.committed.available===17],
        ['예약 재고 3개',s.committed.reserved===3],
        ['커밋 결과 조회',lab.verified===true]
      ];

    case 'ai-data-split':
      return [
        ['학습 데이터 8개',s.train.length===8],
        ['평가 데이터 4개',s.evaluation.length===4],
        ['중복 및 누락 방지',splitValid(s)],
        ['데이터 누수 검사',lab.verified===true]
      ];

    case 'ai-model-release':
      return [
        ['선택 모델 평가',s.evaluated.includes(s.selected)],
        ['성능 기준 충족',modelValid(s.selected)],
        ['선택 모델 배포',!!s.selected&&s.released===s.selected],
        ['배포 상태 검증',lab.verified===true]
      ];

    case 'security-rbac':
      return [
        ['읽기 권한 유지',s.permissions.includes('read')],
        ['불필요한 권한 제거',s.permissions.length===1],
        ['읽기 허용 검증',lab.probes.read===true],
        ['쓰기 차단 검증',lab.probes.write===false],
        ['관리 권한 차단 검증',lab.probes.admin===false]
      ];

    case 'security-audit':
      return [
        ['이상 계정 확인',s.inspected.includes('temp-07')],
        ['이상 계정 차단',s.disabled.includes('temp-07')],
        ['이상 세션 종료',!s.sessions.includes('temp-07')],
        ['정상 직원 유지',
          !s.disabled.includes('employee-01')&&
          s.sessions.includes('employee-01')],
        ['대응 결과 검증',lab.verified===true]
      ];

    case 'security-config':
      return [
        ['TLS 정책 충족',Number(s.tlsMin)>=1.2],
        ['외부 관리 차단',s.remoteAdmin==='disabled'],
        ['로그 보존 30일',s.retention===30],
        ['보안 설정 검증',lab.verified===true]
      ];

    case 'security-integrity':
      return [
        ['변경 파일 탐지',s.detected===true],
        ['기준 설정 복구',s.restored===true],
        ['무결성 일치',integrityChanged(s).length===0],
        ['재검사 및 보고',lab.verified===true]
      ];

    default:return null;
  }
}

export function executeDataSecurityWork(lab,command){
  const s=lab.state;
  const sql=command.replace(/;$/,'').toLowerCase()
    .replace(/\s*=\s*/g,'=')
    .replace(/,\s*/g,',');

  if(lab.id==='sql-index'){
    if(sql==="explain select * from tickets where status='open'"){
      s.plan=s.indexed?'INDEX SCAN':'FULL TABLE SCAN';
      lab.verified=s.indexed;

      return s.plan+'\nEstimated rows: '+(s.indexed?84:1000);
    }

    if(sql==='create index idx_tickets_status on tickets(status)'){
      dirty(lab);
      s.indexed=true;
      s.plan=null;
      return 'CREATE INDEX';
    }

    if(sql==='drop index idx_tickets_status'){
      dirty(lab);
      s.indexed=false;
      s.plan=null;
      return 'DROP INDEX';
    }

    return '% Unsupported virtual SQL command';
  }

  if(lab.id==='sql-transaction'){
    if(sql==='begin'){
      if(s.transaction)return '% Transaction already active';

      dirty(lab);
      s.transaction={...s.committed};
      return 'BEGIN';
    }

    if(sql==='rollback'){
      if(!s.transaction)return '% No active transaction';

      s.transaction=null;
      dirty(lab);
      return 'ROLLBACK';
    }

    if(sql==='commit'){
      if(!s.transaction)return '% No active transaction';

      const t=s.transaction;

      if(t.available<0||t.reserved<0||t.available+t.reserved!==20){
        return '% Inventory constraint failed. Rollback required.';
      }

      s.committed={...t};
      s.transaction=null;
      s.committedOnce=true;
      dirty(lab);

      return 'COMMIT';
    }

    if(sql==='select available,reserved from inventory where id=1'){
      const data=s.transaction??s.committed;

      lab.verified=!s.transaction;

      return 'available='+data.available+' reserved='+data.reserved+
        (s.transaction?' (uncommitted)':' (committed)');
    }

    if(sql==='update inventory set available=available-3 where id=1'){
      if(!s.transaction)return '% BEGIN required';

      s.transaction.available-=3;
      dirty(lab);
      return 'UPDATE 1';
    }

    if(sql==='update inventory set reserved=reserved+3 where id=1'){
      if(!s.transaction)return '% BEGIN required';

      s.transaction.reserved+=3;
      dirty(lab);
      return 'UPDATE 1';
    }

    return '% Unsupported virtual SQL command';
  }

  if(lab.id==='ai-data-split'){
    if(command==='ml dataset status'){
      return 'Source: '+s.source.length+
        '\nTraining: '+s.train.join(', ')+
        '\nEvaluation: '+s.evaluation.join(', ');
    }

    const match=command.match(/^ml split --seed (\d+)$/);

    if(match){
      const seed=Number(match[1]);

      if(!Number.isSafeInteger(seed))return '% Invalid seed';

      const offset=seed%s.source.length;
      const ordered=[...s.source.slice(offset),...s.source.slice(0,offset)];

      s.train=ordered.slice(0,8);
      s.evaluation=ordered.slice(8);
      dirty(lab);

      return 'OK: Training 8 / Evaluation 4';
    }

    if(command==='ml check leakage'){
      lab.verified=splitValid(s);

      return lab.verified
        ?'PASS: No overlap or missing samples'
        :'FAIL: Overlap or missing samples detected';
    }

    return '% Unsupported virtual ML command';
  }

  if(lab.id==='ai-model-release'){
    if(command==='ml models'){
      return Object.keys(models).join('\n');
    }

    const evaluate=command.match(/^ml evaluate (model-[abc])$/);

    if(evaluate){
      const id=evaluate[1];
      const model=models[id];

      if(!s.evaluated.includes(id))s.evaluated.push(id);

      return id+'\nAccuracy: '+model.accuracy+
        '%\nLatency: '+model.latency+'ms';
    }

    const select=command.match(/^ml select (model-[abc])$/);

    if(select){
      if(!s.evaluated.includes(select[1]))return '% Evaluate model first';

      s.selected=select[1];
      s.released=null;
      dirty(lab);

      return 'Selected '+s.selected;
    }

    if(command==='ml release'){
      if(!modelValid(s.selected))return '% Model fails release criteria';

      s.released=s.selected;
      dirty(lab);

      return 'Released '+s.released;
    }

    if(command==='ml smoke-test'){
      lab.verified=!!s.released&&s.released===s.selected&&
        modelValid(s.released);

      return lab.verified?'PASS: Model endpoint healthy':'FAIL: Model unavailable';
    }

    return '% Unsupported virtual model command';
  }

  if(lab.id==='security-rbac'){
    if(command==='iam show analyst'){
      return 'Allowed: '+s.permissions.join(', ');
    }

    const change=command.match(/^iam (allow|revoke) analyst (read|write|admin)$/);

    if(change){
      const p=change[2];
      dirty(lab);

      if(change[1]==='allow'){
        if(!s.permissions.includes(p))s.permissions.push(p);
      }else{
        s.permissions=s.permissions.filter(item=>item!==p);
      }

      return 'OK: '+change[1]+' '+p;
    }

    const probe=command.match(/^iam test analyst (read|write|admin)$/);

    if(probe&&permissions.includes(probe[1])){
      const p=probe[1];
      lab.probes[p]=s.permissions.includes(p);

      return p+': '+(lab.probes[p]?'ALLOWED':'DENIED');
    }

    return '% Unsupported IAM command';
  }

  if(lab.id==='security-audit'){
    if(command==='audit show'){
      return [
        '09:00 employee-01 AUTH_OK normal workstation',
        '09:14 temp-07 AUTH_FAIL repeated failures',
        '09:15 temp-07 AUTH_OK unexpected session',
        '09:16 temp-07 POLICY_ALERT'
      ].join('\n');
    }

    const inspect=command.match(/^audit inspect (temp-07|employee-01)$/);

    if(inspect){
      if(!s.inspected.includes(inspect[1]))s.inspected.push(inspect[1]);

      return inspect[1]==='temp-07'
        ?'ALERT: Unexpected session; containment required.'
        :'OK: Normal employee session';
    }

    const account=command.match(/^iam (disable|enable) (temp-07|employee-01)$/);

    if(account&&accounts.includes(account[2])){
      dirty(lab);

      if(account[1]==='disable'){
        if(!s.disabled.includes(account[2]))s.disabled.push(account[2]);
      }else{
        s.disabled=s.disabled.filter(id=>id!==account[2]);
      }

      return 'OK: '+account[1]+' '+account[2];
    }

    const revoke=command.match(/^session revoke (temp-07|employee-01)$/);

    if(revoke){
      dirty(lab);
      s.sessions=s.sessions.filter(id=>id!==revoke[1]);

      return 'OK: Session revoked';
    }

    if(command==='audit verify'){
      lab.verified=auditValid(s);

      return lab.verified?'PASS: Incident contained':'FAIL: Review containment state';
    }

    return '% Unsupported audit command';
  }

  if(lab.id==='security-config'){
    if(command==='config show'){
      return 'TLS minimum: '+s.tlsMin+
        '\nRemote management: '+s.remoteAdmin+
        '\nLog retention: '+s.retention+' days';
    }

    const tls=command.match(/^config set tls-min (1\.0|1\.2|1\.3)$/);

    if(tls){
      dirty(lab);
      s.tlsMin=tls[1];
      return 'OK: TLS policy updated';
    }

    const admin=command.match(/^config set remote-admin (enabled|disabled)$/);

    if(admin){
      dirty(lab);
      s.remoteAdmin=admin[1];
      return 'OK: Management policy updated';
    }

    const retention=command.match(/^config set log-retention (\d+)$/);

    if(retention){
      const value=Number(retention[1]);

      if(value<1||value>365)return '% Invalid retention';

      dirty(lab);
      s.retention=value;
      return 'OK: Log policy updated';
    }

    if(command==='config verify'){
      lab.verified=configValid(s);

      return lab.verified?'PASS: Policy compliant':'FAIL: Policy incomplete';
    }

    return '% Unsupported configuration command';
  }

  if(lab.id==='security-integrity'){
    if(command==='integrity status'){
      return 'Tracked files: '+Object.keys(s.baseline).join(', ');
    }

    if(command==='integrity scan'){
      s.lastScan=integrityChanged(s);
      lab.verified=false;

      if(s.lastScan.length)s.detected=true;

      return s.lastScan.length
        ?'CHANGED: '+s.lastScan.join(', ')
        :'PASS: All file fingerprints match';
    }

    const restore=command.match(/^integrity restore (app\.conf|policy\.conf)$/);

    if(restore){
      const file=restore[1];

      if(!s.lastScan?.includes(file))return '% Detect changed file first';

      s.files[file]=s.baseline[file];
      s.restored=true;
      s.lastScan=null;
      dirty(lab);

      return 'OK: Restored '+file;
    }

    if(command==='integrity report'){
      lab.verified=s.detected&&s.restored&&
        Array.isArray(s.lastScan)&&s.lastScan.length===0&&
        integrityChanged(s).length===0;

      return lab.verified?'PASS: Recovery report completed':'FAIL: Scan or recovery incomplete';
    }

    return '% Unsupported integrity command';
  }

  return null;
}
