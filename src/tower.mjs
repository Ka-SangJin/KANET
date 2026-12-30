import {CITY_BUILDINGS} from './city-world.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {
  drawCompanyFloor,
  drawCompanyFurniture
} from './office-expansion.mjs';

const freeze=a=>Object.freeze(a.map(Object.freeze));

export const TOWER_MAP_IDS=Object.freeze([
  'tower-lobby','tower-office','tower-server'
]);

export const TOWER_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const TOWER_RETURN=Object.freeze({
  x:528,y:65,direction:'down'
});

export function isTowerMap(id){
  return TOWER_MAP_IDS.includes(id);
}

const building=CITY_BUILDINGS.find(b=>b.id==='tower');

export const TOWER_OUTSIDE_DOOR=Object.freeze({
  id:'outside-tower',
  mapId:'outside',
  destination:'tower-lobby',
  x:building.x+building.width/2-24,
  y:building.y+building.height-32,
  width:48,height:32,
  interactionX:building.x+building.width/2,
  interactionY:building.y+building.height,
  range:42
});

function exit(mapId,destination){
  return {
    id:mapId+'-exit',mapId,destination,
    x:288,y:320,width:64,height:20,
    interactionX:320,interactionY:326,
    range:42
  };
}

function next(mapId,destination){
  return {
    id:mapId+'-next',mapId,destination,
    x:512,y:20,width:64,height:36,
    interactionX:544,interactionY:76,
    range:42
  };
}

export const TOWER_DOORS=Object.freeze({
  'tower-lobby':freeze([
    exit('tower-lobby','outside'),
    next('tower-lobby','tower-office')
  ]),
  'tower-office':freeze([
    exit('tower-office','tower-lobby'),
    next('tower-office','tower-server')
  ]),
  'tower-server':freeze([
    exit('tower-server','tower-office')
  ])
});

export function getTowerTravelSpawn(destination,previous,blocked){
  if(destination==='outside'&&previous==='tower-lobby'){
    for(const dy of [12,16,20,24,28,32]){
      for(const dx of [0,-8,8,-16,16]){
        const x=Math.round(
          TOWER_OUTSIDE_DOOR.interactionX-16+dx
        );
        const y=Math.round(
          TOWER_OUTSIDE_DOOR.interactionY+dy-44
        );

        if(!blocked(x,y))return {x,y,direction:'down'};
      }
    }
    return null;
  }

  if(
    destination==='tower-lobby'&&previous==='tower-office' ||
    destination==='tower-office'&&previous==='tower-server'
  ){
    return {...TOWER_RETURN};
  }

  if(isTowerMap(destination))return {...TOWER_SPAWN};

  return null;
}

export const TOWER_NPCS=Object.freeze({
  'tower-lobby':Object.freeze({
    id:'tower_reception',
    name:'한유진',
    rank:'안내 직원',
    x:132,y:76,avatar:5
  }),
  'tower-office':Object.freeze({
    id:'tower_client',
    name:'정현우',
    rank:'네트워크 담당자',
    x:258,y:72,avatar:0
  })
});

export const TOWER_FIXTURES=Object.freeze({
  'tower-lobby':freeze([
    {type:'counter',x:68,y:122,width:180,height:36},
    {type:'sofa',x:56,y:210,width:108,height:36},
    {type:'table',x:80,y:262,width:60,height:26},
    {type:'sofa',x:450,y:210,width:108,height:36},
    {type:'table',x:474,y:262,width:60,height:26},
    {type:'plant',x:42,y:62,width:24,height:38},
    {type:'plant',x:574,y:286,width:24,height:38},
    {type:'locker',x:408,y:60,width:28,height:58}
  ]),

  'tower-office':freeze([
    {type:'counter',x:202,y:122,width:144,height:32},
    {type:'desk',x:60,y:194,width:124,height:50},
    {type:'chair',x:108,y:248,width:24,height:34},
    {type:'desk',x:448,y:194,width:124,height:50},
    {type:'chair',x:498,y:248,width:24,height:34},
    {type:'desk',x:60,y:68,width:108,height:48},
    {type:'locker',x:412,y:60,width:30,height:62},
    {type:'printer',x:374,y:190,width:34,height:46},
    {type:'plant',x:568,y:282,width:26,height:38}
  ]),

  'tower-server':freeze([
    {type:'server',x:64,y:68,width:46,height:84},
    {type:'server',x:122,y:68,width:46,height:84},
    {type:'server',x:180,y:68,width:46,height:84},
    {type:'server',x:414,y:68,width:46,height:84},
    {type:'server',x:472,y:68,width:46,height:84},
    {type:'server',x:530,y:68,width:46,height:84},
    {type:'desk',x:260,y:170,width:120,height:42},
    {type:'locker',x:56,y:234,width:32,height:62}
  ])
});

