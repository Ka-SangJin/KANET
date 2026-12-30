import {
  findNearbySeat,getSeatedPose,createSeatSession
} from './seat-system.mjs';
import {CITY_BUILDINGS} from './city-world.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {applyTransaction} from './economy-system.mjs';

const freeze=items=>Object.freeze(items.map(Object.freeze));

export const RESTAURANT_MENU=freeze([
  {id:'bibimbap',name:'비빔밥',price:6500,energy:30,fatigue:-12},
  {id:'soup',name:'국밥',price:7500,energy:38,fatigue:-18},
  {id:'cutlet',name:'돈가스',price:9000,energy:45,fatigue:-15},
  {id:'pasta',name:'크림 파스타',price:11000,energy:45,fatigue:-22},
  {id:'rice',name:'제육덮밥',price:8000,energy:40,fatigue:-15},
  {id:'salad',name:'샐러드',price:5500,energy:22,fatigue:-10}
]);

export const RESTAURANT_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

const building=CITY_BUILDINGS.find(b=>b.id==='restaurant');

export const RESTAURANT_OUTSIDE_DOOR=Object.freeze({
  id:'outside-restaurant',
  mapId:'outside',
  destination:'restaurant',
  x:building.x+building.width/2-24,
  y:building.y+building.height-32,
  width:48,height:32,
  interactionX:building.x+building.width/2,
  interactionY:building.y+building.height,
  range:42
});

export const RESTAURANT_DOORS=freeze([
  {
    id:'restaurant-outside',
    mapId:'restaurant',
    destination:'outside',
    x:288,y:320,width:64,height:20,
    interactionX:320,
    interactionY:326,
    range:42
  }
]);

export function getRestaurantReturnSpawn(blocked=()=>false){
  for(const dy of [20,16,24,28,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(building.x+building.width/2-16+dx);
      const y=Math.round(building.y+building.height+dy-44);

      if(!blocked(x,y))return {x,y,direction:'down'};
    }
  }
  return null;
}

export const RESTAURANT_FIXTURES=freeze([
  {id:'prep',type:'cabinet',x:48,y:58,width:192,height:28},
  {id:'fridge',type:'fridge',x:48,y:90,width:32,height:38},
  {id:'stove',type:'stove',x:248,y:58,width:40,height:34},

  {id:'order',type:'counter',x:92,y:132,width:190,height:32},

  {id:'table1',type:'table',x:404,y:116,width:100,height:36},
  {id:'chair1',type:'chair',x:416,y:89,width:24,height:18},
  {id:'chair2',type:'chair',x:468,y:89,width:24,height:18},
  {id:'chair3',type:'chair',x:416,y:169,width:24,height:18},
  {id:'chair4',type:'chair',x:468,y:169,width:24,height:18},

  {id:'table2',type:'table',x:404,y:240,width:100,height:36},
  {id:'chair5',type:'chair',x:416,y:213,width:24,height:18},
  {id:'chair6',type:'chair',x:468,y:213,width:24,height:18},
  {id:'chair7',type:'chair',x:416,y:293,width:24,height:18},
  {id:'chair8',type:'chair',x:468,y:293,width:24,height:18},

  {id:'table3',type:'table',x:108,y:250,width:100,height:36},
  {id:'chair9',type:'chair',x:120,y:223,width:24,height:18},
  {id:'chair10',type:'chair',x:172,y:223,width:24,height:18},
  {id:'chair11',type:'chair',x:120,y:303,width:24,height:18},
  {id:'chair12',type:'chair',x:172,y:303,width:24,height:18},

  {id:'plant1',type:'plant',x:564,y:62,width:24,height:24},
  {id:'plant2',type:'plant',x:564,y:298,width:24,height:24},
  {id:'plant3',type:'plant',x:48,y:298,width:24,height:24}
]);

export const RESTAURANT_STAFF=Object.freeze({
  name:'김민준',
  x:170,y:84,
  avatar:1
});

