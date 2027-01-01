
import {
  drawRoofDetails,drawPixelTreeCrown,
  drawWaterDetails,drawSceneNight as drawNightWithLights,filterSignLights,
  getSceneLighting,drawMonitorDetail
} from './scene-polish.mjs';

export const RESEARCH_MAP_ID='research-district';
export const RESEARCH_WIDTH=1920;
export const RESEARCH_HEIGHT=1080;

export const RESEARCH_SPAWN=Object.freeze({
  x:96,y:480,direction:'right'
});

export const RESEARCH_CITY_RETURN=Object.freeze({
  x:1880,y:552,direction:'down'
});

export const RESEARCH_CITY_DOOR=Object.freeze({
  id:'city-research-gateway',
  mapId:'outside',
  destination:RESEARCH_MAP_ID,
  x:1872,y:496,width:40,height:32,
  interactionX:1892,interactionY:524,
  range:40
});

export const RESEARCH_RETURN_DOOR=Object.freeze({
  id:'research-city-gateway',
  mapId:RESEARCH_MAP_ID,
  destination:'outside',
  x:8,y:496,width:40,height:32,
  interactionX:32,interactionY:524,
  range:40
});

export const RESEARCH_BUILDINGS=Object.freeze([
  {id:'research-center',name:'KANET 연구센터',
   x:192,y:112,width:480,height:240,color:'#557b91'},
  {id:'education-center',name:'ICT 교육센터',
   x:1168,y:112,width:512,height:240,color:'#b49a72'},
  {id:'tech-library',name:'기술도서관',
   x:192,y:720,width:480,height:240,color:'#977d6e'}
].map(Object.freeze));

export const RESEARCH_FACILITY_MAP_IDS=Object.freeze(
  RESEARCH_BUILDINGS.map(b=>b.id)
);

export function isResearchFacility(id){
  return RESEARCH_FACILITY_MAP_IDS.includes(id);
}

export const RESEARCH_FACILITY_NAMES=Object.freeze({
  'research-center':'KANET 연구센터',
  'education-center':'ICT 교육센터',
  'tech-library':'기술도서관'
});

export const RESEARCH_FACILITY_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const RESEARCH_FACILITY_ENTRANCES=Object.freeze(
  RESEARCH_BUILDINGS.map(b=>Object.freeze({
    id:'research-enter-'+b.id,
    mapId:RESEARCH_MAP_ID,
    destination:b.id,
    x:b.x+b.width/2-24,
    y:b.y+b.height-44,
    width:48,height:44,
    interactionX:b.x+b.width/2,
    interactionY:b.y+b.height,
    range:42
  }))
);

export const RESEARCH_FACILITY_DOORS=Object.freeze(
  Object.fromEntries(RESEARCH_FACILITY_MAP_IDS.map(id=>[
    id,Object.freeze([
      Object.freeze({
        id:id+'-exit',
        mapId:id,
        destination:RESEARCH_MAP_ID,
        x:288,y:320,width:64,height:20,
        interactionX:320,interactionY:326,
        range:42
      })
    ])
  ]))
);

export const RESEARCH_PATHS=Object.freeze([
  {x:0,y:464,width:1920,height:128},
  {x:864,y:0,width:192,height:1080},
  {x:384,y:352,width:96,height:112},
  {x:1376,y:352,width:96,height:112},
  {x:384,y:592,width:96,height:128},
  {x:1056,y:760,width:720,height:64},
  {x:384,y:960,width:96,height:100},
  {x:480,y:988,width:384,height:72}
].map(Object.freeze));

export const RESEARCH_POND=Object.freeze({
  x:1280,y:864,width:384,height:128
});

export const RESEARCH_TREES=Object.freeze([
  [96,96],[96,352],[736,128],[736,352],
  [1104,96],[1760,96],[1760,352],
  [96,704],[96,944],[736,720],[736,944],
  [1152,672],[1760,672],[1760,992],
  [1200,1008],[1696,1008]
].map(([x,y])=>Object.freeze({
  x,y,width:24,height:20
})));

