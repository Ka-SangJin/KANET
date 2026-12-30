import {CITY_BUILDINGS} from './city-world.mjs';
import {
  HOME_WIDTH,HOME_HEIGHT,HOME_ROOM,HOME_LAYOUT_VERSION,
  HOME_LAYOUT,HOME_WALLS,getHomeCamera,
  drawHomeArchitecture,drawHomeWall
} from './home-layout.mjs';

export {
  HOME_WIDTH,HOME_HEIGHT,HOME_ROOM,
  HOME_LAYOUT_VERSION,getHomeCamera
};
import {drawHomeFurnitureArt} from './home-art.mjs';

const building=CITY_BUILDINGS.find(b=>b.id==='home');

const center=building.x+building.width/2;
const bottom=building.y+building.height;

export const HOME_SPAWN=Object.freeze({
  x:624,y:612,direction:'up'
});

export const HOME_RETURN_SPAWN=Object.freeze({
  x:center-16,
  y:bottom-30,
  direction:'down'
});

export const HOME_OUTSIDE_DOOR=Object.freeze({
  id:'outside-home',
  mapId:'outside',
  destination:'home',
  x:center-28,
  y:bottom-35,
  width:56,
  height:35,
  interactionX:center,
  interactionY:bottom+14,
  range:36
});

export const HOME_DOORS=Object.freeze([
  Object.freeze({
    id:'home-outside',
    mapId:'home',
    destination:'outside',
    x:608,y:668,
    width:64,height:20,
    interactionX:640,
    interactionY:674,
    range:36
  })
]);

export const HOME_FURNITURE=Object.freeze(
  HOME_LAYOUT.map(([id,x,y,width,height])=>
    Object.freeze({id,x,y,width,height})
  )
);

const walls=HOME_WALLS;

export function checkHomeCollision(x,y){

  if(
    !Number.isFinite(x)||
    !Number.isFinite(y)||
    x<HOME_ROOM.x||x+32>HOME_ROOM.x+HOME_ROOM.width||
    y<HOME_ROOM.y+24||y+48>HOME_ROOM.y+HOME_ROOM.height
  ) return true;

  return [...walls,...HOME_FURNITURE].some(o=>
    x+8<o.x+o.width&&
    x+24>o.x&&
    y+40<o.y+o.height&&
    y+48>o.y
  );
}

export function restoreHomePosition(position,version){
  if(version!==HOME_LAYOUT_VERSION||
     !position||
     checkHomeCollision(position.x,position.y)){
    return {...HOME_SPAWN};
  }
  return {...position};
}

export function isNearHomeBed(mapId,player){

  if(
    mapId!=='home'||
    !player||
    checkHomeCollision(player.x,player.y)
  ) return false;

  const bed=HOME_FURNITURE[0];

  const x=player.x+16;
  const y=player.y+44;

  return y>=bed.y+bed.height&&
    Math.hypot(
      x-Math.max(bed.x,Math.min(x,bed.x+bed.width)),
      y-bed.y-bed.height
    )<=40;
}

export function drawHome(ctx,player,drawPlayer,decor={}){

  const r=(x,y,w,h,c)=>{
    ctx.fillStyle=c;
    ctx.fillRect(x,y,w,h);
  };

  function label(s,x,y){
    ctx.font='bold 10px monospace';
    ctx.textAlign='center';
    ctx.fillStyle='#46555b';
    ctx.fillText(s,x,y);
  }

  ctx.save();

  try{

    drawHomeArchitecture(ctx,player,decor);

    const layers=HOME_FURNITURE.map(o=>({

      depth:o.y+o.height,

      draw(){

        const {
          id,x,y,width:w,height:h
        }=o;

        if(drawHomeFurnitureArt(ctx,o,decor)) return;
        r(x,y,w,h,'#594b43');
        r(x+3,y+3,w-6,h-6,'#b69573');

        if(id==='bed'){

          r(x+4,y+5,w-8,h-10,'#f1e7d8');
          r(x+8,y+9,w-16,17,'#fff9ee');
          r(x+4,y+27,w-8,h-32,decor.bed||'#528999');
          r(x+4,y+29,w-8,4,'#9cbfc4');

        }else if(id==='sofa'){

          r(x+4,y+4,w-8,11,'#667c72');
          r(x+8,y+16,w-16,h-21,decor.sofa||'#9ab09b');
          r(x+w/2-1,y+16,2,h-21,'#667c72');

        }else if(id==='tv'||id==='desk'){

          r(x+8,y+5,w-16,18,'#263842');
          r(x+10,y+7,w-20,14,(id==='desk'&&decor.desk)||'#7099a7');

          if(id==='desk'){
            r(x+20,y+26,40,5,'#e4e4d9');
          }

        }else if(
          ['fridge','sink','shower','toilet'].includes(id)
        ){

          r(x+3,y+3,w-6,h-6,'#edf0eb');

          r(
            x+8,y+8,w-16,h-16,
            id==='shower'?'#9ac4ce':'#b8c6c4'
          );

          r(x+w-9,y+9,3,10,'#687e82');

        }else if(id==='kitchen'){

          r(x+4,y+4,w-8,14,'#e5ded0');
          r(x+8,y+6,30,12,'#79949c');
          r(x+w-46,y+6,34,12,'#38454b');

        }else{

          r(x+6,y+6,w-12,h-12,'#cbb08a');

          if(id==='wardrobe'){
            r(x+w/2-1,y+5,2,h-10,'#806952');
          }
        }
      }
    }));

    for(const wall of walls){
      layers.push({
        depth:wall.y+wall.height,
        draw:()=>drawHomeWall(ctx,wall)
      });
    }

    if(player&&typeof drawPlayer==='function'){
      layers.push({
        depth:player.y+(player.height??48),
        draw:drawPlayer
      });
    }

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers){
      layer.draw();
    }

  }finally{
    ctx.restore();
  }
}