export function checkRestaurantCollision(x,y){
  if(
    !Number.isFinite(x)||!Number.isFinite(y)||
    x<32||x+32>608||
    y<44||y+48>340
  )return true;

  const staff={
    x:RESTAURANT_STAFF.x+8,
    y:RESTAURANT_STAFF.y+40,
    width:16,height:8
  };

  return [...RESTAURANT_FIXTURES,staff].some(o=>
    x+8<o.x+o.width&&
    x+24>o.x&&
    y+40<o.y+o.height&&
    y+48>o.y
  );
}

export function getRestaurantStation(player){
  if(checkRestaurantCollision(player?.x,player?.y))
    return null;

  const x=player.x+16;
  const y=player.y+44;

  const counter=RESTAURANT_FIXTURES.find(o=>o.id==='order');

  if(
    x>=counter.x&&x<=counter.x+counter.width&&
    y>=counter.y+counter.height&&
    y<=counter.y+counter.height+28
  ){
    return 'restaurant';
  }

  return null;
}

export function isRestaurantOpen(hour,minute=0){
  return Number.isInteger(hour)&&
    Number.isInteger(minute)&&
    minute>=0&&minute<60&&
    hour>=7&&hour<22;
}

export function purchaseRestaurantMeal({
  id,mapId,player,time,career,
  conditionStore,economyStore,save
}){
  const fail=reason=>({success:false,reason});

  const item=RESTAURANT_MENU.find(i=>i.id===id);

  if(!item)return fail('unknown-item');

  if(
    mapId!=='restaurant'||
    getRestaurantStation(player)!=='restaurant'
  )return fail('wrong-location');

  if(
    !Number.isSafeInteger(time?.day)||time.day<1||
    !Number.isInteger(time.hour)||
    time.hour<0||time.hour>23||
    !Number.isInteger(time.minute??0)||
    (time.minute??0)<0||(time.minute??0)>59||
    !Number.isSafeInteger(career?.money)||
    career.money<0||
    typeof save!=='function'
  )return fail('invalid-state');

  if(!isRestaurantOpen(time.hour,time.minute??0))
    return fail('closed');

  const condition=conditionStore.serialize();
  const economy=economyStore.serialize();
  const money=career.money;

  if(condition.energy>=100&&condition.fatigue<=0)
    return fail('fully-restored');

  if(money<item.price)
    return fail('insufficient-money');

  try{
    if(!conditionStore.restore({
      ...condition,
      energy:Math.min(100,condition.energy+item.energy),
      fatigue:Math.max(0,condition.fatigue+item.fatigue)
    }))throw Error('Condition restore failed');

    const result=applyTransaction({
      career,economyStore,
      type:'expense',
      category:'cafeteria',
      amount:item.price,
      day:time.day,
      description:'KANET BISTRO - '+item.name,
      save:()=>true
    });

    if(!result.success||save()!==true)
      throw Error('Transaction failed');

    const next=conditionStore.getState();

    return {
      success:true,
      item:{...item},
      balance:career.money,
      energyRecovered:next.energy-condition.energy,
      fatigueReduced:condition.fatigue-next.fatigue
    };

  }catch{
    career.money=money;
    conditionStore.restore(condition);
    economyStore.restore(economy);

    let rollbackSaved=false;
    try{rollbackSaved=save()===true;}catch{}

    return {
      success:false,
      reason:'save-failed',
      rollbackSaved
    };
  }
}

// Existing licensed local art.
// Public deployment retains original fallback graphics.

const images=new Map();

const ART={
  cabinet:['shops','cafe-cabinet',2,6,29,14],
  table:['shops','cafe-table',1,0,30,26],
  chair:['shops','cafe-chair',2,1,12,22],
  plant:['shops','cafe-plant',7,9,18,31],
  counter:['shops','cafe-cabinet',2,6,29,14],
  appliance:['shops','cafe-appliance',0,11,21,18],
  register:['shops','market-register'],
  fridge:['home','fridge'],
  stove:['home','stove']
};

function getImage(folder,name){
  if(
    typeof Image==='undefined'||
    typeof location==='undefined'||
    !['localhost','127.0.0.1'].includes(location.hostname)
  )return null;

  const key=folder+'/'+name;

  if(!images.has(key)){
    const img=new Image();
    img.src='./private-art/limezu/'+key+'.png';
    images.set(key,img);
  }

  const img=images.get(key);

  return img.complete&&img.naturalWidth>0?img:null;
}