export const RESEARCH_INFO_KIOSKS=Object.freeze([
  {
    id:'research-guide',
    name:'연구센터 안내',
    department:'KANET 연구센터',
    npcName:'이현수',
    x:504,y:380,
    npcX:416,npcY:380,
    avatar:0,
    dialogue:[
      '이곳은 네트워크와 클라우드 기술을 연구하는 센터입니다.',
      '장애를 재현하고 가설을 검증하는 실험 과정이 중요합니다.',
      '본사 컴퓨터에서도 가상 인프라 실습을 체험할 수 있어요.'
    ]
  },
  {
    id:'education-guide',
    name:'ICT 교육 안내',
    department:'ICT 교육센터',
    npcName:'최서연',
    x:1504,y:380,
    npcX:1408,npcY:380,
    avatar:2,
    dialogue:[
      'ICT 교육지구에 오신 것을 환영합니다.',
      '네트워크 기초부터 데이터베이스, 소프트웨어까지 학습할 수 있습니다.',
      '본사 교육센터에서는 자격증 문제와 실기 모의시험을 이용할 수 있어요.'
    ]
  },
  {
    id:'library-guide',
    name:'기술도서관 안내',
    department:'기술도서관',
    npcName:'윤지민',
    x:504,y:652,
    npcX:416,npcY:624,
    avatar:5,
    dialogue:[
      '기술도서관에서는 컴퓨터공학의 다양한 분야를 소개하고 있습니다.',
      '운영체제, 알고리즘, 네트워크, 데이터베이스가 서로 연결되어 있어요.',
      '명령어의 사용법뿐 아니라 동작 원리도 함께 공부해 보세요.'
    ]
  },
  {
    id:'park-guide',
    name:'테크노파크 안내',
    department:'테크노파크',
    npcName:'김민준',
    x:1664,y:704,
    npcX:1488,npcY:720,
    avatar:3,
    dialogue:[
      '테크노파크에 오신 것을 환영합니다.',
      '연구원과 개발자들이 산책하며 새로운 아이디어를 나누는 곳이에요.',
      '복잡한 업무에 지쳤다면 잠시 쉬었다 가세요.'
    ]
  }
].map(item=>Object.freeze({
  ...item,
  dialogue:Object.freeze(item.dialogue)
})));

export const RESEARCH_GUIDES=Object.freeze(
  RESEARCH_INFO_KIOSKS.map(k=>Object.freeze({
    id:k.id,
    mapId:RESEARCH_MAP_ID,
    name:k.npcName,
    rank:'안내원',
    department:k.department,
    avatar:k.avatar,
    x:k.npcX,
    y:k.npcY,
    direction:'down',
    dialogue:k.dialogue
  }))
);

