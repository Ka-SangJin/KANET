import {
  RESEARCH_INFO_KIOSKS,
  RESEARCH_FACILITY_MAP_IDS,
  checkResearchCollision,
  checkResearchFacilityCollision
} from './research-district.mjs';

const freeze=rows=>Object.freeze(rows.map(Object.freeze));
const clone=value=>JSON.parse(JSON.stringify(value));
const validDay=d=>Number.isSafeInteger(d)&&d>=1&&d<=10000000;

export const CITY_RESEARCH_STATION_NAMES=Object.freeze({
  'city-research-guide':'연구센터 안내 게시판',
  'city-education-guide':'ICT 교육 안내 게시판',
  'city-library-guide':'기술도서관 안내 게시판',
  'city-park-guide':'테크노파크 행사 게시판',
  'city-exhibit-research-center':'네트워크 기술 전시',
  'city-exhibit-education-center':'ICT 교육 체험',
  'city-exhibit-tech-library':'컴퓨터공학 자료 전시'
});

export const CITY_ACTIVITY_LOCATIONS=Object.freeze({
  'plaza-info':'문화센터 안내 데스크',
  'plaza-expo':'문화센터 전시 부스',
  'gallery-city':'갤러리 도시 작품',
  'gallery-forest':'갤러리 숲 작품',
  'market-checkout':'URBAN MARKET 계산대',
  'hotel-reception':'호텔 프런트',
  ...CITY_RESEARCH_STATION_NAMES
});

export function getCityResearchStation(mapId,player){
  if(mapId==='research-district'){
    if(checkResearchCollision(player?.x,player?.y))return null;

    const kiosk=RESEARCH_INFO_KIOSKS.find(k=>
      Math.hypot(
        player.x+16-(k.x+42),
        player.y+44-(k.y+48)
      )<=30
    );

    return kiosk?'city-'+kiosk.id:null;
  }

  if(RESEARCH_FACILITY_MAP_IDS.includes(mapId)){
    if(checkResearchFacilityCollision(mapId,player?.x,player?.y)){
      return null;
    }

    if(Math.hypot(player.x+16-132,player.y+44-166)<=28){
      return 'city-exhibit-'+mapId;
    }
  }

  return null;
}

function event(id,title,weekday,start,end,station,description,question,options,correct){
  return {
    id,title,weekday,start,end,station,description,question,
    options:Object.freeze(options),correct
  };
}

export const CITY_EVENTS=freeze([
  event(
    'monday-network','네트워크 기술 체험',0,10,16,
    'city-exhibit-research-center',
    '네트워크 통신 장애의 주요 원인을 살펴봅니다.',
    '통신 장애를 분석할 때 가장 먼저 확인할 항목은?',
    ['장비 교체 비용','물리 연결과 인터페이스 상태','모든 장비의 초기화'],1
  ),
  event(
    'tuesday-education','ICT 체험 교실',1,10,17,
    'city-exhibit-education-center',
    '교육센터에서 소프트웨어 개발 과정을 체험합니다.',
    '기능 수정 이후 필요한 검증은?',
    ['회귀 테스트','기존 테스트 삭제','화면 색상 변경'],0
  ),
  event(
    'wednesday-library','기술도서관 독서 모임',2,11,17,
    'city-exhibit-tech-library',
    '컴퓨터공학의 기본 개념을 함께 공부합니다.',
    '실행 중인 프로그램의 인스턴스를 부르는 명칭은?',
    ['인덱스','파일 확장자','프로세스'],2
  ),
  event(
    'thursday-gallery','도시 디자인 전시회',3,12,18,
    'gallery-city',
    '도시의 연결과 공간 디자인을 감상합니다.',
    '보행자 중심의 도시 디자인에 필요한 요소는?',
    ['연결된 보행로','도로 한가운데 장애물','건물 출입구 차단'],0
  ),
  event(
    'friday-expo','신기술 교류 행사',4,13,19,
    'plaza-expo',
    '새로운 IT 기술과 연구 사례를 소개하는 행사입니다.',
    '새로운 기술의 도입 여부를 판단할 때 필요한 것은?',
    ['광고 문구만 확인','요구사항과 검증 결과 확인','테스트 없이 바로 도입'],1
  ),
  event(
    'saturday-market','주말 마켓 행사',5,10,18,
    'market-checkout',
    '생활용품 구매와 합리적인 가격 비교를 체험합니다.',
    '같은 상품의 할인 가격을 비교할 때 확인할 것은?',
    ['포장 색상','광고 크기','할인 후 실제 결제 가격'],2
  ),
  event(
    'sunday-park','테크노파크 교류회',6,10,18,
    'city-park-guide',
    '연구원과 시민이 만나 아이디어를 공유합니다.',
    '협업 상황에서 효과적인 의견 전달 방법은?',
    ['근거와 목적을 설명한다.','다른 사람의 의견을 차단한다.','논의 내용을 기록하지 않는다.'],0
  )
]);

