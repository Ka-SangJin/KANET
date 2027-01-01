import {
    fillExteriorSurface,
    drawDistrictGround,
    drawExteriorBuilding,
    drawExteriorProp,
    getActiveExteriorDoorGeometry
  } from './city-art.mjs';
import { CITY_AVENUES,getCityLighting } from './city-expansion.mjs';
import {
  drawOriginalBuilding,drawCityParkDetails,
  drawWalkwayDetails,drawPixelTreeCrown
} from './scene-polish.mjs';

export const CITY_WIDTH = 1920;
export const CITY_HEIGHT = 1080;

export const CITY_VIEW_WIDTH = 640;
export const CITY_VIEW_HEIGHT = 360;

const ORIGINAL_CITY_BUILDINGS = Object.freeze([
  {id:'cafe',name:'ATELIER COFFEE',kind:'cafe',x:420,y:500,width:218,height:118,color:'#b58b68'},
  {id:'finance',name:'CENTRAL FINANCE',kind:'tower',x:1390,y:440,width:308,height:150,color:'#5a879b'},
  {id:'hotel',name:'THE GRAND',kind:'tower',x:1350,y:80,width:448,height:158,color:'#7c94a5'},
  {id:'plaza',name:'METRO SQUARE',kind:'tower',x:64,y:80,width:282,height:158,color:'#5c8196'},
  {id:'market',name:'URBAN MARKET',kind:'store',x:80,y:470,width:242,height:118,color:'#a4a6a0'},
  {id:'gallery',name:'DESIGN GALLERY',kind:'store',x:760,y:70,width:334,height:150,color:'#9aaeb2'},
  {id:'tower',name:'SKY TOWER',kind:'tower',x:680,y:260,width:504,height:168,color:'#527b97'},
  {id:'home',name:'THE RESIDENCE',kind:'tower',x:72,y:850,width:264,height:164,color:'#8c9ca7'},
  {id:'shops',name:'LIVING AVENUE',kind:'store',x:1360,y:850,width:412,height:172,color:'#a4a79d'},
  {id:'restaurant',name:'KANET BISTRO',kind:'restaurant',x:90,y:308,width:224,height:92,color:'#af8862'}
].map(Object.freeze));


const BUILDING_SIZES=Object.freeze({
  cafe:[184,148],
  finance:[268,210],
  hotel:[344,218],
  plaza:[248,218],
  market:[208,148],
  gallery:[252,174],
  tower:[392,168],
  home:[264,264*222/367],
  shops:[330,172],
  restaurant:[224,92]
});

export const CITY_BUILDINGS=Object.freeze(
  ORIGINAL_CITY_BUILDINGS.map(b=>{
    const [width,height]=BUILDING_SIZES[b.id];

    return Object.freeze({
      ...b,
      x:b.x+(b.width-width)/2,
      y:b.y+b.height-height,
      width,
      height
    });
  })
);

// Pedestrian connections between entrances and sidewalks.
const ENTRANCE_LINKS=Object.freeze({
  cafe:['west','right'],
  finance:['central','right'],
  hotel:['east','left'],
  plaza:['west','left'],
  market:['west','left'],
  gallery:['central','left'],
  tower:['central','left'],
  home:['west','left'],
  shops:['east','left'],
  restaurant:['west','left']
});

export const CITY_WALKWAYS=Object.freeze(CITY_BUILDINGS.map(b=>{
  const [id,side]=ENTRANCE_LINKS[b.id];
  const road=CITY_AVENUES.find(r=>r.id===id);
  const target=side==='left'
    ?road.x-10
    :road.x+road.width+10;

  const center=b.x+b.width/2;
  const x=Math.min(center-12,target);
  const right=Math.max(center+12,target);

  return Object.freeze({
    id:b.id,
    roadId:id,
    side,
    x,
    y:b.y+b.height+8,
    width:right-x,
    height:24
  });
}));

export function getCityWalkways(){
  return CITY_WALKWAYS.map(path=>{
    const building=CITY_BUILDINGS.find(
      b=>b.id===path.id
    );

    const entry=getActiveExteriorDoorGeometry(building);

    if(!entry)return path;

    const x=Math.min(
      path.x,entry.interactionX-12
    );

    const right=Math.max(
      path.x+path.width,
      entry.interactionX+12
    );

    return {
      ...path,
      x,
      width:right-x
    };
  });
}

