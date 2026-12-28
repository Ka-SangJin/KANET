import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HOME_SPAWN,
  HOME_RETURN_SPAWN,
  HOME_FURNITURE,
  checkHomeCollision,
  isNearHomeBed,
  drawHome
} from '../src/home.mjs';

import {
  planSleep,
  SLEEP_OPTIONS,
  sleepAtHome
} from '../src/home-system.mjs';

import {
  createMapManager,
  areMapsConnected
} from '../src/map-manager.mjs';

import {
  getDoors,
  isValidDoor,
  findNearestDoor
} from '../src/door-system.mjs';

import {
  checkOutsideCollision
} from '../src/outside.mjs';

import {
  getCityLighting
} from '../src/city-expansion.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

test('Home registered and connected',()=>{

  assert.equal(areMapsConnected('home','outside'),true);
  assert.equal(areMapsConnected('outside','home'),true);
  assert.equal(areMapsConnected('home','office'),false);

  for(const door of getDoors('home')){
    assert.equal(isValidDoor(door),true);
  }
});

test('Home round trip',()=>{

  const map=createMapManager({
    initialMap:'outside',
    availableMaps:['outside','home']
  });

  assert.equal(map.travel('home'),true);
  assert.equal(map.travel('outside'),true);
});

test('Home spawn safe',()=>{

  assert.equal(
    checkHomeCollision(HOME_SPAWN.x,HOME_SPAWN.y),
    false
  );
});

test('Outside home entrance accessible',()=>{

  assert.equal(
    checkOutsideCollision(
      HOME_RETURN_SPAWN.x,
      HOME_RETURN_SPAWN.y
    ),
    false
  );

  assert.equal(
    findNearestDoor(
      HOME_RETURN_SPAWN,'outside'
    )?.destination,
    'home'
  );
});

test('Furniture collision',()=>{

  for(const o of HOME_FURNITURE){

    assert.equal(checkHomeCollision(
      o.x+o.width/2-16,
      o.y+o.height/2-44
    ),true,o.id);
  }
});

test('Bed reachable from entrance',()=>{

  const queue=[[HOME_SPAWN.x,HOME_SPAWN.y]];
  const visited=new Set();

  let reachable=false;

  for(let i=0;i<queue.length;i++){

    const [x,y]=queue[i];
    const key=x+','+y;

    if(visited.has(key)||checkHomeCollision(x,y)){
      continue;
    }

    visited.add(key);

    if(isNearHomeBed('home',{x,y})){
      reachable=true;
      break;
    }

    for(const [dx,dy] of [
      [4,0],[-4,0],[0,4],[0,-4]
    ]){
      queue.push([x+dx,y+dy]);
    }
  }

  assert.equal(reachable,true);
});

test('Home renderer draws player once',()=>{

  let calls=0;
  let depth=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){},
    fillText(){}
  };

  drawHome(ctx,HOME_SPAWN,()=>calls++);

  assert.equal(calls,1);
  assert.equal(depth,0);
});

test('Sleep options always advance time',()=>{

  assert.equal(SLEEP_OPTIONS.length,6);

  for(let hour=0;hour<24;hour++){

    for(const option of SLEEP_OPTIONS){

      const result=planSleep({
        day:1,hour,minute:30
      },option.id);

      assert.ok(result.duration>0);
      assert.equal(result.hour,option.hour);
    }
  }
});

test('Sleep advances to next morning',()=>{

  const result=planSleep({
    day:1,hour:22,minute:0
  },'morning');

  assert.equal(result.day,2);
  assert.equal(result.hour,8);
  assert.equal(result.duration,600);
});

function setup(){

  const conditionStore=createConditionStore();

  conditionStore.restore({
    ...conditionStore.serialize(),
    energy:40,
    fatigue:60
  });

  return {
    id:'morning',
    mapId:'home',
    nearBed:true,
    time:{day:1,hour:22,minute:0,elapsed:0},
    conditionStore,
    economyStore:createEconomyStore(),
    career:{money:1000,salary:100},
    save:()=>true
  };
}

test('Sleep restores condition and saves',()=>{

  const c=setup();

  let saves=0;

  c.save=()=>{
    saves++;
    return true;
  };

  const result=sleepAtHome(c);

  assert.equal(result.success,true);
  assert.equal(c.time.day,2);
  assert.equal(c.time.hour,8);
  assert.equal(c.conditionStore.getState().energy,100);
  assert.equal(c.conditionStore.getState().fatigue,0);
  assert.equal(saves,1);
});

test('Sleep does not duplicate daily salary',()=>{

  const c=setup();

  c.time.hour=7;
  c.id='noon';

  assert.equal(sleepAtHome(c).success,true);
  assert.equal(c.career.money,1100);

  c.id='night';

  assert.equal(sleepAtHome(c).success,true);
  assert.equal(c.career.money,1100);
});

test('Sleep save failure rolls back state',()=>{

  const c=setup();

  const time={...c.time};
  const condition=c.conditionStore.serialize();
  const economy=c.economyStore.serialize();

  c.save=()=>false;

  assert.equal(sleepAtHome(c).success,false);
  assert.deepEqual(c.time,time);
  assert.deepEqual(c.conditionStore.serialize(),condition);
  assert.deepEqual(c.economyStore.serialize(),economy);
  assert.equal(c.career.money,1000);
});

test('Sleep rejected away from bed',()=>{

  const c=setup();

  assert.equal(
    sleepAtHome({...c,nearBed:false}).success,
    false
  );
});

test('City daylight changes continuously',()=>{

  assert.equal(getCityLighting(12).darkness,0);
  assert.ok(getCityLighting(22).darkness>.6);
  assert.ok(getCityLighting(18).warmth>.9);
  assert.equal(getCityLighting(12).lamp,0);

  let previous=getCityLighting(0).darkness;

  for(let minute=1;minute<=1440;minute++){

    const current=getCityLighting(minute/60).darkness;

    assert.ok(Math.abs(current-previous)<.01);

    previous=current;
  }
});