function errand(id,title,requester,start,steps,mentor=null,trust=0){
  return {
    id,title,requester,start,
    steps:Object.freeze(steps.map(Object.freeze)),
    mentor,trust
  };
}

export const CITY_ERRANDS=freeze([
  errand(
    'gallery-invitation','전시회 초대장 전달','문화센터',
    'plaza-info',
    [
      {station:'gallery-city',text:'갤러리에 전시회 초대장을 전달'},
      {station:'plaza-info',text:'안내 데스크에 전달 완료 보고'}
    ]
  ),
  errand(
    'market-notice','마켓 행사 안내문','마켓 직원 김하늘',
    'market-checkout',
    [
      {station:'plaza-info',text:'문화센터에 마켓 행사 안내문 전달'},
      {station:'market-checkout',text:'마켓 직원에게 전달 완료 보고'}
    ]
  ),
  errand(
    'research-poster','연구 발표회 준비','연구센터 안내원 이현수',
    'city-research-guide',
    [
      {station:'city-education-guide',text:'교육센터에 연구 발표 자료 전달'},
      {station:'plaza-info',text:'문화센터 행사 등록 확인'},
      {station:'city-research-guide',text:'연구센터에 준비 완료 보고'}
    ],
    'research-guide'
  ),
  errand(
    'library-document','기술 자료 교환','도서관 안내원 윤지민',
    'city-library-guide',
    [
      {station:'city-exhibit-tech-library',text:'도서관에서 교환 자료 확인'},
      {station:'city-exhibit-education-center',text:'교육센터에 기술 자료 전달'},
      {station:'city-library-guide',text:'자료 교환 완료 보고'}
    ],
    'library-guide'
  ),
  errand(
    'tech-demonstration','연구 장비 시연 준비','연구센터',
    'city-exhibit-research-center',
    [
      {station:'city-exhibit-education-center',text:'교육센터 시연 자료 확인'},
      {station:'city-exhibit-research-center',text:'연구센터 시연 준비 확인'}
    ]
  ),
  errand(
    'park-community','테크노파크 교류회 홍보','안내원 김민준',
    'city-park-guide',
    [
      {station:'plaza-info',text:'문화센터에 교류회 안내문 전달'},
      {station:'city-park-guide',text:'테크노파크에 홍보 완료 보고'}
    ],
    'park-guide'
  ),
  errand(
    'hotel-city-guide','호텔 방문객 도시 안내','호텔 프런트',
    'hotel-reception',
    [
      {station:'plaza-info',text:'문화센터에서 최신 도시 안내문 확인'},
      {station:'hotel-reception',text:'호텔에 도시 안내문 전달'}
    ]
  ),
  errand(
    'trusted-research','연구센터 특별 협업','연구센터 안내원 이현수',
    'city-research-guide',
    [
      {station:'city-exhibit-research-center',text:'연구 자료 점검'},
      {station:'city-exhibit-tech-library',text:'관련 기술 자료 조사'},
      {station:'city-research-guide',text:'조사 결과 전달'}
    ],
    'research-guide',10
  )
]);