export const RESEARCH_FACILITY_GUIDES=Object.freeze([
  {
    id:'research-network-specialist',
    mapId:'research-center',
    name:'박현준',department:'네트워크 연구실',avatar:0,
    x:208,y:80,
    dialogue:[
      '네트워크 장애는 물리 계층부터 확인하는 것이 효율적입니다.',
      '인터페이스 상태, IP 설정, 라우팅 테이블을 순서대로 확인하세요.',
      '패킷이 목적지에 도달해도 돌아오는 경로가 없으면 통신은 실패합니다.'
    ]
  },
  {
    id:'research-cloud-specialist',
    mapId:'research-center',
    name:'정유리',department:'클라우드 연구실',avatar:5,
    x:400,y:80,
    dialogue:[
      '서비스 가용성과 장애 복구는 서로 밀접하게 연결됩니다.',
      '백업을 만들었다면 복원 테스트까지 해야 합니다.',
      '복구 시간 목표와 허용 가능한 데이터 손실 범위를 사전에 정해야 해요.'
    ]
  },
  {
    id:'education-network-instructor',
    mapId:'education-center',
    name:'강민우',department:'네트워크 교육실',avatar:3,
    x:208,y:80,
    dialogue:[
      '네트워크관리사 실기에서는 문제에 알맞은 도구를 선택해야 해요.',
      '라우터 설정, Windows Server 설정, 랜 케이블 유형을 구분하세요.',
      '교육용 PC에서 기존 실기 연습과 모의시험을 이용할 수 있습니다.'
    ]
  },
  {
    id:'education-software-instructor',
    mapId:'education-center',
    name:'한서윤',department:'소프트웨어 교육실',avatar:2,
    x:400,y:80,
    dialogue:[
      '정보처리기사에서는 소프트웨어 공학과 데이터베이스가 중요합니다.',
      '요구사항, 설계, 구현, 테스트의 연결 관계를 이해해 보세요.',
      '개념을 암기하는 것에서 끝내지 말고 실제 사례에 적용하는 연습을 해보세요.'
    ]
  },
  {
    id:'library-system-librarian',
    mapId:'tech-library',
    name:'김도현',department:'시스템 자료실',avatar:1,
    x:208,y:80,
    dialogue:[
      '프로세스는 실행 중인 프로그램이고 스레드는 실행의 단위입니다.',
      '가상 메모리는 프로그램의 주소 공간과 물리 메모리를 분리합니다.',
      '운영체제, 컴퓨터구조, 네트워크 지식을 함께 공부하면 시스템 이해에 도움이 됩니다.'
    ]
  },
  {
    id:'library-data-librarian',
    mapId:'tech-library',
    name:'이수빈',department:'데이터 자료실',avatar:5,
    x:400,y:80,
    dialogue:[
      '인덱스는 읽기 성능을 향상시킬 수 있지만 저장 공간과 쓰기 비용이 필요합니다.',
      '트랜잭션은 원자성, 일관성, 고립성, 지속성을 고려해야 합니다.',
      '디지털 자료 PC에서 SQLD와 정보처리기사 학습을 이어갈 수 있어요.'
    ]
  }
].map(npc=>Object.freeze({
  ...npc,
  rank:'담당자',
  direction:'down',
  dialogue:Object.freeze(npc.dialogue)
})));

export const RESEARCH_GUIDE_SCHEDULES=Object.freeze(
  Object.fromEntries([...RESEARCH_GUIDES,...RESEARCH_FACILITY_GUIDES].map(npc=>[
    npc.id,
    Object.freeze([
      Object.freeze({
        hour:0,
        mapId:npc.mapId,
        activity:'research-guidance'
      })
    ])
  ]))
);

export const RESEARCH_OBSTACLES=Object.freeze([
  ...RESEARCH_BUILDINGS,
  ...RESEARCH_TREES,
  ...RESEARCH_INFO_KIOSKS.map(k=>Object.freeze({
    x:k.x,y:k.y+22,width:84,height:10
  })),
  RESEARCH_POND
]);

export function checkResearchCollision(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y)||
    x<0||y<0||x+32>RESEARCH_WIDTH||
    y+48>RESEARCH_HEIGHT)return true;

  const left=x+8;
  const top=y+40;

  return RESEARCH_OBSTACLES.some(o=>
    left<o.x+o.width&&left+16>o.x&&
    top<o.y+o.height&&top+8>o.y
  );
}

export function getResearchFacilityExteriorSpawn(
  id,blocked=checkResearchCollision
){
  const door=RESEARCH_FACILITY_ENTRANCES.find(d=>d.destination===id);

  if(!door||typeof blocked!=='function')return null;

  for(const dy of [28,24,20,32,16,12]){
    for(const dx of [0,-8,8,-16,16,-24,24]){
      const x=Math.round(door.interactionX-16+dx);
      const y=Math.round(door.interactionY+dy-44);

      if(!blocked(x,y)){
        return {x,y,direction:'down'};
      }
    }
  }

  return null;
}

