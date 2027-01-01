import {
  createHQWorkProgress,getHQWorkRewarded,HQ_WORK_STATIONS
} from './hq-work-system.mjs';

import {getNetworkExperience} from './hq-career-system.mjs';

import {
  getCityActivitySummary,isCityStationOpen
} from './city-activity-system.mjs';

import {
  getCommunityState,getCommunityAchievements
} from './community.mjs';

const clone=data=>JSON.parse(JSON.stringify(data));
const validDay=d=>Number.isSafeInteger(d)&&d>=1&&d<=10000000;

const choice=(id,text)=>Object.freeze({id,text});
const requirement=(key,label,count)=>Object.freeze({key,label,count});

export const STORY_CHOICES=Object.freeze([
  choice('technical','기술적인 실력을 쌓는 엔지니어가 되겠다.'),
  choice('collaboration','동료와 함께 문제를 해결하는 엔지니어가 되겠다.'),
  choice('learning','끊임없이 배우고 발전하는 엔지니어가 되겠다.')
]);

function chapter(id,title,station,story,requirements){
  return Object.freeze({
    id,title,station,story,
    requirements:Object.freeze(requirements)
  });
}

export const STORY_CHAPTERS=Object.freeze([
  chapter(
    'new-start',
    '새로운 시작','plaza-info',
    'KANET 시티에 오신 것을 환영합니다. 새로운 직장과 도시에서 자신만의 엔지니어 경력을 만들어 보세요. 어떤 엔지니어가 되고 싶나요?',
    []
  ),

  chapter(
    'first-network',
    '첫 번째 장애 해결','gallery-career',
    '처음에는 작은 장애도 어렵게 느껴졌지만, 설정을 확인하고 원인을 찾으며 엔지니어의 첫걸음을 내디뎠습니다. 이제 자신의 첫 실무 경험을 기록해 보세요.',
    [requirement('network','네트워크 미션 완료',1)]
  ),

  chapter(
    'city-neighbor',
    '도시의 새로운 이웃','city-park-guide',
    '직장 밖에서도 새로운 사람들을 만나고 있습니다. 시민을 도우며 도시의 구성원으로 성장하는 경험도 중요합니다.',
    [
      requirement('errands','시민 의뢰 완료',1),
      requirement('events','도시 행사 참여',1)
    ]
  ),

  chapter(
    'professional-growth',
    '전문가를 향하여','city-exhibit-research-center',
    '네트워크뿐 아니라 소프트웨어와 클라우드, 데이터, 정보보안도 서로 연결되어 있습니다. 여러 부서의 실습 경험을 통해 자신의 전문성을 넓혀 보세요.',
    [
      requirement('reports','본사 실습 업무 보고',3),
      requirement('departments','업무 보고 경험 부서',2)
    ]
  ),

  chapter(
    'team-project',
    '혼자가 아닌 팀으로','city-exhibit-education-center',
    '실제 기업의 프로젝트는 한 사람의 능력만으로 완성되지 않습니다. 다양한 담당자와 협업하여 첫 프로젝트를 성공적으로 마무리해 보세요.',
    [requirement('projects','사내 협업 프로젝트 완료',1)]
  ),

  chapter(
    'continuous-learning',
    '배움에는 끝이 없다','city-exhibit-tech-library',
    '하루하루 쌓아 온 기록이 이제 자신만의 경력이 되었습니다. 세미나와 정기 인사평가를 통해 지금까지의 성장 과정을 돌아봅시다.',
    [
      requirement('seminars','기술 세미나 완료',1),
      requirement('reviews','주간 인사평가 기록',1)
    ]
  ),

  chapter(
    'new-engineer',
    '엔지니어의 내일','gallery-career',
    '처음 이 도시에 왔던 때를 기억하나요? 장애 해결과 협업, 학습, 도시 생활을 통해 자신만의 길을 만들어 왔습니다. 새로운 도전을 시작할 준비가 되었습니다.',
    [
      requirement('network','네트워크 미션 완료',3),
      requirement('reports','본사 실습 업무 보고',6),
      requirement('projects','사내 협업 프로젝트 완료',2),
      requirement('errands','시민 의뢰 완료',3),
      requirement('passport','도시 탐방 스탬프 수집',1)
    ]
  )
]);

export function normalizeMainStory(data){
  if(data?.version!==1||
    !Array.isArray(data.history)||
    data.history.length>STORY_CHAPTERS.length){
    return null;
  }

  let previous=0;

  for(let index=0;index<data.history.length;index++){
    const entry=data.history[index];

    if(!entry||
      entry.id!==STORY_CHAPTERS[index].id||
      !validDay(entry.day)||
      entry.day<previous||
      !STORY_CHOICES.some(c=>c.id===entry.choice)){
      return null;
    }

    previous=entry.day;
  }

  return clone(data);
}

export function getMainStory(state){
  return normalizeMainStory(state?.mainStory)??{
    version:1,history:[]
  };
}

function read(storage,key){
  try{return JSON.parse(storage?.getItem(key)??'null')}
  catch{return null}
}