export const CITY_TREES = Object.freeze([
  [40,285],[320,300],[560,260],
  [1206,346],[1888,280],
  [40,650],[320,650],[1888,650],
  [580,860],[665,978],[830,1020],
  [1040,1020],[1210,978],
  [1888,950],[40,1040]
].map(([x,y],i)=>Object.freeze({
  id:'city-tree-'+i,
  x,y,width:22,height:16
})));

export const CITY_OBSTACLES = Object.freeze([
  ...CITY_BUILDINGS,
  ...CITY_TREES
]);

export function getCityCamera(player) {
  const x = Number.isFinite(player?.x) ? player.x : 0;
  const y = Number.isFinite(player?.y) ? player.y : 0;

  return {
    x: Math.round(Math.max(
      0,
      Math.min(
        CITY_WIDTH-CITY_VIEW_WIDTH,
        x+16-CITY_VIEW_WIDTH/2
      )
    )),

    y: Math.round(Math.max(
      0,
      Math.min(
        CITY_HEIGHT-CITY_VIEW_HEIGHT,
        y+24-CITY_VIEW_HEIGHT/2
      )
    ))
  };
}

function rect(ctx,x,y,w,h,color) {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function visible(o,c,padding=50) {
  return o.x+o.width+padding>=c.x &&
    o.x-padding<=c.x+CITY_VIEW_WIDTH &&
    o.y+o.height+padding>=c.y &&
    o.y-padding<=c.y+CITY_VIEW_HEIGHT;
}

export function drawCityGround(ctx,camera) {
  rect(ctx,0,0,CITY_WIDTH,CITY_HEIGHT,'#a7b1b6');

  const startX=Math.max(
    0,Math.floor(camera.x/32)*32
  );

  const startY=Math.max(
    0,Math.floor(camera.y/32)*32
  );

  for(
    let y=startY;
    y<Math.min(CITY_HEIGHT,camera.y+392);
    y+=32
  ) {
    for(
      let x=startX;
      x<Math.min(CITY_WIDTH,camera.x+672);
      x+=32
    ) {
      if(fillExteriorSurface(ctx,'pavement',x,y,32,32)) continue;
      rect(
        ctx,x+1,y+1,31,31,
        (x/32+y/32)%2
          ? '#c5cdd0'
          : '#bdc7cb'
      );

      rect(
        ctx,x+1,y+1,30,0.7,
        '#e1e7e9'
      );
    }
  }

  drawDistrictGround(ctx,camera);

  // South city park
  rect(ctx,650,850,588,200,'#7f9f79');
  rect(ctx,660,860,568,180,'#96ad85');
  fillExteriorSurface(ctx,'grass',660,860,568,180,camera);

  rect(ctx,650,932,588,36,'#d0d3ca');
  rect(ctx,938,850,44,200,'#d0d3ca');

  rect(ctx,650,846,588,4,'#e3e7dd');
  rect(ctx,650,1050,588,4,'#e3e7dd');

  rect(ctx,940,936,40,28,'#becbd1');
  rect(ctx,944,940,32,20,'#87b4c2');
  rect(ctx,950,944,20,2,'#c9eced');

  drawCityParkDetails(ctx,camera);

  for(const b of CITY_BUILDINGS) {
    if(!visible(b,camera,90)) continue;

    rect(
      ctx,b.x-12,b.y+b.height,
      b.width+24,27,'#e2e5df'
    );

    const entrance=getActiveExteriorDoorGeometry(b);

    const entranceX=
      entrance?.interactionX??b.x+b.width/2;

    rect(
      ctx,entranceX-24,
      b.y+b.height,48,39,'#c1c9c8'
    );
  }

  for(const path of getCityWalkways()){
    if(!visible(path,camera,90)) continue;

    rect(ctx,path.x,path.y,path.width,path.height,'#aebbc0');

    rect(
      ctx,path.x,path.y+2,
      path.width,path.height-4,'#d7dfe0'
    );

    for(let x=path.x;x<path.x+path.width;x+=16){
      rect(ctx,x,path.y+2,1,path.height-4,'#b6c4c8');
    }

    drawWalkwayDetails(ctx,path);
  }
}

export function drawBuilding(ctx,b,hour=12) {
  if(drawExteriorBuilding(ctx,b,hour))return;
  if(drawOriginalBuilding(ctx,b,hour))return;
  ctx.save();

  try {
    const {x,y,width:w,height:h,name,id,color}=b;

    const r=(a,c,d,e,f)=>
      rect(ctx,x+a,y+c,d,e,f);

    function text(value,a,c,size,fill) {
      ctx.font=`bold ${size}px sans-serif`;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle=fill;
      ctx.fillText(value,x+a,y+c);
    }

    function glass(a,c,ww,hh,tint='#729bad') {
      r(a,c,ww,hh,'#263b47');
      const lit=
        getCityLighting(hour).lamp>.35&&
        hh<40&&Math.round(a+c)%3!==0;

      r(a+2,c+2,ww-4,hh-4,lit?'#ffe39a':tint);
      r(a+3,c+3,ww-6,3,'#d9edf080');

      for(let i=0;i<Math.min(ww-6,hh-6);i++) {
        r(a+4+i,c+6+i,2,1,'#e2f2f025');
      }

      r(a+ww/2,c+2,1.5,hh-4,'#b6c7cd');
    }

    function shell(wall,trim) {
      r(7,9,w,h,'#26354035');
      r(0,0,w,h,'#293740');
      r(2,2,w-4,h-4,wall);
      r(0,0,w,9,trim);
      r(4,2,w-8,2,'#ffffff65');
      r(0,h-3,w,3,'#38454b');
    }

    function sign(label,a,c,ww,hh,bg,fg,size=10) {
      r(a,c,ww,hh,'#26343c');
      r(a+1,c+1,ww-2,hh-2,bg);
      r(a+2,c+2,ww-4,1,'#ffffff55');
      text(label,a+ww/2,c+hh/2,size,fg);
    }

    function door(a,c,ww,hh) {
      glass(a,c,ww,hh,'#91b2be');
      r(a+ww/2-1,c+2,2,hh-4,'#d3dce0');
      r(a+ww/2-5,c+hh/2,2,6,'#e5e5df');
      r(a+ww/2+3,c+hh/2,2,6,'#e5e5df');
      r(a-3,c+hh,ww+6,3,'#9da9ac');
    }

    function cup(a,c,scale=1) {
      r(a,c,12*scale,9*scale,'#f2e8d6');
      r(a+2*scale,c+9*scale,8*scale,2*scale,'#e2d3bb');
      r(a+12*scale,c+2*scale,4*scale,5*scale,'#f2e8d6');
      r(a+12*scale,c+3*scale,2*scale,3*scale,'#684a36');
      r(a-2*scale,c+12*scale,16*scale,2*scale,'#e8d8c1');
    }

    function windows(top,bottom,spacing=24) {
      for(let gy=top;gy<bottom-12;gy+=23) {
        for(let gx=10;gx<w-22;gx+=spacing) {
          glass(
            gx,gy,spacing-4,19,
            ['#60869d','#7299ae','#496f87'][
              (gx+gy)%3
            ]
          );
        }

        r(5,gy+20,w-10,2,'#a8bac3');
      }
    }


    if(id==='restaurant'){
      shell('#c2a17d','#715844');

      r(0,0,w,24,'#795748');

      for(let i=3;i<w-3;i+=14){
        r(i,3,11,17,'#946d54');
        r(i,3,11,2,'#b68d73');
      }

      sign('KANET BISTRO',w/2-70,26,140,18,
        '#526e56','#fff7e3',12);

      glass(14,52,56,h-57,'#8cb8c0');
      glass(w-70,52,56,h-57,'#8cb8c0');

      for(let i=0;i<w;i+=14){
        r(i,46,14,6,i%28===0?'#a96553':'#e8d1ac');
      }

      door(w/2-20,h-36,40,36);
      return;
    }

    // CAFE
    if(id==='cafe') {
      shell('#ad8965','#664b37');

      for(let gx=5;gx<w-5;gx+=8) {
        r(gx,12,1,h-16,'#795b42');
        r(gx+1,12,1,h-16,'#c3a180');
      }

      sign(
        'ATELIER COFFEE',
        34,14,w-48,25,
        '#634733','#f7ebd4',12
      );

      cup(12,20,1.2);

      // Fabric awning
      r(3,44,w-6,19,'#d8c9aa');

      for(let gx=4;gx<w-5;gx+=20) {
        r(gx,44,10,19,'#48634e');
        r(gx,60,10,5,'#354d3d');
      }

      r(3,44,w-6,2,'#f1e6d1');

      // Warm shop windows
      for(const gx of [10,w-66]) {
        glass(gx,68,56,h-74,'#c3a47c');

        r(gx+4,74,48,3,'#fff0c2');
        r(gx+7,h-22,42,5,'#76523a');
        r(gx+12,h-17,3,9,'#574333');
        r(gx+43,h-17,3,9,'#574333');

        cup(gx+17,h-33,0.7);
      }

      door(w/2-21,66,42,h-69);

      // Recessed terrace inside the building footprint
      for(const gx of [19,w-49]) {
        r(gx,h-14,30,12,'#73523c');
        r(gx+2,h-13,26,8,'#bd9870');
        r(gx+13,h-5,4,3,'#493d31');
      }

      text('COFFEE',w/2,54,7,'#f8edda');
      return;
    }

    // FINANCE / BANK
    if(id==='finance') {
      shell('#c4c7c3','#858f94');
      windows(16,h-65,30);

      r(5,h-62,w-10,57,'#d8dad4');

      for(const gx of [12,64,w-78,w-26]) {
        r(gx,h-61,14,55,'#8c9699');
        r(gx+2,h-60,10,52,'#e1e3dd');
        r(gx+3,h-59,2,50,'#f6f6ee');
        r(gx-3,h-63,20,5,'#a7afae');
      }

      sign(name,w/2-80,h-77,160,18,
        '#304b61','#edf1f3');

      door(w/2-30,h-52,60,49);

      // ATM
      r(w-60,h-38,22,34,'#354e60');
      r(w-57,h-34,16,11,'#7ab7c9');
      r(w-56,h-20,14,4,'#bcc9ce');
      text('ATM',w-49,h-9,7,'#ffffff');
      return;
    }

    // HOTEL
    if(id==='hotel') {
      shell('#c4b59b','#82735e');
      windows(16,h-64,28);

      for(let gx=8;gx<w-8;gx+=84) {
        r(gx,10,5,h-14,'#e0d4bd');
      }

      r(6,h-59,w-12,54,'#635b51');

      for(const gx of [24,84,w-138,w-78]) {
        glass(gx,h-49,50,42,'#c4b18b');
      }

      sign(name,w/2-92,h-76,184,21,
        '#413b32','#e9d29a',14);

      text('*****',w/2,h-48,12,'#e6c985');

      door(w/2-38,h-39,76,36);

      // Entrance canopy
      r(w/2-64,h-44,128,9,'#403e3b');
      r(w/2-62,h-43,124,4,'#c1a878');

      for(let gx=w/2-54;gx<w/2+60;gx+=18) {
        r(gx,h-36,5,2,'#fff1c2');
      }

      return;
    }

    // CONVENIENCE STORE
    if(id==='market') {
      shell('#e2e3db','#aeb9b6');

      r(4,15,w-8,5,'#409d71');
      r(4,20,w-8,22,'#f0f1e9');
      r(4,42,w-8,5,'#e2a748');

      text('URBAN MARKET',w/2,31,15,'#356e55');
      text('24',18,31,14,'#dc8a42');

      for(const gx of [8,w-82]) {
        glass(gx,53,74,h-59,'#d4e2df');

        for(let gy=62;gy<h-9;gy+=12) {
          r(gx+4,gy+8,66,2,'#7d898b');

          for(let i=0;i<10;i++) {
            r(
              gx+5+i*6,gy,4,8,
              ['#e6a454','#80aa7b','#d6c5a3',
               '#91b8d1','#d47d70'][i%5]
            );
          }
        }
      }

      door(w/2-23,52,46,h-55);
      return;
    }

    // ELECTRONICS / DESIGN SHOWROOM
    if(id==='gallery') {
      shell('#b4bfc4','#465967');

      sign(name,w/2-100,13,200,23,
        '#243b4d','#dbe9ef',13);

      windows(42,h-61,30);

      for(const gx of [12,w-112]) {
        glass(gx,h-57,100,50,'#a9c1cd');

        for(let i=0;i<3;i++) {
          const px=gx+9+i*29;

          r(px,h-47,24,17,'#253744');
          r(px+2,h-45,20,13,'#4b87ad');
          r(px+10,h-30,4,5,'#4c5c65');
          r(px+5,h-25,14,2,'#d5dce0');
        }

        r(gx+4,h-20,92,4,'#e2e7e8');
      }

      door(w/2-28,h-54,56,51);
      return;
    }

    // RESIDENTIAL APARTMENT
    if(id==='home') {
      shell('#c7c3b7','#8c989e');

      for(let gy=18;gy<h-47;gy+=30) {
        for(let gx=14;gx<w-42;gx+=52) {
          glass(gx,gy,36,20,'#7896a5');

          // Balcony
          r(gx-3,gy+18,42,8,'#a5adb0');
          r(gx-3,gy+17,42,2,'#d8dfdf');

          for(let i=0;i<42;i+=7) {
            r(gx-3+i,gy+18,1,7,'#657983');
          }

          if((gx+gy)%4===0) {
            r(gx+3,gy+14,8,5,'#5f885b');
          }
        }
      }

      r(4,h-43,w-8,39,'#8c9698');

      sign(name,w/2-80,h-52,160,16,
        '#53636b','#f0f0e8');

      door(w/2-28,h-35,56,32);
      text('101',32,h-22,18,'#e7e8e1');
      return;
    }

    // FURNITURE SHOWROOM
    if(id==='shops') {
      shell('#d1c6b3','#75695b');

      sign(name,w/2-110,13,220,23,
        '#63584a','#f3ead9',13);

      for(const gx of [12,w-148]) {
        glass(gx,48,136,h-54,'#c8bca5');

        // Sofa
        r(gx+12,h-55,108,26,'#78634e');
        r(gx+18,h-51,96,19,'#b7a18b');
        r(gx+12,h-36,108,15,'#9c856f');
        r(gx+12,h-46,10,25,'#8e7660');
        r(gx+110,h-46,10,25,'#8e7660');

        for(let i=0;i<3;i++) {
          r(gx+24+i*29,h-35,26,10,'#c4b19b');
        }

        r(gx+18,h-21,5,6,'#554a40');
        r(gx+109,h-21,5,6,'#554a40');

        // Pendant lamp
        r(gx+68,51,1,21,'#5d574e');
        r(gx+55,72,27,8,'#e8d7a9');
        r(gx+58,79,21,2,'#fff1ce');
      }

      door(w/2-30,h-53,60,50);
      return;
    }

    // OFFICE TOWERS
    shell(color,'#91a5b0');

    const spacing=id==='tower'?20:28;

    windows(16,h-44,spacing);

    for(let gx=8;gx<w-8;gx+=spacing*3) {
      r(gx,10,3,h-53,'#a4b6c0');
    }

    r(4,h-41,w-8,37,'#354b58');

    for(let gx=10;gx<w-32;gx+=36) {
      glass(gx,h-34,30,28,'#759bab');
    }

    sign(name,w/2-85,h-54,170,17,
      '#203a4c','#e6eff3',11);

    door(w/2-28,h-34,56,31);

  } finally {
    ctx.restore();
  }
}

function drawTree(ctx,t) {
  if(drawExteriorProp(ctx,t,'tree'))return;
  const {x,y,width:w,height:h}=t;

  rect(ctx,x,y+3,w,h,'#596b5c45');

  rect(
    ctx,x+1,y+5,w-2,h-5,
    '#929183'
  );

  rect(ctx,x+8,y-17,6,29,'#715f4d');

  for(
    const [dx,dy,ww,hh,color] of [
      [-9,-15,40,18,'#315d49'],
      [-6,-22,35,24,'#467855'],
      [0,-29,25,26,'#639267'],
      [3,-25,17,10,'#83aa75']
    ]
  ) {
    rect(
      ctx,x+dx,y+dy,ww,hh,color
    );
  }

  drawPixelTreeCrown(ctx,x,y);
}

export function getCityLayers(ctx,camera,hour=12) {
  return [
    ...CITY_BUILDINGS
      .filter(b=>visible(b,camera))
      .map(b=>({
        depth:b.y+b.height,
        draw:()=>drawBuilding(ctx,b,hour)
      })),

    ...CITY_TREES
      .filter(t=>visible(t,camera))
      .map(t=>({
        depth:t.y+t.height,
        draw:()=>drawTree(ctx,t)
      }))
  ];
}