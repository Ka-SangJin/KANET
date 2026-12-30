import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findNearbySeat,
  createSeatSession,
  getSeatedPose
} from '../src/seat-system.mjs';

import {
  RESTAURANT_SEATS,
  RESTAURANT_FIXTURES,
  RESTAURANT_SPAWN,
  getRestaurantGuests,
  getRestaurantGuestCount,
  createRestaurantSession,
  checkRestaurantCollision,
  getRestaurantStaffDirection,
  drawRestaurant
} from '../src/restaurant.mjs';

const time={day:1,hour:6,minute:0};
const player={x:384,y:53};

test('Twelve available restaurant seat definitions',()=>{
  assert.equal(RESTAURANT_SEATS.length,12);

  assert.equal(
    new Set(RESTAURANT_SEATS.map(s=>s.id)).size,
    12
  );
});

test('All chairs connected to valid tables',()=>{
  for(const seat of RESTAURANT_SEATS){
    assert.ok(RESTAURANT_FIXTURES.some(
      o=>o.id===seat.tableId&&o.type==='table'
    ));
  }
});

test('All twelve chairs have safe interaction positions',()=>{
  for(const seat of RESTAURANT_SEATS){
    let found=false;

    for(let y=44;y<=292&&!found;y+=4){
      for(let x=32;x<=576&&!found;x+=4){
        const result=findNearbySeat({
          seats:[seat],
          player:{x,y},
          blocked:checkRestaurantCollision
        });

        if(result)found=true;
      }
    }

    assert.ok(found,seat.id);
  }
});

test('Nearby chair found',()=>{
  assert.ok(findNearbySeat({
    seats:RESTAURANT_SEATS,
    player,
    blocked:checkRestaurantCollision
  }));
});

test('Distant chair rejected',()=>{
  assert.equal(findNearbySeat({
    seats:RESTAURANT_SEATS,
    player:{x:304,y:130}
  }),null);
});

test('Occupied chairs unavailable',()=>{
  assert.equal(findNearbySeat({
    seats:RESTAURANT_SEATS,
    player,
    occupied:RESTAURANT_SEATS.map(s=>s.id)
  }),null);
});

test('Invalid player rejected',()=>{
  assert.equal(findNearbySeat({
    seats:RESTAURANT_SEATS,
    player:{x:NaN,y:100}
  }),null);
});

test('Blocked player cannot sit',()=>{
  assert.equal(findNearbySeat({
    seats:RESTAURANT_SEATS,
    player,
    blocked:()=>true
  }),null);
});

test('Seated pose has correct direction',()=>{
  for(const seat of RESTAURANT_SEATS){
    const pose=getSeatedPose(seat);

    assert.equal(pose.direction,seat.direction);
    assert.ok(Number.isFinite(pose.x));
    assert.ok(Number.isFinite(pose.y));
  }
});

test('Seat session preserves logical player coordinates',()=>{
  const p={...player};
  const session=createSeatSession();

  assert.ok(session.sit({
    mapId:'restaurant',
    player:p,
    seats:RESTAURANT_SEATS
  }).success);

  assert.deepEqual(p,player);
});

test('Movement automatically releases seat',()=>{
  const session=createSeatSession();

  session.sit({
    mapId:'restaurant',
    player,
    seats:RESTAURANT_SEATS
  });

  assert.equal(session.sync(
    'restaurant',{...player,x:player.x+1}
  ),null);
});

test('Map changes release seat',()=>{
  const session=createSeatSession();

  session.sit({
    mapId:'restaurant',
    player,
    seats:RESTAURANT_SEATS
  });

  assert.equal(session.sync('outside',player),null);
});

test('Duplicate sitting rejected',()=>{
  const session=createSeatSession();

  const options={
    mapId:'restaurant',
    player,
    seats:RESTAURANT_SEATS
  };

  assert.ok(session.sit(options).success);
  assert.equal(session.sit(options).success,false);
});

test('Restaurant table station available',()=>{
  const session=createRestaurantSession();

  assert.equal(
    session.station('restaurant',player,time),
    'restaurant-seat'
  );
});

