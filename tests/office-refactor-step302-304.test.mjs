import test from 'node:test';
import assert from 'node:assert/strict';

import {
  chooseMovementRoom,
  hasOfficeFootCollision,
  recoverPlayerCollision,
  advancePlayerMovement
} from '../src/office-movement.mjs';

import {
  findClosestOfficeNPC,
  getNPCDisplayName
} from '../src/office-npc-interaction.mjs';

import {
  advanceOfficeClock
} from '../src/office-clock.mjs';

function makePlayer(){
  return {
    x:100,y:100,
    width:32,height:48,
    speed:100,
    walkTime:0,
    walkFrame:0,
    direction:'down'
  };
}

function move(keys,collision=()=>false){
  const player=makePlayer();

  advancePlayerMovement({
    player,
    keys:new Set(keys),
    dt:0.1,
    checkMovementCollision:collision,
    isOutdoorMap:()=>false,
    getMovementRoom:()=>({
      x:0,y:0,width:640,height:360
    })
  });

  return player;
}

for(const [key,x,y,direction] of [
  ['KeyW',100,90,'up'],
  ['KeyS',100,110,'down'],
  ['KeyA',90,100,'left'],
  ['KeyD',110,100,'right'],
  ['ArrowUp',100,90,'up'],
  ['ArrowDown',100,110,'down'],
  ['ArrowLeft',90,100,'left'],
  ['ArrowRight',110,100,'right']
]){
  test('Movement: '+key,()=>{
    const p=move([key]);

    assert.equal(p.x,x);
    assert.equal(p.y,y);
    assert.equal(p.direction,direction);
  });
}

test('Diagonal speed normalized',()=>{
  const p=move(['KeyW','KeyD']);

  assert.ok(
    Math.abs(Math.hypot(p.x-100,p.y-100)-10)<1e-9
  );
});

test('Stationary animation reset',()=>{
  const p=move([]);

  assert.equal(p.moving,false);
  assert.equal(p.walkFrame,0);
  assert.equal(p.walkTime,0);
});

test('Collision blocks movement',()=>{
  const p=move(['KeyD'],()=>true);

  assert.equal(p.x,100);
  assert.equal(p.y,100);
});

test('Axis collision allows sliding',()=>{
  const p=move(['KeyW','KeyD'],x=>x>100);

  assert.equal(p.x,100);
  assert.ok(p.y<100);
});

test('Furniture foot collision',()=>{
  assert.equal(
    hasOfficeFootCollision(
      100,100,
      [{x:108,y:140,width:16,height:8}],
      []
    ),
    true
  );
});

test('Empty floor remains walkable',()=>{
  assert.equal(
    hasOfficeFootCollision(100,100,[],[]),
    false
  );
});

test('NPC collision',()=>{
  assert.equal(
    hasOfficeFootCollision(
      100,100,[],[{x:100,y:100}]
    ),
    true
  );
});

test('Safe position recovery',()=>{
  const player=makePlayer();

  recoverPlayerCollision({
    player,
    checkCollision:(x,y)=>x===100&&y===100,
    isOutdoorMap:()=>false,
    getMovementRoom:()=>({
      x:0,y:0,width:640,height:360
    }),
    CITY_WIDTH:1920,
    CITY_HEIGHT:1080
  });

  assert.notEqual(player.x,100);
});

test('Home room bounds selected',()=>{
  const home={x:0,y:0,width:960,height:720};

  assert.equal(
    chooseMovementRoom(
      ()=>true,()=>true,home,{}
    ),
    home
  );
});

test('Nearest NPC selected',()=>{
  const near={x:105,y:100};
  const far={x:130,y:100};

  assert.equal(
    findClosestOfficeNPC(
      makePlayer(),[far,near]
    ),
    near
  );
});

test('Distant NPC rejected',()=>{
  assert.equal(
    findClosestOfficeNPC(
      makePlayer(),[{x:500,y:500}]
    ),
    null
  );
});

test('NPC distance limit preserved',()=>{
  assert.equal(
    findClosestOfficeNPC(
      makePlayer(),[{x:145,y:100}]
    ),
    null
  );
});

test('NPC name formatting',()=>{
  const npc={
    name:'Test',
    rank:'Engineer',
    activityLabel:'Working'
  };

  assert.equal(
    getNPCDisplayName(npc),
    'Test Engineer'
  );

  assert.equal(
    getNPCDisplayName(npc,true),
    'Test Engineer · Working'
  );
});

test('Clock sub-minute tick',()=>{
  const time={
    day:1,hour:8,minute:0,
    elapsed:0,speed:3
  };

  advanceOfficeClock(time,1,()=>{},()=>{});

  assert.equal(time.minute,0);
  assert.equal(time.elapsed,1);
});

test('Clock minute advancement',()=>{
  const time={
    day:1,hour:8,minute:59,
    elapsed:0,speed:3
  };

  let salaries=0;
  let redraws=0;

  advanceOfficeClock(
    time,3,
    ()=>salaries++,
    ()=>redraws++
  );

  assert.equal(time.hour,9);
  assert.equal(time.minute,0);
  assert.equal(salaries,1);
  assert.equal(redraws,1);
});

test('Clock midnight rollover',()=>{
  const time={
    day:1,hour:23,minute:59,
    elapsed:0,speed:3
  };

  advanceOfficeClock(time,3,()=>{},()=>{});

  assert.equal(time.day,2);
  assert.equal(time.hour,0);
  assert.equal(time.minute,0);
});