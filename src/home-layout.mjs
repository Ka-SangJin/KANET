import {getImage} from './home-art.mjs';

export const HOME_WIDTH=1280;
export const HOME_HEIGHT=720;
export const HOME_LAYOUT_VERSION=2;

export const HOME_ROOM=Object.freeze({
  x:32,y:40,width:1216,height:648
});

const freezeRows=rows=>Object.freeze(
  rows.map(row=>Object.freeze(row))
);

export const HOME_LAYOUT=freezeRows([
  ['bed',104,128,64,76],
  ['wardrobe',236,112,54,78],
  ['desk',376,120,88,60],
  ['sofa',792,120,64,52],
  ['coffee-table',824,224,76,42],
  ['tv',1080,112,72,48],
  ['kitchen',72,392,174,50],
  ['fridge',304,384,32,72],
  ['dining-table',240,544,76,74],
  ['sink',832,392,62,68],
  ['shower',1112,392,48,70],
  ['toilet',1100,560,28,70],
  ['bookshelf',496,112,64,68],
  ['chair',400,216,28,46],
  ['dining-chair-left',192,552,28,46],
  ['dining-chair-right',336,552,28,46],
  ['plant',1184,120,44,60],
  ['armchair',928,120,32,52]
]);

export const HOME_WALLS=freezeRows([
  {x:608,y:96,width:32,height:240},
  {x:32,y:336,width:160,height:32},
  {x:288,y:336,width:352,height:32},
  {x:704,y:336,width:256,height:32},
  {x:1056,y:336,width:192,height:32},
  {x:512,y:368,width:32,height:96},
  {x:512,y:544,width:32,height:144},
  {x:768,y:368,width:32,height:96},
  {x:768,y:544,width:32,height:144}
]);

export function getHomeWallConnections(wall){
  const horizontalWalls=[
    ...HOME_WALLS,
    {x:32,y:64,width:1216,height:32}
  ].filter(o=>o.width>=o.height);

  const covers=o=>
    o.x<=wall.x &&
    o.x+o.width>=wall.x+wall.width;

  return {
    top:horizontalWalls.some(o=>
      covers(o)&&o.y+o.height===wall.y
    ),
    bottom:horizontalWalls.some(o=>
      covers(o)&&o.y===wall.y+wall.height
    )
  };
}

export function getHomeWallVisualBounds(wall){
  const connections=getHomeWallConnections(wall);

  const extension=connections.top?64:0;

  return {
    x:wall.x,
    y:wall.y-extension,
    width:wall.width,
    height:wall.height+extension
  };
}

export function getHomeCamera(player){
  const x=Number.isFinite(player?.x)?player.x:624;
  const y=Number.isFinite(player?.y)?player.y:612;

  return {
    x:Math.round(Math.max(0,Math.min(640,x+16-320))),
    y:Math.round(Math.max(0,Math.min(360,y+24-180)))
  };
}

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function tile(ctx,image,col,row,x,y,w=32,h=32){
  if(!image||typeof ctx.drawImage!=='function') return false;

  ctx.drawImage(
    image,col*16,row*16,w/2,h/2,
    x,y,w,h
  );
  return true;
}