function sprite(ctx,type,x,y,w,h){
  const a=ART[type];
  if(!a)return false;

  const img=getImage(a[0],a[1]);
  if(!img)return false;

  const source=a.length===6
    ?a.slice(2)
    :[0,0,img.naturalWidth,img.naturalHeight];

  ctx.drawImage(img,...source,x,y,w,h);
  return true;
}

function rect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,value,x,y,size=10,color='#fff5df'){
  ctx.font='bold '+size+'px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.fillText(value,x,y);
}

function floor(ctx,x,y,w,h,kitchen=false){
  for(let yy=y;yy<y+h;yy+=16){
    for(let xx=x;xx<x+w;xx+=16){
      const c=((xx-x+yy-y)/16)%2;
      rect(ctx,xx,yy,
        Math.min(16,x+w-xx),
        Math.min(16,y+h-yy),
        kitchen
          ?c?'#bdc6c1':'#d1d9d3'
          :c?'#ba9368':'#c49e72'
      );

      rect(ctx,xx,yy,Math.min(16,x+w-xx),1,
        '#ffffff20');
    }
  }
}

function plate(ctx,x,y){
  rect(ctx,x,y,16,12,'#dedbd3');
  rect(ctx,x+2,y+2,12,8,'#fff8e9');
  rect(ctx,x+5,y+3,6,6,'#f2ebdd');
  rect(ctx,x+18,y,2,11,'#c3c9ca');
}


export function getRestaurantChairRenderPlan(o){
  const seat=RESTAURANT_SEATS.find(s=>s.id===o.id);

  if(!seat)return null;

  return {
    facing:seat.direction,
    baseDepth:o.y+o.height,
    backDepth:o.y+o.height+0.3
  };
}

function drawRearChairBase(ctx,o){
  const {x,y,width:w,height:h}=o;

  const img=getImage('shops','cafe-chair');

  if(img){
    // Seat surface is closer to the table.
    ctx.drawImage(
      img,2,13,12,6,
      x,y-11,w,13
    );

    // Lower chair supports.
    ctx.drawImage(
      img,2,18,12,5,
      x,y+h-8,w,8
    );

    return;
  }

  rect(ctx,x,y-11,w,15,'#514755');
  rect(ctx,x+2,y-9,w-4,11,'#b5987e');
  rect(ctx,x+2,y+7,4,h-7,'#7d6559');
  rect(ctx,x+w-6,y+7,4,h-7,'#7d6559');
}

function drawRearChairBack(ctx,o){
  const {x,y,width:w,height:h}=o;

  const img=getImage('shops','cafe-chair');

  if(img){
    // Backrest is rendered in front of the seated body.
    ctx.drawImage(
      img,2,1,12,12,
      x,y+1,w,h-1
    );

    return;
  }

  rect(ctx,x,y+1,w,h-1,'#514755');
  rect(ctx,x+2,y+3,w-4,4,'#aa907b');

  for(let i=4;i<w-3;i+=6){
    rect(ctx,x+i,y+6,3,h-9,'#b39a84');
  }

  rect(ctx,x+2,y+h-4,w-4,3,'#80695a');
}