export const CITY_WEEKDAYS=Object.freeze([
  '월','화','수','목','금','토','일'
]);

export const cityActivityWeek=day=>
  validDay(day)?Math.floor((day-1)/7):-1;

function empty(){
  return {version:1,events:[],errands:[]};
}

export function normalizeCityActivities(data){
  if(data?.version!==1||
    !Array.isArray(data.events)||
    !Array.isArray(data.errands)){
    return null;
  }

  const eventIds=new Set();
  const errandIds=new Set();

  for(const entry of data.events){
    const event=CITY_EVENTS.find(e=>e.id===entry?.id);

    if(!event||eventIds.has(entry.id)||
      !validDay(entry.day)||
      (entry.day-1)%7!==event.weekday||
      entry.week!==cityActivityWeek(entry.day)||
      !Number.isSafeInteger(entry.count)||
      entry.count<1||entry.count>entry.week+1){
      return null;
    }

    eventIds.add(entry.id);
  }

  for(const entry of data.errands){
    const errand=CITY_ERRANDS.find(e=>e.id===entry?.id);

    if(!errand||errandIds.has(entry.id)||
      !validDay(entry.acceptedDay)||
      !validDay(entry.lastDay)||
      entry.lastDay<entry.acceptedDay||
      !Number.isInteger(entry.stage)||
      entry.stage<0||entry.stage>errand.steps.length){
      return null;
    }

    if(entry.stage===errand.steps.length){
      if(entry.completedDay!==entry.lastDay)return null;
    }else if(entry.completedDay!==null){
      return null;
    }

    errandIds.add(entry.id);
  }

  return clone(data);
}

export function getCityActivities(state){
  return normalizeCityActivities(state?.cityActivities)??empty();
}

export function isCityStationOpen(station,hour){
  if(!Number.isInteger(hour)||hour<0||hour>23)return false;

  if(station==='hotel-reception')return true;
  if(station==='market-checkout')return hour>=8&&hour<23;
  if(station.startsWith('gallery-'))return hour>=10&&hour<19;
  if(station.startsWith('plaza-'))return hour>=9&&hour<20;

  if(station==='city-park-guide')return hour>=8&&hour<20;

  if(Object.hasOwn(CITY_RESEARCH_STATION_NAMES,station)){
    return hour>=9&&hour<19;
  }

  return false;
}

export function getCityEventStatus(state,event,time){
  const data=getCityActivities(state);
  const record=data.events.find(e=>e.id===event.id);
  const week=cityActivityWeek(time?.day);

  const today=validDay(time?.day)&&
    (time.day-1)%7===event.weekday;

  const claimed=Boolean(record&&record.week>=week);

  const available=today&&
    !claimed&&
    Number.isInteger(time?.hour)&&
    time.hour>=event.start&&time.hour<event.end;

  return {
    today,claimed,available,
    count:record?.count??0
  };
}

export function getCityErrandStatus(state,id){
  const definition=CITY_ERRANDS.find(e=>e.id===id);
  if(!definition)return null;

  const record=getCityActivities(state).errands.find(e=>e.id===id);
  const stage=record?.stage??0;

  return {
    definition,
    stage,
    total:definition.steps.length,
    status:!record?'available':
      stage===definition.steps.length?'completed':'active',
    current:record?definition.steps[stage]??null:null,
    record:record??null
  };
}

export function getCityActivitySummary(state){
  const data=getCityActivities(state);

  const completed=data.errands.filter(entry=>
    entry.completedDay!==null
  ).length;

  const events=data.events.reduce((n,e)=>n+e.count,0);

  const achievements=[
    {id:'first-event',title:'첫 도시 행사',earned:events>=1},
    {id:'city-friend',title:'친절한 시민',earned:completed>=1},
    {id:'helpful-citizen',title:'우리 동네 해결사',earned:completed>=4},
    {id:'all-errands',title:'도시의 조력자',earned:completed===CITY_ERRANDS.length},
    {id:'event-collector',title:'도시 행사 마스터',earned:data.events.length===CITY_EVENTS.length}
  ];

  return {
    completed,events,
    eventKinds:data.events.length,
    active:data.errands.filter(e=>e.completedDay===null).length,
    achievements
  };
}

