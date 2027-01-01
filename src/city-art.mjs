const BASE='./private-art/limezu/exterior/';
const cache=new Map();

const buildings={
  home:[1,0,367,222,1],
  company:[0,7,304,281,3],
  cafe:[0,13,96,115,2],
  finance:[0,0,256,288,2],
  plaza:[0,0,256,288,2],
  tower:[0,16,208,240,3],
  hotel:[0,0,272,368,3],
  gallery:[0,8,187,296,3],
  market:[0,9,112,135,2],
  shops:[0,9,112,135,3]
};

export function isLocalExteriorArtEnabled(hostname){
  return hostname==='localhost'||hostname==='127.0.0.1';
}

function getImage(name){
  if(typeof Image==='undefined'||typeof location==='undefined')return null;
  if(!isLocalExteriorArtEnabled(location.hostname))return null;

  if(!cache.has(name)){
    const image=new Image();
    const entry={image,failed:false};
    image.onerror=()=>{entry.failed=true;};
    cache.set(name,entry);
    image.src=BASE+name+'.png';
  }

  const e=cache.get(name);
  return !e.failed&&e.image.complete&&e.image.naturalWidth>0
    ?e.image:null;
}

export function fillExteriorSurface(ctx,kind,x,y,w,h,camera){
  if(!['grass','road','pavement'].includes(kind))return false;

  const image=getImage(kind);
  if(!image||w<=0||h<=0)return false;

  const size=32;

  const sx=camera?Math.max(0,
    Math.floor((camera.x-x)/size)*size):0;

  const sy=camera?Math.max(0,
    Math.floor((camera.y-y)/size)*size):0;

  const ex=camera?Math.min(w,camera.x+640-x):w;
  const ey=camera?Math.min(h,camera.y+360-y):h;

  ctx.save();
  try{
    ctx.imageSmoothingEnabled=false;

    for(let dy=sy;dy<ey;dy+=size){
      for(let dx=sx;dx<ex;dx+=size){
        const dw=Math.min(size,w-dx);
        const dh=Math.min(size,h-dy);

        ctx.drawImage(
          image,0,0,
          image.naturalWidth*dw/size,
          image.naturalHeight*dh/size,
          x+dx,y+dy,dw,dh
        );
      }
    }
    return true;
  }finally{
    ctx.restore();
  }
}

const FACADE_MODULES=Object.freeze({
  company:{bands:[[32,8,24],[176,176,32]],door:105},
  cafe:{bands:[[28,8,20],[52,52,32]],door:40},
  finance:{bands:[[160,80,80]]},
  plaza:{bands:[[96,96,80]]},
  tower:{bands:[[98,12,86]]},
  hotel:{bands:[[64,32,32],[208,208,32]],door:136},
  gallery:{bands:[[68,8,60]]},
  market:{bands:[[32,8,24],[80,80,24]],door:56},
  shops:{bands:[[32,8,24],[80,80,24]],door:56}
});

export function getExteriorBuildingPlan(b){
  if(!Object.hasOwn(buildings,b.id))return null;
  if(!(b.width>0&&b.height>0))return null;

  const [sx,sy,sw,sh]=buildings[b.id];

  const scale=Math.min(b.width/sw,b.height/sh);
  const baseWidth=sw*scale;
  const height=sh*scale;
  const extra=Math.max(0,b.width-baseWidth);
  const config=FACADE_MODULES[b.id];
  const parts=[];

  let cursor=b.x;
  let previous=0;

  const y=b.y+b.height-height;

  function add(start,length,width,kind){
    if(length<=0||width<=0)return;

    parts.push({
      sx:sx+start,sy,sw:length,sh,
      x:cursor,y,width,height,kind
    });

    cursor+=width;
  }

  if(!config||extra<0.001){
    cursor=b.x+(b.width-baseWidth)/2;
    add(0,sw,baseWidth,'base');
  }else{
    const bands=config.bands;

    const left=Number.isFinite(config.door)
      ?Math.max(0,Math.min(
        extra,b.width/2-config.door*scale
      ))
      :extra/2;

    for(let i=0;i<bands.length;i++){
      const [cut,start,length]=bands[i];

      add(previous,cut-previous,
        (cut-previous)*scale,'base');

      const amount=bands.length===1
        ?extra
        :i===0?left:extra-left;

      if(amount>0.001){
        const count=Math.max(
          1,Math.round(amount/(length*scale))
        );

        for(let j=0;j<count;j++){
          add(start,length,amount/count,'module');
        }
      }

      previous=cut;
    }

    add(previous,sw-previous,
      (sw-previous)*scale,'base');
  }

  return {
    parts,
    entranceX:b.x+b.width/2,
    entranceY:b.y+b.height
  };
}