export function getResearchTravelSpawn(destination,previous){
  if(isResearchFacility(destination)&&previous===RESEARCH_MAP_ID){
    return {...RESEARCH_FACILITY_SPAWN};
  }

  if(destination===RESEARCH_MAP_ID&&isResearchFacility(previous)){
    return getResearchFacilityExteriorSpawn(previous);
  }

  if(destination===RESEARCH_MAP_ID&&previous==='outside'){
    return {...RESEARCH_SPAWN};
  }

  if(destination==='outside'&&previous===RESEARCH_MAP_ID){
    return {...RESEARCH_CITY_RETURN};
  }

  return null;
}

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,value,x,y,size=14,color='#fff'){
  ctx.fillStyle=color;
  ctx.font='bold '+size+'px monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(value,x,y);
}

export const RESEARCH_GATEWAY_SIGNS=Object.freeze({
  outside:Object.freeze({
    x:1880,y:428,width:36,height:56
  }),
  'research-district':Object.freeze({
    x:8,y:396,width:116,height:34
  })
});

function drawSceneNight(ctx,camera,hour,lights=[]){
  const signs=[
    RESEARCH_GATEWAY_SIGNS[RESEARCH_MAP_ID],
    ...RESEARCH_INFO_KIOSKS.map(k=>({
      x:k.x,y:k.y,width:84,height:24
    })),
    ...RESEARCH_BUILDINGS.map(b=>({
      x:b.x+b.width/2-104,
      y:b.y+82,width:208,height:26
    })),
    {x:1320,y:652,width:300,height:32}
  ].filter(Boolean);

  drawNightWithLights(
    ctx,camera,hour,filterSignLights(lights,signs)
  );
}

export function drawResearchGateway(ctx,mapId){
  const outside=mapId==='outside';
  const sign=RESEARCH_GATEWAY_SIGNS[mapId];

  if(!sign)return;

  const {x,y,width:w,height:h}=sign;

  ctx.save();

  try{
    rect(ctx,x,y,w,h,'#314b51');
    rect(ctx,x,y,w,3,'#d6b677');
    rect(ctx,x+4,y+h,5,20,'#655e51');
    rect(ctx,x+w-9,y+h,5,20,'#655e51');

    if(outside){
      label(ctx,'연구',x+w/2,y+13,12);
      label(ctx,'교육',x+w/2,y+28,12);
      label(ctx,'지구',x+w/2,y+43,12);
    }else{
      label(ctx,'중앙 도심',x+w/2,y+17,14);
    }

    label(ctx,outside?'▶':'◀',
      outside?1892:32,524,24,'#f7e3a1');
  }finally{
    ctx.restore();
  }
}

function drawBuilding(ctx,b,hour=12){
  const {x,y,width:w,height:h}=b;

  rect(ctx,x+8,y+8,w,h,'#53634e');
  rect(ctx,x,y,w,h,'#354950');

  rect(ctx,x+4,y+4,w-8,92,'#a8b8b9');
  rect(ctx,x+12,y+12,w-24,70,b.color);
  rect(ctx,x+12,y+12,w-24,4,'#d6dedb');
  rect(ctx,x+12,y+76,w-24,6,'#455c65');

  drawRoofDetails(
    ctx,x+12,y+12,w-24,70,b.color,
    b.id==='tech-library'?'tiled':'flat'
  );

  rect(ctx,x+4,y+96,w-8,h-100,b.color);
  rect(ctx,x+4,y+96,w-8,7,'#d6d5c9');

  for(let ry=y+120;ry<y+h-32;ry+=46){
    for(let wx=x+22;wx<x+w-48;wx+=64){
      rect(ctx,wx,ry,44,30,'#374d58');
      const lit=getSceneLighting(hour).lamp>.3&&
        Math.floor((wx+ry)/8)%3!==0;

      rect(ctx,wx+3,ry+3,38,24,lit?'#efd3a1':'#9cc0cf');
      rect(ctx,wx+21,ry+3,2,24,'#536f81');
      rect(ctx,wx+3,ry+4,38,3,'#d5e7e9');
    }
  }

  rect(ctx,x+4,y+h-12,w-8,8,'#45545a');

  rect(ctx,x+w/2-104,y+82,208,26,'#344d59');
  label(ctx,b.name,x+w/2,y+95,15);

  // The rendered doorway exactly matches the travel trigger.
  const entrance=RESEARCH_FACILITY_ENTRANCES.find(
    d=>d.destination===b.id
  );

  if(entrance){
    const {x:dx,y:dy}=entrance;

    rect(ctx,dx-4,dy-4,56,48,'#d5ddd9');
    rect(ctx,dx,dy,48,44,'#334a54');
    rect(ctx,dx+4,dy+4,18,36,'#83acbc');
    rect(ctx,dx+26,dy+4,18,36,'#83acbc');
    rect(ctx,dx+21,dy+3,6,38,'#566f7a');
    rect(ctx,dx+18,dy+17,12,3,'#d6d9c9');
    rect(ctx,dx-6,dy+44,60,5,'#a7b4b2');
  }
}

