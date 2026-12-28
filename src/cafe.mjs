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

export function drawCafe(ctx,player,drawPlayer) {
  ctx.save();

  try {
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

    // Wall panels
    r(32,20,576,56,'#d9c8ae');
    r(32,20,576,8,'#6b503d');

    for(let x=32;x<608;x+=48) {
      r(x,28,2,46,'#b4a087');
    }

    r(32,72,576,5,'#73533d');

    // Menu boards
    for(let i=0;i<3;i++) {
      const x=68+i*78;

      r(x,31,72,35,'#76543c');
      r(x+3,34,66,29,'#35483c');

      text(
        ['COFFEE','LATTE','DESSERT'][i],
        x+36,40,7,'#f0e6ce'
      );

      for(let j=0;j<3;j++) {
        r(x+8,47+j*5,30-j*3,1,'#d8d1b8');
        r(x+51,47+j*5,10,1,'#e0c99a');
      }
    }

    // Cafe logo
    r(338,30,246,32,'#654b37');
    r(340,32,242,28,'#795b42');

    text('ATELIER COFFEE',461,43,14,'#f4e8ce');
    text('SPECIALTY COFFEE',461,55,6,'#d6c5a8');

    // Lounge carpet
    r(414,134,180,122,'#756f59');
    r(418,138,172,114,'#b3a78b');
    r(422,142,164,106,'#c2b79c');

    // Entrance
    r(282,316,76,24,'#594a3c');
    r(288,320,64,20,'#91a7a5');
    r(319,320,2,20,'#e0d8ca');

    r(280,304,80,12,'#68594b');
    text('EXIT',320,310,8,'#f2e8d8');

    function drawFurniture(o) {
      const {x,y,width:w,height:h,type}=o;

      r(x+3,y+4,w,h,'#34291e30');

      if(type==='cabinet') {
        r(x,y,w,h,'#725039');

        for(let i=0;i<6;i++) {
          r(x+3+i*39,y+3,36,h-6,'#9d7652');
          r(x+19+i*39,y+10,6,2,'#d8c2a0');
        }

      } else if(type==='counter') {
        r(x,y,w,h,'#684a35');
        r(x+3,y+3,w-6,28,'#bd9c76');
        r(x+3,y+31,w-6,14,'#8b6548');

        for(let i=0;i<w;i+=16) {
          r(x+i,y+33,1,12,'#684b36');
        }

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

    // Warm pendant lights
    for(const x of [138,254,504]) {
      r(x,82,1,20,'#64584a');
      oval(x,103,27,10,'#796449');
      oval(x,106,22,5,'#f1dba6');
    }

  } finally {
    ctx.restore();
  }
}