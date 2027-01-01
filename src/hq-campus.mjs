import {HQ_WORK_STATIONS} from './hq-work-system.mjs';
import {
  drawInteriorTileDetails,drawMonitorDetail
} from './scene-polish.mjs';

export const HQ_ELEVATOR_ID='hq-elevator';
export const HQ_LIFT_ROOM=Object.freeze({
  x:208,y:40,width:224,height:272
});

export const HQ_FLOORS=Object.freeze([
  {
    id:'hq-cloud',floor:2,
    name:'서버·클라우드팀',
    englishName:'CLOUD OPERATIONS',
    left:'서버 인프라',
    right:'클라우드 운영',
    color:'#498f98'
  },
  {
    id:'hq-development',floor:3,
    name:'소프트웨어 개발팀',
    englishName:'SOFTWARE ENGINEERING',
    left:'애플리케이션 개발',
    right:'DevOps / QA',
    color:'#537eb8'
  },
  {
    id:'hq-data',floor:4,
    name:'데이터베이스·AI팀',
    englishName:'DATA AND AI',
    left:'데이터베이스',
    right:'AI 연구개발',
    color:'#8d75ac'
  },
  {
    id:'hq-security',floor:5,
    name:'정보보안팀',
    englishName:'SECURITY OPERATIONS',
    left:'보안 관제',
    right:'보안 분석',
    color:'#b17f60'
  }
].map(Object.freeze));

export const HQ_MAP_IDS=Object.freeze([
  HQ_ELEVATOR_ID,
  ...HQ_FLOORS.map(f=>f.id)
]);

export const HQ_MAP_INFO=Object.freeze({
  [HQ_ELEVATOR_ID]:Object.freeze({
    id:HQ_ELEVATOR_ID,
    name:'본사 엘리베이터',
    englishName:'HQ ELEVATOR',
    connections:Object.freeze(['lobby',...HQ_FLOORS.map(f=>f.id)])
  }),
  ...Object.fromEntries(HQ_FLOORS.map(f=>[
    f.id,
    Object.freeze({
      ...f,
      connections:Object.freeze([HQ_ELEVATOR_ID])
    })
  ]))
});

export function isHQMap(id){
  return Object.hasOwn(HQ_MAP_INFO,id);
}

export function getHQMapSize(id){
  if(!isHQMap(id))return null;

  return id===HQ_ELEVATOR_ID
    ?{width:640,height:360}
    :{width:1280,height:720};
}

export function getHQMovementRoom(id){
  if(id===HQ_ELEVATOR_ID)return {...HQ_LIFT_ROOM};
  const size=getHQMapSize(id);

  return size?{
    x:32,y:20,
    width:size.width-64,
    height:size.height-40
  }:null;
}

export function getHQCamera(id,player){
  const size=getHQMapSize(id);

  if(!size)return {x:0,y:0};

  return {
    x:Math.round(Math.max(0,Math.min(
      size.width-640,(player?.x??304)+16-320
    ))),
    y:Math.round(Math.max(0,Math.min(
      size.height-360,(player?.y??102)+24-180
    )))
  };
}

function door(id,mapId,destination,cx,width=64){
  return Object.freeze({
    id,mapId,destination,
    x:cx-width/2,y:20,width,height:64,
    interactionX:cx,interactionY:84,
    range:34
  });
}

export const HQ_LOBBY_DOOR=door(
  'lobby-hq-elevator','lobby',HQ_ELEVATOR_ID,390,44
);

export const HQ_LIFT_STOPS=Object.freeze([
  {id:'lobby',floor:1,name:'로비 및 네트워크팀'},
  ...HQ_FLOORS
].map(Object.freeze));

export function getHQLiftFloor(mapId){
  return HQ_LIFT_STOPS.find(f=>f.id===mapId)?.floor??1;
}

export function getHQLiftStop(number){
  return HQ_LIFT_STOPS.find(f=>f.floor===number)??null;
}

const elevatorDoors=HQ_LIFT_STOPS.map(f=>Object.freeze({
  ...door('hq-lift-'+f.floor,HQ_ELEVATOR_ID,f.id,320,88),
  y:40,
  interactionY:104
}));

export const HQ_DOORS=Object.freeze({
  [HQ_ELEVATOR_ID]:Object.freeze(elevatorDoors),
  ...Object.fromEntries(HQ_FLOORS.map(f=>[
    f.id,
    Object.freeze([
      door(f.id+'-lift',f.id,HQ_ELEVATOR_ID,640,80)
    ])
  ]))
});

export function getHQSpawn(id){
  if(!isHQMap(id))return null;

  return id===HQ_ELEVATOR_ID
    ?{x:304,y:192,direction:'up'}
    :{x:624,y:104,direction:'down'};
}

export function getHQTravelSpawn(destination,previous){
  if(destination==='lobby'&&previous===HQ_ELEVATOR_ID){
    return {x:374,y:52,direction:'down'};
  }

  if(destination===HQ_ELEVATOR_ID){
    const d=elevatorDoors.find(d=>d.destination===previous);

    return d?getHQSpawn(HQ_ELEVATOR_ID):null;
  }

  if(previous===HQ_ELEVATOR_ID&&isHQMap(destination)){
    return getHQSpawn(destination);
  }

  return null;
}