function drawInfoKiosk(ctx,k){
  rect(ctx,k.x+7,k.y+16,7,16,'#64635b');
  rect(ctx,k.x+70,k.y+16,7,16,'#64635b');

  rect(ctx,k.x,k.y,84,24,'#394f5b');
  rect(ctx,k.x,k.y,84,3,'#d4bb80');
  rect(ctx,k.x+4,k.y+5,76,15,'#526d79');

  label(ctx,k.name,k.x+42,k.y+13,10);
}

function drawTree(ctx,t){
  rect(ctx,t.x+9,t.y-8,7,28,'#775b42');
  rect(ctx,t.x-10,t.y-32,44,36,'#315d43');
  rect(ctx,t.x-6,t.y-40,36,34,'#427d4b');
  rect(ctx,t.x-2,t.y-40,26,8,'#75a55d');
  rect(ctx,t.x-2,t.y-3,28,7,'#254f38');

  drawPixelTreeCrown(ctx,t.x,t.y);
}

export function drawResearchDistrict(
  ctx,player,drawPlayer,hour,camera,collectCharacters=null
){
  ctx.save();

  try{
    rect(ctx,0,0,RESEARCH_WIDTH,RESEARCH_HEIGHT,'#7caa6a');

    const startX=Math.max(0,Math.floor(camera.x/32)*32);
    const startY=Math.max(0,Math.floor(camera.y/32)*32);

    for(let y=startY;y<Math.min(RESEARCH_HEIGHT,camera.y+392);y+=32){
      for(let x=startX;x<Math.min(RESEARCH_WIDTH,camera.x+672);x+=32){
        if((x/32+y/32)%3===0){
          rect(ctx,x+5,y+6,3,4,'#6a985d');
          rect(ctx,x+10,y+10,2,3,'#94bc79');
        }
      }
    }

    for(const p of RESEARCH_PATHS){
      rect(ctx,p.x,p.y,p.width,p.height,'#9baaa5');
      rect(ctx,p.x+4,p.y+4,p.width-8,p.height-8,'#c5c9b9');
    }

    for(let x=0;x<1920;x+=32){
      rect(ctx,x,468,1,120,'#b2b8a9');
    }

    for(let y=480;y<592;y+=24){
      rect(ctx,0,y,1920,1,'#b2b8a9');
    }

    rect(ctx,1120,640,672,400,'#67965d');
    rect(ctx,1136,656,640,368,'#85ad70');
    rect(ctx,1152,760,608,64,'#c8c8b4');

    const p=RESEARCH_POND;
    rect(ctx,p.x-8,p.y-8,p.width+16,p.height+16,'#b9c4ae');
    rect(ctx,p.x,p.y,p.width,p.height,'#527f97');
    rect(ctx,p.x+4,p.y+4,p.width-8,p.height-8,'#75aec1');

    for(let i=0;i<8;i++){
      rect(ctx,p.x+20+i*42,p.y+24+(i%3)*24,
        24,2,'#b7d5d8');
    }

    drawWaterDetails(ctx,p,hour);

    rect(ctx,1320,652,300,32,'#38614a');
    label(ctx,'테크노 파크',1470,668,18);

    drawResearchGateway(ctx,RESEARCH_MAP_ID);

    const layers=[
      ...RESEARCH_BUILDINGS.map(b=>({
        depth:b.y+b.height,
        draw:()=>drawBuilding(ctx,b,hour)
      })),
      ...RESEARCH_TREES.map(t=>({
        depth:t.y+t.height,
        draw:()=>drawTree(ctx,t)
      })),
      ...RESEARCH_INFO_KIOSKS.map(k=>({
        depth:k.y+32,
        draw:()=>drawInfoKiosk(ctx,k)
      })),
      ...(typeof collectCharacters==='function'
        ?collectCharacters()
        :[{depth:player.y+48,draw:()=>drawPlayer()}])
    ];

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers)layer.draw();

    drawSceneNight(ctx,camera,hour,[
      ...RESEARCH_INFO_KIOSKS.map(k=>({
        x:k.x+42,y:k.y+10
      })),
      ...RESEARCH_FACILITY_ENTRANCES.map(d=>({
        x:d.interactionX,y:d.y
      }))
    ]);
  }finally{
    ctx.restore();
  }
}


