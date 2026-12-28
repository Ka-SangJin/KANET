import {CITY_BUILDINGS} from './city-world.mjs';

const building=CITY_BUILDINGS.find(b=>b.id==='home');

const center=building.x+building.width/2;
const bottom=building.y+building.height;

export const HOME_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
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
    x:288,y:320,
    width:64,height:20,
    interactionX:320,
    interactionY:326,
    range:36
  })
]);

export const HOME_FURNITURE=Object.freeze([
  ['bed',64,64,96,76],
  ['wardrobe',196,52,68,32],
  ['desk',192,110,82,36],
  ['sofa',352,58,128,36],
  ['coffee-table',390,120,82,32],
  ['tv',538,54,58,30],
  ['kitchen',48,202,138,36],
  ['fridge',48,258,40,52],
  ['dining-table',148,262,68,38],
  ['sink',486,204,54,34],
  ['shower',550,212,46,64],
  ['toilet',482,278,34,42]
].map(([id,x,y,width,height])=>
  Object.freeze({id,x,y,width,height})
));

const walls=Object.freeze([
  [306,44,10,126],
  [32,174,142,8],
  [236,174,70,8],
  [334,174,82,8],
  [480,174,128,8]
].map(([x,y,width,height])=>
  Object.freeze({x,y,width,height})
));

export function checkHomeCollision(x,y){

  if(
    !Number.isFinite(x)||
    !Number.isFinite(y)||
    x<32||x+32>608||
    y<44||y+48>340
  ) return true;

  return [...walls,...HOME_FURNITURE].some(o=>
    x+8<o.x+o.width&&
    x+24>o.x&&
    y+40<o.y+o.height&&
    y+48>o.y
  );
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

    r(0,0,640,360,'#172735');
    r(32,20,576,320,'#cdb795');
    r(32,20,576,24,'#83979b');

    // Wooden floor.
    for(let y=44;y<340;y+=16){

      r(32,y,576,1,'#b3a080');

      for(let x=32+(y%32===12?0:24);x<608;x+=48){
        r(x,y,1,Math.min(16,340-y),'#b4a080');
      }
    }

    // Kitchen and bathroom tiles.
    r(32,182,242,158,'#d6d9cc');
    r(454,182,154,158,'#c2d4d5');

    for(let y=182;y<340;y+=16){

      r(32,y,242,1,'#a8b9b0');
      r(454,y,154,1,'#9cb6bb');

      for(let x=32;x<274;x+=16){
        r(x,y,1,Math.min(16,340-y),'#a8b9b0');
      }

      for(let x=454;x<608;x+=16){
        r(x,y,1,Math.min(16,340-y),'#9cb6bb');
      }
    }

    // Windows.
    for(const x of [108,392,524]){
      r(x,23,66,16,'#3a525e');
      r(x+3,26,60,10,'#a8cfdc');
      r(x+32,26,2,10,'#e0eef0');
    }

    label('BEDROOM',168,15);
    label('LIVING ROOM',464,15);
    label('KITCHEN',126,195);
    label('BATHROOM',542,195);

    // Entry.
    r(288,322,64,18,'#47595f');
    r(292,324,56,15,'#a7bac0');

    for(const w of walls){
      r(w.x,w.y,w.width,w.height,'#637578');
      r(w.x,w.y,w.width,3,'#e7e8dc');
    }

    // Living room rug.
    r(364,104,128,56,'#819991');
    r(369,109,118,46,decor.rug||'#a3b5a1');

    const layers=HOME_FURNITURE.map(o=>({

      depth:o.y+o.height,

      draw(){

        const {
          id,x,y,width:w,height:h
        }=o;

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