function makeFurniture(){
  const objects=[];

  for(const y of [192,352,512]){
    for(const x of [104,264,424,752,912,1072]){
      objects.push(Object.freeze({
        type:'desk',x,y,width:96,height:44
      }));

      objects.push(Object.freeze({
        type:'chair',x:x+32,y:y+54,width:32,height:24
      }));
    }
  }

  for(const x of [104,264,424,752,912,1072]){
    objects.push(Object.freeze({
      type:'equipment',x,y:100,width:96,height:38
    }));
  }

  for(const [x,y] of [
    [48,100],[1200,100],
    [48,320],[1200,320],
    [48,640],[1200,640]
  ]){
    objects.push(Object.freeze({
      type:'plant',x,y,width:24,height:24
    }));
  }

  return Object.freeze(objects);
}

const furniture=makeFurniture();

export function getHQFurniture(id){
  return isHQMap(id)&&id!==HQ_ELEVATOR_ID
    ?furniture:[];
}

export function checkHQCollision(id,x,y){
  const room=getHQMovementRoom(id);

  if(!room||!Number.isFinite(x)||!Number.isFinite(y)||
    x<room.x||y<room.y+24||
    x+32>room.x+room.width||
    y+48>room.y+room.height)return true;

  const fx=x+8;
  const fy=y+40;

  return getHQFurniture(id).some(o=>
    fx<o.x+o.width&&fx+16>o.x&&
    fy<o.y+o.height&&fy+8>o.y
  );
}

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,value,x,y,size=12,color='#e5eef1'){
  ctx.font='bold '+size+'px monospace';
  ctx.fillStyle=color;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(value,x,y);
}

function drawLiftDoor(ctx,d,title){
  const {x,y,width:w}=d;

  rect(ctx,x-2,y,w+4,64,'#293c4b');
  rect(ctx,x+3,y+4,w-6,56,'#93a9b3');
  rect(ctx,x+6,y+20,w-12,40,'#b4c5cc');
  rect(ctx,x+w/2-1,y+20,2,40,'#526978');

  rect(ctx,x+6,y+5,w-12,13,'#334c5b');
  label(ctx,title,x+w/2,y+11,9);

  rect(ctx,x+w-8,y+29,4,9,'#294c56');
  rect(ctx,x+w-7,y+30,2,3,'#72d3b1');

  rect(ctx,x+2,81,w-4,3,'#e5e9de');
}

export function drawHQLobbyLift(ctx){
  ctx.save();
  try{
    drawLiftDoor(ctx,HQ_LOBBY_DOOR,'LIFT');
  }finally{
    ctx.restore();
  }
}

function drawGround(ctx,size){
  const {width:w,height:h}=size;

  rect(ctx,0,0,w,h,'#1c2b38');
  rect(ctx,32,20,w-64,h-40,'#bbc9ca');
  rect(ctx,32,20,w-64,64,'#526d80');

  for(let x=32;x<w-32;x+=48){
    rect(ctx,x,25,46,51,'#688494');
    rect(ctx,x,25,2,51,'#3b5262');
  }

  for(let y=84;y<h-20;y+=32){
    for(let x=32;x<w-32;x+=32){
      const tw=Math.min(32,w-32-x);
      const th=Math.min(32,h-20-y);

      const color=((x-32)/32+(y-84)/32)%2
        ?'#bdcbcc':'#d1dbda';

      rect(ctx,x,y,tw,th,color);
      rect(ctx,x,y,tw,1,'#e1e7e4');
      rect(ctx,x,y,1,th,'#a9babc');
    }
  }

  rect(ctx,32,h-24,w-64,4,'#607785');
}

function drawFurniture(ctx,o,floor){
  const {x,y,width:w,height:h}=o;

  if(o.type==='desk'){
    rect(ctx,x+4,y+4,w,h,'#708187');
    rect(ctx,x,y,w,h,'#45606c');

    rect(ctx,x+3,y+3,w-6,31,'#d2c4aa');
    rect(ctx,x+4,y+34,w-8,7,'#a69175');

    rect(ctx,x+6,y+35,5,9,'#425660');
    rect(ctx,x+w-11,y+35,5,9,'#425660');

    for(const dx of [10,52]){
      rect(ctx,x+dx,y-8,34,23,'#263b4a');
      rect(ctx,x+dx+2,y-6,30,18,'#447287');

      drawMonitorDetail(ctx,x+dx+2,y-6,30,18,floor.color);

      for(let i=0;i<3;i++){
        rect(ctx,x+dx+5,y-2+i*4,16+i*3,2,
          floor.color);
      }

      rect(ctx,x+dx+14,y+15,6,5,'#536772');
    }

    rect(ctx,x+30,y+24,36,8,'#415765');

  }else if(o.type==='chair'){
    rect(ctx,x+12,y-3,8,26,'#394e5b');
    rect(ctx,x,y,w,h-5,'#304c61');
    rect(ctx,x+3,y+3,w-6,h-10,floor.color);
    rect(ctx,x+6,y+h-7,20,4,'#54646b');

  }else if(o.type==='equipment'){
    rect(ctx,x,y,w,h,'#293e4f');
    rect(ctx,x+3,y+3,w-6,h-6,'#435d6d');

    for(let i=0;i<4;i++){
      rect(ctx,x+8,y+5+i*7,72,5,'#253749');
      rect(ctx,x+12,y+6+i*7,3,3,'#85d9a6');
      rect(ctx,x+19,y+6+i*7,25,2,floor.color);
    }

  }else if(o.type==='plant'){
    rect(ctx,x+4,y+10,16,16,'#8f7a61');
    rect(ctx,x+7,y+14,10,10,'#ac987e');

    rect(ctx,x,y-9,24,25,'#437b58');
    rect(ctx,x+4,y-12,16,17,'#6c9b62');
  }
}

