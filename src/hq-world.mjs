
export const HQ_BUILDING=Object.freeze({
  id:'COMPANY',
  x:688,
  y:464,
  width:544,
  height:176
});

export const HQ_CENTER_X=960;
export const HQ_BOTTOM=640;

export const HQ_FORECOURT=Object.freeze({
  x:688,y:640,width:544,height:43
});

export const HQ_ENTRANCE=Object.freeze({
  x:912,y:596,width:96,height:44,
  interactionX:960,
  interactionY:640
});

export const HQ_PARKING=Object.freeze(
  [848,878,1016,1046].map((x,i)=>Object.freeze({
    id:'PARK-'+(i+1),
    x,y:648,width:24,height:30
  }))
);

export const HQ_LANDSCAPE_POSITIONS=Object.freeze({
  'TREE-01':[648,560],
  'TREE-02':[648,610],
  'TREE-03':[688,650],
  'TREE-04':[1196,650],
  'PLANTER-01':[736,646],
  'PLANTER-02':[1080,646],
  'BENCH-01':[736,674],
  'BENCH-02':[1100,674],
  'LIGHT-01':[884,693],
  'LIGHT-02':[1026,693],
  'LIGHT-03':[744,803],
  'LIGHT-04':[1166,803],
  'SIGN-01':[812,680],
  'BIN-01':[710,676],
  'BIN-02':[1184,676]
});

export function isHQForecourt(x,y){
  const b=HQ_FORECOURT;

  return x>=b.x&&x<b.x+b.width&&
    y>=b.y&&y<b.y+b.height;
}

export function isHQNight(hour){
  return Number.isFinite(hour)&&(hour>=18||hour<6);
}

