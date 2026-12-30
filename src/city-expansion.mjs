import {
    fillExteriorSurface,
    drawExteriorProp
  } from './city-art.mjs';
export const CITY_AVENUES = Object.freeze([
  {id:'west',x:366,y:0,width:44,height:1080},
  {id:'central',x:1254,y:0,width:64,height:1080},
  {id:'east',x:1820,y:0,width:56,height:1080}
].map(Object.freeze));

export const CITY_JUNCTIONS = Object.freeze(
  CITY_AVENUES.map((road,i)=>Object.freeze({
    id:road.id,
    x:road.x,
    y:715,
    width:road.width,
    height:76,
    offset:i*4000
  }))
);

export function getJunctionSignal(id,time=0) {
  const junction=CITY_JUNCTIONS.find(j=>j.id===id);

  if(!junction) return null;

  const phase=(
    Math.max(0,Number.isFinite(time)?time:0)
    +junction.offset
  )%32000;

  return {
    horizontal:
      phase<12000?'green':
      phase<15000?'yellow':'red',

    vertical:
      phase>=17000&&phase<27000?'green':
      phase>=27000&&phase<30000?'yellow':'red',

    pedestrian:
      phase>=15000&&phase<17000 ||
      phase>=30000?'green':'red'
  };
}

const decorations=[];

function add(type,x,y,width,height) {
  decorations.push(Object.freeze({
    id:`${type}-${decorations.length}`,
    type,x,y,width,height
  }));
}

for(const x of [120,240,450,570,1430,1570,1710]) {
  add('light',x,695,8,8);
  add('light',x,837,8,8);
}

for(const y of [60,180,300,420,540,660,900,1020]) {
  add('light',1232,y,8,8);
  add('light',1328,y,8,8);
}

for(const [x,y] of [
  [680,885],[1164,885],
  [680,1000],[1164,1000],
  [100,630],[240,630],
  [440,650],[560,650]
]) {
  add('flower',x,y,64,18);
}

for(const [x,y] of [
  [740,900],[1100,900],
  [740,990],[1100,990]
]) {
  add('bench',x,y,54,14);
}

add('bus',90,655,100,24);
add('bus',1460,805,100,24);
add('sign',620,690,12,8);
add('sign',1400,690,12,8);

export const CITY_DECORATIONS=Object.freeze(decorations);