function count(value){
  return Number.isSafeInteger(value)&&value>=0?value:0;
}

export function getStoryEvidence(
  state,storage=globalThis.localStorage
){
  const career=read(storage,'router-academy-v1');
  const profile=read(storage,'router-academy-profile');

  const city=getCityActivitySummary(state);
  const community=getCommunityState(state);

  let reports=[];
  let projects=0;
  let reviews=0;
  let certificates=0;

  if(typeof profile?.nickname==='string'&&storage){
    try{
      const progress=createHQWorkProgress(storage,profile.nickname);

      reports=getHQWorkRewarded(storage,profile.nickname)
        .filter(id=>progress.getCompleted().includes(id));

      projects=progress.getProjects()
        .filter(project=>project.status==='completed').length;

      reviews=progress.getCareerPortfolio()?.reviews.length??0;
    }catch{}

    try{
      certificates=getCommunityAchievements(storage)
        .certificates.filter(c=>c.earned).length;
    }catch{}
  }

  const departments=new Set(
    HQ_WORK_STATIONS.filter(station=>reports.includes(station.id))
      .map(station=>station.mapId)
  );

  return {
    network:getNetworkExperience(career,storage).length,
    reports:reports.length,
    departments:departments.size,
    projects,reviews,certificates,
    errands:city.completed,
    events:city.events,
    seminars:community.seminars,
    passport:count(state?.passport?.total),
    xp:count(career?.xp)
  };
}

export function getStoryEnding(history){
  if(history.length!==STORY_CHAPTERS.length)return null;

  const scores={technical:0,collaboration:0,learning:0};

  for(const entry of history)scores[entry.choice]++;

  const highest=Math.max(...Object.values(scores));

  // 동일한 선택 횟수는 가장 최근 선택을 우선합니다.
  const finalChoice=[...history].reverse()
    .find(entry=>scores[entry.choice]===highest)?.choice;

  const endings={
    technical:{
      title:'신뢰받는 기술 전문가',
      text:'끊임없는 분석과 검증으로 신뢰받는 기술 전문가의 길을 걷게 되었습니다.'
    },
    collaboration:{
      title:'함께 성장하는 엔지니어',
      text:'동료 및 시민들과의 협업을 통해 주변 사람들과 함께 성장하는 엔지니어가 되었습니다.'
    },
    learning:{
      title:'도전을 멈추지 않는 엔지니어',
      text:'새로운 기술과 지식을 향한 호기심을 바탕으로 더 넓은 세상을 향해 나아갑니다.'
    }
  };

  return endings[finalChoice]??null;
}

export function getMainStoryProgress(
  state,evidence=getStoryEvidence(state)
){
  const data=getMainStory(state);
  const finished=data.history.length;

  const chapters=STORY_CHAPTERS.map((chapter,index)=>{
    const requirements=chapter.requirements.map(item=>({
      ...item,
      current:count(evidence[item.key]),
      complete:count(evidence[item.key])>=item.count
    }));

    return {
      ...chapter,requirements,
      status:index<finished?'completed':
        index===finished?'active':'locked',
      ready:index===finished&&requirements.every(item=>item.complete),
      record:data.history[index]??null
    };
  });

  return {
    chapters,
    finished,
    total:chapters.length,
    percent:Math.round(finished/chapters.length*100),
    current:chapters[finished]??null,
    ending:getStoryEnding(data.history),
    history:data.history,
    evidence
  };
}

export function performStoryAdvance({
  id,station,time,lifeStore,storage,save
}){
  const fail=reason=>({success:false,reason});

  if(!validDay(time?.day)||
    typeof save!=='function'){
    return fail('invalid-state');
  }

  const before=lifeStore.serialize();
  const story=getMainStory(before);

  const progress=getMainStoryProgress(
    before,getStoryEvidence(before,storage)
  );

  const chapter=progress.current;

  if(!chapter)return fail('story-completed');

  if(chapter.id!==id?.chapter)return fail('story-locked');
  if(chapter.station!==station)return fail('wrong-location');
  if(!isCityStationOpen(station,time.hour))return fail('closed');
  if(!chapter.ready)return fail('story-incomplete');

  if(!STORY_CHOICES.some(c=>c.id===id.choice)){
    return fail('invalid-choice');
  }

  if(time.day<(story.history.at(-1)?.day??0)){
    return fail('invalid-state');
  }

  story.history.push({
    id:chapter.id,
    day:time.day,
    choice:id.choice
  });

  try{
    if(!normalizeMainStory(story)||
      !lifeStore.restore({...before,mainStory:story})){
      throw Error('Invalid story');
    }

    if(save()!==true)throw Error('Save failed');

    const ending=getStoryEnding(story.history);

    return {
      success:true,
      storyMessage:ending?'메인 스토리 완료 · '+ending.title:
        '챕터 완료 · '+chapter.title
    };
  }catch{
    lifeStore.restore(before);

    let rollbackSaved=false;

    try{
      rollbackSaved=save()===true;
    }catch{}

    return {success:false,reason:'save-failed',rollbackSaved};
  }
}