// Entrance rectangles measured in cropped artwork coordinates.
// Format: center X, left X, top Y, right X, bottom Y.
const EXTERIOR_ENTRANCES=Object.freeze({
  home:[128,112,184,145,216],
  cafe:[40,30,80,49,113],
  finance:[56,34,220,81,270],
  plaza:[200,177,220,224,272],
  tower:[55,40,202,72,239],
  hotel:[136,120,304,152,352],
  gallery:[104,81,262,128,290],
  market:[56,44,100,68,132],
  shops:[56,44,100,68,132]
});

const entranceCache=new WeakMap();

export function getExteriorDoorGeometry(
  building,
  plan=getExteriorBuildingPlan(building)
){
  if(!building||!plan)return null;

  if(!Object.hasOwn(EXTERIOR_ENTRANCES,building.id))
    return null;

  const [center,left,top,right,bottom]=
    EXTERIOR_ENTRANCES[building.id];

  const [cropX,cropY]=buildings[building.id];

  const sourceX=cropX+center;

  // Ignore repeated facade modules when selecting the main door.
  const part=plan.parts.find(part=>
    part.kind==='base' &&
    sourceX>=part.sx &&
    sourceX<part.sx+part.sw
  );

  if(!part)return null;

  const scaleX=part.width/part.sw;
  const scaleY=part.height/part.sh;

  const interactionX=
    part.x+(sourceX-part.sx)*scaleX;

  const visualY=
    part.y+(cropY+top-part.sy)*scaleY;

  const visualHeight=(bottom-top)*scaleY;
  const visualWidth=(right-left)*scaleX;

  return {
    x:interactionX-visualWidth/2,
    y:visualY,
    width:visualWidth,
    height:visualHeight,
    visualBottom:visualY+visualHeight,
    interactionX,
    interactionY:building.y+building.height+4
  };
}

export function getActiveExteriorDoorGeometry(building){
  if(
    !building ||
    !Object.hasOwn(EXTERIOR_ENTRANCES,building.id)
  )return null;

  // Public deployments never request private artwork.
  if(!getImage(building.id))return null;

  if(Object.isFrozen(building)&&entranceCache.has(building)){
    return entranceCache.get(building);
  }

  const geometry=getExteriorDoorGeometry(building);

  if(!geometry)return null;

  const result=Object.freeze(geometry);

  if(Object.isFrozen(building)){
    entranceCache.set(building,result);
  }

  return result;
}

export function drawExteriorBuilding(ctx,b,hour=12){
  const p=getExteriorBuildingPlan(b);
  if(!p)return false;

  const image=getImage(b.id);
  if(!image)return false;

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    for(const a of p.parts){
      ctx.drawImage(
        image,a.sx,a.sy,a.sw,a.sh,
        a.x,a.y,a.width,a.height
      );
    }

    // Identify the accessible entrance, including buildings
    // that have decorative secondary doors.
    const entrance=getExteriorDoorGeometry(b,p);

    if(entrance){
      const x=entrance.interactionX;
      const y=entrance.interactionY+14;

      ctx.fillStyle='#304b4c';
      ctx.fillRect(x-12,y-2,24,5);

      ctx.fillStyle='#78d7ba';
      ctx.fillRect(x-10,y,20,2);
    }

    const label=b.name||'KANET';
    const x=p.entranceX;
    const y=p.entranceY+9;

    ctx.font='bold 8px sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';

    const width=Math.min(
      b.width-8,
      Math.ceil(ctx.measureText(label).width)+12
    );

    ctx.fillStyle='rgba(35,43,48,0.86)';
    ctx.fillRect(x-width/2,y-6,width,12);

    ctx.fillStyle=hour>=18||hour<6
      ?'#ffe3a0':'#fff4db';

    ctx.fillText(label,x,y,width-6);

    return true;
  }finally{
    ctx.restore();
  }
}

