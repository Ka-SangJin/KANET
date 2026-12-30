import {CITY_BUILDINGS} from './city-world.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {drawHomeFurnitureArt} from './home-art.mjs';
import {drawCompanyFloor} from './office-expansion.mjs';
import {applyTransaction} from './economy-system.mjs';
import {planSleep,sleepAtHome} from './home-system.mjs';

const freeze=a=>Object.freeze(a.map(Object.freeze));

export const HOTEL_PRICE=45000;

export const HOTEL_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const HOTEL_ROOM_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

export const HOTEL_LOBBY_RETURN=Object.freeze({
  x:528,y:85,direction:'down'
});

const building=CITY_BUILDINGS.find(b=>b.id==='hotel');

export const HOTEL_OUTSIDE_DOOR=Object.freeze({
  id:'outside-hotel',
  mapId:'outside',destination:'hotel',
  x:building.x+building.width/2-24,
  y:building.y+building.height-32,
  width:48,height:32,
  interactionX:building.x+building.width/2,
  interactionY:building.y+building.height,
  range:42
});

export const HOTEL_DOORS=freeze([
  {
    id:'hotel-outside',
    mapId:'hotel',destination:'outside',
    x:288,y:320,width:64,height:20,
    interactionX:320,interactionY:326,range:42
  },
  {
    id:'hotel-guest-room',
    mapId:'hotel',destination:'hotel-room',
    x:512,y:20,width:64,height:36,
    interactionX:544,interactionY:76,range:42
  }
]);

export const HOTEL_ROOM_DOORS=freeze([
  {
    id:'hotel-room-lobby',
    mapId:'hotel-room',destination:'hotel',
    x:288,y:320,width:64,height:20,
    interactionX:320,interactionY:326,range:42
  }
]);

export function getHotelReturnSpawn(blocked=()=>false){
  for(const dy of [20,16,24,28,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(building.x+building.width/2-16+dx);
      const y=Math.round(building.y+building.height+dy-44);

      if(!blocked(x,y))return {x,y,direction:'down'};
    }
  }
  return null;
}

export const HOTEL_LOBBY_FIXTURES=freeze([
  {id:'reception',x:76,y:118,width:276,height:36},
  {id:'sofa',x:64,y:210,width:100,height:38},
  {id:'coffee-table',x:80,y:265,width:68,height:28},
  {id:'sofa',x:440,y:210,width:120,height:38},
  {id:'coffee-table',x:466,y:265,width:68,height:28},
  {id:'plant',x:44,y:68,width:24,height:24},
  {id:'plant',x:568,y:298,width:24,height:24}
]);

export const HOTEL_ROOM_FIXTURES=freeze([
  {id:'bed',x:72,y:68,width:96,height:106},
  {id:'wardrobe',x:212,y:58,width:56,height:74},
  {id:'desk',x:72,y:242,width:110,height:54},
  {id:'sofa',x:448,y:224,width:116,height:40},
  {id:'coffee-table',x:474,y:282,width:68,height:28},

  {id:'sink',x:448,y:64,width:44,height:46},
  {id:'shower',x:546,y:64,width:48,height:70},
  {id:'toilet',x:454,y:130,width:30,height:44},

  {id:'wall',x:426,y:56,width:8,height:136},
  {id:'wall',x:434,y:184,width:68,height:8},
  {id:'wall',x:558,y:184,width:46,height:8}
]);

const staff={x:168,y:70,name:'최수빈',avatar:5};

