import {RANKS,getRank,getNextRank,getRequiredXP} from './career.mjs';
import {HQ_PROJECTS,getHQProject} from './hq-project-system.mjs';
import {getCurrentMeeting,getNextMeeting} from './meeting-system.mjs';

function track(id,title,mapId,labs,projects,advice){
  return Object.freeze({
    id,title,mapId,
    labs:Object.freeze(labs),
    projects:Object.freeze(projects),
    advice
  });
}

export const HQ_CAREER_TRACKS=Object.freeze([
  track(
    'network','네트워크 엔지니어','hq-cloud',
    ['cloud-firewall','cloud-segmentation','cloud-incident'],
    ['enterprise-launch','critical-incident'],
    '장애 범위, 연결 상태, 라우팅 및 접근 정책을 순서대로 검증하세요.'
  ),
  track(
    'cloud','클라우드 엔지니어','hq-cloud',
    [
      'linux-service','linux-permission','cloud-firewall',
      'cloud-backup','linux-process','linux-disk','linux-service-chain'
    ],
    ['enterprise-launch','critical-incident','ai-service'],
    '서비스 의존관계와 백업 복구 가능성을 확인하세요.'
  ),
  track(
    'development','소프트웨어 엔지니어','hq-development',
    [
      'git-branch','git-merge','ci-repair','deployment-recovery',
      'algorithm-search','software-debug','software-regression'
    ],
    ['enterprise-launch','data-platform','critical-incident','ai-service'],
    '수정 전 오류를 재현하고 수정 후 회귀 테스트를 실행하세요.'
  ),
  track(
    'data','데이터·AI 엔지니어','hq-data',
    [
      'sql-index','sql-transaction','ai-data-split','ai-model-release',
      'data-clean','data-validation','data-pipeline'
    ],
    ['data-platform','ai-service'],
    '데이터 품질과 정합성, 평가 데이터의 독립성을 확인하세요.'
  ),
  track(
    'security','정보보안 엔지니어','hq-security',
    [
      'security-rbac','security-audit','security-config',
      'security-integrity','cloud-segmentation','cloud-ha','cloud-incident'
    ],
    [
      'enterprise-launch','data-platform',
      'critical-incident','ai-service'
    ],
    '최소 권한 원칙과 감사 기록, 무결성 검증을 유지하세요.'
  )
]);

export function getCareerTrack(id){
  return HQ_CAREER_TRACKS.find(t=>t.id===id)??null;
}

const FIXED_NETWORK_IDS=Object.freeze([
  'link','address','routing','default-route','wrong-route','inventory'
]);

const positive=n=>Number.isSafeInteger(n)&&n>=1;
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;

export function getCareerWeek(day){
  return positive(day)?Math.floor((day-1)/7)+1:null;
}

export function getNetworkExperience(career,storage){
  const ids=new Set(
    Array.isArray(career?.completed)
      ?career.completed.filter(id=>FIXED_NETWORK_IDS.includes(id))
      :[]
  );

  try{
    const raw=storage.getItem('router-academy-dynamic-missions-v1');
    const data=JSON.parse(raw??'null');

    if(data?.version===1&&data.missions&&
      typeof data.missions==='object'&&!Array.isArray(data.missions)){

      for(const [id,record] of Object.entries(data.missions)){
        if(record?.id===id&&record.status==='completed'&&
           record.working?.completed===true){
          ids.add(id);
        }
      }
    }
  }catch{}

  return [...ids];
}

export function makeCareerPath(){
  return {track:'network',reviews:[]};
}

function validTarget(target,track){
  if(!target)return false;

  switch(target.kind){
    case 'lab':
      return track.labs.includes(target.id);
    case 'network':
      return track.id==='network'&&nonnegative(target.baseline);
    case 'project':{
      const project=getHQProject(target.id);

      return Boolean(
        project&&track.projects.includes(target.id)&&
        positive(target.stage)&&target.stage<=project.stages.length
      );
    }
    default:
      return false;
  }
}

function targetKey(target){
  return target.kind==='network'
    ?'network'
    :target.kind+':'+target.id;
}

function validPlan(plan,type){
  const track=getCareerTrack(plan?.track);

  if(!track||!positive(plan.period)||
    !Array.isArray(plan.targets)||
    !plan.targets.length||
    plan.targets.length>(type==='daily'?1:3)){
    return false;
  }

  if(!plan.targets.every(target=>validTarget(target,track))){
    return false;
  }

  return new Set(plan.targets.map(targetKey)).size===plan.targets.length;
}

export function isValidCareerPath(data){
  if(!data||!getCareerTrack(data.track)||
    !Array.isArray(data.reviews)||data.reviews.length>20){
    return false;
  }

  if(data.daily!==undefined&&!validPlan(data.daily,'daily'))return false;
  if(data.weekly!==undefined&&!validPlan(data.weekly,'weekly'))return false;

  let previous=0;

  for(const review of data.reviews){
    if(!review||!positive(review.day)||
      review.week!==getCareerWeek(review.day)||
      review.week<=previous||
      !getCareerTrack(review.track)||
      !RANKS.some(rank=>rank.id===review.rankId)||
      !nonnegative(review.score)||review.score>100||
      !nonnegative(review.reported)||review.reported>7||
      !nonnegative(review.projects)||review.projects>4||
      !nonnegative(review.network)){
      return false;
    }

    previous=review.week;
  }

  return true;
}

