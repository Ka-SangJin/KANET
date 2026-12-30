import {CITY_BUILDINGS} from './city-world.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {
  drawCompanyFloor,drawCompanyFurniture
} from './office-expansion.mjs';
import {
  CERTIFICATIONS,createCertificationStore
} from './certification-system.mjs';
import {getRank} from './career.mjs';
import {initialProgress} from './engine.mjs';

const clone=v=>JSON.parse(JSON.stringify(v));
const freeze=a=>Object.freeze(a.map(Object.freeze));

export const COMMUNITY_MAPS=Object.freeze([
  'plaza','gallery'
]);

export const COMMUNITY_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const isCommunityMap=id=>COMMUNITY_MAPS.includes(id);

export const COMMUNITY_OUTSIDE_DOORS=freeze(
  COMMUNITY_MAPS.map(id=>{
    const b=CITY_BUILDINGS.find(o=>o.id===id);

    return {
      id:'outside-'+id,
      mapId:'outside',
      destination:id,
      x:b.x+b.width/2-24,
      y:b.y+b.height-32,
      width:48,height:32,
      interactionX:b.x+b.width/2,
      interactionY:b.y+b.height,
      range:42
    };
  })
);

export const COMMUNITY_DOORS=Object.freeze(
  Object.fromEntries(COMMUNITY_MAPS.map(id=>[
    id,freeze([{
      id:id+'-outside',
      mapId:id,destination:'outside',
      x:288,y:320,width:64,height:20,
      interactionX:320,interactionY:326,
      range:42
    }])
  ]))
);

export function getCommunityReturnSpawn(id,blocked){
  const door=COMMUNITY_OUTSIDE_DOORS.find(
    o=>o.destination===id
  );

  if(!door)return null;

  for(const dy of [12,16,20,24,28,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(door.interactionX-16+dx);
      const y=Math.round(door.interactionY+dy-44);

      if(!blocked(x,y))return {x,y,direction:'down'};
    }
  }

  return null;
}

export const COMMUNITY_FIXTURES=Object.freeze({
  plaza:freeze([
    {type:'counter',x:64,y:106,width:144,height:34},
    {type:'stage',x:232,y:60,width:176,height:52},
    {type:'expo',x:450,y:80,width:116,height:52},

    ...[154,198].flatMap(y=>
      [246,294,342].map(x=>({
        type:'chair',x,y,width:24,height:30
      }))
    ),

    {type:'sofa',x:68,y:230,width:112,height:42},
    {type:'table',x:84,y:194,width:76,height:26},

    {type:'plant',x:42,y:58,width:24,height:38},
    {type:'plant',x:570,y:280,width:24,height:38},

    {type:'desk',x:448,y:246,width:116,height:44}
  ]),

  gallery:freeze([
    {type:'art',art:'city',x:70,y:80,width:104,height:58},
    {type:'art',art:'forest',x:250,y:80,width:104,height:58},
    {type:'art',art:'ocean',x:430,y:80,width:104,height:58},

    {type:'bench',x:230,y:190,width:180,height:28},

    {type:'career',x:430,y:214,width:124,height:56},
    {type:'counter',x:64,y:234,width:120,height:32},

    {type:'plant',x:42,y:58,width:24,height:36},
    {type:'plant',x:570,y:58,width:24,height:36},
    {type:'plant',x:216,y:290,width:24,height:36}
  ])
});

export const COMMUNITY_NPCS=Object.freeze({
  plaza:freeze([
    {name:'이하린',x:112,y:56,avatar:5,direction:'down'},
    {name:'최도윤',x:304,y:47,avatar:1,direction:'down'},
    {name:'방문객',x:490,y:165,avatar:2,direction:'up'}
  ]),

  gallery:freeze([
    {name:'윤서아',x:108,y:184,avatar:5,direction:'down'},
    {name:'관람객',x:362,y:112,avatar:1,direction:'left'}
  ])
});

