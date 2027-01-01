// Original pixel-art procedural rendering.
// All geometry is decorative. Existing collision and door data are unchanged.

function rect(ctx,x,y,w,h,color){
  if(w<=0||h<=0)return;

  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

const STYLES=Object.freeze({
  cafe:{roof:'#665347',wall:'#bca085',trim:'#e2c8a4',accent:'#426c5d',kind:'tiled'},
  finance:{roof:'#748793',wall:'#d0d0c5',trim:'#eef0e2',accent:'#45697f',kind:'flat'},
  hotel:{roof:'#475f66',wall:'#c4b79e',trim:'#e3d9c5',accent:'#537c78',kind:'flat'},
  plaza:{roof:'#887e72',wall:'#bda28a',trim:'#e4d7c2',accent:'#587a88',kind:'flat'},
  market:{roof:'#426e63',wall:'#e0dccc',trim:'#f1e9d3',accent:'#44876c',kind:'shop'},
  gallery:{roof:'#596a76',wall:'#aebcc3',trim:'#dce6e7',accent:'#4d617b',kind:'flat'},
  tower:{roof:'#465e72',wall:'#7896ab',trim:'#c1d0d7',accent:'#315775',kind:'flat'},
  home:{roof:'#58616d',wall:'#b7b0a0',trim:'#d8d4cb',accent:'#687887',kind:'tiled'},
  shops:{roof:'#9a8870',wall:'#d1bda2',trim:'#ede2cc',accent:'#795d49',kind:'shop'},
  restaurant:{roof:'#795344',wall:'#c6a47f',trim:'#ecd5b3',accent:'#547156',kind:'tiled'}
});

export const ORIGINAL_BUILDING_STYLES=STYLES;

export function getSceneLighting(hour=12){
  const h=Number.isFinite(hour)?((hour%24)+24)%24:12;

  const points=[
    [0,.46],[5,.46],[7,.08],[9,0],
    [16,0],[18,.12],[20,.46],[24,.46]
  ];

  let darkness=0;

  for(let i=1;i<points.length;i++){
    if(h<=points[i][0]){
      const [a,v]=points[i-1];
      const [b,next]=points[i];

      darkness=v+(next-v)*(h-a)/(b-a);
      break;
    }
  }

  const warmth=Math.max(
    0,1-Math.abs(h-6.5)/1.5,
    1-Math.abs(h-18)/2
  );

  return {
    darkness,
    warmth,
    lamp:Math.min(1,Math.max(0,darkness/.38))
  };
}

export function getOriginalFacadePlan(building){
  const style=STYLES[building?.id];

  if(!style||
    !Number.isFinite(building.x)||
    !Number.isFinite(building.y)||
    !Number.isFinite(building.width)||
    !Number.isFinite(building.height)||
    building.width<100||building.height<80){
    return null;
  }

  const {x,y,width:w,height:h}=building;

  const roofHeight=Math.floor(h*.35);

  const doorWidth=Math.min(
    w*.25,
    building.id==='hotel'?64:48
  );

  const doorHeight=Math.min(40,Math.floor(h*.36));

  return {
    style,
    roof:{x:x+4,y:y+4,width:w-8,height:roofHeight},
    door:{
      x:x+w/2-doorWidth/2,
      y:y+h-doorHeight-3,
      width:doorWidth,
      height:doorHeight,
      interactionX:x+w/2,
      bottom:y+h-3
    }
  };
}

export function drawRoofDetails(ctx,x,y,w,h,color,kind='flat'){
  if(w<20||h<14)return;

  rect(ctx,x,y,w,h,'#34434b');
  rect(ctx,x+3,y+3,w-6,h-6,color);
  rect(ctx,x+4,y+4,w-8,3,'#ffffff38');
  rect(ctx,x+4,y+h-7,w-8,3,'#24333d50');
  rect(ctx,x+w-7,y+5,3,h-10,'#1d303b35');

  if(kind==='tiled'){
    for(let row=9;row<h-8;row+=8){
      rect(ctx,x+5,y+row,w-10,1,'#ffffff25');

      for(let col=8+(row%16);col<w-7;col+=15){
        rect(ctx,x+col,y+row,1,6,'#26313d40');
      }
    }

    rect(ctx,x+6,y+h*.48,w-12,4,'#ffffff30');
  }else{
    for(let row=10;row<h-8;row+=16){
      for(let col=10;col<w-8;col+=24){
        rect(ctx,x+col,y+row,12,1,'#ffffff18');
      }
    }

    if(w>=120&&h>=30){
      for(const dx of [18,w-46]){
        rect(ctx,x+dx+3,y+14,24,16,'#26313b44');
        rect(ctx,x+dx,y+10,24,16,'#8c9ca4');
        rect(ctx,x+dx+2,y+12,20,3,'#dbe0df');

        for(let i=0;i<4;i++){
          rect(ctx,x+dx+3+i*5,y+17,2,6,'#4e606a');
        }
      }
    }

    if(w>=180&&h>=34){
      const cx=x+w/2;

      rect(ctx,cx-20,y+10,40,18,'#4c6370');
      rect(ctx,cx-17,y+13,34,12,'#83a5b0');
      rect(ctx,cx-1,y+13,2,12,'#c0d4d7');
    }
  }
}

function window(ctx,x,y,w,h,lit){
  rect(ctx,x,y,w,h,'#344651');
  rect(ctx,x+2,y+2,w-4,h-4,lit?'#e6c58d':'#83a6b4');
  rect(ctx,x+3,y+3,w-6,2,lit?'#ffefba':'#d1e3e4');
  rect(ctx,x+w/2,y+3,2,h-6,'#58717e');
  rect(ctx,x+3,y+h-5,w-6,2,'#31495550');

  if(!lit){
    rect(ctx,x+4,y+6,3,h-12,'#ffffff25');
  }
}

export function drawOriginalBuilding(ctx,building,hour=12){
  const plan=getOriginalFacadePlan(building);
  if(!plan)return false;

  const {x,y,width:w,height:h}=building;
  const {style,roof,door}=plan;

  const light=getSceneLighting(hour);

  ctx.save();

  try{
    rect(ctx,x+4,y+4,w,h,'#24323b28');
    rect(ctx,x,y,w,h,'#3d4b52');
    rect(ctx,x+3,y+3,w-6,h-6,style.wall);

    const wallTop=roof.y+roof.height;

    for(let wy=wallTop+5;wy<y+h-6;wy+=10){
      rect(ctx,x+5,wy,w-10,1,'#ffffff23');

      for(let wx=x+12+(wy%20);wx<x+w-8;wx+=28){
        rect(ctx,wx,wy,1,6,'#28394318');
      }
    }

    drawRoofDetails(
      ctx,roof.x,roof.y,roof.width,roof.height,
      style.roof,style.kind
    );

    rect(ctx,x+2,wallTop-3,w-4,7,style.trim);
    rect(ctx,x+4,wallTop+3,w-8,3,'#37475155');

    const signY=wallTop+9;
    const signW=Math.min(w-16,Math.max(90,building.name.length*6+14));

    rect(ctx,x+w/2-signW/2,signY,signW,16,'#2f414a');
    rect(ctx,x+w/2-signW/2+2,signY+2,signW-4,12,style.accent);

    ctx.font='bold 10px monospace';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillStyle='#f1e9d7';

    ctx.fillText(
      building.name,x+w/2,signY+8,signW-8
    );

    // Upper-floor windows.
    for(let wy=signY+23;wy+21<door.y-4;wy+=28){
      for(let wx=x+12;wx+26<x+w-8;wx+=44){
        const lit=light.lamp>.3&&Math.floor(wx/8+wy/8)%3!==0;

        window(ctx,wx,wy,26,18,lit);

        rect(ctx,wx-2,wy+18,30,3,style.trim);
      }
    }

    // Ground floor.
    const groundY=Math.max(signY+18,door.y+3);
    const groundH=Math.min(30,y+h-groundY-8);

    if(groundH>9){
      const leftWidth=door.x-x-18;
      const rightX=door.x+door.width+8;
      const rightWidth=x+w-rightX-8;

      if(leftWidth>12){
        window(ctx,x+8,groundY,leftWidth,groundH,light.lamp>.3);
      }

      if(rightWidth>12){
        window(ctx,rightX,groundY,rightWidth,groundH,light.lamp>.3);
      }
    }

    if(style.kind==='shop'||
       building.id==='cafe'||building.id==='restaurant'){
      const canopyY=door.y-5;

      for(let i=5;i<w-5;i+=10){
        rect(ctx,x+i,canopyY,Math.min(10,w-5-i),7,
          i%20===5?style.accent:style.trim);
      }
    }

    // Entrance remains centered on the original building.
    rect(ctx,door.x-3,door.y-2,door.width+6,door.height+2,style.trim);
    rect(ctx,door.x,door.y,door.width,door.height,'#30434e');
    rect(ctx,door.x+3,door.y+3,door.width-6,door.height-6,
      light.lamp>.35?'#b9b39a':'#8bb0bc');

    rect(ctx,door.interactionX-1,door.y+3,2,door.height-6,'#dce2df');
    rect(ctx,door.interactionX-6,door.y+door.height*.55,2,6,'#f0e9dc');
    rect(ctx,door.interactionX+4,door.y+door.height*.55,2,6,'#f0e9dc');

    rect(ctx,door.x-3,door.bottom,door.width+6,3,'#c1c9c5');

    // Threshold marker.
    rect(ctx,door.interactionX-9,y+h+1,18,2,'#77b9a3');

    return true;
  }finally{
    ctx.restore();
  }
}

export function drawPixelTreeCrown(ctx,x,y){
  const layers=[
    [-9,-18,40,20,'#315c43'],
    [-7,-28,35,23,'#40764e'],
    [-2,-35,27,25,'#57895a'],
    [3,-34,17,9,'#7aa16a'],
    [-4,-25,13,10,'#67985e'],
    [16,-19,12,9,'#37694a']
  ];

  for(const [dx,dy,w,h,color] of layers){
    rect(ctx,x+dx,y+dy,w,h,color);
  }

  for(let i=0;i<12;i++){
    rect(ctx,x-3+(i*13)%29,y-31+(i*7)%20,3,2,
      i%2?'#93b37a55':'#2e5a4244');
  }
}

export function drawCityParkDetails(ctx,camera){
  for(let i=0;i<48;i++){
    const x=670+(i*107)%548;
    const y=868+(i*53)%165;

    if((y>=920&&y<=980)||(x>=926&&x<=994))continue;

    if(x<camera.x-8||x>camera.x+648||
       y<camera.y-8||y>camera.y+368)continue;

    rect(ctx,x,y,2,3,'#5d8a55');
    rect(ctx,x+2,y-2,2,3,'#bfd09b');

    if(i%3===0){
      rect(ctx,x+1,y-3,3,2,
        i%2?'#efd7a0':'#e2b9c5');
    }
  }
}

export function drawWalkwayDetails(ctx,path){
  for(let x=path.x+4;x<path.x+path.width-4;x+=24){
    rect(ctx,x,path.y+4,1,Math.max(1,path.height-8),'#83999d35');
  }

  rect(ctx,path.x,path.y+2,path.width,1,'#eef4ed80');
  rect(ctx,path.x,path.y+path.height-3,path.width,1,'#667c8730');
}

export function drawWaterDetails(ctx,pond,hour=12){
  const minute=Number.isFinite(hour)?Math.floor(hour*60):0;

  for(let i=0;i<10;i++){
    const x=pond.x+12+(i*47+minute%19)%(pond.width-45);
    const y=pond.y+12+(i*23)%(pond.height-24);

    rect(ctx,x,y,16+i%3*4,2,'#cae4e855');
    rect(ctx,x+4,y+4,8,1,'#d8f0eb44');
  }
}

export function drawPixelGlow(ctx,x,y,lamp=1){
  if(lamp<=0)return;

  for(let size=38;size>=6;size-=8){
    rect(
      ctx,x-size/2,y-size/2,size,size,
      'rgba(255,215,133,'+(lamp*.065)+')'
    );
  }

  rect(ctx,x-3,y-2,6,4,
    'rgba(255,237,179,'+(lamp*.35)+')');
}

export function filterSignLights(lights,signs){
  return lights.filter(item=>{
    if(item.type==='sign'||item.kind==='sign')return false;

    return !signs.some(sign=>
      item.x>=sign.x-19&&
      item.x<=sign.x+sign.width+19&&
      item.y>=sign.y-19&&
      item.y<=sign.y+sign.height+19
    );
  });
}

export function drawSceneNight(ctx,camera,hour,lights=[]){
  const light=getSceneLighting(hour);

  if(light.darkness<=0&&light.warmth<=0)return;

  ctx.save();

  try{
    if(light.darkness>0){
      rect(ctx,camera.x,camera.y,640,360,
        'rgba(19,29,61,'+light.darkness+')');
    }

    if(light.warmth>0){
      rect(ctx,camera.x,camera.y,640,360,
        'rgba(242,155,89,'+light.warmth*.09+')');
    }

    for(const item of lights){
      if(item.x<camera.x-40||item.x>camera.x+680||
         item.y<camera.y-40||item.y>camera.y+400)continue;

      drawPixelGlow(ctx,item.x,item.y,light.lamp);
    }
  }finally{
    ctx.restore();
  }
}

export function drawInteriorTileDetails(ctx,x,y,w,h){
  for(let dy=0;dy<h;dy+=32){
    for(let dx=0;dx<w;dx+=32){
      const tw=Math.min(32,w-dx);
      const th=Math.min(32,h-dy);

      rect(ctx,x+dx,y+dy,tw,th,
        (dx/32+dy/32)%2?'#ffffff0b':'#233b4510');

      rect(ctx,x+dx,y+dy,tw,1,'#ffffff30');
      rect(ctx,x+dx,y+dy,1,th,'#3c56641c');
    }
  }
}

export function drawMonitorDetail(ctx,x,y,w,h,color='#92d6bd'){
  rect(ctx,x+2,y+2,w-4,h-4,'#223d50');

  rect(ctx,x+4,y+4,w-8,2,'#4c778c');

  for(let i=0;i<3;i++){
    rect(ctx,x+4,y+8+i*3,
      Math.min(w-8,8+i*4),1,color);
  }

  rect(ctx,x+w-7,y+h-5,3,2,'#86d9a5');
}

export function drawCharacterShadowDetail(ctx,x,y,scale,frame){
  const walking=frame===1||frame===3;
  const width=(walking?10:12)*scale;
  const left=x+8*scale-width/2;

  rect(
    ctx,left,y+22*scale,width,3*scale,
    'rgba(20, 48, 65, 0.25)'
  );
}

export function getPixelWalkBob(frame,scale){
  return frame===1||frame===3
    ?-Math.max(1,Math.round(scale/2)):0;
}