function drawFixture(ctx,o){
  const {x,y,width:w,height:h,type}=o;

  rect(ctx,x+2,y+h-3,w,5,'#33291e40');

  if(type==='counter'||type==='cabinet'){
    const count=Math.ceil(w/38);

    if(getImage('shops','cafe-cabinet')){
      for(let i=0;i<count;i++){
        const l=Math.round(w*i/count);
        const r=Math.round(w*(i+1)/count);

        sprite(ctx,type,x+l,y-12,r-l,h+12);
      }
    }else{
      rect(ctx,x,y,w,h,'#61483a');
      rect(ctx,x+2,y+2,w-4,10,'#e2c9a1');
      rect(ctx,x+2,y+12,w-4,h-14,'#a87d4e');

      for(let i=20;i<w-8;i+=28){
        rect(ctx,x+i,y+18,10,2,'#e4c89c');
      }
    }

    if(type==='counter'){
      if(!sprite(ctx,'register',x+w-36,y-18,28,24)){
        rect(ctx,x+w-36,y-15,28,24,'#344651');
        rect(ctx,x+w-32,y-12,20,12,'#9fc4c6');
      }

      rect(ctx,x+12,y-2,26,12,'#e6dfd0');
      rect(ctx,x+15,y+1,20,2,'#9c8977');
      rect(ctx,x+15,y+5,14,2,'#9c8977');

      label(ctx,'ORDER',x+w/2,y+h-9,8);
    }

    return;
  }

  if(type==='table'){
    if(!sprite(ctx,'table',x,y-18,w,h+18)){
      rect(ctx,x,y,w,h,'#604a39');
      rect(ctx,x+3,y+2,w-6,h-12,'#d5ad7c');
      rect(ctx,x+8,y+h-12,6,12,'#76583c');
      rect(ctx,x+w-14,y+h-12,6,12,'#76583c');
    }

    plate(ctx,x+12,y-2);
    plate(ctx,x+w-38,y-2);
    rect(ctx,x+w/2-4,y+3,8,10,'#547955');
    rect(ctx,x+w/2-3,y,6,4,'#94b57b');
    return;
  }

  if(type==='chair'){
    const plan=getRestaurantChairRenderPlan(o);

    if(plan?.facing==='up'){
      drawRearChairBase(ctx,o);
      return;
    }

    if(!sprite(ctx,type,x,y-19,w,h+19)){
      rect(ctx,x,y-12,w,h+12,'#594f49');
      rect(ctx,x+3,y-9,w-6,16,'#a66f52');
      rect(ctx,x+3,y+8,w-6,h-10,'#c08d69');
    }
    return;
  }

  if(type==='plant'){
    if(!sprite(ctx,type,x-4,y-24,w+8,h+24)){
      rect(ctx,x+4,y+12,w-8,h-12,'#946c53');
      rect(ctx,x,y-14,w,28,'#537957');
      rect(ctx,x+4,y-18,w-8,20,'#7aa773');
    }
    return;
  }

  if(!sprite(ctx,type,x,y-12,w,h+12)){
    rect(ctx,x,y-8,w,h+8,'#414e58');
    rect(ctx,x+3,y-5,w-6,h+1,'#b6c5c9');
    rect(ctx,x+w-8,y+6,3,12,'#526875');
  }
}

export const RESTAURANT_SEATS=Object.freeze(
  RESTAURANT_FIXTURES
    .filter(o=>o.type==='chair')
    .map(o=>{
      const n=Number(o.id.replace('chair',''));

      const tableId=n<=4?'table1':
        n<=8?'table2':'table3';

      const table=RESTAURANT_FIXTURES.find(
        t=>t.id===tableId
      );

      return Object.freeze({
        ...o,tableId,
        direction:o.y<table.y?'down':'up'
      });
    })
);

export function getRestaurantGuestCount(time){
  if(!isRestaurantOpen(time?.hour,time?.minute??0))
    return 0;

  const h=time.hour;

  if(h<10)return 2;
  if(h<11)return 1;
  if(h<14)return 6;
  if(h<17)return 2;
  if(h<20)return 5;
  return 2;
}

export function getRestaurantGuests(time,reserved=null){
  const count=getRestaurantGuestCount(time);

  const order=[
    'chair1','chair8','chair10',
    'chair4','chair5','chair11',
    'chair2','chair7','chair9',
    'chair3','chair6','chair12'
  ];

  return order
    .slice(0,count)
    .filter(id=>id!==reserved)
    .map((id,i)=>({
      id:'diner-'+id,
      seat:RESTAURANT_SEATS.find(s=>s.id===id),
      avatar:(i%5)+1,
      meal:RESTAURANT_MENU[i%RESTAURANT_MENU.length].id
    }));
}

export function getRestaurantStaffDirection(time,player,now=0){
  if(getRestaurantStation(player)==='restaurant')
    return 'down';

  if(!isRestaurantOpen(time?.hour,time?.minute??0))
    return 'down';

  return ['down','left','up','right'][
    Math.floor(Math.max(0,now)/4000)%4
  ];
}

