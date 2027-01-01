import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_ELEVATOR_ID,HQ_FLOORS,HQ_LIFT_STOPS,HQ_LIFT_ROOM,
  getHQLiftFloor,getHQLiftStop,getHQSpawn,
  getHQTravelSpawn,getHQMovementRoom,
  checkHQCollision,drawHQCampus
} from '../src/hq-campus.mjs';

import {
  EXTERIOR_WARP_DESTINATIONS,
  isExteriorWarpDestination,getQuickTravelTarget,
  createWarpStore
} from '../src/warp-system.mjs';

import {
  getExteriorWarpSpawn,getDoors,isNearDoor
} from '../src/door-system.mjs';

import {checkOutsideCollision} from '../src/outside.mjs';

import {
  createMapManager,getAllMaps,areMapsConnected
} from '../src/map-manager.mjs';

function setup(initialMap='office'){
  return {
    manager:createMapManager({
      initialMap,
      availableMaps:getAllMaps().map(m=>m.id)
    }),
    store:createWarpStore()
  };
}

test('Five elevator floor selections',()=>{
  assert.equal(HQ_LIFT_STOPS.length,5);
  assert.equal(getHQLiftStop(1).id,'lobby');
  assert.equal(getHQLiftStop(5).id,'hq-security');
});

test('Invalid floor rejected',()=>{
  for(const floor of [0,6,-1,NaN,'2']){
    assert.equal(getHQLiftStop(floor),null);
  }
});

test('Single compact elevator cabin',()=>{
  assert.deepEqual(
    getHQMovementRoom(HQ_ELEVATOR_ID),
    HQ_LIFT_ROOM
  );

  assert.equal(checkHQCollision(HQ_ELEVATOR_ID,32,100),true);
  assert.equal(checkHQCollision(HQ_ELEVATOR_ID,500,100),true);
  assert.equal(checkHQCollision(HQ_ELEVATOR_ID,304,320),true);

  const p=getHQSpawn(HQ_ELEVATOR_ID);
  assert.equal(checkHQCollision(HQ_ELEVATOR_ID,p.x,p.y),false);
});

test('All floor links use one physical elevator door',()=>{
  const doors=getDoors(HQ_ELEVATOR_ID);

  assert.equal(doors.length,5);
  assert.equal(new Set(doors.map(d=>d.interactionX)).size,1);
  assert.equal(new Set(doors.map(d=>d.interactionY)).size,1);
});

for(const stop of HQ_LIFT_STOPS){
  test(stop.floor+'F: valid destination',()=>{
    assert.equal(getHQLiftFloor(stop.id),stop.floor);
    assert.ok(areMapsConnected(HQ_ELEVATOR_ID,stop.id));
  });

  test(stop.floor+'F: safe elevator entry',()=>{
    const p=getHQTravelSpawn(HQ_ELEVATOR_ID,stop.id);
    assert.ok(p);
    assert.equal(checkHQCollision(HQ_ELEVATOR_ID,p.x,p.y),false);
  });

  test(stop.floor+'F: destination travels correctly',()=>{
    const {manager}=setup(stop.id);

    assert.ok(manager.travel(HQ_ELEVATOR_ID));
    assert.equal(
      getHQLiftFloor(manager.getPreviousMapId()),
      stop.floor
    );

    assert.ok(manager.travel(stop.id));
    assert.equal(manager.getCurrentMapId(),stop.id);
  });

  test(stop.floor+'F: indicator renders correct floor',()=>{
    const labels=[];

    const ctx={
      save(){},
      restore(){},
      fillRect(){},
      fillText(value){labels.push(value)}
    };

    drawHQCampus(
      ctx,HQ_ELEVATOR_ID,
      getHQSpawn(HQ_ELEVATOR_ID),
      ()=>{},stop.floor
    );

    assert.ok(labels.includes(stop.floor+'F'));
  });
}

test('Elevator remains compatible with older map saves',()=>{
  const {manager}=setup('hq-cloud');

  assert.ok(manager.travel(HQ_ELEVATOR_ID));

  const saved=manager.serialize();
  const restored=setup().manager;

  assert.ok(restored.restore(saved));
  assert.equal(restored.getCurrentMapId(),HQ_ELEVATOR_ID);
  assert.equal(getHQLiftFloor(restored.getPreviousMapId()),2);
});

for(const id of EXTERIOR_WARP_DESTINATIONS){
  test(id+': resolves to outdoor map',()=>{
    assert.equal(getQuickTravelTarget(id),'outside');
  });

  test(id+': walkable exterior entrance',()=>{
    const door=getDoors('outside').find(
      d=>d.destination===id
    );

    assert.ok(door);

    const spawn=getExteriorWarpSpawn(
      id,checkOutsideCollision
    );

    assert.ok(spawn,id);
    assert.equal(checkOutsideCollision(spawn.x,spawn.y),false);
    assert.ok(isNearDoor(spawn,door));
  });

  test(id+': unvisited building stays locked',()=>{
    const {manager,store}=setup('outside');

    assert.equal(store.canWarp(manager,id),false);
  });

  test(id+': visited building supports same-city travel',()=>{
    const {manager,store}=setup('outside');

    store.visit(id);

    assert.equal(store.canWarp(manager,id),true);
  });

  test(id+': interior can warp to its own exterior',()=>{
    const {manager,store}=setup(id);

    store.visit(id);

    assert.equal(store.canWarp(manager,id),true);

    const item=store.getDestinations(manager)
      .find(m=>m.id===id);

    assert.equal(item.exterior,true);
    assert.equal(item.current,false);
  });
}

test('Completely blocked exterior rejected',()=>{
  assert.equal(
    getExteriorWarpSpawn('restaurant',()=>true),
    null
  );
});

test('Company interiors retain actual destination',()=>{
  for(const id of [
    'office','lobby','hallway','server-room',
    'meeting-room','ceo-office','hq-elevator',
    ...HQ_FLOORS.map(f=>f.id)
  ]){
    assert.equal(isExteriorWarpDestination(id),false);
    assert.equal(getQuickTravelTarget(id),id);
  }
});

test('Hotel room retains separate destination',()=>{
  assert.equal(getQuickTravelTarget('hotel-room'),'hotel-room');
});

test('Unavailable outdoor map prevents exterior warp',()=>{
  const manager=createMapManager({
    availableMaps:['office','cafe']
  });

  const store=createWarpStore();
  store.visit('cafe');

  assert.equal(store.canWarp(manager,'cafe'),false);
});

test('Ordinary current map remains unavailable',()=>{
  const {manager,store}=setup('office');
  assert.equal(store.canWarp(manager,'office'),false);
});

test('Existing warp history remains compatible',()=>{
  const {store}=setup();

  store.visit('cafe');
  store.visit('restaurant');

  const restored=createWarpStore();

  assert.ok(restored.restore(store.serialize()));
  assert.ok(restored.has('cafe'));
  assert.ok(restored.has('restaurant'));
});