export function getExteriorPropBounds(o,type){
  const bottom=o.y+o.height;

  if(type==='tree'){
    return {x:Math.round(o.x+o.width/2-20),
      y:bottom-48,width:40,height:48};
  }

  if(type==='bench'){
    return {x:o.x,y:bottom-26,width:o.width,height:26};
  }

  if(type==='flower'||type==='planter'){
    return {x:o.x,y:bottom-24,width:o.width,height:24};
  }

  return null;
}

export function drawExteriorProp(ctx,o,type){
  const b=getExteriorPropBounds(o,type);
  if(!b)return false;

  const name=type==='planter'?'flower':type;
  const image=getImage(name);
  if(!image)return false;

  const source={
    tree:[0,4,32,43],
    bench:[3,9,26,22],
    flower:[0,1,32,15]
  }[name];

  if(!source)return false;

  const n=name==='flower'
    ?Math.max(1,Math.round(b.width/32)):1;

  ctx.save();
  try{
    ctx.imageSmoothingEnabled=false;

    for(let i=0;i<n;i++){
      const l=Math.round(b.width*i/n);
      const r=Math.round(b.width*(i+1)/n);

      ctx.drawImage(image,...source,
        b.x+l,b.y,r-l,b.height);
    }
    return true;
  }finally{
    ctx.restore();
  }
}

export const CITY_DISTRICT_GROUNDS=Object.freeze([
  {x:32,y:320,width:300,height:90,type:'grass'},
  {x:450,y:80,width:188,height:300,type:'grass'},
  {x:660,y:66,width:80,height:344,type:'grass'},
  {x:1080,y:60,width:130,height:160,type:'grass'},
  {x:1338,y:264,width:466,height:105,type:'grass'},
  {x:40,y:835,width:300,height:210,type:'grass'}
].map(Object.freeze));

export function drawDistrictGround(ctx,camera){
  ctx.save();

  try{
    for(const lot of CITY_DISTRICT_GROUNDS){
      const {x,y,width:w,height:h,type}=lot;

      ctx.fillStyle='#657e59';
      ctx.fillRect(x,y,w,h);

      ctx.fillStyle='#77936a';
      ctx.fillRect(x+2,y+2,w-4,h-4);

      fillExteriorSurface(
        ctx,type,x+2,y+2,w-4,h-4,camera
      );
    }
  }finally{
    ctx.restore();
  }
}

const TOWER_SOLID_BANDS = Object.freeze([
  [16,71,112],
  [71,89,136],
  [89,93,180],
  [93,131,182],
  [131,256,208]
]);

const towerCollisionCache = new WeakMap();

export function getTowerCollisionRects(building){
  if(building.id!=='tower')return [building];

  if(towerCollisionCache.has(building)){
    return towerCollisionCache.get(building);
  }

  const plan=getExteriorBuildingPlan(building);

  if(!plan?.parts?.length)return [building];

  const result=[];

  for(const part of plan.parts){
    for(const [top,bottom,right] of TOWER_SOLID_BANDS){

      const sx1=Math.max(part.sx,0);
      const sx2=Math.min(part.sx+part.sw,right);
      const sy1=Math.max(part.sy,top);
      const sy2=Math.min(part.sy+part.sh,bottom);

      if(sx2<=sx1||sy2<=sy1)continue;

      const scaleX=part.width/part.sw;
      const scaleY=part.height/part.sh;

      result.push(Object.freeze({
        id:'tower-solid',
        x:part.x+(sx1-part.sx)*scaleX,
        y:part.y+(sy1-part.sy)*scaleY,
        width:(sx2-sx1)*scaleX,
        height:(sy2-sy1)*scaleY
      }));
    }
  }

  const rectangles=Object.freeze(
    result.length?result:[building]
  );

  towerCollisionCache.set(building,rectangles);

  return rectangles;
}

export function getExteriorCollisionRects(building){
  if(building.id!=='tower')return [building];
  if(!getImage('tower'))return [building];

  return getTowerCollisionRects(building);
}