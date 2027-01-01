export const COACHING_HISTORY_LIMIT=5;

function validRecord(record){
  const context=record?.context;
  const score=context?.performance?.score;

  return Boolean(
    typeof record?.id==='string' &&
    record.id &&
    Number.isSafeInteger(record.createdAt) &&
    record.createdAt>=0 &&
    ['training','dynamic'].includes(record.missionType) &&
    Number.isInteger(context?.mission?.difficulty) &&
    Number.isFinite(score) &&
    context?.performance?.maxScore===100 &&
    score>=0 && score<=100 &&
    context?.evaluation?.missionSolved===true
  );
}

function completeEvidence(record){
  const stats=record.context.statistics;

  return stats?.historyComplete===true &&
    Number.isSafeInteger(stats.totalCommands) &&
    stats.totalCommands>0;
}

function round(value){
  return Math.round(value*10)/10;
}

export function compareReviewHistory(current,records=[]){
  if(!validRecord(current)||!completeEvidence(current)){
    return {
      available:false,
      reason:'incomplete-evidence',
      count:0,
      average:null,
      difference:null
    };
  }

  const unique=new Map();

  for(const record of Array.isArray(records)?records:[]){
    if(
      !validRecord(record) ||
      !completeEvidence(record) ||
      record.id===current.id ||
      record.createdAt>=current.createdAt ||
      record.missionType!==current.missionType ||
      record.context.mission.difficulty!==
        current.context.mission.difficulty
    )continue;

    if(
      !unique.has(record.id) ||
      record.updatedAt>(unique.get(record.id).updatedAt??0)
    ){
      unique.set(record.id,record);
    }
  }

  const previous=[...unique.values()]
    .sort((a,b)=>b.createdAt-a.createdAt)
    .slice(0,COACHING_HISTORY_LIMIT);

  if(!previous.length){
    return {
      available:false,
      reason:'no-comparable-history',
      count:0,
      average:null,
      difference:null
    };
  }

  const average=round(
    previous.reduce(
      (sum,record)=>sum+record.context.performance.score,0
    )/previous.length
  );

  return {
    available:true,
    reason:null,
    count:previous.length,
    average,
    difference:round(
      current.context.performance.score-average
    )
  };
}

export function createReviewCoaching(record,records=[]){
  if(!validRecord(record))return null;

  const context=record.context;
  const stats=context.statistics??{};
  const complete=completeEvidence(record);
  const comparison=compareReviewHistory(record,records);

  const steps=[];

  if(context.evaluation.configurationSaved===true){
    steps.push({
      id:'saved-state',
      status:'confirmed',
      text:'설정 저장 상태가 확인되었습니다.'
    });
  }

  if(context.evaluation.connected===true){
    steps.push({
      id:'connectivity',
      status:'confirmed',
      text:'최종 네트워크 연결 상태가 확인되었습니다.'
    });
  }

  if(!complete){
    return {
      historyComplete:false,
      comparison,
      steps,
      actions:[
        '다음 작업에서는 진단, 설정 변경, 통신 검증, 저장 과정을 순서대로 수행하세요.',
        '일부 명령어 기록이 없어 이번 업무의 수행 과정을 확정적으로 판단하지 않습니다.'
      ]
    };
  }

  const diagnosis=stats.diagnosticsBeforeChange>0;

  steps.push({
    id:'diagnosis',
    status:diagnosis?'confirmed':'improve',
    text:diagnosis
      ?'설정 변경 전 진단 기록이 확인되었습니다.'
      :'설정을 변경하기 전에 인터페이스와 라우팅 상태를 점검하세요.'
  });

  if(stats.configurationChanges>0){
    const verified=stats.verifiedAfterChange===true;

    steps.push({
      id:'verification',
      status:verified?'confirmed':'improve',
      text:verified
        ?'마지막 설정 변경 이후 통신 검증 기록이 확인되었습니다.'
        :'마지막 설정 변경 후 ping 등으로 통신을 다시 검증하세요.'
    });

    const saved=stats.allChangedRoutersSaved===true;

    steps.push({
      id:'change-save',
      status:saved?'confirmed':'improve',
      text:saved
        ?'변경한 장비의 설정 저장 기록이 확인되었습니다.'
        :'변경한 모든 장비에서 마지막 변경 이후 설정을 저장하세요.'
    });
  }

  if(Number.isSafeInteger(stats.repeatedErrors)){
    steps.push({
      id:'repeated-errors',
      status:stats.repeatedErrors>0?'improve':'confirmed',
      text:stats.repeatedErrors>0
        ?'반복된 명령어 오류 '+stats.repeatedErrors
          +'회: CLI 모드와 명령어 문법을 확인하세요.'
        :'동일한 명령어 오류를 반복한 기록이 없습니다.'
    });
  }

  const actions=steps
    .filter(step=>step.status==='improve')
    .map(step=>step.text)
    .slice(0,4);

  if(!actions.length){
    actions.push(
      '현재의 진단 및 검증 습관을 유지하고 다음 장애 유형에 도전하세요.'
    );
  }

  return {
    historyComplete:true,
    comparison,
    steps,
    actions
  };
}

export function formatReviewComparison(comparison){
  if(!comparison?.available){
    return comparison?.reason==='incomplete-evidence'
      ?'명령어 기록이 충분하지 않아 점수를 비교하지 않습니다.'
      :'비교할 수 있는 이전 평가 기록이 없습니다.';
  }

  const difference=comparison.difference;
  const sign=difference>0?'+':'';

  return '이 기기의 동일 분류·난이도 이전 평가 '
    +comparison.count+'건 평균: '
    +comparison.average+'점 / 이번 업무 차이: '
    +sign+difference+'점';
}
