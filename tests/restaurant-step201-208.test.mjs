import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RESTAURANT_MENU,
  RESTAURANT_SPAWN,
  RESTAURANT_FIXTURES,
  RESTAURANT_OUTSIDE_DOOR,
  RESTAURANT_DOORS,
  getRestaurantReturnSpawn,
  checkRestaurantCollision,
  getRestaurantStation,
  isRestaurantOpen,
  purchaseRestaurantMeal,
  drawRestaurant
} from '../src/restaurant.mjs';

import {
  CITY_BUILDINGS,
  CITY_OBSTACLES,
  CITY_WALKWAYS
} from '../src/city-world.mjs';

import {
  MAP_IDS,
  createMapManager,
  areMapsConnected
} from '../src/map-manager.mjs';

import {
  checkOutsideCollision
} from '../src/outside.mjs';

import {getDoors,isValidDoor} from '../src/door-system.mjs';

import {createEconomyStore} from '../src/economy-system.mjs';
import {createConditionStore} from '../src/condition-system.mjs';
import {createWarpStore} from '../src/warp-system.mjs';
import {getLifeStation,performLifeAction} from '../src/life-system.mjs';

const player={x:170,y:128};

function setup(extra={}){
  const conditionStore=createConditionStore();
  conditionStore.restore({version:1,energy:30,fatigue:60});

  return {
    id:'bibimbap',
    mapId:'restaurant',
    player:{...player},
    time:{day:4,hour:12,minute:0},
    career:{money:50000},
    economyStore:createEconomyStore(),
    conditionStore,
    save:()=>true,
    ...extra
  };
}

test('Six restaurant menu items',()=>{
  assert.equal(RESTAURANT_MENU.length,6);
  assert.equal(new Set(RESTAURANT_MENU.map(i=>i.id)).size,6);
});

test('Ten city buildings',()=>{
  assert.equal(CITY_BUILDINGS.length,10);
});

test('Original nine buildings preserved',()=>{
  for(const id of [
    'cafe','finance','hotel','plaza','market',
    'gallery','tower','home','shops'
  ]){
    assert.ok(CITY_BUILDINGS.some(b=>b.id===id));
  }
});

test('Restaurant registered as collision obstacle',()=>{
  assert.ok(CITY_OBSTACLES.some(b=>b.id==='restaurant'));
});

test('Restaurant walkway exists',()=>{
  assert.ok(CITY_WALKWAYS.some(b=>b.id==='restaurant'));
});

test('Restaurant map registered',()=>{
  assert.equal(MAP_IDS.RESTAURANT,'restaurant');
});

test('Bidirectional outdoor connection',()=>{
  assert.ok(areMapsConnected('outside','restaurant'));
});

test('Both doors valid',()=>{
  assert.ok(isValidDoor(RESTAURANT_OUTSIDE_DOOR));
  assert.ok(isValidDoor(RESTAURANT_DOORS[0]));
  assert.ok(getDoors('outside').some(d=>d.destination==='restaurant'));
});

test('Indoor spawn safe',()=>{
  assert.equal(checkRestaurantCollision(
    RESTAURANT_SPAWN.x,RESTAURANT_SPAWN.y
  ),false);
});

test('Outdoor return spawn safe',()=>{
  const p=getRestaurantReturnSpawn(checkOutsideCollision);
  assert.ok(p);
  assert.equal(checkOutsideCollision(p.x,p.y),false);
});

test('Blocked return spawn rejected',()=>{
  assert.equal(getRestaurantReturnSpawn(()=>true),null);
});

test('Order station accessible',()=>{
  assert.equal(getRestaurantStation(player),'restaurant');
  assert.equal(getLifeStation('restaurant',player),'restaurant');
});

test('Distant customer cannot order',()=>{
  assert.equal(getRestaurantStation(RESTAURANT_SPAWN),null);
});

test('Counter blocks movement',()=>{
  assert.equal(checkRestaurantCollision(170,100),true);
});

test('Furniture remains inside room',()=>{
  for(const o of RESTAURANT_FIXTURES){
    assert.ok(o.x>=32);
    assert.ok(o.y>=44);
    assert.ok(o.x+o.width<=608);
    assert.ok(o.y+o.height<=330);
  }
});

test('Invalid coordinates rejected',()=>{
  for(const p of [[NaN,100],[-1,100],[600,100],[100,350]]){
    assert.equal(checkRestaurantCollision(...p),true);
  }
});

test('Restaurant opening hours',()=>{
  assert.equal(isRestaurantOpen(6,59),false);
  assert.equal(isRestaurantOpen(7,0),true);
  assert.equal(isRestaurantOpen(21,59),true);
  assert.equal(isRestaurantOpen(22,0),false);
  assert.equal(isRestaurantOpen(3,0),false);
});