export function drawHQCampus(ctx,id,player,drawPlayer,liftFloor=1,collectCharacters=null){
  const size=getHQMapSize(id);
  if(!size)return false;

  ctx.save();

  try{
    if(id===HQ_ELEVATOR_ID){
      rect(ctx,0,0,640,360,'#14202b');

      rect(ctx,200,32,240,288,'#455861');
      rect(ctx,208,40,224,272,'#acb9bc');

      rect(ctx,208,40,224,72,'#647983');
      rect(ctx,208,112,12,200,'#778b94');
      rect(ctx,420,112,12,200,'#778b94');

      for(let y=112;y<312;y+=24){
        for(let x=220;x<420;x+=25){
          rect(ctx,x,y,25,24,
            (x+y)%2?'#aab9bc':'#b7c5c5');

          rect(ctx,x,y,25,1,'#8e9fa2');
        }
      }

      // Closed metallic elevator doors.
      rect(ctx,270,42,100,66,'#344a56');
      rect(ctx,274,46,92,60,'#c3ced0');
      rect(ctx,278,48,41,55,'#9aadb3');
      rect(ctx,321,48,41,55,'#a5b7bd');
      rect(ctx,318,46,4,60,'#4c6068');
      rect(ctx,274,106,92,4,'#dce4e2');

      // Floor indicator and physical control panel.
      rect(ctx,292,16,56,22,'#20363f');
      label(ctx,liftFloor+'F',320,27,15,'#8ef0b0');

      rect(ctx,380,52,27,56,'#34454e');

      for(let i=0;i<5;i++){
        const bx=384+(i%2)*11;
        const by=58+Math.floor(i/2)*13;

        rect(ctx,bx,by,9,10,
          i+1===liftFloor?'#80cca5':'#a8b8bc');

        label(ctx,String(i+1),bx+4,by+5,7,'#23343a');
      }

      // Interior handrails.
      rect(ctx,220,128,8,114,'#d9e0dd');
      rect(ctx,412,128,8,114,'#d9e0dd');

      rect(ctx,232,294,176,6,'#657a85');

      rect(ctx,228,113,184,3,'#dce7e4');

      for(const x of [242,282,322,362]){
        rect(ctx,x,114,24,3,'#f8f1db');
      }

      rect(ctx,221,129,3,110,'#f0f4ef');
      rect(ctx,413,129,3,110,'#f0f4ef');

      rect(ctx,280,49,2,51,'#e0e5e3');
      rect(ctx,323,49,2,51,'#e0e5e3');

      label(ctx,'E : 층 선택',320,332,13,'#bdcbd0');

      drawPlayer();
      return true;
    }

    drawGround(ctx,size);

    const floor=HQ_FLOORS.find(f=>f.id===id);

    for(const zone of [
      {x:72,label:floor.left},
      {x:712,label:floor.right}
    ]){
      rect(ctx,zone.x,158,496,448,floor.color);
      rect(ctx,zone.x+4,162,488,440,'#afbdc0');

      drawInteriorTileDetails(ctx,zone.x+4,162,488,440);

      label(ctx,zone.label,zone.x+248,174,15,'#263d4b');
    }

    rect(ctx,574,84,132,616,'#a1b2b7');
    rect(ctx,582,84,116,616,'#bac9ca');

    rect(ctx,586,84,2,616,'#e2ece8');
    rect(ctx,692,84,2,616,'#849ea9');

    label(ctx,floor.floor+'F',640,156,26,'#3c5867');

    label(ctx,floor.englishName,288,48,17);
    label(ctx,floor.name,992,48,18);

    drawLiftDoor(ctx,HQ_DOORS[id][0],'LIFT');

    const layers=[
      ...getHQFurniture(id).map(o=>({
        depth:o.y+o.height,
        draw:()=>{
          drawFurniture(ctx,o,floor);

          if(o.type!=='desk')return;

          const station=HQ_WORK_STATIONS.find(s=>
            s.mapId===id&&s.desk.x===o.x&&s.desk.y===o.y
          );

          if(station){
            rect(ctx,o.x,o.y-25,96,15,'#263f50');
            rect(ctx,o.x,o.y-25,96,2,'#87c8b1');

            label(ctx,station.label,o.x+48,o.y-17,10);
          }
        }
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
