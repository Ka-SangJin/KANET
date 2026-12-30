import {drawCharacter} from './character.mjs';

import {CITY_BUILDINGS} from './city-world.mjs';

export const SHOP_WIDTH=640;
export const SHOP_HEIGHT=360;

export const SHOP_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const SHOP_MAPS=Object.freeze(['market','shops']);

export function isShopMap(id){
  return SHOP_MAPS.includes(id);
}

const freeze=rows=>Object.freeze(rows.map(Object.freeze));

export const SHOP_FIXTURES=Object.freeze({
  market:freeze([
    {id:'cold-1',art:'cold',x:64,y:76,width:112,height:52,station:'market'},
    {id:'cold-2',art:'cold-drinks',x:208,y:76,width:112,height:52,station:'market'},
    {id:'cold-3',art:'cold-fresh',x:352,y:76,width:112,height:52,station:'market'},
    {id:'shelf-1',art:'shelf',x:64,y:166,width:112,height:42,station:'market'},
    {id:'shelf-2',art:'display-fresh',x:208,y:166,width:76,height:42,station:'market'},
    {id:'shelf-3',art:'display-snacks',x:384,y:166,width:112,height:42,station:'market'},
    {id:'cold-4',art:'cold-drinks',x:500,y:76,
      width:72,height:52,station:'market'},

    {id:'daily-products',art:'vertical-shelf',x:536,y:166,
      width:34,height:46,station:'market'},

    {id:'fresh-food',art:'display-fresh',x:64,y:252,
      width:112,height:32,station:'market'},

    {id:'snack-display',art:'display-snacks',x:208,y:252,
      width:76,height:30,station:'market'},

    {id:'checkout',art:'checkout',x:474,y:254,width:96,height:32,station:'market-checkout'}
  ]),

  shops:freeze([
    {id:'rack-1',art:'rack',x:64,y:76,width:100,height:48,station:'clothing'},
    {id:'rack-2',art:'rack-red',x:196,y:76,width:84,height:48,station:'clothing'},
    {id:'clothes-table',art:'clothes',x:118,y:170,width:100,height:42,station:'clothing'},
    {id:'fitting-room',art:'fitting-curtain',
      x:48,y:158,width:48,height:48,station:'clothing'},

    {id:'fitting-mirror',art:'fitting-mirror',
      x:248,y:158,width:26,height:52,station:'clothing'},

    {id:'display-bed',art:'bed',x:366,y:66,width:88,height:72,station:'furniture'},
    {id:'display-desk',art:'desk',x:494,y:76,width:80,height:56,station:'furniture'},
    {id:'display-sofa',art:'sofa',x:362,y:174,width:100,height:42,station:'furniture'},
    {id:'display-table',art:'coffee-table',x:384,y:236,width:54,height:36,station:'furniture'},
    {id:'clothes-checkout',art:'checkout',x:72,y:254,width:96,height:32,station:'clothing-checkout'},
    {id:'furniture-checkout',art:'checkout',x:470,y:254,width:96,height:32,station:'furniture-checkout'}
  ])
});


export const SHOP_STAFF=Object.freeze(
  Object.fromEntries(SHOP_MAPS.map(mapId=>[
    mapId,
    freeze(SHOP_FIXTURES[mapId]
      .filter(o=>o.art==='checkout')
      .map((o,i)=>({
        id:o.id+'-staff',
        station:o.station,
        name:mapId==='market'?'김하늘':
          i===0?'윤서연':'박준호',
        avatar:mapId==='market'?1:i===0?5:2,
        x:o.x+o.width/2-16,
        y:o.y-44
      })))
  ]))
);

function buildingFor(id){
  return CITY_BUILDINGS.find(b=>b.id===id);
}

export const SHOP_OUTSIDE_DOORS=freeze(
  SHOP_MAPS.map(id=>{
    const b=buildingFor(id);
    if(!b)throw Error('Missing shop building: '+id);

    const center=b.x+b.width/2;
    const bottom=b.y+b.height;

    return {
      id:'outside-'+id,
      mapId:'outside',
      destination:id,
      x:center-24,
      y:bottom-32,
      width:48,height:32,
      interactionX:center,
      interactionY:bottom,
      range:42
    };
  })
);