export function drawHomeWall(ctx,wall){
  const {x,y,width:w,height:h}=wall;
  const horizontal=w>=h;

  if(horizontal){
    const image=getImage('walls.png');

    rect(ctx,x,y-32,w,h+32,'#b6a38b');

    for(let offset=0;offset<w;offset+=32){
      const width=Math.min(32,w-offset);

      tile(ctx,image,1,6,x+offset,y-32,width,32);
      tile(ctx,image,1,7,x+offset,y,width,32);
    }

    rect(ctx,x,y-32,w,4,'#f1e5d5');
    rect(ctx,x,y+h-4,w,4,'#736654');
    rect(ctx,x,y+h,w,5,'rgba(28,23,20,.16)');
  }else{
    const image=getImage('walls.png');

    // Extend the front-facing stem across the wall junction.
    const visual=getHomeWallVisualBounds(wall);
    const visualY=visual.y;
    const visualHeight=visual.height;

    rect(ctx,x,visualY,w,visualHeight,'#eeebdf');

    if(
      image &&
      typeof ctx.drawImage==='function' &&
      typeof ctx.rotate==='function'
    ){
      ctx.save();

      try{
        ctx.translate(x,y+h);
        ctx.rotate(-Math.PI/2);

        for(let offset=0;offset<visualHeight;offset+=32){
          const length=Math.min(32,visualHeight-offset);

          ctx.drawImage(
            image,
            16,96,length/2,32,
            offset,0,length,w
          );
        }
      }finally{
        ctx.restore();
      }
    }else{
      rect(ctx,x,visualY,4,visualHeight,'#faf7ef');
      rect(ctx,x+4,visualY,2,visualHeight,'#514b50');
      rect(ctx,x+w-6,visualY,3,visualHeight,'#c6c0b5');
      rect(ctx,x+w-3,visualY,3,visualHeight,'#938a7e');
    }

    const connections=getHomeWallConnections(wall);

    if(connections.top){
      rect(ctx,x,visualY,w,4,'#f1e5d5');
    }else{
      rect(ctx,x,y,w,2,'#e8e3d8');
    }

    if(!connections.bottom){
      rect(ctx,x,y+h-3,w,3,'#b6ada0');
    }

    rect(ctx,x+w,y,4,h,'rgba(28,23,20,.14)');
  }
}

export function drawHomeArchitecture(ctx,player,decor={}){
  const camera=getHomeCamera(player);
  const floor=getImage('floor.png');
  const generic=getImage('generic.png');

  ctx.imageSmoothingEnabled=false;

  rect(ctx,0,0,1280,720,'#26303b');
  rect(ctx,32,32,1216,656,'#bca37d');

  for(let y=96;y<688;y+=32){
    for(let x=32;x<1248;x+=32){
      if(
        x+32<camera.x||x>camera.x+640||
        y+32<camera.y||y>camera.y+360
      ) continue;

      const kitchen=y>=368&&x<512;
      const bathroom=y>=368&&x>=800;

      const col=kitchen?5:bathroom?13:1;
      const row=kitchen||bathroom?30:12;
      const h=Math.min(32,688-y);

      if(!tile(ctx,floor,col,row,x,y,32,h)){
        const color=kitchen?'#dad4bd':
          bathroom?'#bacfd5':'#c6a16c';

        rect(ctx,x,y,32,h,color);

        rect(
          ctx,x,y,32,1,
          kitchen||bathroom?'#aab0aa':'#ad8759'
        );

        if(kitchen||bathroom){
          rect(ctx,x,y,1,h,'#aab0aa');
        }
      }
    }
  }

  drawHomeWall(ctx,{
    x:32,y:64,width:1216,height:32
  });

  for(const x of [112,368,800,1088]){
    if(generic&&typeof ctx.drawImage==='function'){
      ctx.drawImage(
        generic,83,151,25,20,
        x,43,50,40
      );
    }else{
      rect(ctx,x,43,50,40,'#665e50');
      rect(ctx,x+4,47,42,32,'#a8cfdb');
      rect(ctx,x+24,47,2,32,'#e3eef0');
    }
  }

  // Living room carpet and purchased carpet upgrade.
  if(decor.rug||!generic||typeof ctx.drawImage!=='function'){
    rect(ctx,768,184,180,120,'#88775a');
    rect(ctx,774,190,168,108,decor.rug||'#8caa94');
  }else{
    ctx.drawImage(
      generic,3,706,43,28,
      768,184,172,112
    );
  }

  // Entrance and doorstep.
  rect(ctx,608,668,64,20,'#51483d');
  rect(ctx,612,668,56,12,'#c6b599');
  rect(ctx,612,680,56,8,'#92816d');

  // Hallway runner.
  rect(ctx,584,488,112,112,'#6d8d83');
  rect(ctx,590,494,100,100,'#91ad9d');
}