export function createRestaurantSession(){
  const seating=createSeatSession();

  let pending=null;
  let animation=null;

  function sync(mapId,player){
    if(mapId!=='restaurant'){
      seating.reset();
      pending=null;
      animation=null;
      return null;
    }

    const seat=seating.sync(mapId,player);

    if(!seat)animation=null;

    return seat;
  }

  function station(mapId,player,time){
    if(mapId!=='restaurant'){
      sync(mapId,player);
      return null;
    }

    if(sync(mapId,player))
      return 'restaurant-seat';

    const occupied=getRestaurantGuests(time)
      .map(g=>g.seat.id);

    return findNearbySeat({
      seats:RESTAURANT_SEATS,
      player,occupied,
      blocked:checkRestaurantCollision
    })?'restaurant-seat':null;
  }

  function sit(mapId,player,time,now=0){
    if(mapId!=='restaurant')
      return {success:false,reason:'wrong-location'};

    const result=seating.sit({
      mapId,player,
      seats:RESTAURANT_SEATS,
      occupied:getRestaurantGuests(time)
        .map(g=>g.seat.id),
      blocked:checkRestaurantCollision
    });

    if(result.success&&pending){
      animation={
        id:pending,
        started:now
      };

      pending=null;
    }

    return result;
  }

  function stand(){
    animation=null;
    return seating.stand();
  }

  function recordMeal(id){
    if(!RESTAURANT_MENU.some(m=>m.id===id))
      return false;

    pending=id;
    return true;
  }

  function view(mapId,player,time,now=0,avatar=null){
    const seat=sync(mapId,player);

    const elapsed=animation&&seat
      ?Math.max(0,now-animation.started)
      :0;

    const meal=animation&&seat?{
      id:animation.id,
      progress:Math.min(1,elapsed/5000),
      finished:elapsed>=5000
    }:null;

    return {
      seated:Boolean(seat),
      seat,
      pending,
      meal,
      avatar,
      guests:mapId==='restaurant'
        ?getRestaurantGuests(time,seat?.id)
        :[],
      staffDirection:getRestaurantStaffDirection(
        time,player,now
      ),
      now
    };
  }

  return Object.freeze({
    sync,station,sit,stand,recordMeal,view
  });
}

function drawMeal(ctx,id,x,y,progress=0){
  const color={
    bibimbap:'#b89b57',
    soup:'#90603c',
    cutlet:'#bf823d',
    pasta:'#ddd0a0',
    rice:'#bc6850',
    salad:'#74985a'
  }[id]||'#c4a16e';

  rect(ctx,x,y,16,12,'#c4c8bf');
  rect(ctx,x+2,y+1,12,10,'#fff4db');

  if(progress<1){
    const size=Math.max(2,10-Math.floor(progress*8));

    rect(ctx,x+3,y+3,size,6,color);
    rect(ctx,x+4,y+3,Math.max(1,size-3),2,'#e1c38c');

    if(progress<0.65)
      rect(ctx,x+size,y+5,2,3,'#5d8c59');
  }

  rect(ctx,x+18,y,2,11,'#c0c7cb');
}

function drawSeatedCharacter(ctx,seat,avatar,meal,now){
  const p=getSeatedPose(seat);
  const feet=p.y+48;

  const eating=meal&&!meal.finished;

  const bob=eating
    ?Math.floor(now/260)%2
    :0;

  ctx.save();

  try{
    ctx.translate(0,feet+bob);
    ctx.scale(1,0.79);
    ctx.translate(0,-feet);

    drawCharacter(
      ctx,p.x,p.y,avatar,2,p.direction,0
    );
  }finally{
    ctx.restore();
  }

  if(eating&&p.direction==='down'){
    rect(ctx,p.x+20,p.y+29+bob,4,3,'#d9b68d');
    rect(ctx,p.x+22,p.y+26+bob,2,5,'#ccd2d2');
  }
}