test('Wrong map seating rejected',()=>{
  const session=createRestaurantSession();

  assert.equal(
    session.sit('outside',player,time).success,
    false
  );
});

test('Closed restaurant has no customers',()=>{
  assert.equal(getRestaurantGuestCount(time),0);
});

test('Lunch has six customers',()=>{
  assert.equal(
    getRestaurantGuestCount({hour:12,minute:30}),
    6
  );
});

test('Dinner has five customers',()=>{
  assert.equal(
    getRestaurantGuestCount({hour:18,minute:0}),
    5
  );
});

test('Afternoon customer count reduced',()=>{
  assert.equal(
    getRestaurantGuestCount({hour:15,minute:0}),
    2
  );
});

test('Guests have unique seats',()=>{
  const guests=getRestaurantGuests({
    hour:12,minute:0
  });

  assert.equal(
    new Set(guests.map(g=>g.seat.id)).size,
    guests.length
  );
});

test('Player seat not occupied by arriving guest',()=>{
  const guests=getRestaurantGuests(
    {hour:12,minute:0},
    'chair1'
  );

  assert.ok(!guests.some(g=>g.seat.id==='chair1'));
});

test('Meal starts after seating',()=>{
  const session=createRestaurantSession();

  assert.ok(session.recordMeal('bibimbap'));
  assert.ok(session.sit(
    'restaurant',player,time,1000
  ).success);

  const view=session.view(
    'restaurant',player,time,1000
  );

  assert.ok(view.seated);
  assert.equal(view.meal.id,'bibimbap');
  assert.equal(view.meal.progress,0);
  assert.equal(view.pending,null);
});

test('Meal animation completes after five seconds',()=>{
  const session=createRestaurantSession();

  session.recordMeal('pasta');
  session.sit('restaurant',player,time,1000);

  const view=session.view(
    'restaurant',player,time,6000
  );

  assert.equal(view.meal.finished,true);
  assert.equal(view.meal.progress,1);
});

test('Cannot repeat a consumed meal',()=>{
  const session=createRestaurantSession();

  session.recordMeal('rice');
  session.sit('restaurant',player,time,1000);
  session.stand();
  session.sit('restaurant',player,time,9000);

  assert.equal(
    session.view('restaurant',player,time,9000).meal,
    null
  );
});

test('Invalid meals rejected',()=>{
  const session=createRestaurantSession();
  assert.equal(session.recordMeal('invalid'),false);
});

test('Standing removes meal animation',()=>{
  const session=createRestaurantSession();

  session.recordMeal('salad');
  session.sit('restaurant',player,time,100);
  session.stand();

  const state=session.view(
    'restaurant',player,time,200
  );

  assert.equal(state.seated,false);
  assert.equal(state.meal,null);
});

test('Leaving restaurant clears pending meal presentation',()=>{
  const session=createRestaurantSession();

  session.recordMeal('soup');
  session.sync('outside',player);

  assert.equal(
    session.view('restaurant',player,time).pending,
    null
  );
});

test('Staff faces arriving customer',()=>{
  assert.equal(
    getRestaurantStaffDirection(
      {hour:12,minute:0},
      {x:170,y:128},
      9000
    ),
    'down'
  );
});

test('Restaurant renders guests and seated player',()=>{
  const session=createRestaurantSession();

  session.recordMeal('bibimbap');
  session.sit('restaurant',player,time,1000);

  const view=session.view(
    'restaurant',player,
    {hour:12,minute:0},2000
  );

  let calls=0;

  const ctx=new Proxy({},{
    get(target,key){
      if(key in target)return target[key];

      return ()=>{
        calls++;
        if(key==='measureText')return {width:24};
      };
    }
  });

  assert.equal(
    drawRestaurant(ctx,player,()=>{},view),
    true
  );

  assert.ok(calls>100);
});

test('Original restaurant spawn remains valid',()=>{
  assert.equal(checkRestaurantCollision(
    RESTAURANT_SPAWN.x,
    RESTAURANT_SPAWN.y
  ),false);
});