function rect(ctx,x,y,w,h,color) {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

export function getExtendedSurface(x,y) {

  for(const j of CITY_JUNCTIONS){
    if(y<j.y||y>=j.y+j.height) continue;

    if(
      (x>=j.x-25&&x<j.x-5)||
      (x>=j.x+j.width+5&&x<j.x+j.width+25)
    ){
      return 'crosswalk';
    }

    if(x>=j.x-10&&x<j.x+j.width+10){
      return 'road';
    }
  }

  for(const road of CITY_AVENUES) {
    if(y<road.y||y>=road.y+road.height) continue;

    if(x>=road.x&&x<road.x+road.width) {
      if(
        y>=688&&y<710 ||
        y>=796&&y<818
      ) return 'crosswalk';

      return 'road';
    }

    if(
      x>=road.x-10&&x<road.x ||
      x>=road.x+road.width&&
      x<road.x+road.width+10
    ) return 'sidewalk';
  }

  return null;
}

export function drawCityRoadNetwork(ctx,camera) {
  ctx.save();

  try {
    for(const road of CITY_AVENUES) {
      const {x,y,width:w,height:h}=road;

      rect(ctx,x-10,y,w+20,h,'#bdc7cb');
      rect(ctx,x-3,y,w+6,h,'#889399');
      rect(ctx,x,y,w,h,'#454c52');
      fillExteriorSurface(ctx,'road',x,y,w,h,camera);

      rect(ctx,x+3,y,1,h,'#c8cfd1');
      rect(ctx,x+w-4,y,1,h,'#c8cfd1');

      for(let py=y;py<y+h;py+=30) {
        if(py>=680&&py<820) continue;

        rect(ctx,x+w/2-1,py,2,17,'#d9bd66');
      }

      for(let py=y+8;py<y+h;py+=19) {
        rect(ctx,x+7,py,2,1,'#555e64');
        rect(ctx,x+w-10,py,2,1,'#394248');
      }

      for(const py of [688,796]) {
        if(py+22>y+h) continue;

        for(let px=x+4;px<x+w-5;px+=8) {
          rect(ctx,px,py,4,22,'#e1e5e1');
        }
      }
    }

    // Intersection surfaces
    for(const j of CITY_JUNCTIONS) {
      rect(ctx,j.x-10,j.y,j.width+20,j.height,'#454c52');
      fillExteriorSurface(
        ctx,'road',j.x-10,j.y,j.width+20,j.height,camera
      );

      for(const px of [j.x-25,j.x+j.width+5]) {
        for(let py=720;py<786;py+=9) {
          rect(ctx,px,py,20,5,'#e1e5e1');
        }
      }

      rect(ctx,j.x-30,719,2,30,'#e1e5e1');
      rect(ctx,j.x+j.width+28,757,2,30,'#e1e5e1');
    }

    // Parking area
    rect(ctx,1450,635,270,42,'#626b70');

    for(let x=1458;x<1710;x+=36) {
      rect(ctx,x,639,2,26,'#e2e4df');
      rect(ctx,x,664,32,2,'#e2e4df');
    }

    ctx.font='bold 10px monospace';
    ctx.fillStyle='#e4e9eb';
    ctx.fillText('PARKING',1540,633);

  } finally {
    ctx.restore();
  }
}

export function drawJunctionSignals(ctx,time=0,only=null) {
  ctx.save();

  try {
    for(const j of CITY_JUNCTIONS) {
      const signal=getJunctionSignal(j.id,time);

      for(const [x,y,state] of [
        [j.x-15,704,signal.horizontal],
        [j.x+j.width+12,805,signal.horizontal],
        [j.x+j.width+12,704,signal.vertical],
        [j.x-15,805,signal.vertical]
      ]) {
        if(only&&(only.x!==x||only.y!==y))continue;
        rect(ctx,x-4,y,10,5,'#7b8b94');
        rect(ctx,x,y-38,3,40,'#43545e');
        rect(ctx,x-5,y-57,13,30,'#26343d');

        for(const [i,name,color] of [
          [0,'red','#ef5555'],
          [1,'yellow','#f3ca55'],
          [2,'green','#60df91']
        ]) {
          rect(
            ctx,x-2,y-54+i*9,7,7,
            state===name?color:'#455058'
          );
        }
      }
    }
  } finally {
    ctx.restore();
  }
}

export function getDecorationLayers(ctx,camera,hour=12) {
  return CITY_DECORATIONS.filter(o=>
    o.x+o.width>=camera.x-60 &&
    o.x<=camera.x+700 &&
    o.y+o.height>=camera.y-60 &&
    o.y<=camera.y+420
  ).map(o=>({
    depth:o.y+o.height,

    draw() {
      const {x,y,width:w,height:h,type}=o;
      if(drawExteriorProp(ctx,o,type))return;

      if(type==='light') {
        rect(ctx,x,y,w,h,'#79868c');
        rect(ctx,x+2,y-44,4,48,'#43545d');
        rect(ctx,x+3,y-43,1,45,'#b8c7ce');
        rect(ctx,x+2,y-46,20,5,'#425762');

        rect(ctx,x+8,y-42,14,2,
          getCityLighting(hour).lamp>.12?'#fff0b0':'#e0e7e9'
        );

      } else if(type==='flower') {
        rect(ctx,x,y,w,h,'#727d75');
        rect(ctx,x+2,y+2,w-4,h-4,'#425c3c');

        for(let i=0;i<14;i++) {
          const px=x+4+i*4;
          const py=y+4+i%3*3;

          rect(ctx,px,py,3,5,'#739a61');
          rect(ctx,px,py-2,3,3,
            ['#efb8bc','#f5e4a0','#eee7e0'][i%3]
          );
        }

      } else if(type==='bench') {
        rect(ctx,x+4,y+8,4,10,'#43545d');
        rect(ctx,x+w-8,y+8,4,10,'#43545d');
        rect(ctx,x,y-7,w,8,'#8d7155');
        rect(ctx,x,y,w,h,'#a88967');

        for(let i=0;i<h;i+=4) {
          rect(ctx,x,y+i,w,1,'#6e5845');
        }

      } else if(type==='bus') {
        rect(ctx,x,y-35,w,38,'#728b9a');
        rect(ctx,x+4,y-31,w-8,30,'#a6c8d2');
        rect(ctx,x-4,y-42,w+8,9,'#354d5e');
        rect(ctx,x+8,y-40,w-16,3,'#d4e1e5');

        for(const px of [x,x+w-4]) {
          rect(ctx,px,y-34,4,58,'#42535d');
        }

        rect(ctx,x+14,y+7,w-28,8,'#a58a6d');

        ctx.font='bold 9px monospace';
        ctx.fillStyle='#ffffff';
        ctx.fillText('CITY BUS',x+25,y-35);

      } else {
        rect(ctx,x+4,y-28,3,32,'#53656f');
        rect(ctx,x-12,y-40,36,15,'#39715e');

        ctx.font='bold 7px monospace';
        ctx.fillStyle='#ffffff';
        ctx.fillText('CITY',x-6,y-30);
      }
    }
  }));
}

export function getCityLighting(hour){

  const h=Number.isFinite(hour)
    ?((hour%24)+24)%24:12;

  const keys=[
    [0,.64],
    [5,.64],
    [6,.43],
    [8,0],
    [16,0],
    [18,.18],
    [20,.64],
    [24,.64]
  ];

  let darkness=0;

  for(let i=1;i<keys.length;i++){

    if(h<=keys[i][0]){

      const [x,v]=keys[i-1];
      const [xx,vv]=keys[i];

      darkness=v+(vv-v)*(h-x)/(xx-x);

      break;
    }
  }

  const warmth=Math.max(
    0,
    1-Math.abs(h-6.5)/1.5,
    1-Math.abs(h-18)/2
  );

  const lamp=Math.min(
    1,Math.max(0,(darkness-.08)/.40)
  );

  return {darkness,warmth,lamp};
}

export function drawCityNight(ctx,camera,hour){

  if(!Number.isFinite(hour)) return;

  const {darkness,warmth,lamp}=
    getCityLighting(hour);

  if(darkness<=0&&warmth<=0) return;

  ctx.save();

  try {
    rect(ctx,camera.x,camera.y,640,360,
      `rgba(12,24,52,${darkness})`
    );

    if(warmth>0){

      rect(
        ctx,camera.x,camera.y,640,360,
        'rgba(242,127,57,'+(warmth*.12)+')'
      );
    }

    if(lamp<=0) return;

    for(const o of CITY_DECORATIONS) {
      if(o.type!=='light') continue;

      const x=o.x+12;
      const y=o.y-38;

      if(
        x<camera.x-50||x>camera.x+690||
        y<camera.y-50||y>camera.y+410
      ) continue;

      const glow=ctx.createRadialGradient(
        x,y,0,x,y,38
      );

      glow.addColorStop(0,'rgba(255,227,139,'+(lamp*.54)+')');
      glow.addColorStop(1,'#fff0b000');

      ctx.fillStyle=glow;
      ctx.fillRect(x-38,y-38,76,76);
    }
  } finally {
    ctx.restore();
  }
}

export function getJunctionSignalLayers(ctx,time=0){
  return CITY_JUNCTIONS.flatMap(j=>[
    [j.x-15,704],
    [j.x+j.width+12,805],
    [j.x+j.width+12,704],
    [j.x-15,805]
  ].map(([x,y])=>({
    depth:y+5,
    draw:()=>drawJunctionSignals(ctx,time,{x,y})
  })));
}