test('Purchase charges correct price and restores condition',()=>{
  const p=setup();
  const result=purchaseRestaurantMeal(p);

  assert.equal(result.success,true);
  assert.equal(p.career.money,43500);
  assert.equal(p.conditionStore.getState().energy,60);
  assert.equal(p.conditionStore.getState().fatigue,48);
  assert.equal(p.economyStore.getHistory()[0].amount,6500);
});

test('All menu items can be purchased',()=>{
  for(const item of RESTAURANT_MENU){
    const p=setup({id:item.id});
    assert.equal(purchaseRestaurantMeal(p).success,true);
    assert.equal(p.career.money,50000-item.price);
  }
});

test('Existing life system delegates restaurant purchase',()=>{
  const p=setup({action:'dine'});
  assert.equal(performLifeAction(p).success,true);
});

test('Unknown food rejected',()=>{
  assert.equal(
    purchaseRestaurantMeal(setup({id:'invalid'})).reason,
    'unknown-item'
  );
});

test('Insufficient balance rejected',()=>{
  const p=setup({career:{money:10}});
  assert.equal(purchaseRestaurantMeal(p).reason,'insufficient-money');
  assert.equal(p.career.money,10);
});

test('Closed restaurant rejects purchase',()=>{
  const p=setup({time:{day:1,hour:3,minute:0}});
  assert.equal(purchaseRestaurantMeal(p).reason,'closed');
  assert.equal(p.career.money,50000);
});

test('Wrong map rejected',()=>{
  const p=setup({mapId:'cafe'});
  assert.equal(purchaseRestaurantMeal(p).reason,'wrong-location');
});

test('Distant player rejected',()=>{
  const p=setup({player:RESTAURANT_SPAWN});
  assert.equal(purchaseRestaurantMeal(p).reason,'wrong-location');
});

test('Condition recovery remains bounded',()=>{
  const p=setup();

  p.conditionStore.restore({
    version:1,energy:95,fatigue:2
  });

  assert.equal(purchaseRestaurantMeal(p).success,true);
  assert.equal(p.conditionStore.getState().energy,100);
  assert.equal(p.conditionStore.getState().fatigue,0);

  const money=p.career.money;

  assert.equal(
    purchaseRestaurantMeal(p).reason,'fully-restored'
  );

  assert.equal(p.career.money,money);
});

test('Save failure rolls back all purchase changes',()=>{
  let calls=0;

  const p=setup({
    save:()=>++calls>1
  });

  const condition=p.conditionStore.serialize();
  const economy=p.economyStore.serialize();

  const result=purchaseRestaurantMeal(p);

  assert.equal(result.reason,'save-failed');
  assert.equal(result.rollbackSaved,true);
  assert.equal(p.career.money,50000);
  assert.deepEqual(p.conditionStore.serialize(),condition);
  assert.deepEqual(p.economyStore.serialize(),economy);
});

test('Restaurant transaction survives save and restore',()=>{
  const p=setup();
  assert.ok(purchaseRestaurantMeal(p).success);

  const economy=createEconomyStore();
  const condition=createConditionStore();

  assert.ok(economy.restore(p.economyStore.serialize()));
  assert.ok(condition.restore(p.conditionStore.serialize()));

  assert.equal(economy.getHistory()[0].amount,6500);
  assert.equal(condition.getState().energy,60);
});

test('Restaurant map save and restore',()=>{
  const options={
    availableMaps:Object.values(MAP_IDS)
  };

  const manager=createMapManager(options);

  assert.ok(manager.restore({
    version:1,mapId:'outside',previousMapId:null
  }));

  assert.ok(manager.travel('restaurant'));

  const restored=createMapManager(options);

  assert.ok(restored.restore(manager.serialize()));
  assert.equal(restored.getCurrentMapId(),'restaurant');
});

test('Restaurant warp visits persist',()=>{
  const store=createWarpStore();
  assert.ok(store.visit('restaurant'));

  const restored=createWarpStore();
  assert.ok(restored.restore(store.serialize()));
  assert.ok(restored.has('restaurant'));
});

test('Restaurant fallback rendering completes',()=>{
  let draws=0;

  const ctx=new Proxy({},{
    get(target,key){
      if(key in target)return target[key];

      return (...args)=>{
        draws++;
        if(key==='measureText')return {width:24};
      };
    }
  });

  assert.equal(drawRestaurant(ctx,player,()=>{draws++;}),true);
  assert.ok(draws>100);
});