export const SHOP_DOORS=Object.freeze(
  Object.fromEntries(SHOP_MAPS.map(id=>[
    id,freeze([{
      id:id+'-outside',
      mapId:id,
      destination:'outside',
      x:288,y:320,width:64,height:20,
      interactionX:320,interactionY:326,
      range:42
    }])
  ]))
);

export function getShopReturnSpawn(id,blocked=()=>false){
  const b=buildingFor(id);
  if(!b||!isShopMap(id))return null;

  for(const dy of [20,16,24,12,28,8,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(b.x+b.width/2-16+dx);
      const y=Math.round(b.y+b.height+dy-44);
      if(!blocked(x,y))
        return {x,y,direction:'down'};
    }
  }

  return null;
}

export function checkShopCollision(id,x,y){
  if(!isShopMap(id)||
     !Number.isFinite(x)||!Number.isFinite(y)||
     x<32||x+32>608||
     y<44||y+48>340)
    return true;

  return [
    ...SHOP_FIXTURES[id],
    ...SHOP_STAFF[id].map(n=>({
      x:n.x+8,y:n.y+40,width:16,height:8
    }))
  ].some(o=>
    x+8<o.x+o.width&&
    x+24>o.x&&
    y+40<o.y+o.height&&
    y+48>o.y
  );
}

function findShopFixture(id,player){
  if(checkShopCollision(id,player?.x,player?.y))
    return null;

  const x=player.x+16;
  const y=player.y+44;

  return SHOP_FIXTURES[id]
    .filter(o=>o.station)
    .map(o=>({
      fixture:o,
      distance:Math.hypot(
        x-Math.max(o.x,Math.min(x,o.x+o.width)),
        y-Math.max(o.y,Math.min(y,o.y+o.height))
      )
    }))
    .filter(o=>o.distance<=26)
    .sort((a,b)=>a.distance-b.distance)[0]?.fixture??null;
}


export function getShopStation(id,player){
  return findShopFixture(id,player)?.station??null;
}

export const MARKET_DEPARTMENTS=Object.freeze({
  'cold-1':'meals',
  'cold-2':'drinks',
  'cold-3':'fresh',
  'cold-4':'drinks',
  'shelf-1':'pantry',
  'shelf-2':'fresh',
  'shelf-3':'snacks',
  'daily-products':'pantry',
  'fresh-food':'fresh',
  'snack-display':'snacks'
});

export function getMarketDepartment(mapId,player){
  if(mapId!=='market')return null;

  const fixture=findShopFixture(mapId,player);

  return MARKET_DEPARTMENTS[fixture?.id]??null;
}

const cache=new Map();

const art={
  'fitting-curtain':['shops','fitting-curtain',3,7,26,28,1],
  'fitting-mirror':['shops','fitting-mirror',0,6,15,40,1],
  sofa:['home','generic',96,176,32,26,2],
  'cold-drinks':['shops','cold-drinks',3,4,26,37,3],
  'cold-fresh':['shops','cold-fresh',3,4,26,36,3],
  'vertical-shelf':['shops','vertical-shelf',5,2,22,46,1],
  'display-fresh':['shops','display-fresh',1,2,30,23,3],
  'display-snacks':['shops','display-snacks',1,2,30,23,2],
  cold:['shops','cold',3,4,26,36,3],
  shelf:['shops','shelf',1,2,30,23,3],
  rack:['shops','rack',5,12,22,24,2],
  'rack-red':['shops','rack-red',5,12,22,25,2],
  clothes:['shops','clothes',0,11,32,27,2],
  bed:['home','bed'],
  desk:['home','desk',2,12,28,30,1],
  'coffee-table':['home','coffee-table',4,5,25,21,1],
  checkout:['home','counter']
};

function getImage(folder,name){
  if(typeof Image==='undefined'||
     typeof location==='undefined'||
     !['localhost','127.0.0.1'].includes(location.hostname))
    return null;

  const key=folder+'/'+name;

  if(!cache.has(key)){
    const image=new Image();
    cache.set(key,image);
    image.src='./private-art/limezu/'+key+'.png';
  }

  const image=cache.get(key);
  return image.complete&&image.naturalWidth>0?image:null;
}

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,text,x,y,color='#e9eee8',size=12){
  ctx.font='bold '+size+'px monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.fillText(text,x,y);
}

