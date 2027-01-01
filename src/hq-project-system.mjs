// STEP 537-565: Cross-department project workflow

function stage(title,mapId,labs,question,options,correct,feedback){
  return Object.freeze({
    title,mapId,
    labs:Object.freeze(labs),
    question,
    options:Object.freeze(options),
    correct,feedback
  });
}

function project(id,title,client,description,stages){
  return Object.freeze({
    id,title,client,description,
    stages:Object.freeze(stages)
  });
}

export const HQ_PROJECTS=Object.freeze([
  project(
    'enterprise-launch',
    '기업 업무 서비스 구축',
    '기업 서비스 운영부',
    '안전하고 안정적인 사내 웹 서비스를 출시합니다.',
    [
      stage(
        '네트워크 아키텍처 설계','hq-cloud',
        ['cloud-segmentation'],
        '웹 서버와 데이터베이스의 네트워크를 어떻게 구성할까요?',
        [
          '모든 서버에 공개 IP를 할당한다.',
          '웹 접근과 DB 접근을 분리하고 필요한 경로만 허용한다.',
          '모든 네트워크 접근을 허용한다.'
        ],1,
        '서비스 접근과 내부 데이터 접근을 분리해야 합니다.'
      ),
      stage(
        '소프트웨어 통합','hq-development',
        ['git-merge'],
        '여러 개발자의 변경사항을 통합하는 방법은?',
        [
          '변경사항을 검토하고 충돌을 해결한 뒤 통합한다.',
          '기존 코드를 확인하지 않고 덮어쓴다.',
          '충돌이 발생한 파일을 모두 삭제한다.'
        ],0,
        '변경 검토와 충돌 해결을 거쳐 통합해야 합니다.'
      ),
      stage(
        '기능 및 회귀 테스트','hq-development',
        ['software-regression'],
        '출시 전 필요한 검증은 무엇일까요?',
        [
          '화면이 열리는지만 확인한다.',
          '정상 입력만 한 번 검사한다.',
          '정상·경계·잘못된 입력과 기존 기능을 검사한다.'
        ],2,
        '기존 기능과 경계 조건에 대한 회귀 검증이 필요합니다.'
      ),
      stage(
        '접근 보안 검토','hq-security',
        ['security-rbac'],
        '서비스 운영 계정의 권한 설정 원칙은?',
        [
          '필요한 최소한의 권한만 부여한다.',
          '모든 직원에게 관리자 권한을 부여한다.',
          '인증 절차를 제거한다.'
        ],0,
        '업무에 필요한 최소 권한이 보안의 기본입니다.'
      ),
      stage(
        '운영 승인 및 인수인계','hq-cloud',
        ['cloud-ha','cloud-backup'],
        '서비스 운영을 승인할 수 있는 조건은?',
        [
          '현재 서비스가 한 번 접속되면 승인한다.',
          '장애 전환과 백업 복구가 실제 검증되면 승인한다.',
          '백업 계획만 문서에 적으면 승인한다.'
        ],1,
        '고가용성과 복구 가능성을 실제 검증해야 합니다.'
      )
    ]
  ),

  project(
    'data-platform',
    '기업 데이터 분석 플랫폼',
    '경영지원본부',
    '신뢰할 수 있는 데이터를 수집하고 분석합니다.',
    [
      stage(
        '데이터 품질 분석','hq-data',
        ['data-clean','data-validation'],
        '중복 데이터와 잘못된 값이 발견되면?',
        [
          '분석에 포함하지 않을 데이터를 기준에 따라 정제한다.',
          '모든 데이터를 그대로 분석한다.',
          '누락된 값을 무조건 임의 숫자로 채운다.'
        ],0,
        '명확한 정제 및 검증 기준이 필요합니다.'
      ),
      stage(
        '처리 로직 최적화','hq-development',
        ['algorithm-search'],
        '정렬된 대량 데이터의 검색 성능을 개선하려면?',
        [
          '항상 처음부터 끝까지 순회한다.',
          '검색할 때마다 데이터 전체를 복사한다.',
          '정렬 조건을 확인하고 이진 탐색을 적용한다.'
        ],2,
        '알고리즘 선택에는 데이터 구조의 전제 조건이 중요합니다.'
      ),
      stage(
        '데이터 파이프라인 구축','hq-data',
        ['data-pipeline','sql-transaction'],
        '데이터 적재 결과를 어떻게 검증할까요?',
        [
          '오류가 출력되지 않으면 종료한다.',
          '원본과 변환 결과를 대조하고 트랜잭션을 검증한다.',
          '일부 레코드만 임의로 삭제한다.'
        ],1,
        '출력 데이터와 원본의 정합성 검증이 필요합니다.'
      ),
      stage(
        '개인정보 접근 검토','hq-security',
        ['security-rbac','security-audit'],
        '민감한 기업 데이터를 분석팀에 제공하는 원칙은?',
        [
          '원본 데이터 전체를 공개한다.',
          '감사 기록을 남기지 않는다.',
          '필요한 범위만 제공하고 접근 기록을 남긴다.'
        ],2,
        '최소한의 데이터 접근과 감사 기록이 필요합니다.'
      ),
      stage(
        '분석 시스템 검수','hq-data',
        ['sql-index'],
        '조회 성능 개선을 검수하는 방법은?',
        [
          '조회 결과의 정확성과 성능을 함께 확인한다.',
          '인덱스를 많이 만들수록 무조건 승인한다.',
          '조회 결과와 상관없이 속도만 검사한다.'
        ],0,
        '성능뿐 아니라 결과의 정확성도 보장해야 합니다.'
      )
    ]
  ),

  project(
    'critical-incident',
    '전사 서비스 장애 대응',
    '서비스 운영상황실',
    '부서 간 협업으로 장애 원인을 분석하고 서비스를 복구합니다.',
    [
      stage(
        '장애 탐지 및 초기 분석','hq-security',
        ['security-audit'],
        '기업 서비스에 장애가 발생했을 때 첫 조치는?',
        [
          '모든 시스템을 즉시 재설치한다.',
          '영향 범위와 로그, 장애 증상을 확인한다.',
          '확인 없이 정상으로 보고한다.'
        ],1,
        '장애 범위와 원인 후보를 먼저 파악해야 합니다.'
      ),
      stage(
        '네트워크 연결 및 접근 복구','hq-cloud',
        ['cloud-firewall','cloud-segmentation'],
        '접근 정책 때문에 서비스가 중단되면?',
        [
          '모든 방화벽 규칙을 제거한다.',
          '발견된 오류를 무시한다.',
          '필요한 연결만 복구하고 차단 대상도 검증한다.'
        ],2,
        '통신 복구와 보안 정책 유지를 함께 검증해야 합니다.'
      ),
      stage(
        '서버 서비스 복구','hq-cloud',
        ['linux-service-chain','linux-process'],
        '의존 서비스가 중단된 경우 복구 순서는?',
        [
          '의존 서비스를 먼저 복원하고 애플리케이션을 검증한다.',
          '관련 없는 운영 프로세스를 종료한다.',
          '항상 애플리케이션만 반복 재시작한다.'
        ],0,
        '서비스 의존관계에 따라 복구 순서를 정해야 합니다.'
      ),
      stage(
        '애플리케이션 안정화','hq-development',
        ['deployment-recovery','ci-repair'],
        '잘못된 신규 배포가 장애 원인이라면?',
        [
          '실패한 배포를 반복한다.',
          '검증된 버전으로 복구하고 수정 후 재검증한다.',
          '배포 테스트를 영구적으로 제거한다.'
        ],1,
        '안정적인 버전 복구와 재발 방지 검증이 필요합니다.'
      ),
      stage(
        '장애 종료 보고','hq-security',
        ['security-integrity','cloud-incident'],
        '장애 보고서에 필요한 내용은?',
        [
          '복구 완료 여부만 기록한다.',
          '담당자 이름만 기록한다.',
          '원인·영향·복구·검증·재발 방지 대책을 기록한다.'
        ],2,
        '검증 결과와 재발 방지 대책까지 보고해야 합니다.'
      )
    ]
  ),

  project(
    'ai-service',
    '기업 AI 서비스 출시',
    'AI 서비스 사업부',
    '데이터 준비부터 모델 평가 및 운영 안정화까지 진행합니다.',
    [
      stage(
        '학습 데이터 준비','hq-data',
        ['ai-data-split'],
        '모델 평가용 데이터 관리 방법은?',
        [
          '학습 데이터와 평가 데이터를 적절히 분리한다.',
          '평가 데이터를 학습에 전부 사용한다.',
          '모델 성능을 보고 평가 데이터를 수정한다.'
        ],0,
        '독립적인 평가를 위해 데이터 누출을 방지해야 합니다.'
      ),
      stage(
        '서비스 기능 개발','hq-development',
        ['software-debug','software-regression'],
        '경계값에서 오류가 발생한 경우 어떻게 처리할까요?',
        [
          '경계 조건을 테스트 대상에서 제외한다.',
          '오류 조건을 재현하고 수정한 뒤 회귀 테스트한다.',
          '오류 메시지만 숨긴다.'
        ],1,
        '오류 재현과 수정 후 회귀 검증이 필요합니다.'
      ),
      stage(
        '모델 평가 및 출시 판단','hq-data',
        ['ai-model-release'],
        '모델 출시 여부는 무엇을 기준으로 결정할까요?',
        [
          '학습 시간만 확인한다.',
          '모델 파일 크기만 비교한다.',
          '검증 지표와 사전에 정한 출시 기준을 확인한다.'
        ],2,
        '정해진 평가 기준을 만족해야 출시할 수 있습니다.'
      ),
      stage(
        '서비스 보안 검수','hq-security',
        ['security-config','security-audit'],
        'AI 서비스의 운영 보안 정책은?',
        [
          '보안 설정을 검증하고 접근 및 이상 활동을 기록한다.',
          '편의상 인증을 제거한다.',
          '운영 로그를 모두 비활성화한다.'
        ],0,
        '운영 환경도 접근 제어와 모니터링이 필요합니다.'
      ),
      stage(
        '인프라 운영 승인','hq-cloud',
        ['cloud-ha','cloud-backup'],
        'AI 서비스의 운영 준비 완료 조건은?',
        [
          '내 컴퓨터에서 한 번 실행되면 완료한다.',
          '장애 전환, 백업 복구 및 서비스 접근을 확인한다.',
          '운영 중 발생하는 장애는 검증하지 않는다.'
        ],1,
        '운영 장애 상황에 대비한 검증이 필요합니다.'
      )
    ]
  )
]);