export function getCareerGrade(score){
  return score>=90?'S':
    score>=75?'A':
    score>=55?'B':
    score>=30?'C':'D';
}

export function getTargetStatus(target,evidence){
  if(target.kind==='lab'){
    return evidence.reported.includes(target.id);
  }

  if(target.kind==='network'){
    return evidence.network.length>target.baseline;
  }

  if(target.kind==='project'){
    return evidence.projects.some(p=>
      p.id===target.id&&p.finished>=target.stage
    );
  }

  return false;
}

export function getCareerPlanView(plan,type,day,evidence){
  if(!plan)return null;

  const period=type==='daily'?day:getCareerWeek(day);

  const targets=plan.targets.map(target=>({
    ...target,done:getTargetStatus(target,evidence)
  }));

  const count=targets.filter(t=>t.done).length;

  return {
    ...plan,targets,
    completed:count,
    total:targets.length,
    status:period!==plan.period?'expired':
      count===targets.length?'completed':'active'
  };
}

export function makeCareerPlan(path,type,day,evidence){
  if(!['daily','weekly'].includes(type)||!positive(day)){
    return {success:false,reason:'invalid-date'};
  }

  const track=getCareerTrack(path.track);
  if(!track)return {success:false,reason:'invalid-track'};

  const period=type==='daily'?day:getCareerWeek(day);
  const previous=path[type];

  if(previous&&previous.period>=period){
    return {
      success:false,
      reason:previous.period===period?'already-assigned':'invalid-date'
    };
  }

  const labs=track.labs
    .filter(id=>!evidence.reported.includes(id))
    .map(id=>({kind:'lab',id}));

  const project=evidence.projects.find(p=>
    track.projects.includes(p.id)&&p.status==='active'
  )??evidence.projects.find(p=>
    track.projects.includes(p.id)&&p.status==='available'
  );

  const next=project?{
    kind:'project',id:project.id,stage:project.finished+1
  }:null;

  const network=track.id==='network'?{
    kind:'network',baseline:evidence.network.length
  }:null;

  const targets=[];

  if(type==='daily'){
    const target=network??labs[0]??next;
    if(target)targets.push(target);
  }else{
    if(network)targets.push(network);
    if(labs.length)targets.push(labs.shift());
    if(next)targets.push(next);

    while(targets.length<3&&labs.length){
      targets.push(labs.shift());
    }
  }

  if(!targets.length)return {success:false,reason:'mastered'};

  return {
    success:true,
    reason:'assigned',
    plan:{track:track.id,period,targets}
  };
}

export function getCareerPortfolio(path,evidence,xp,clock={}){
  const track=getCareerTrack(path.track);
  const rank=getRank(xp);
  const nextRank=getNextRank(xp);

  const reported=track.labs.filter(id=>
    evidence.reported.includes(id)
  );

  const completed=track.labs.filter(id=>
    evidence.completed.includes(id)
  );

  const projects=evidence.projects.filter(p=>
    track.projects.includes(p.id)&&p.status==='completed'
  );

  const skillRatio=reported.length/track.labs.length;
  const projectRatio=projects.length/track.projects.length;
  const networkRatio=Math.min(1,evidence.network.length/5);

  const score=Math.round(track.id==='network'
    ?skillRatio*50+projectRatio*25+networkRatio*25
    :skillRatio*70+projectRatio*30);

  const specialty=score===100?'직무 마스터':
    score>=75?'전문 실무자':
    score>=40?'실무 적응':
    score>0?'기초 경험':'직무 입문';

  const pending=track.labs.find(id=>
    evidence.completed.includes(id)&&!evidence.reported.includes(id)
  );

  const nextLab=pending??track.labs.find(id=>
    !evidence.reported.includes(id)
  );

  return {
    track,rank,nextRank,xp,
    requiredXP:getRequiredXP(xp),
    score,grade:getCareerGrade(score),specialty,
    completed:completed.length,
    reported:reported.length,
    total:track.labs.length,
    projects:projects.length,
    projectTotal:track.projects.length,
    network:evidence.network.length,
    nextLab:nextLab??null,
    reportPending:Boolean(pending),
    advice:track.advice,
    daily:getCareerPlanView(path.daily,'daily',clock.day,evidence),
    weekly:getCareerPlanView(path.weekly,'weekly',clock.day,evidence),
    reviews:path.reviews.map(review=>({...review})),
    meeting:getCurrentMeeting(clock.hour,clock.minute),
    nextMeeting:getNextMeeting(clock.hour,clock.minute)
  };
}

export function makeCareerReview(path,portfolio,day){
  const week=getCareerWeek(day);

  if(!week)return {success:false,reason:'invalid-date'};

  if(path.reviews.some(review=>review.week>=week)){
    return {success:false,reason:'already-reviewed'};
  }

  const review={
    day,week,
    track:path.track,
    rankId:portfolio.rank.id,
    score:portfolio.score,
    reported:portfolio.reported,
    projects:portfolio.projects,
    network:portfolio.network
  };

  return {
    success:true,
    reason:'reviewed',
    review
  };
}