function drawMarketCheckout(ctx,o){
  const {x,y,width:w,height:h}=o;

  const counter=getImage('shops','market-counter');
  const register=getImage('shops','market-register');

  // Solid counter body: never leave an invisible collision area.
  rect(ctx,x,y,w,h,'#514b42');
  rect(ctx,x+2,y+2,w-4,h-4,'#d4bd96');
  rect(ctx,x+2,y+h-8,w-4,6,'#9b8063');

  if(counter){
    for(let i=0;i<3;i++){
      const left=Math.round(w*i/3);
      const right=Math.round(w*(i+1)/3);

      ctx.drawImage(
        counter,1,5,31,27,
        x+left,y,right-left,h
      );
    }
  }

  if(register){
    ctx.drawImage(
      register,4,11,28,21,
      x+w-31,y+2,28,21
    );
  }else{
    rect(ctx,x+w-29,y+3,24,19,'#424c56');
    rect(ctx,x+w-26,y+5,18,9,'#a6c6d5');
  }

  // Card payment terminal.
  rect(ctx,x+w-43,y+4,9,12,'#3e464c');
  rect(ctx,x+w-41,y+6,5,4,'#c2d7c1');
  rect(ctx,x+w-41,y+12,5,2,'#d7c5a1');
}

function retailFloor(ctx,x,y,w,h,col,row,color){
  const image=getImage('shops','interior-floors');

  rect(ctx,x,y,w,h,color);

  if(!image)return;

  const tile=32;

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();

    for(let yy=0;yy<h;yy+=tile){
      for(let xx=0;xx<w;xx+=tile){
        const sx=(col+Math.floor(xx/tile)%3)*16;
        const sy=(row+Math.floor(yy/tile)%2)*16;

        ctx.drawImage(
          image,sx,sy,16,16,
          x+xx,y+yy,tile,tile
        );
      }
    }
  }finally{
    ctx.restore();
  }
}

function retailRug(ctx,x,y,w,h,outer,inner){
  rect(ctx,x+2,y+3,w,h,'rgba(25,32,35,.15)');
  rect(ctx,x,y,w,h,outer);
  rect(ctx,x+4,y+4,w-8,h-8,inner);
  rect(ctx,x+7,y+7,w-14,2,outer);
  rect(ctx,x+7,y+h-9,w-14,2,outer);

  for(let i=x+8;i<x+w-8;i+=6){
    rect(ctx,i,y+h-3,2,5,outer);
  }
}

function drawRetailInterior(ctx,id){
  if(id==='market'){
    retailFloor(ctx,36,56,568,274,0,4,'#d4dbd7');

    // Continuous circulation aisle.
    retailFloor(ctx,288,128,64,167,4,4,'#e1dbcb');

    // Floor border separating checkout from displays.
    rect(ctx,450,238,142,2,'#a6b2a3');

    // Refrigerated department base trim.
    rect(ctx,40,58,560,13,'#a1aba6');
    rect(ctx,40,58,560,3,'#e1e4db');
    rect(ctx,40,68,560,3,'#7b8b86');

    return;
  }

  // Clothing department and showroom materials.
  retailFloor(ctx,36,56,250,274,0,12,'#b49a74');
  retailFloor(ctx,354,56,250,274,4,4,'#dbcdb6');
  retailFloor(ctx,286,56,68,274,0,4,'#d4d9d4');

  // Flush wall-facing display plinths.
  rect(ctx,44,59,232,12,'#92795f');
  rect(ctx,44,59,232,3,'#d1bea1');

  rect(ctx,358,59,234,5,'#baa990');

  // Clothing selection and fitting area.
  retailRug(ctx,106,150,124,76,
    '#8e756f','#b89b91');

  retailRug(ctx,42,150,60,64,
    '#746878','#b3a4b4');

  retailRug(ctx,238,150,44,68,
    '#746878','#b3a4b4');

  // Bedroom display platform.
  retailRug(ctx,354,63,116,86,
    '#a39988','#e0d1b8');

  // Study display platform.
  retailRug(ctx,482,65,106,84,
    '#788b91','#bacbd0');

  // Living room showroom: sofa + matching table.
  retailRug(ctx,350,160,116,120,
    '#698578','#b1c7ad');

  // Department checkout areas.
  retailRug(ctx,52,244,136,48,
    '#8c7866','#c4b099');

  retailRug(ctx,462,244,118,48,
    '#8c7866','#c4b099');

  // Shared entrance mat.
  retailRug(ctx,290,300,60,18,
    '#637871','#92a89d');
}