export function getHQProject(id){
  return HQ_PROJECTS.find(p=>p.id===id)??null;
}

export function isValidProjectRecords(records){
  if(!Array.isArray(records))return false;

  const seen=new Set();

  for(const record of records){
    const definition=getHQProject(record?.id);

    if(!definition||seen.has(record.id))return false;

    const count=definition.stages.length;

    if(!Number.isInteger(record.stage)||
       record.stage<0||record.stage>count||
       !Array.isArray(record.attempts)||
       record.attempts.length!==count){
      return false;
    }

    for(let i=0;i<count;i++){
      const n=record.attempts[i];

      if(!Number.isInteger(n)||n<0||n>1000)return false;
      if(i<record.stage&&n===0)return false;
      if(i>record.stage&&n!==0)return false;
    }

    seen.add(record.id);
  }

  return true;
}

export function makeProjectRecord(id){
  const definition=getHQProject(id);

  if(!definition)return null;

  return {
    id,stage:0,
    attempts:definition.stages.map(()=>0)
  };
}

export function getHQProjectOverview(
  records=[],completed=[],rewarded=[]
){
  const valid=isValidProjectRecords(records)?records:[];
  const done=new Set(completed);
  const reports=new Set(rewarded);

  return HQ_PROJECTS.map(definition=>{
    const record=valid.find(r=>r.id===definition.id);
    const finished=record?.stage??0;
    const total=definition.stages.length;

    const status=!record?'available':
      finished===total?'completed':'active';

    const stages=definition.stages.map((s,index)=>{
      const evidence=s.labs.map(id=>({
        id,
        completed:done.has(id),
        reported:done.has(id)&&reports.has(id)
      }));

      return {
        index,title:s.title,mapId:s.mapId,
        question:s.question,
        options:[...s.options],
        evidence,
        final:index===total-1,
        attempts:record?.attempts[index]??0,
        ready:evidence.every(e=>e.reported),
        status:index<finished?'completed':
          record&&index===finished?'active':'locked'
      };
    });

    const firstPass=record?.attempts
      .slice(0,finished)
      .filter(n=>n===1).length??0;

    return {
      id:definition.id,
      title:definition.title,
      client:definition.client,
      description:definition.description,
      status,stages,finished,total,
      percent:Math.round(finished/total*100),
      quality:finished?Math.round(firstPass/finished*100):null,
      attempts:record?.attempts.reduce((a,b)=>a+b,0)??0,
      current:stages[finished]??null
    };
  });
}