function rect(ctx,x,y,w,h,color){
  if(w<=0||h<=0)return;

  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function text(ctx,value,x,y,size,color){
  ctx.font='bold '+size+'px monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.fillText(value,x,y);
}

export function drawHQForecourt(ctx){
  ctx.save();

  try{
    const b=HQ_FORECOURT;

    rect(ctx,b.x,b.y,b.width,b.height,'#a7b6ba');

    for(let y=b.y;y<b.y+b.height;y+=16){
      for(let x=b.x;x<b.x+b.width;x+=16){

        const w=Math.min(16,b.x+b.width-x);
        const h=Math.min(16,b.y+b.height-y);

        rect(ctx,x,y,w,h,'#c0c9c6');
        rect(ctx,x,y,w,1,'#e0e4db');
        rect(ctx,x,y,1,h,'#9eaeb1');
      }
    }

    // Central entrance walkway.
    rect(ctx,912,640,96,43,'#879ba7');
    rect(ctx,916,640,88,43,'#dce2de');

    for(let y=648;y<683;y+=8)
      rect(ctx,916,y,88,1,'#acbcbf');

    // Architectural pavement edges.
    rect(ctx,688,680,544,3,'#879ca2');
    rect(ctx,908,640,4,43,'#f1e6c7');
    rect(ctx,1008,640,4,43,'#f1e6c7');

    // Four decorative parking bays.
    for(const p of HQ_PARKING){
      rect(ctx,p.x,p.y,p.width,p.height,'#68747b');

      rect(ctx,p.x,p.y,2,p.height,'#eeeacd');
      rect(ctx,p.x+p.width-2,p.y,2,p.height,'#eeeacd');
      rect(ctx,p.x,p.y,24,2,'#eeeacd');

      text(ctx,'P',p.x+12,p.y+15,10,'#e9e5d6');
    }

    // Low entrance steps.
    rect(ctx,908,640,104,3,'#889ca5');
    rect(ctx,906,643,108,3,'#cdd6d6');
    rect(ctx,904,646,112,2,'#e6e9dd');

  }finally{
    ctx.restore();
  }
}

export function drawHQBuilding(ctx,hour=12){
  const b=HQ_BUILDING;
  const night=isHQNight(hour);

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    const r=(x,y,w,h,c)=>
      rect(ctx,b.x+x,b.y+y,w,h,c);

    const t=(v,x,y,size,c)=>
      text(ctx,v,b.x+x,b.y+y,size,c);

    // Building silhouette and stone frame.
    r(0,0,544,176,'#26343f');
    r(4,4,536,168,'#b9c4c9');

    // Rooftop depth.
    r(4,4,536,30,'#70838f');
    r(8,8,528,19,'#9baab1');
    r(10,10,524,3,'#d9e2e3');
    r(4,27,536,7,'#526875');
    r(4,33,536,3,'#e1e2d9');

    // Rooftop ventilation units.
    for(const x of [28,74,426,472]){
      r(x,9,30,15,'#536773');
      r(x+2,7,26,13,'#a1b0b6');

      for(let dx=5;dx<26;dx+=5)
        r(x+dx,9,2,8,'#697d87');

      r(x+2,20,26,2,'#354854');
    }

    // Central rooftop equipment.
    r(238,5,68,20,'#445760');
    r(242,7,60,15,'#91a1aa');
    r(256,0,32,16,'#718893');

    // Recessed side wings.
    for(const x of [8,352]){
      r(x,36,184,136,'#8799a5');
      r(x+4,40,176,129,'#c7d0d0');

      for(let floor=0;floor<3;floor++){
        const y=44+floor*35;

        r(x+5,y,174,27,'#354d60');

        for(let col=0;col<6;col++){
          const wx=x+9+col*28;

          const lit=night&&
            (col+floor*3+(x===8?0:2))%4!==0;

          r(wx,y+2,24,22,
            lit?'#e9c88c':
            night?'#31465c':'#729daf');

          r(wx+2,y+3,20,3,
            lit?'#fff0bf':'#b6d3db');

          r(wx+2,y+7,2,14,
            lit?'#d1ae70':'#9ec2ce');

          r(wx+11,y+2,2,22,'#405967');
        }

        r(x+4,y+27,176,4,'#e0e4df');
        r(x+4,y+31,176,2,'#748894');
      }
    }

    // Thick side columns.
    for(const x of [4,184,344,528]){
      r(x,34,12,138,'#a2afb5');
      r(x+2,34,3,138,'#dfe5e2');
      r(x+9,34,3,138,'#627784');
    }

    // Taller central glass tower.
    r(196,24,152,148,'#344c60');
    r(200,28,144,140,'#587d94');

    for(let y=34;y<120;y+=21){
      for(let x=204;x<340;x+=23){

        const lit=night&&
          (Math.floor(x/23)+Math.floor(y/21))%3!==0;

        r(x,y,20,18,
          lit?'#efd095':
          night?'#34465f':'#82b0c3');

        r(x+1,y+1,18,2,
          lit?'#fff0c1':'#c6dde3');

        r(x+1,y+4,2,12,
          lit?'#d2a964':'#b2ced7');
      }

      r(200,y+18,144,3,'#3c5b70');
    }

    // Large central facade sign.
    r(186,54,172,44,'#223644');
    r(190,58,164,36,'#344d5e');
    r(190,58,164,2,'#8faab9');

    t('KANET',272,72,24,
      night?'#ffe9b4':'#f0f6fb');

    t('NETWORK SOLUTIONS',272,87,8,
      night?'#f5cf91':'#c1d9e4');

    // Lower stone foundation.
    r(8,151,184,21,'#576b79');
    r(352,151,184,21,'#576b79');

    for(const x of [22,52,82,112,142,172,
                    366,396,426,456,486,516]){
      r(x,154,12,14,'#415462');
      r(x+2,155,8,3,'#8ea5b0');
    }

    // Main fully framed glass entrance.
    r(208,119,128,53,'#344955');
    r(216,122,112,50,'#b6c6ca');

    for(const x of [224,272]){
      r(x,132,46,44,'#263c4e');

      r(x+3,135,40,38,
        night?'#dcb780':'#81afc2');

      r(x+5,137,36,3,
        night?'#fff0cb':'#dceff2');

      r(x+6,143,3,24,'#b9d2da');
      r(x+35,144,3,24,'#526f82');
    }

    r(269,132,6,44,'#d6e0e0');

    // Entrance canopy contained in the collision footprint.
    r(204,116,136,13,'#263944');
    r(208,116,128,8,'#90afbd');
    r(208,124,128,3,'#d7e2e3');

    for(let x=218;x<330;x+=22)
      r(x,128,6,2,night?'#ffe5a3':'#e8e2c8');

    // Bottom trim.
    r(0,172,208,4,'#3b4f5c');
    r(336,172,208,4,'#3b4f5c');

    // Automatic door sensor.
    r(262,130,20,3,'#243946');
    r(268,131,8,1,'#83e2bd');

  }finally{
    ctx.restore();
  }
}