function drawTableMeals(ctx,table,view){
  const diners=[...view.guests];

  if(view.seat&&view.meal){
    diners.push({
      seat:view.seat,
      meal:view.meal.id,
      progress:view.meal.progress
    });
  }

  for(const diner of diners){
    if(diner.seat.tableId!==table.id)continue;

    drawMeal(
      ctx,diner.meal,
      diner.seat.x+diner.seat.width/2-8,
      table.y+(diner.seat.direction==='down'?-3:11),
      diner.progress??0.25
    );
  }
}

export function drawRestaurant(ctx,player,drawPlayer,view={}){
  view={guests:[],now:0,...view};

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    rect(ctx,0,0,640,360,'#24323b');
    rect(ctx,32,20,576,320,'#bca17f');

    floor(ctx,36,56,568,274);
    floor(ctx,36,56,258,108,true);

    // Floor finish and separate kitchen workspace.
    rect(ctx,36,164,258,3,'#8e7960');
    rect(ctx,294,56,3,108,'#8e7960');

    // Rear wall with raised trim.
    rect(ctx,32,20,576,36,'#e6dec9');
    rect(ctx,32,20,576,5,'#faf3df');
    rect(ctx,32,50,576,6,'#9e8064');

    // Kitchen menu board.
    rect(ctx,48,27,232,20,'#354b42');
    label(ctx,'KITCHEN / ORDER',164,37);

    // Main sign.
    rect(ctx,370,27,190,20,'#596f59');
    label(ctx,'KANET BISTRO',465,37,11);

    // Side wall paneling.
    rect(ctx,32,56,4,274,'#8d735b');
    rect(ctx,604,56,4,274,'#8d735b');

    // Dining carpets under furniture groups.
    for(const area of [
      [384,74,140,120],
      [384,198,140,120],
      [88,208,140,120]
    ]){
      const [x,y,w,h]=area;
      rect(ctx,x,y,w,h,'#6f846c');
      rect(ctx,x+4,y+4,w-8,h-8,'#9ba58a');
      rect(ctx,x+8,y+8,w-16,h-16,'#b9b29a');
    }

    // Entry runner.
    rect(ctx,288,296,64,34,'#726f60');
    rect(ctx,292,300,56,26,'#9b9884');

    // Side windows and their frames.
    for(const x of [310,566]){
      rect(ctx,x,27,32,19,'#725c4a');
      rect(ctx,x+3,30,26,13,'#a7c8d1');
      rect(ctx,x+15,30,2,13,'#f4e9d6');
    }

    // Entrance.
    rect(ctx,32,330,256,10,'#88745e');
    rect(ctx,352,330,256,10,'#88745e');
    rect(ctx,288,320,64,20,'#485a53');
    rect(ctx,292,323,56,14,'#b7d0c8');

    const layers=RESTAURANT_FIXTURES.map(o=>({
      depth:o.y+o.height,
      draw:()=>{
        drawFixture(ctx,o);

        if(o.type==='table'){
          drawTableMeals(ctx,o,view);
        }
      }
    }));

    // Rear chair backrests must cover the seated body.
    for(const chair of RESTAURANT_SEATS){
      const plan=getRestaurantChairRenderPlan(chair);

      if(plan?.facing==='up'){
        layers.push({
          depth:plan.backDepth,
          draw:()=>drawRearChairBack(ctx,chair)
        });
      }
    }

    layers.push({
      depth:RESTAURANT_STAFF.y+48,
      draw:()=>drawCharacter(
        ctx,
        RESTAURANT_STAFF.x,
        RESTAURANT_STAFF.y,
        avatars[RESTAURANT_STAFF.avatar]||avatars[0],
        2,view.staffDirection||'down',0
      )
    });

    for(const guest of view.guests){
      layers.push({
        depth:guest.seat.y+guest.seat.height+0.1,
        draw:()=>drawSeatedCharacter(
          ctx,guest.seat,
          avatars[guest.avatar]||avatars[0],
          {finished:false},view.now
        )
      });
    }

    if(view.seated&&view.seat){
      layers.push({
        depth:view.seat.y+view.seat.height+0.2,
        draw:()=>drawSeatedCharacter(
          ctx,view.seat,
          view.avatar||avatars[0],
          view.meal,view.now
        )
      });
    }else if(player&&typeof drawPlayer==='function'){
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