export function evaluateProjectSubmission(
  record,{choice,mapId,supervisorApproved=false,
    completed=[],rewarded=[]}={}
){
  if(!record||!isValidProjectRecords([record])){
    return {success:false,reason:'invalid-project'};
  }

  const definition=getHQProject(record.id);
  const stage=definition.stages[record.stage];

  if(!stage)return {success:false,reason:'already-completed'};
  if(stage.mapId!==mapId)return {success:false,reason:'wrong-department'};

  if(record.stage===definition.stages.length-1&&!supervisorApproved){
    return {success:false,reason:'supervisor-required'};
  }

  if(!stage.labs.every(id=>
    completed.includes(id)&&rewarded.includes(id)
  )){
    return {success:false,reason:'evidence-required'};
  }

  if(!Number.isInteger(choice)||choice<0||choice>=stage.options.length){
    return {success:false,reason:'invalid-choice'};
  }

  if(record.attempts[record.stage]>=1000){
    return {success:false,reason:'attempt-limit'};
  }

  const updated={
    ...record,attempts:[...record.attempts]
  };

  updated.attempts[record.stage]++;

  if(choice!==stage.correct){
    return {
      success:false,
      reason:'incorrect',
      feedback:stage.feedback,
      record:updated
    };
  }

  updated.stage++;

  return {
    success:true,
    reason:updated.stage===definition.stages.length
      ?'completed':'advanced',
    feedback:stage.feedback,
    record:updated
  };
}