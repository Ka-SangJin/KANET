import { CITY_BUILDINGS } from './city-world.mjs';

const building = CITY_BUILDINGS.find(
  b => b.id === 'cafe'
);

export const CAFE_SPAWN = Object.freeze({
  x:304,y:236,direction:'up'
});

export const CAFE_RETURN_SPAWN = Object.freeze({
  x:building.x+building.width/2-16,
  y:building.y+building.height-18,
  direction:'down'
});

export const CAFE_OUTSIDE_DOOR = Object.freeze({
  id:'outside-cafe',
  mapId:'outside',
  destination:'cafe',
  x:building.x+building.width/2-21,
  y:building.y+66,
  width:42,
  height:building.height-66,
  interactionX:building.x+building.width/2,
  interactionY:building.y+building.height,
  range:42
});

export const CAFE_DOORS = Object.freeze([
  Object.freeze({
    id:'cafe-outside',
    mapId:'cafe',
    destination:'outside',
    x:288,y:320,
    width:64,height:20,
    interactionX:320,
    interactionY:326,
    range:42
  })
]);

export const CAFE_FURNITURE = Object.freeze([
  {id:'COUNTER',type:'counter',x:64,y:112,width:240,height:48},
  {id:'CABINET',type:'cabinet',x:64,y:44,width:240,height:28},
  {id:'SOFA01',type:'sofa',x:430,y:86,width:148,height:38},
  {id:'SOFA02',type:'sofa',x:430,y:266,width:148,height:38},
  {id:'TABLE01',type:'table',x:104,y:220,width:70,height:32},
  {id:'TABLE02',type:'table',x:220,y:220,width:70,height:32},
  {id:'TABLE03',type:'table',x:468,y:174,width:72,height:36},
  {id:'CHAIR01',type:'chair',x:124,y:186,width:28,height:24},
  {id:'CHAIR02',type:'chair',x:124,y:266,width:28,height:24},
  {id:'CHAIR03',type:'chair',x:240,y:186,width:28,height:24},
  {id:'CHAIR04',type:'chair',x:240,y:266,width:28,height:24},
  {id:'PLANT01',type:'plant',x:44,y:298,width:24,height:24},
  {id:'PLANT02',type:'plant',x:572,y:298,width:24,height:24},
  {id:'PLANT03',type:'plant',x:370,y:80,width:24,height:24}
].map(Object.freeze));

export function checkCafeCollision(x,y) {
  if(
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x<32 || x+32>608 ||
    y<44 || y+48>340
  ) return true;

  return CAFE_FURNITURE.some(o =>
    x+8<o.x+o.width &&
    x+24>o.x &&
    y+40<o.y+o.height &&
    y+48>o.y
  );
}

const cafeArtCache=new Map();

const CAFE_ART=Object.freeze({
  cabinet:['shops','cafe-cabinet',2,6,29,14],
  appliance:['shops','cafe-appliance',0,11,21,18],
  desserts:['shops','cafe-desserts',0,13,32,17],
  table:['shops','cafe-table',1,0,30,26],
  chair:['shops','cafe-chair',2,1,12,22],
  plant:['shops','cafe-plant',7,9,18,31],
  sofa:['home','generic',96,176,32,26]
});

function cafeImage(folder,name){
  if(typeof Image==='undefined'||
     typeof location==='undefined'||
     !['localhost','127.0.0.1'].includes(location.hostname)){
    return null;
  }

  const key=folder+'/'+name;

  if(!cafeArtCache.has(key)){
    const image=new Image();
    cafeArtCache.set(key,image);
    image.src='./private-art/limezu/'+key+'.png';
  }

  const image=cafeArtCache.get(key);

  return image.complete&&image.naturalWidth>0?image:null;
}

function cafeSprite(ctx,type,x,y,w,h){
  const p=CAFE_ART[type];

  if(!p)return false;

  const image=cafeImage(p[0],p[1]);

  if(!image)return false;

  ctx.drawImage(
    image,p[2],p[3],p[4],p[5],
    Math.round(x),Math.round(y),
    Math.round(w),Math.round(h)
  );

  return true;
}

function cafeFloor(ctx,x,y,w,h,col,row){
  const image=cafeImage('shops','interior-floors');

  if(!image)return;

  ctx.save();

  try{
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();

    for(let yy=0;yy<h;yy+=32){
      for(let xx=0;xx<w;xx+=32){
        ctx.drawImage(
          image,
          (col+Math.floor(xx/32)%3)*16,
          (row+Math.floor(yy/32)%2)*16,
          16,16,x+xx,y+yy,32,32
        );
      }
    }
  }finally{
    ctx.restore();
  }
}