export function checkHotelCollision(mapId,x,y){
  if(
    !['hotel','hotel-room'].includes(mapId)||
    !Number.isFinite(x)||!Number.isFinite(y)||
    x<32||x+32>608||
    y<44||y+48>340
  )return true;

  const fixtures=mapId==='hotel'
    ?[
      ...HOTEL_LOBBY_FIXTURES,
      {x:staff.x+8,y:staff.y+40,width:16,height:8}
    ]
    :HOTEL_ROOM_FIXTURES;

  return fixtures.some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

export function getHotelStation(mapId,player){
  if(checkHotelCollision(mapId,player?.x,player?.y))
    return null;

  const x=player.x+16;
  const y=player.y+44;

  if(mapId==='hotel'){
    const o=HOTEL_LOBBY_FIXTURES[0];

    if(
      x>=o.x&&x<=o.x+o.width&&
      y>=o.y+o.height&&y<=o.y+o.height+28
    )return 'hotel-reception';
  }

  if(mapId==='hotel-room'){
    const o=HOTEL_ROOM_FIXTURES[0];

    const distance=Math.hypot(
      x-Math.max(o.x,Math.min(x,o.x+o.width)),
      y-Math.max(o.y,Math.min(y,o.y+o.height))
    );

    if(distance<=28)return 'hotel-bed';
  }

  return null;
}

function validDay(d){
  return Number.isSafeInteger(d)&&d>=1&&d<=10000000;
}

function minute(time){
  if(
    !validDay(time?.day)||
    !Number.isInteger(time.hour)||
    time.hour<0||time.hour>23||
    !Number.isInteger(time.minute??0)||
    (time.minute??0)<0||(time.minute??0)>59
  )return null;

  return (time.day-1)*1440+time.hour*60+(time.minute??0);
}

export function normalizeHotel(value){
  if(
    value?.version!==1||
    !Number.isSafeInteger(value.stays)||
    value.stays<0
  )return null;

  const b=value.booking;

  if(b!==null&&(
    !b||!validDay(b.day)||
    !Number.isSafeInteger(b.created)||
    b.created<(b.day-1)*1440||
    b.created>=b.day*1440||
    b.checkout!==b.day*1440+660||
    typeof b.rested!=='boolean'
  ))return null;

  return {
    version:1,
    stays:value.stays,
    booking:b?{
      day:b.day,
      created:b.created,
      checkout:b.checkout,
      rested:b.rested
    }:null
  };
}

export function getHotelState(state){
  return normalizeHotel(state?.hotel)||{
    version:1,stays:0,booking:null
  };
}

export function hasHotelBooking(state,time){
  const b=getHotelState(state).booking;
  const now=minute(time);

  return Boolean(
    b&&now!==null&&now>=b.created&&now<b.checkout
  );
}

export function canHotelSleep(state,time,id){
  if(!hasHotelBooking(state,time))
    return false;

  const current=getHotelState(state);

  if(current.booking.rested)return false;

  const plan=planSleep(time,id);

  return Boolean(
    plan&&minute(plan)!==null&&
    minute(plan)<=current.booking.checkout
  );
}

export function performHotelAction({
  action,id,mapId,player,time,lifeStore,
  career,economyStore,conditionStore,save
}){
  const fail=reason=>({success:false,reason});
  const station=getHotelStation(mapId,player);

  if(
    !['hotelBook','hotelCheckout','hotelSleep'].includes(action)
  )return fail('unknown-action');

  if(action==='hotelSleep'){
    if(station!=='hotel-bed')
      return fail('wrong-location');
  }else if(station!=='hotel-reception'){
    return fail('wrong-location');
  }

  const now=minute(time);

  if(
    now===null||
    !Number.isSafeInteger(career?.money)||
    career.money<0||
    typeof save!=='function'
  )return fail('invalid-state');

  const before=lifeStore.serialize();

  if(before.hotel!==undefined&&!normalizeHotel(before.hotel))
    return fail('invalid-state');

  const hotel=getHotelState(before);

  if(action==='hotelBook'){
    if(hasHotelBooking(before,time))
      return fail('hotel-already-booked');

    if(time.day>=10000000)
      return fail('invalid-state');

    if(career.money<HOTEL_PRICE)
      return fail('insufficient-money');

    hotel.booking={
      day:time.day,
      created:now,
      checkout:time.day*1440+660,
      rested:false
    };

    hotel.stays++;

  }else if(action==='hotelCheckout'){
    if(!hotel.booking)
      return fail('hotel-no-booking');

    hotel.booking=null;

  }else{
    if(!hasHotelBooking(before,time))
      return fail('hotel-no-booking');

    if(!canHotelSleep(before,time,id))
      return fail('hotel-sleep-unavailable');

    hotel.booking.rested=true;
  }

  const money=career.money;
  const economy=economyStore.serialize();
  const condition=conditionStore.serialize();
  const clock={...time};

  try{
    if(!lifeStore.restore({...before,hotel}))
      throw Error('Hotel state failed');

    if(action==='hotelBook'){
      const result=applyTransaction({
        career,economyStore,
        type:'expense',category:'living',
        amount:HOTEL_PRICE,day:time.day,
        description:'THE GRAND 숙박',
        save:()=>true
      });

      if(!result.success)
        throw Error('Hotel payment failed');

    }else if(action==='hotelSleep'){
      // Existing sleep and salary rules are reused only
      // after validating the reserved hotel room and bed.
      const result=sleepAtHome({
        id,mapId:'home',nearBed:true,
        time,conditionStore,
        career,economyStore,
        save:()=>true
      });

      if(!result.success)
        throw Error('Hotel sleep failed');
    }

    if(save()!==true)
      throw Error('Hotel save failed');

    return {
      success:true,
      balance:career.money,
      hotel:getHotelState(lifeStore.serialize())
    };

  }catch{
    career.money=money;
    economyStore.restore(economy);
    conditionStore.restore(condition);
    lifeStore.restore(before);
    for(const key of Object.keys(time)){
      if(!Object.hasOwn(clock,key)){
        delete time[key];
      }
    }

    Object.assign(time,clock);

    let rollbackSaved=false;
    try{rollbackSaved=save()===true;}catch{}

    return {
      success:false,
      reason:'save-failed',
      rollbackSaved
    };
  }
}

function rect(ctx,x,y,w,h,c){
  ctx.fillStyle=c;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,t,x,y,size=10,c='#fff3dc'){
  ctx.font='bold '+size+'px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=c;
  ctx.fillText(t,x,y);
}

function carpet(ctx,x,y,w,h){
  rect(ctx,x,y,w,h,'#685764');
  rect(ctx,x+3,y+3,w-6,h-6,'#bda992');
  rect(ctx,x+7,y+7,w-14,h-14,'#895c65');

  for(let i=x+12;i<x+w-12;i+=18){
    rect(ctx,i,y+10,7,3,'#c6b39a');
    rect(ctx,i,y+h-13,7,3,'#c6b39a');
  }
}

function drawFurniture(ctx,o){
  const {id,x,y,width:w,height:h}=o;

  if(id==='wall'){
    rect(ctx,x,y,w,h,'#756c67');
    rect(ctx,x,y,w,4,'#eee5d7');
    return;
  }

  if(drawHomeFurnitureArt(ctx,o,{bed:true}))
    return;

  rect(ctx,x+2,y+h-3,w,5,'#30282140');

  if(id==='reception'){
    rect(ctx,x,y,w,h,'#503e36');
    rect(ctx,x+2,y+2,w-4,12,'#d0ba96');
    rect(ctx,x+3,y+14,w-6,h-17,'#936c4e');

    rect(ctx,x+34,y-15,32,24,'#414953');
    rect(ctx,x+37,y-12,26,16,'#a0c6cb');

    rect(ctx,x+w-48,y-3,30,14,'#eee4ce');

    label(ctx,'RECEPTION',x+w/2,y+h-9,9);

  }else if(id==='bed'){
    rect(ctx,x,y,w,h,'#654e40');
    rect(ctx,x+4,y+4,w-8,24,'#eee4d4');
    rect(ctx,x+4,y+30,w-8,h-34,'#9b7182');
    rect(ctx,x+4,y+h-12,w-8,6,'#c4a6aa');

  }else if(id==='sofa'){
    rect(ctx,x,y-6,w,h+6,'#70515e');
    rect(ctx,x+3,y-3,w-6,16,'#b18c98');
    rect(ctx,x+4,y+15,w-8,h-18,'#c9a6ae');

  }else if(id==='plant'){
    rect(ctx,x+5,y+8,w-10,h-8,'#a58063');
    rect(ctx,x,y-12,w,26,'#587b50');
    rect(ctx,x+4,y-16,w-8,17,'#8aab74');

  }else{
    rect(ctx,x,y,w,h,'#756c69');
    rect(ctx,x+3,y+3,w-6,h-8,
      ['sink','shower','toilet'].includes(id)
        ?'#cddde0':'#c1a17b'
    );
  }
}

export function drawHotel(ctx,mapId,player,drawPlayer,booked=false){
  const lobby=mapId==='hotel';

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    rect(ctx,0,0,640,360,'#2b3038');
    rect(ctx,32,20,576,320,'#c4af93');

    for(let y=56;y<330;y+=24){
      for(let x=36;x<604;x+=24){
        rect(ctx,x,y,23,23,'#d1c1a9');
        rect(ctx,x,y,23,1,'#ece1ce');
      }
    }

    drawCompanyFloor(ctx,36,56,568,274,0,4);

    rect(ctx,32,20,576,36,'#ded3bd');
    rect(ctx,32,20,576,5,'#f9f0dc');
    rect(ctx,32,50,576,6,'#997c63');

    rect(ctx,150,26,260,20,'#594450');

    label(ctx,lobby?'THE GRAND':'SUITE 201',
      280,36,13);

    if(lobby){
      carpet(ctx,48,190,140,132);
      carpet(ctx,420,190,168,132);

      carpet(ctx,280,180,80,130);

      rect(ctx,512,20,64,36,'#6d5445');
      rect(ctx,516,23,56,29,'#b39472');
      rect(ctx,543,23,2,29,'#6c5341');

      rect(ctx,506,5,76,15,'#45554e');
      label(ctx,booked?'ROOM 201':'RESERVED ONLY',544,12,8);

      rect(ctx,80,62,72,15,'#776450');
      label(ctx,'24H DESK',116,69,8);

    }else{
      carpet(ctx,52,58,258,130);
      carpet(ctx,420,208,160,112);

      for(let y=56;y<184;y+=16){
        for(let x=434;x<604;x+=16){
          rect(ctx,x,y,15,15,'#b5cbd0');
          rect(ctx,x,y,15,1,'#e0e9e7');
        }
      }

      rect(ctx,452,27,122,18,'#718b91');
      label(ctx,'BATHROOM',513,36,9);
    }

    rect(ctx,32,330,256,10,'#907962');
    rect(ctx,352,330,256,10,'#907962');
    rect(ctx,288,320,64,20,'#65564e');
    rect(ctx,292,323,56,14,'#cfbda6');

    const fixtures=lobby
      ?HOTEL_LOBBY_FIXTURES
      :HOTEL_ROOM_FIXTURES;

    const layers=fixtures.map(o=>({
      depth:o.y+o.height,
      draw:()=>drawFurniture(ctx,o)
    }));

    if(lobby){
      layers.push({
        depth:staff.y+48,
        draw:()=>drawCharacter(
          ctx,staff.x,staff.y,
          avatars[staff.avatar]||avatars[0],
          2,'down',0
        )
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