function drawMarketDetails(ctx){
  // Entrance mat.
  rect(ctx,286,295,68,22,'#617c70');
  rect(ctx,290,299,60,14,'#869e8d');

  for(let i=0;i<10;i++){
    rect(ctx,292+i*6,301,2,10,'#788f80');
  }

  // Department signs.
  const names={
    meals:'MEALS',
    drinks:'DRINKS',
    fresh:'FRESH',
    snacks:'SNACKS',
    pantry:'FOOD'
  };

  const signs=SHOP_FIXTURES.market
    .filter(o=>MARKET_DEPARTMENTS[o.id])
    .map(o=>[
      o.x,o.y-10,o.width,
      names[MARKET_DEPARTMENTS[o.id]]
    ]);

  for(const [x,y,w,name] of signs){
    rect(ctx,x,y,w,9,'#52786e');
    label(ctx,name,x+w/2,y+5,'#f0f3e9',6);
  }

  // Checkout queue guide painted on the floor.
  for(let y=292;y<316;y+=12){
    rect(ctx,480,y,5,7,'#c3ab71');
    rect(ctx,559,y,5,7,'#c3ab71');
  }
}

function drawFixture(ctx,o){
  const {x,y,width:w,height:h}=o;

  rect(ctx,x-3,y+h-3,w+6,7,'rgba(22,34,40,.18)');

  if(o.art==='checkout'){
    drawMarketCheckout(ctx,o);
    return;
  }

  const colors={
    cold:'#a5b7c1',
    shelf:'#b6a181',
    rack:'#8194af',
    'rack-red':'#ac817b',
    clothes:'#b28068',
    bed:'#8fa8b9',
    desk:'#aa8768',
    sofa:'#bf857a',
    'coffee-table':'#be966c',
    checkout:'#788f8d'
  };

  // Render purchased shop sprites directly,
  // without the old large placeholder panels.

  const realArt=art[o.art];

  const realImage=realArt
    ?getImage(realArt[0],realArt[1])
    :null;

  if(realImage&&(
    realArt[0]==='shops'||o.art==='checkout'
  )){
    const [
      folder,name,
      sx=0,sy=0,
      sw=realImage.naturalWidth,
      sh=realImage.naturalHeight,
      count=1
    ]=realArt;

    const n=o.art==='checkout'?3:count;

    for(let i=0;i<n;i++){
      const left=Math.round(w*i/n);
      const right=Math.round(w*(i+1)/n);

      ctx.drawImage(
        realImage,
        sx,sy,sw,sh,
        x+left,
        y,
        right-left,
        h-2
      );
    }

    if(o.art==='checkout'){
      rect(ctx,x+w-27,y+2,22,15,'#35414e');
      rect(ctx,x+w-24,y+4,16,7,'#9ebdcc');
      rect(ctx,x+w-20,y+12,9,2,'#d8e2df');
    }

    return;
  }

  // Visible base always matches the collision footprint.
  rect(ctx,x,y,w,h,'#4d4a48');
  rect(ctx,x+2,y+2,w-4,h-6,colors[o.art]||'#b7aa92');
  rect(ctx,x+3,y+3,w-6,4,'#e2d8c4');
  rect(ctx,x+2,y+h-7,w-4,5,'#776e65');

  const p=art[o.art];
  const image=p?getImage(p[0],p[1]):null;

  if(image){
    const [folder,name,sx=0,sy=0,
      sw=image.naturalWidth,sh=image.naturalHeight,n=1]=p;

    for(let i=0;i<n;i++){
      const slot=(w-6)/n;
      const scale=Math.min((slot-3)/sw,(h-5)/sh);
      const dw=Math.max(1,Math.round(sw*scale));
      const dh=Math.max(1,Math.round(sh*scale));

      ctx.drawImage(
        image,sx,sy,sw,sh,
        Math.round(x+3+i*slot+(slot-dw)/2),
        y+h-5-dh,dw,dh
      );
    }

    return;
  }

  if(o.art==='checkout'){
    rect(ctx,x+w-26,y+5,19,14,'#35414e');
    rect(ctx,x+w-23,y+7,13,6,'#9ebdcc');
    return;
  }

  if(o.art==='bed'){
    rect(ctx,x+6,y+6,w-12,16,'#f0eadc');
    rect(ctx,x+6,y+24,w-12,h-32,'#668cae');
    return;
  }

  if(o.art==='sofa'){
    rect(ctx,x+6,y+6,w-12,12,'#94675e');
    rect(ctx,x+9,y+20,w-18,h-26,'#e2ac97');
    return;
  }

  if(o.art==='desk'){
    rect(ctx,x+w/2-18,y+8,36,22,'#37444d');
    rect(ctx,x+w/2-15,y+11,30,14,'#8bb8c6');
    return;
  }

  if(o.art==='coffee-table')return;

  const products=['#cd7d69','#e6be68','#7caca1','#849bc5'];

  for(let i=0;i<Math.floor((w-8)/14);i++){
    const px=x+5+i*14;
    rect(ctx,px,y+10,10,12,products[i%4]);
    rect(ctx,px+2,y+12,6,3,'#eee8da');
    rect(ctx,px,y+25,10,10,products[(i+2)%4]);
  }
}