export const RESEARCH_FACILITY_STATIONS=Object.freeze(
  Object.fromEntries(RESEARCH_FACILITY_MAP_IDS.map(id=>[
    id,Object.freeze([
      Object.freeze({
        id:id+'-pc-left',
        label:'교육용 PC',
        x:96,y:192,width:120,height:40,
        interactionX:156,interactionY:258,
        range:34
      }),
      Object.freeze({
        id:id+'-pc-right',
        label:'교육용 PC',
        x:424,y:192,width:120,height:40,
        interactionX:484,interactionY:258,
        range:34
      })
    ])
  ]))
);

const facilityStyles={
  'research-center':{
    floor:'#9baeb5',wall:'#465e6a',
    accent:'#467d88',type:'server',
    title:'NETWORK & CLOUD RESEARCH'
  },
  'education-center':{
    floor:'#c6c9b0',wall:'#727e81',
    accent:'#648e7d',type:'display',
    title:'ICT LEARNING LAB'
  },
  'tech-library':{
    floor:'#c2ae94',wall:'#766353',
    accent:'#577f76',type:'bookshelf',
    title:'COMPUTER SCIENCE LIBRARY'
  }
};

export const RESEARCH_FACILITY_FIXTURES=Object.freeze(
  Object.fromEntries(RESEARCH_FACILITY_MAP_IDS.map(id=>{
    const type=facilityStyles[id].type;

    return [
      id,Object.freeze([
        Object.freeze({type,x:72,y:100,width:120,height:44}),
        Object.freeze({type,x:448,y:100,width:120,height:44}),
        ...RESEARCH_FACILITY_STATIONS[id].map(s=>
          Object.freeze({...s,type:'computer'})
        ),
        Object.freeze({type:'plant',x:42,y:278,width:24,height:24}),
        Object.freeze({type:'plant',x:574,y:278,width:24,height:24})
      ])
    ];
  }))
);