export function drawCafe(ctx,player,drawPlayer) {
  ctx.save();

  try {
    ctx.imageSmoothingEnabled=false;

    function r(x,y,w,h,color) {
      ctx.fillStyle=color;
      ctx.fillRect(x,y,w,h);
    }

    function text(value,x,y,size,color) {
      ctx.font=`bold ${size}px sans-serif`;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle=color;
      ctx.fillText(value,x,y);
    }

    function oval(x,y,w,h,color) {
      for(let dy=-h/2;dy<h/2;dy+=0.5) {
        const dx=w/2*Math.sqrt(
          Math.max(0,1-(dy/(h/2))**2)
        );

        r(x-dx,y+dy,dx*2,0.5,color);
      }
    }

    function cup(x,y) {
      oval(x+5,y+10,15,5,'#ded5c5');
      r(x,y,10,9,'#f3ede1');
      r(x+10,y+2,4,5,'#eee5d7');
      r(x+10,y+3,2,3,'#9c7859');
      r(x+1,y+1,8,2,'#79543b');
    }

    // Room shell
    r(0,0,640,360,'#382f29');
    r(32,20,576,320,'#b38c65');

    // Staggered wooden floor
    for(let y=76;y<340;y+=16) {
      for(let x=32-(y%32?32:0);x<608;x+=64) {
        const left=Math.max(32,x);
        const right=Math.min(608,x+64);

        if(right<=left) continue;

        r(left,y,right-left,16,
          ['#b28a62','#bb956e','#aa8059'][
            Math.abs(x+y)%3
          ]);

        r(left,y,right-left,1,'#d0ac84');
        r(left,y+15,right-left,1,'#886747');

        r(left+2,y+6,
          Math.max(0,right-left-4),
          0.5,'#9d7754');
      }
    }

    cafeFloor(ctx,32,76,576,264,0,12);

    // Tiled staff preparation zone.
    r(48,76,272,84,'#abbab5');
    cafeFloor(ctx,48,76,272,84,0,4);

    r(48,160,272,3,'#8d7355');

    // Main walkway remains unobstructed.
    r(312,76,3,224,'rgba(92,66,42,.18)');

    // Wall panels
    r(32,20,576,56,'#d9c8ae');
    r(32,20,576,8,'#6b503d');

    for(let x=32;x<608;x+=48) {
      r(x,28,2,46,'#b4a087');
    }

    r(32,72,576,5,'#73533d');

    // Compact menu boards above the preparation cabinet.
    for(let i=0;i<3;i++){
      const x=66+i*80;

      r(x,24,76,19,'#654b37');
      r(x+2,26,72,15,'#35483c');

      text(
        ['COFFEE','LATTE','DESSERT'][i],
        x+38,33,8,'#f0e6ce'
      );
    }

    // Window frames and cafe identity.
    for(const x of [346,534]){
      r(x,28,56,39,'#6f5139');
      r(x+3,31,50,33,'#a7c7cb');
      r(x+5,33,46,8,'#c6dce0');
      r(x+27,31,3,33,'#ece0c8');
      r(x+3,47,50,3,'#ece0c8');
      r(x-2,65,60,4,'#9c7958');
    }

    r(410,32,116,26,'#654b37');
    r(412,34,112,22,'#455b4e');

    text('ATELIER COFFEE',468,45,10,'#f4e8ce');

    function rug(x,y,w,h,outer,inner){
      r(x+2,y+3,w,h,'rgba(43,37,29,.15)');
      r(x,y,w,h,outer);
      r(x+4,y+4,w-8,h-8,inner);
      r(x+8,y+8,w-16,2,outer);
      r(x+8,y+h-10,w-16,2,outer);
    }

    // Paired dining tables form one seating department.
    rug(82,176,222,120,'#92765a','#c8b294');

    // A continuous lounge area connects both sofas.
    rug(414,82,180,230,'#607563','#a6b59a');

    // Entrance mat.
    rug(286,286,68,17,'#64786c','#91a398');

    // Entrance
    r(282,316,76,24,'#594a3c');
    r(288,320,64,20,'#91a7a5');
    r(319,320,2,20,'#e0d8ca');

    r(280,304,80,12,'#68594b');
    text('EXIT',320,310,8,'#f2e8d8');

    function drawFurniture(o) {
      const {x,y,width:w,height:h,type}=o;

      // Contact shadow directly beneath furniture.
      r(x+2,y+h-4,w+2,6,'#34291e30');

      if(type==='sofa'&&cafeImage('home','generic')){
        const half=w/2;

        cafeSprite(ctx,'sofa',x,y+h-60,half,60);
        cafeSprite(ctx,'sofa',x+half,y+h-60,half,60);

        return;
      }

      if(type==='table'&&
         cafeSprite(ctx,'table',x+2,y+h-48,w-4,48)){
        cup(x+13,y+2);

        r(x+w-24,y+3,12,9,'#e6ddca');
        r(x+w-22,y+5,8,1,'#9e8b72');

        return;
      }

      if(type==='chair'&&
         cafeSprite(ctx,'chair',x+2,y+h-44,w-4,44)){
        return;
      }

      if(type==='plant'&&
         cafeSprite(ctx,'plant',x-4,y+h-54,w+8,54)){
        return;
      }

      if(type==='cabinet') {
        r(x,y,w,h,'#725039');

        for(let i=0;i<6;i++) {
          r(x+3+i*39,y+3,36,h-6,'#9d7652');
          r(x+19+i*39,y+10,6,2,'#d8c2a0');
        }

        // Real cabinet artwork over the wooden base.
        for(let i=0;i<6;i++){
          const left=Math.round(w*i/6);
          const right=Math.round(w*(i+1)/6);

          cafeSprite(
            ctx,'cabinet',
            x+left,y,right-left,h
          );
        }

      } else if(type==='counter') {
        r(x,y,w,h,'#684a35');
        r(x+3,y+3,w-6,28,'#bd9c76');
        r(x+3,y+31,w-6,14,'#8b6548');

        for(let i=0;i<w;i+=16) {
          r(x+i,y+33,1,12,'#684b36');
        }

        // Continuous wooden counter front.
        for(let i=0;i<6;i++){
          const left=Math.round(w*i/6);
          const right=Math.round(w*(i+1)/6);

          cafeSprite(
            ctx,'cabinet',
            x+left,y+23,right-left,h-23
          );
        }

        r(x+2,y+20,w-4,4,'#d0b391');
        r(x+2,y+23,w-4,2,'#816446');

        // Espresso machine
        r(x+10,y-13,76,35,'#414a4c');
        r(x+13,y-10,70,12,'#b7c1bf');
        r(x+17,y+4,62,14,'#697775');
        r(x+21,y+7,54,4,'#273436');

        for(let i=0;i<3;i++) {
          r(x+27+i*16,y+8,4,8,'#c6cecb');
          cup(x+23+i*16,y+15);
        }

        // Coffee grinder
        r(x+96,y-10,22,25,'#424a46');
        r(x+99,y-19,16,12,'#8d7255');
        r(x+101,y-17,12,7,'#503b2d');

        // Additional coffee preparation appliance.
        cafeSprite(ctx,'appliance',x+91,y-17,38,35);

        // Glass pastry display
        r(x+130,y-8,70,33,'#738b8b');
        r(x+133,y-5,64,26,'#b4d0cc');

        for(let i=0;i<4;i++) {
          oval(x+142+i*14,y+5,11,8,'#c28b45');
          oval(x+142+i*14,y+3,8,3,'#e7b873');
          r(x+138+i*14,y+13,9,6,'#916143');
          r(x+138+i*14,y+12,9,2,'#f1d5b1');
        }

        r(x+132,y-6,65,2,'#f0f8e8');
        r(x+132,y+10,65,1,'#e0ebe1');

        cafeSprite(
          ctx,'desserts',
          x+130,y-7,70,34
        );

        // POS terminal
        r(x+211,y-5,23,18,'#344244');
        r(x+214,y-2,17,11,'#8bb4a7');
        r(x+219,y+13,7,7,'#424b48');

      } else if(type==='sofa') {
        r(x,y,w,h,'#4e5745');
        r(x+4,y+3,w-8,13,'#7c896b');
        r(x+8,y+17,w-16,17,'#96a184');

        for(let i=0;i<3;i++) {
          r(x+10+i*43,y+19,40,12,'#a6af94');
        }

        r(x,y+7,9,h-8,'#69765b');
        r(x+w-9,y+7,9,h-8,'#69765b');

      } else if(type==='table') {
        r(x+w/2-4,y+h-5,8,10,'#594333');
        oval(x+w/2,y+h/2+3,w,h,'#684b36');
        oval(x+w/2,y+h/2,w,h-5,'#bb936b');
        oval(x+w/2,y+h/2-2,w-8,h-10,'#c9a47c');

        cup(x+15,y+8);

        r(x+w-24,y+9,12,10,'#e6ddca');
        r(x+w-22,y+11,8,1,'#9e8b72');

      } else if(type==='chair') {
        r(x+3,y+3,4,h,'#654b36');
        r(x+w-7,y+3,4,h,'#654b36');
        r(x,y,w,8,'#8c6547');
        r(x+3,y+8,w-6,h-10,'#a9815d');
        r(x+5,y+10,w-10,h-14,'#c1a17b');

      } else if(type==='plant') {
        r(x+3,y+9,w-6,h-9,'#9b7858');
        r(x+2,y+8,w-4,4,'#c3a181');
        r(x+11,y-12,2,24,'#506344');

        oval(x+5,y-4,18,17,'#56734b');
        oval(x+19,y-8,17,20,'#65875a');
        oval(x+12,y-18,16,22,'#7c9c69');
      }
    }

    // Wall-mounted warm lights.
    for(const x of [328,602]){
      r(x-5,32,10,13,'#7a654e');
      r(x-3,34,6,8,'#efe0aa');
      r(x-7,45,14,2,'#9d8768');
    }

    const layers=CAFE_FURNITURE.map(o=>({
      depth:o.y+o.height,
      draw:()=>drawFurniture(o)
    }));

    if(player && typeof drawPlayer==='function') {
      layers.push({
        depth:player.y+(player.height??48),
        draw:drawPlayer
      });
    }

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers) layer.draw();

    // Furniture and characters already rendered in depth order.


  } finally {
    ctx.restore();
  }
}