export function checkTowerCollision(mapId,x,y){
  if(
    !isTowerMap(mapId)||
    !Number.isFinite(x)||!Number.isFinite(y)||
    x<32||x+32>608||
    y<44||y+48>340
  )return true;

  const npc=TOWER_NPCS[mapId];
  const fixtures=[...TOWER_FIXTURES[mapId]];

  if(npc)fixtures.push({
    x:npc.x+8,y:npc.y+40,width:16,height:8
  });

  return fixtures.some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

const stations=Object.freeze({
  'tower-lobby':{
    id:'reception',x:148,y:174,
    label:'안내 직원과 대화'
  },
  'tower-office':{
    id:'client',x:274,y:170,
    label:'고객사 업무 의뢰 및 보고'
  },
  'tower-server':{
    id:'terminal',x:320,y:230,
    label:'고객사 네트워크 콘솔'
  }
});

export function getTowerStation(mapId,player){
  const s=stations[mapId];

  if(!s||checkTowerCollision(mapId,player?.x,player?.y))
    return null;

  return Math.hypot(
    player.x+16-s.x,
    player.y+44-s.y
  )<=32?s:null;
}

export function canUseTowerTerminal(mapId,player,quest){
  return mapId==='tower-server'&&
    getTowerStation(mapId,player)?.id==='terminal'&&
    quest?.clientId==='sky-tower'&&
    quest.status==='active'&&
    quest.stage===0;
}

export function canReportTowerQuest(mapId,player,quest){
  return mapId==='tower-office'&&
    getTowerStation(mapId,player)?.id==='client'&&
    quest?.clientId==='sky-tower'&&
    quest.status==='active'&&
    quest.stage===1;
}

function rect(c,x,y,w,h,color){
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}

function label(c,t,x,y,size=10,color='#ecf5ff'){
  c.fillStyle=color;
  c.font='bold '+size+'px monospace';
  c.textAlign='center';
  c.textBaseline='middle';
  c.fillText(t,x,y);
}

function sign(c,t,x,y,w){
  rect(c,x,y,w,20,'#334b5c');
  rect(c,x+2,y+2,w-4,16,'#426576');
  label(c,t,x+w/2,y+10);
}

function carpet(c,x,y,w,h){
  rect(c,x,y,w,h,'#57747d');
  rect(c,x+4,y+4,w-8,h-8,'#829ba1');
  rect(c,x+8,y+8,w-16,h-16,'#91a8ac');
}

function furniture(c,o){
  const {x,y,width:w,height:h,type}=o;

  rect(c,x+3,y+h-3,w,6,'#26374633');

  if(['desk','chair','locker','printer','server','plant'].includes(type)&&
    drawCompanyFurniture(c,type,x,y,w,h)){
    return;
  }

  if(type==='server'){
    rect(c,x,y,w,h,'#263341');
    rect(c,x+3,y+3,w-6,h-6,'#455460');

    for(let yy=y+8;yy<y+h-9;yy+=11){
      rect(c,x+6,yy,w-12,8,'#182731');
      rect(c,x+w-13,yy+2,3,3,'#65dab0');
      rect(c,x+w-8,yy+2,2,3,'#e0b366');
    }

    return;
  }

  if(type==='plant'){
    rect(c,x+6,y+h-12,w-12,12,'#9b795c');
    rect(c,x+2,y+8,w-4,h-20,'#3b7354');
    rect(c,x+7,y,w-14,h-12,'#6d9a64');
    return;
  }

  if(type==='sofa'||type==='chair'){
    rect(c,x,y,w,h,'#3d4f5d');
    rect(c,x+4,y+4,w-8,h-8,'#829ca9');
    rect(c,x+6,y+4,w-12,8,'#b9cbd0');
    rect(c,x+5,y+h-10,w-10,6,'#5c7c8b');
    return;
  }

  rect(c,x,y,w,h,'#645748');
  rect(c,x+3,y+3,w-6,h-7,'#bca68a');
  rect(c,x+3,y+3,w-6,3,'#eadaad');
  rect(c,x+3,y+h-8,w-6,5,'#846d54');

  if(type==='desk'||type==='counter'){
    rect(c,x+12,y+5,30,18,'#2c393f');
    rect(c,x+15,y+8,24,12,'#85adb8');
    rect(c,x+25,y+23,7,4,'#35414a');
    rect(c,x+w-28,y+8,18,12,'#f4eee0');
    rect(c,x+w-25,y+11,12,1,'#879997');
    rect(c,x+w-25,y+14,12,1,'#879997');
  }
}

export function drawTower(ctx,mapId,player,drawPlayer,quest){
  if(!isTowerMap(mapId))return false;

  const c=ctx;
  c.save();

  try{
    c.imageSmoothingEnabled=false;

    rect(c,0,0,640,360,'#243444');
    rect(c,32,20,576,320,'#b7bfc1');

    for(let y=56;y<330;y+=24){
      for(let x=36;x<604;x+=24){
        rect(c,x,y,23,23,'#d3d9d9');
        rect(c,x,y,23,1,'#edf0ed');
      }
    }

    if(mapId!=='tower-server'){
      drawCompanyFloor(c,36,56,568,274,0,4);
    }

    rect(c,32,20,576,36,'#dce2df');
    rect(c,32,20,576,5,'#f9faf1');
    rect(c,32,50,576,6,'#82979e');

    const names={
      'tower-lobby':'SKY TOWER / LOBBY',
      'tower-office':'CLIENT NETWORK OFFICE',
      'tower-server':'NETWORK OPERATIONS ROOM'
    };

    sign(c,names[mapId],170,27,290);

    if(mapId!=='tower-server'){
      rect(c,512,20,64,36,'#3c515e');
      rect(c,516,24,56,28,'#a5c2cc');
      rect(c,543,24,2,28,'#526c7d');

      label(c,mapId==='tower-lobby'?'OFFICE':'SERVER',
        544,13,9);
    }

    if(mapId==='tower-lobby'){
      carpet(c,44,198,136,120);
      carpet(c,434,198,140,120);
      carpet(c,260,182,120,134);

      sign(c,'RECEPTION',80,61,116);
    }

    if(mapId==='tower-office'){
      carpet(c,48,182,148,120);
      carpet(c,434,182,150,120);
      sign(c,'IT SUPPORT',218,59,120);

      rect(c,220,220,140,38,'#536875');
      rect(c,224,224,132,30,'#203c4b');
      label(c,'CLIENT SUPPORT',290,234,10,'#a3f0d4');
      label(c,'KANET PARTNER',290,246,8,'#9ab8c8');
    }

    if(mapId==='tower-server'){
      carpet(c,252,160,136,104);

      sign(c,'RACK A',82,43,125);
      sign(c,'RACK B',432,43,125);

      for(let x=100;x<560;x+=32){
        rect(c,x,158,18,3,'#d5ae55');
      }

      label(c,quest?.clientId==='sky-tower'
        ?'AUTHORIZED WORK':'NO ACTIVE WORK',
        320,154,9,'#355566');
    }

    rect(c,32,330,256,10,'#87999c');
    rect(c,352,330,256,10,'#87999c');
    rect(c,288,320,64,20,'#4a626e');
    rect(c,292,323,56,14,'#b0cbd0');

    const layers=TOWER_FIXTURES[mapId].map(o=>({
      depth:o.y+o.height,
      draw:()=>furniture(c,o)
    }));

    const npc=TOWER_NPCS[mapId];

    if(npc)layers.push({
      depth:npc.y+48,
      draw:()=>drawCharacter(
        c,npc.x,npc.y,
        avatars[npc.avatar]||avatars[0],
        2,'down',0
      )
    });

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
