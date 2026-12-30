import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HOTEL_PRICE,HOTEL_SPAWN,HOTEL_ROOM_SPAWN,
  HOTEL_LOBBY_RETURN,HOTEL_DOORS,HOTEL_ROOM_DOORS,
  HOTEL_OUTSIDE_DOOR,
  checkHotelCollision,getHotelStation,
  getHotelReturnSpawn,getHotelState,
  normalizeHotel,hasHotelBooking,
  performHotelAction,canHotelSleep,drawHotel
} from '../src/hotel.mjs';

import {createLifeStore} from '../src/life-system.mjs';
import {createConditionStore} from '../src/condition-system.mjs';
import {createEconomyStore} from '../src/economy-system.mjs';
import {checkOutsideCollision} from '../src/outside.mjs';
import {areMapsConnected} from '../src/map-manager.mjs';
import {isValidDoor} from '../src/door-system.mjs';

function setup(extra={}){
  const conditionStore=createConditionStore();

  conditionStore.restore({
    version:1,energy:20,fatigue:70
  });

  return {
    action:'hotelBook',
    mapId:'hotel',
    player:{x:168,y:124},
    time:{day:4,hour:22,minute:0},
    career:{money:200000,salary:50000},
    lifeStore:createLifeStore(),
    economyStore:createEconomyStore(),
    conditionStore,
    save:()=>true,
    ...extra
  };
}

const state=p=>p.lifeStore.serialize();

function bedroom(p){
  p.mapId='hotel-room';
  p.player={x:172,y:100};
  p.action='hotelSleep';
  p.id='morning';
  return p;
}

test('Hotel outdoor connection',()=>{
  assert.ok(areMapsConnected('outside','hotel'));
});

test('Hotel suite connection',()=>{
  assert.ok(areMapsConnected('hotel','hotel-room'));
});

test('Hotel doors registered',()=>{
  for(const door of [
    HOTEL_OUTSIDE_DOOR,
    ...HOTEL_DOORS,...HOTEL_ROOM_DOORS
  ]){
    assert.ok(isValidDoor(door));
  }
});

test('All indoor spawn positions safe',()=>{
  for(const [map,p] of [
    ['hotel',HOTEL_SPAWN],
    ['hotel-room',HOTEL_ROOM_SPAWN],
    ['hotel',HOTEL_LOBBY_RETURN]
  ]){
    assert.equal(checkHotelCollision(map,p.x,p.y),false);
  }
});

test('Outdoor return position safe',()=>{
  assert.ok(getHotelReturnSpawn(checkOutsideCollision));
});

test('Reception station accessible',()=>{
  assert.equal(
    getHotelStation('hotel',setup().player),
    'hotel-reception'
  );
});

test('Hotel bed interaction accessible',()=>{
  const p=bedroom(setup());

  assert.equal(
    getHotelStation(p.mapId,p.player),
    'hotel-bed'
  );
});

test('New player does not own hotel reservation',()=>{
  assert.equal(hasHotelBooking(state(setup()),setup().time),false);
});

test('Booking charges correct amount',()=>{
  const p=setup();

  assert.ok(performHotelAction(p).success);
  assert.equal(p.career.money,200000-HOTEL_PRICE);
  assert.ok(hasHotelBooking(state(p),p.time));
});

test('Duplicate room payment prevented',()=>{
  const p=setup();

  performHotelAction(p);

  const money=p.career.money;

  assert.equal(performHotelAction(p).success,false);
  assert.equal(p.career.money,money);
});

test('Insufficient funds rejected',()=>{
  assert.equal(performHotelAction(setup({
    career:{money:1000}
  })).reason,'insufficient-money');
});

test('Reservation expires at 11 AM next day',()=>{
  const p=setup();

  performHotelAction(p);

  assert.ok(hasHotelBooking(
    state(p),{day:5,hour:10,minute:59}
  ));

  assert.equal(hasHotelBooking(
    state(p),{day:5,hour:11,minute:0}
  ),false);
});

test('Room sleep without booking rejected',()=>{
  const p=bedroom(setup());

  assert.equal(
    performHotelAction(p).reason,
    'hotel-no-booking'
  );
});

test('Reserved guest can sleep until morning',()=>{
  const p=setup();

  performHotelAction(p);
  bedroom(p);

  assert.ok(canHotelSleep(state(p),p.time,'morning'));

  const result=performHotelAction(p);

  assert.equal(result.success,true);
  assert.equal(p.time.day,5);
  assert.equal(p.time.hour,8);
  assert.equal(p.conditionStore.getState().energy,100);
  assert.equal(getHotelState(state(p)).booking.rested,true);
});

test('Sleep reward cannot repeat on same booking',()=>{
  const p=setup();

  performHotelAction(p);
  bedroom(p);

  assert.ok(performHotelAction(p).success);
  assert.equal(performHotelAction(p).success,false);
});

test('Sleep cannot exceed checkout time',()=>{
  const p=setup();

  performHotelAction(p);

  assert.equal(
    canHotelSleep(state(p),p.time,'noon'),
    false
  );
});

test('Checkout clears room access',()=>{
  const p=setup();

  performHotelAction(p);

  p.action='hotelCheckout';

  assert.ok(performHotelAction(p).success);
  assert.equal(hasHotelBooking(state(p),p.time),false);
});

test('Old saved life data still valid',()=>{
  const p=setup();
  const old=state(p);

  delete old.hotel;

  assert.ok(p.lifeStore.restore(old));
  assert.equal(getHotelState(state(p)).booking,null);
});

test('Hotel reservation persists',()=>{
  const p=setup();

  performHotelAction(p);

  const store=createLifeStore();

  assert.ok(store.restore(state(p)));
  assert.ok(hasHotelBooking(store.serialize(),p.time));
});

test('Invalid reservation rejected',()=>{
  assert.equal(normalizeHotel({
    version:1,stays:1,
    booking:{day:1,created:0,checkout:999999,rested:false}
  }),null);
});

test('Failed booking save restores money and records',()=>{
  let count=0;

  const p=setup({save:()=>++count>1});
  const before=state(p);

  const result=performHotelAction(p);

  assert.equal(result.success,false);
  assert.equal(result.rollbackSaved,true);
  assert.equal(p.career.money,200000);
  assert.deepEqual(state(p),before);
  assert.equal(p.economyStore.getHistory().length,0);
});

test('Failed hotel sleep rolls back clock and condition',()=>{
  const p=setup();

  performHotelAction(p);
  bedroom(p);

  const clock={...p.time};
  const before=state(p);
  const condition=p.conditionStore.serialize();
  const money=p.career.money;

  let calls=0;
  p.save=()=>++calls>1;

  assert.equal(performHotelAction(p).success,false);
  assert.deepEqual(p.time,clock);
  assert.deepEqual(state(p),before);
  assert.deepEqual(p.conditionStore.serialize(),condition);
  assert.equal(p.career.money,money);
});

test('Lobby and guest suite fallback rendering',()=>{
  const ctx=new Proxy({},{
    get(target,key){
      if(key in target)return target[key];

      return ()=>{
        if(key==='measureText')return {width:24};
      };
    }
  });

  assert.ok(drawHotel(ctx,'hotel',HOTEL_SPAWN,()=>{},true));
  assert.ok(drawHotel(ctx,'hotel-room',HOTEL_ROOM_SPAWN,()=>{},true));
});