export function getCityMarketPromotion(state,day){
  const event=getCityActivities(state).events
    .find(e=>e.id==='saturday-market');

  if(!event||!validDay(day)||event.day!==day)return null;

  return {
    percent:15,
    products:['sandwich','salad','juice'],
    day
  };
}

export function getCityDiscountPrice(state,item,day){
  const promotion=getCityMarketPromotion(state,day);

  if(promotion&&promotion.products.includes(item.id)){
    return Math.floor(item.price*(100-promotion.percent)/100);
  }

  return item.price;
}

export function performCityActivity({
  action,id,station,time,lifeStore,affinityStore,save
}){
  const fail=reason=>({success:false,reason});

  if(!validDay(time?.day)||
    !Number.isInteger(time.hour)||
    typeof save!=='function'){
    return fail('invalid-state');
  }

  const before=lifeStore.serialize();
  const data=getCityActivities(before);

  let message='';
  let mentor=null;

  if(action==='cityEvent'){
    const event=CITY_EVENTS.find(e=>e.id===id?.id);

    if(!event)return fail('unknown-event');
    if(station!==event.station)return fail('wrong-location');

    const status=getCityEventStatus(before,event,time);

    if(status.claimed)return fail('city-event-completed');
    if(!status.available)return fail('city-event-closed');
    if(id.choice!==event.correct)return fail('incorrect-answer');

    const old=data.events.find(e=>e.id===event.id);

    data.events=data.events.filter(e=>e.id!==event.id);

    data.events.push({
      id:event.id,
      day:time.day,
      week:cityActivityWeek(time.day),
      count:(old?.count??0)+1
    });

    message=event.title+' 참여 완료';

  }else{
    const status=getCityErrandStatus(before,id);
    if(!status)return fail('unknown-errand');

    const definition=status.definition;

    if(action==='cityErrandStart'){
      if(status.status!=='available'){
        return fail('city-errand-started');
      }

      if(station!==definition.start)return fail('wrong-location');
      if(!isCityStationOpen(station,time.hour))return fail('closed');

      if(definition.trust>(affinityStore?.get(definition.mentor)?.score??0)){
        return fail('city-trust-required');
      }

      data.errands.push({
        id,stage:0,
        acceptedDay:time.day,
        lastDay:time.day,
        completedDay:null
      });

      message='의뢰 수락: '+definition.title;

    }else if(action==='cityErrandStep'){
      if(status.status!=='active')return fail('city-errand-inactive');
      if(station!==status.current.station)return fail('wrong-location');
      if(!isCityStationOpen(station,time.hour))return fail('closed');

      const record=data.errands.find(e=>e.id===id);

      if(time.day<record.lastDay)return fail('invalid-state');

      record.stage++;
      record.lastDay=time.day;

      if(record.stage===definition.steps.length){
        record.completedDay=time.day;
        mentor=definition.mentor;
        message='의뢰 완료: '+definition.title;
      }else{
        message='의뢰 진행 완료';
      }
    }else{
      return fail('unknown-action');
    }
  }

  const affinityBefore=affinityStore?.serialize();
  let affinityGained=0;

  try{
    if(!normalizeCityActivities(data)||
       !lifeStore.restore({...before,cityActivities:data})){
      throw Error('Invalid city activities');
    }

    if(mentor&&affinityStore){
      affinityGained=affinityStore.gain(mentor,'work',time.day);
    }

    if(save()!==true)throw Error('Save failed');

    return {
      success:true,
      cityMessage:message,
      affinityGained
    };
  }catch{
    lifeStore.restore(before);

    if(affinityBefore)affinityStore.restore(affinityBefore);

    let rollbackSaved=false;

    try{
      rollbackSaved=save()===true;
    }catch{}

    return {success:false,reason:'save-failed',rollbackSaved};
  }
}