export function checkCommunityCollision(mapId,x,y){
  if(
    !isCommunityMap(mapId)||
    !Number.isFinite(x)||!Number.isFinite(y)||
    x<32||x+32>608||y<44||y+48>340
  )return true;

  const objects=[
    ...COMMUNITY_FIXTURES[mapId],
    ...COMMUNITY_NPCS[mapId].map(n=>({
      x:n.x+8,y:n.y+40,width:16,height:8
    }))
  ];

  return objects.some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

export const COMMUNITY_STATIONS=Object.freeze({
  plaza:freeze([
    {id:'plaza-info',x:136,y:156},
    {id:'plaza-seminar',x:320,y:130},
    {id:'plaza-expo',x:508,y:146},
    {id:'plaza-rest',x:124,y:286}
  ]),

  gallery:freeze([
    {id:'gallery-city',x:122,y:154},
    {id:'gallery-forest',x:302,y:154},
    {id:'gallery-ocean',x:482,y:154},
    {id:'gallery-career',x:492,y:286}
  ])
});

export function getCommunityStation(mapId,player){
  if(checkCommunityCollision(mapId,player?.x,player?.y))
    return null;

  return COMMUNITY_STATIONS[mapId]
    .map(s=>({
      id:s.id,
      d:Math.hypot(
        player.x+16-s.x,
        player.y+44-s.y
      )
    }))
    .filter(s=>s.d<=27)
    .sort((a,b)=>a.d-b.d)[0]?.id??null;
}

export const SEMINARS=freeze([
  {
    title:'네트워크 장애 진단',
    topic:'Troubleshooting',
    text:'물리 연결 상태를 확인한 다음 인터페이스와 IP 설정, 라우팅 순서로 점검합니다.',
    question:'인터페이스의 IP 주소와 활성 상태를 확인하는 명령어는?',
    options:['show ip interface brief','show clock','show history'],
    answer:0,
    xp:60
  },
  {
    title:'IPv4 서브넷 설계',
    topic:'Subnetting',
    text:'서브넷 마스크로 네트워크 영역과 호스트 영역을 구분합니다.',
    question:'/26 네트워크에서 일반적으로 사용 가능한 호스트 주소 수는?',
    options:['64개','62개','126개'],
    answer:1,
    xp:70
  },
  {
    title:'정보보안과 네트워크',
    topic:'Security',
    text:'최소 권한 원칙으로 필요한 접근만 허용하고 불필요한 권한을 제거합니다.',
    question:'업무에 필요한 권한만 부여하는 보안 원칙은?',
    options:['완전 공개','모든 접근 허용','최소 권한'],
    answer:2,
    xp:80
  },
  {
    title:'클라우드 네트워크',
    topic:'Cloud',
    text:'라우팅과 보안 정책은 클라우드의 가상 네트워크에서도 중요한 역할을 합니다.',
    question:'목적지 네트워크에 도달할 경로를 결정하는 정보는?',
    options:['화면 해상도','라우팅 테이블','파일 이름'],
    answer:1,
    xp:80
  }
]);

export const GALLERY_ART=freeze([
  {
    id:'city',
    name:'도시의 연결',
    description:'서로 다른 건물과 길이 연결되어 하나의 도시를 이루는 모습을 표현한 작품입니다.'
  },
  {
    id:'forest',
    name:'고요한 숲',
    description:'나무 사이로 들어오는 햇살과 조용한 산책길을 표현한 작품입니다.'
  },
  {
    id:'ocean',
    name:'푸른 수평선',
    description:'도시에서 벗어나 바다를 바라보는 여유로운 순간을 표현한 작품입니다.'
  }
]);

const validDay=d=>
  Number.isSafeInteger(d)&&d>=1&&d<=10000000;

export const communityWeek=day=>
  validDay(day)?Math.floor((day-1)/7):-1;

export function getSeminar(day){
  const week=communityWeek(day);

  return week<0?null:SEMINARS[week%SEMINARS.length];
}

export function isCommunityOpen(mapId,hour){
  return Number.isFinite(hour)&&(
    mapId==='plaza'?hour>=9&&hour<20:
    mapId==='gallery'?hour>=10&&hour<19:false
  );
}

export function isSeminarOpen(hour){
  return Number.isFinite(hour)&&hour>=10&&hour<18;
}

function empty(){
  return {
    version:1,
    seminarWeek:-1,
    seminars:0,
    seminarXP:0,
    expoWeek:-1,
    expoVisits:0,
    lastRestDay:0,
    lastGalleryDay:0,
    galleryVisits:0,
    viewed:[]
  };
}

export function normalizeCommunity(s){
  if(s?.version!==1)return null;

  const fields=[
    'seminars','seminarXP','expoVisits',
    'lastRestDay','lastGalleryDay','galleryVisits'
  ];

  if(!fields.every(k=>
    Number.isSafeInteger(s[k])&&s[k]>=0
  ))return null;

  for(const key of ['seminarWeek','expoWeek']){
    if(!Number.isSafeInteger(s[key])||
       s[key]<-1||s[key]>1428571)return null;
  }

  if(
    s.seminars>s.seminarWeek+1||
    s.expoVisits>s.expoWeek+1||
    s.seminarXP>s.seminars*80||
    s.lastRestDay>10000000||
    s.lastGalleryDay>10000000||
    s.galleryVisits>s.lastGalleryDay||
    !Array.isArray(s.viewed)||
    new Set(s.viewed).size!==s.viewed.length||
    !s.viewed.every(id=>GALLERY_ART.some(a=>a.id===id))
  )return null;

  const result=empty();

  for(const key of Object.keys(result)){
    result[key]=clone(s[key]);
  }

  return result;
}

export function getCommunityState(state){
  return normalizeCommunity(state?.community)||empty();
}

export function getCommunityAchievements(storage=globalThis.localStorage){
  function read(key){
    try{
      return JSON.parse(storage?.getItem(key)||'null');
    }catch{
      return null;
    }
  }

  const progress=read('router-academy-v1');
  const training=read('router-academy-quests-v1');
  const dynamic=read('router-academy-dynamic-missions-v1');

  const cert=createCertificationStore(storage).snapshot();

  const xp=Number.isSafeInteger(progress?.xp)&&progress.xp>=0
    ?progress.xp:0;

  return {
    xp,
    rank:getRank(xp).name,

    trainingCompleted:Array.isArray(training?.quests)
      ?training.quests.filter(q=>q.status==='completed').length:0,

    dynamicCompleted:Object.values(dynamic?.missions||{})
      .filter(q=>q?.status==='completed').length,

    certificates:CERTIFICATIONS.map(c=>({
      id:c.id,name:c.name,
      earned:Object.hasOwn(cert.earned,c.id)
    }))
  };
}

// ========================================
// STEP 246, 249: Persistent rewards
// ========================================

export function performCommunityAction({
  action,id,mapId,player,time,lifeStore,
  career,conditionStore,save,storage
}){
  const fail=reason=>({success:false,reason});

  const station=getCommunityStation(mapId,player);

  const required={
    communitySeminar:'plaza-seminar',
    communityExpo:'plaza-expo',
    communityRest:'plaza-rest',
    communityView:'gallery-'+id
  };

  if(!Object.hasOwn(required,action)||
     station!==required[action])
    return fail('wrong-location');

  if(!validDay(time?.day)||
     !Number.isInteger(time.hour)||
     typeof save!=='function')
    return fail('invalid-state');

  if(!isCommunityOpen(mapId,time.hour))
    return fail('closed');

  const before=lifeStore.serialize();
  const data=getCommunityState(before);
  const previousCondition=conditionStore.serialize();
  const previousCareer={...career};

  const week=communityWeek(time.day);

  let xpAwarded=0;
  let recover=0;
  let rawProgress=null;
  let progress=null;

  if(action==='communitySeminar'){
    const seminar=getSeminar(time.day);

    if(!isSeminarOpen(time.hour))return fail('closed');

    if(data.seminarWeek>=week)
      return fail('seminar-completed');

    if(id!==seminar.answer)
      return fail('incorrect-answer');

    data.seminarWeek=week;
    data.seminars++;
    data.seminarXP+=seminar.xp;

    xpAwarded=seminar.xp;

    try{
      storage=storage??globalThis.localStorage;
      rawProgress=storage.getItem('router-academy-v1');

      progress=rawProgress===null
        ?initialProgress():JSON.parse(rawProgress);

      if(
        !Number.isSafeInteger(progress.xp)||
        progress.xp<0||
        !Number.isSafeInteger(progress.xp+xpAwarded)||
        !Array.isArray(progress.completed)||
        !progress.labs||
        typeof progress.labs!=='object'
      )return fail('invalid-state');

      progress.xp+=xpAwarded;

    }catch{
      return fail('invalid-state');
    }

  }else if(action==='communityExpo'){

    if(data.expoWeek>=week)return fail('already-viewed');

    data.expoWeek=week;
    data.expoVisits++;

  }else if(action==='communityRest'){

    if(data.lastRestDay>=time.day)
      return fail('community-rest-used');

    if(previousCondition.energy>=100&&
       previousCondition.fatigue<=0)
      return fail('fully-restored');

    data.lastRestDay=time.day;

    recover=0.5;

  }else if(action==='communityView'){

    if(!GALLERY_ART.some(a=>a.id===id))
      return fail('unknown-item');

    if(data.lastGalleryDay>time.day)
      return fail('already-viewed');

    if(data.lastGalleryDay===time.day&&
       data.viewed.includes(id))
      return fail('already-viewed');

    if(!data.viewed.includes(id)){
      data.viewed.push(id);
    }

    if(data.lastGalleryDay<time.day){
      data.lastGalleryDay=time.day;
      data.galleryVisits++;
      recover=0.4;
    }
  }

  let progressWritten=false;

  try{
    if(!lifeStore.restore({...before,community:data}))
      throw Error('Invalid community state');

    if(recover&&!conditionStore.apply('rest',recover))
      throw Error('Condition recovery failed');

    if(xpAwarded){
      storage.setItem(
        'router-academy-v1',JSON.stringify(progress)
      );

      progressWritten=true;

      const rank=getRank(progress.xp);

      Object.assign(career,{
        xp:progress.xp,
        rank:rank.name,
        rankId:rank.id,
        rankColor:rank.color,
        difficulty:rank.difficulty,
        salary:rank.salary
      });
    }

    if(save()!==true)throw Error('Save failed');

    return {success:true,xpAwarded};

  }catch{
    lifeStore.restore(before);
    conditionStore.restore(previousCondition);

    for(const key of Object.keys(career)){
      if(!Object.hasOwn(previousCareer,key))delete career[key];
    }

    Object.assign(career,previousCareer);

    let rollbackSaved=true;

    try{
      if(progressWritten){
        if(rawProgress===null)
          storage.removeItem('router-academy-v1');
        else
          storage.setItem('router-academy-v1',rawProgress);
      }
    }catch{
      rollbackSaved=false;
    }

    try{
      rollbackSaved=save()===true&&rollbackSaved;
    }catch{
      rollbackSaved=false;
    }

    return {
      success:false,reason:'save-failed',rollbackSaved
    };
  }
}

// ========================================
// Pixel-art rendering
// ========================================

function rect(c,x,y,w,h,color){
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}

function text(c,t,x,y,size=10,color='#edf4f0'){
  c.fillStyle=color;
  c.font='bold '+size+'px monospace';
  c.textAlign='center';
  c.textBaseline='middle';
  c.fillText(t,x,y);
}

function sign(c,t,x,y,w){
  rect(c,x,y,w,20,'#304b52');
  rect(c,x+2,y+2,w-4,16,'#52737b');
  text(c,t,x+w/2,y+10);
}

function rug(c,x,y,w,h,tone='#9aaea6'){
  rect(c,x,y,w,h,'#647f7a');
  rect(c,x+4,y+4,w-8,h-8,tone);
  rect(c,x+8,y+8,w-16,h-16,'#aebcad');
}

function art(c,o){
  const {x,y,width:w,height:h}=o;

  rect(c,x,y,w,h,'#594b42');
  rect(c,x+3,y+3,w-6,h-8,'#c3ab86');
  rect(c,x+7,y+6,w-14,h-14,'#d9e3dc');

  if(o.art==='city'){
    rect(c,x+7,y+6,w-14,24,'#abc4d2');

    for(let i=0;i<5;i++){
      const height=12+i%3*8;

      rect(c,x+10+i*17,y+38-height,
        13,height,'#526d80');

      rect(c,x+13+i*17,y+34-height,
        3,4,'#e7d1a5');
    }

  }else if(o.art==='forest'){
    rect(c,x+7,y+6,w-14,20,'#dbe4be');

    for(let i=0;i<6;i++){
      rect(c,x+10+i*13,y+12+i%2*5,11,22,'#65946e');
      rect(c,x+14+i*13,y+26,3,13,'#785e43');
    }

  }else{
    rect(c,x+7,y+6,w-14,20,'#c1dbe0');
    rect(c,x+7,y+26,w-14,18,'#548caa');
    rect(c,x+13,y+30,62,2,'#b1d7e1');
    rect(c,x+26,y+38,50,2,'#dce9e6');
    rect(c,x+62,y+12,12,12,'#efdb9e');
  }

  rect(c,x+10,y+h-6,w-20,3,'#827263');
}

function fixture(c,o){
  const {x,y,width:w,height:h,type}=o;

  rect(c,x+3,y+h-3,w,5,'#293c4433');

  if(type==='art'){
    art(c,o);
    return;
  }

  if(['chair','plant','desk'].includes(type)&&
     drawCompanyFurniture(c,type,x,y,w,h)){
    return;
  }

  if(type==='stage'||type==='expo'||type==='career'){
    rect(c,x,y,w,h,'#3f5358');
    rect(c,x+4,y+4,w-8,h-10,'#d5ded7');
    rect(c,x+8,y+8,w-16,h-18,'#294b5c');

    text(c,
      type==='stage'?'IT SEMINAR':
      type==='expo'?'TECH EXPO':'MY CAREER',
      x+w/2,y+20,10,'#b6ecdb'
    );

    for(let i=0;i<3;i++){
      rect(c,x+14+i*20,y+30,13,5,'#80aea9');
    }

    return;
  }

  if(type==='sofa'||type==='chair'||type==='bench'){
    rect(c,x,y,w,h,'#495e62');
    rect(c,x+4,y+4,w-8,h-8,'#829d98');
    rect(c,x+5,y+5,w-10,6,'#b5c6b8');
    rect(c,x+5,y+h-8,w-10,5,'#5b7873');

    return;
  }

  if(type==='plant'){
    rect(c,x+6,y+h-12,w-12,12,'#b69571');
    rect(c,x+3,y+5,w-6,h-18,'#47775b');
    rect(c,x+7,y,w-14,24,'#78a378');
    return;
  }

  rect(c,x,y,w,h,'#66594c');
  rect(c,x+3,y+3,w-6,h-8,'#c1ae91');
  rect(c,x+3,y+3,w-6,3,'#e4d2ad');

  if(type==='counter'||type==='desk'){
    rect(c,x+14,y+6,32,18,'#344952');
    rect(c,x+17,y+9,26,12,'#a1c8cf');
    rect(c,x+w-26,y+6,16,14,'#f2e8d5');
  }
}

export function drawCommunity(c,mapId,player,drawPlayer,time={}){
  if(!isCommunityMap(mapId))return false;

  const plaza=mapId==='plaza';

  c.save();

  try{
    c.imageSmoothingEnabled=false;

    rect(c,0,0,640,360,'#263440');
    rect(c,32,20,576,320,plaza?'#c5c7ba':'#ddd5c5');

    for(let y=56;y<330;y+=24){
      for(let x=36;x<604;x+=24){
        rect(c,x,y,23,23,plaza?'#d0d7d0':'#e1ded0');
        rect(c,x,y,23,1,'#f0eee4');
      }
    }

    drawCompanyFloor(c,36,56,568,274,0,4);

    // Wall, skirting and windows.
    rect(c,32,20,576,36,'#eee9da');
    rect(c,32,20,576,5,'#fff9ed');
    rect(c,32,50,576,6,'#84958f');

    sign(c,plaza?'METRO SQUARE':'DESIGN GALLERY',
      185,27,270);

    for(const x of [52,516]){
      rect(c,x,28,60,19,'#546c73');
      rect(c,x+3,31,54,13,'#b9d8dd');
      rect(c,x+29,31,2,13,'#f1f4e7');
    }

    if(plaza){
      rug(c,224,116,192,124);
      rug(c,56,182,136,130);
      rug(c,432,64,150,110);

      text(c,'SEMINAR',320,120,8,'#395957');

      sign(c,'INFORMATION',72,60,128);

      text(c,isSeminarOpen(time.hour)?'OPEN':'CLOSED',
        508,72,8,'#395957');

    }else{
      rug(c,56,64,496,106,'#b8b39d');
      rug(c,218,180,204,50);
      rug(c,416,202,148,116);

      text(c,'CITY',122,72,8,'#505a55');
      text(c,'FOREST',302,72,8,'#505a55');
      text(c,'OCEAN',482,72,8,'#505a55');
    }

    rect(c,32,330,256,10,'#80958f');
    rect(c,352,330,256,10,'#80958f');
    rect(c,288,320,64,20,'#4e6a6f');
    rect(c,292,323,56,14,'#aed0cc');

    const layers=COMMUNITY_FIXTURES[mapId].map(o=>({
      depth:o.y+o.height,
      draw:()=>fixture(c,o)
    }));

    for(const npc of COMMUNITY_NPCS[mapId]){
      layers.push({
        depth:npc.y+48,
        draw:()=>drawCharacter(
          c,npc.x,npc.y,avatars[npc.avatar]||avatars[0],
          2,npc.direction,0
        )
      });
    }

    if(player&&typeof drawPlayer==='function'){
      layers.push({
        depth:player.y+48,
        draw:drawPlayer
      });
    }

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers)layer.draw();

    return true;

  }finally{
    c.restore();
  }
}