export function drawShop(ctx,id,player,drawPlayer){
  if(!isShopMap(id))return false;

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    rect(ctx,0,0,640,360,'#263848');
    rect(ctx,32,20,576,320,'#deddd0');

    for(let y=56;y<340;y+=16){
      for(let x=32;x<608;x+=16){
        const dept=id==='shops'&&x>=336;
        const color=(((x-32)/16+(y-56)/16)%2===0)
          ?dept?'#d3c3ac':'#d7ded8'
          :dept?'#cdbba3':'#cfd8d1';

        rect(ctx,x,y,16,16,color);
        rect(ctx,x,y,16,1,'rgba(66,79,84,.10)');

        if(id==='market'){
          rect(ctx,x,y,1,16,'rgba(66,79,84,.08)');
        }
      }
    }

    drawRetailInterior(ctx,id);

    // Back wall and side edges.
    rect(ctx,32,20,576,32,'#e9e6da');
    rect(ctx,32,20,576,5,'#f9f6eb');
    rect(ctx,32,49,576,7,'#b4b5ab');
    rect(ctx,32,56,4,284,'#a6a99d');
    rect(ctx,604,56,4,284,'#a6a99d');

    if(id==='market'){
      rect(ctx,180,25,280,22,'#467d70');
      label(ctx,'URBAN MARKET',320,36);
    }else{
      rect(ctx,64,25,216,22,'#7b667e');
      rect(ctx,360,25,216,22,'#8c7759');
      label(ctx,'STYLE / CLOTHING',172,36);
      label(ctx,'HOME / FURNITURE',468,36);

      // Central aisle is rendered by drawRetailInterior.
    }

    rect(ctx,32,330,256,10,'#b5b4a8');
    rect(ctx,352,330,256,10,'#b5b4a8');
    rect(ctx,288,320,64,20,'#566c77');
    rect(ctx,292,322,56,14,'#9ed0d4');
    label(ctx,'EXIT',320,311,'#455c65',9);

    if(id==='market')drawMarketDetails(ctx);

    const layers=SHOP_FIXTURES[id].map(o=>({
      depth:o.y+o.height,
      draw:()=>drawFixture(ctx,o)
    }));

    for(const npc of SHOP_STAFF[id]){
      layers.push({
        depth:npc.y+48,
        draw:()=>{
          drawCharacter(ctx,npc.x,npc.y,npc.avatar,2,'down',0);
        }
      });
    }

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
    ctx.restore();
  }
}