export function checkResearchFacilityCollision(id,x,y){
  if(!isResearchFacility(id)||
     !Number.isFinite(x)||!Number.isFinite(y)||
     x<32||x+32>608||y<44||y+48>340){
    return true;
  }

  return RESEARCH_FACILITY_FIXTURES[id].some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

export function getResearchStudyStation(id,player){
  if(checkResearchFacilityCollision(id,player?.x,player?.y)){
    return null;
  }

  let nearest=null;
  let best=Infinity;

  for(const station of RESEARCH_FACILITY_STATIONS[id]){
    const distance=Math.hypot(
      player.x+16-station.interactionX,
      player.y+44-station.interactionY
    );

    if(distance<=station.range&&distance<best){
      nearest=station;
      best=distance;
    }
  }

  return nearest;
}

function drawFacilityObject(ctx,o,style){
  const {x,y,width:w,height:h}=o;

  rect(ctx,x+3,y+5,w,h,'#00000018');

  if(o.type==='plant'){
    rect(ctx,x+5,y+12,w-10,h-12,'#8d6550');
    rect(ctx,x+1,y-5,w-2,20,'#37664e');
    rect(ctx,x+5,y-8,w-10,14,'#659b70');
    return;
  }

  if(o.type==='computer'){
    rect(ctx,x,y,w,h,'#947f68');
    rect(ctx,x+3,y+3,w-6,h-8,'#d1c3a6');
    rect(ctx,x+38,y-18,44,31,'#30444f');
    rect(ctx,x+42,y-14,36,23,'#90c3bf');

    drawMonitorDetail(ctx,x+42,y-14,36,23);
    rect(ctx,x+56,y+13,8,7,'#5f7176');
    rect(ctx,x+40,y+24,40,8,'#596e74');
    rect(ctx,x+83,y+22,9,10,'#72868b');
    label(ctx,'STUDY PC',x+w/2,y+51,10,'#304a50');
    return;
  }

  rect(ctx,x,y,w,h,'#374b54');
  rect(ctx,x+3,y+3,w-6,h-6,style.accent);

  for(let i=0;i<4;i++){
    const bx=x+6+i*28;

    rect(ctx,bx,y+5,23,h-10,'#283e48');

    if(o.type==='bookshelf'){
      for(let b=0;b<4;b++){
        rect(ctx,bx+3+b*4,y+8,3,h-17,
          ['#a28d6a','#9b615d','#729995','#c0bb8f'][b]);
      }
    }else if(o.type==='server'){
      for(let r=0;r<3;r++){
        rect(ctx,bx+3,y+8+r*9,17,6,'#58717b');
        rect(ctx,bx+5,y+10+r*9,2,2,'#89e8ac');
      }
    }else{
      rect(ctx,bx+2,y+8,19,18,'#a9c9d1');
      rect(ctx,bx+5,y+29,12,3,'#d9e1e0');
    }
  }
}

export function drawResearchFacility(
  ctx,id,player,drawPlayer,collectCharacters=null
){
  const style=facilityStyles[id];
  if(!style)return false;

  ctx.save();

  try{
    rect(ctx,0,0,640,360,'#202d35');
    rect(ctx,32,20,576,320,style.floor);
    rect(ctx,32,20,576,64,style.wall);

    for(let y=84;y<340;y+=32){
      for(let x=32;x<608;x+=32){
        rect(ctx,x,y,32,32,
          ((x+y)/32)%2<1?'#ffffff08':'#00000008');
        rect(ctx,x,y,32,1,'#ffffff32');
        rect(ctx,x,y,1,32,'#ffffff32');
      }
    }

    rect(ctx,278,84,84,238,'#d2d4c9');

    rect(ctx,282,84,2,234,'#edf0e4');
    rect(ctx,356,84,2,234,'#879e98');

    for(let y=100;y<306;y+=24){
      rect(ctx,286,y,68,1,'#afbeb1');
    }

    rect(ctx,160,30,320,38,'#283e48');
    label(ctx,RESEARCH_FACILITY_NAMES[id],320,43,16);
    label(ctx,style.title,320,57,10,'#b6d3d7');

    rect(ctx,288,320,64,20,'#3a525b');
    rect(ctx,294,324,52,12,'#b8c7c6');
    label(ctx,'EXIT',320,330,9,'#30454c');

    const layers=[
      ...RESEARCH_FACILITY_FIXTURES[id].map(o=>({
        depth:o.y+o.height,
        draw:()=>drawFacilityObject(ctx,o,style)
      })),
      ...(typeof collectCharacters==='function'
        ?collectCharacters()
        :[{depth:player.y+48,draw:()=>drawPlayer()}])
    ];

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers)layer.draw();

    return true;
  }finally{
    ctx.restore();
  }
}
