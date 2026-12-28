import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAFE_SPAWN,
  CAFE_RETURN_SPAWN,
  CAFE_FURNITURE,
  checkCafeCollision,
  drawCafe
} from '../src/cafe.mjs';

import {
  checkOutsideCollision
} from '../src/outside.mjs';

import {
  createMapManager,
  areMapsConnected
} from '../src/map-manager.mjs';

import {
  findNearestDoor,
  getDoors,
  isValidDoor
} from '../src/door-system.mjs';

test('Cafe map connection',()=>{
  assert.ok(areMapsConnected('outside','cafe'));
});

test('Cafe entrance spawn is safe',()=>{
  assert.equal(checkCafeCollision(
    CAFE_SPAWN.x,CAFE_SPAWN.y
  ),false);
});

test('Outside return spawn is safe',()=>{
  assert.equal(checkOutsideCollision(
    CAFE_RETURN_SPAWN.x,
    CAFE_RETURN_SPAWN.y
  ),false);
});

test('Outside cafe door is valid',()=>{
  const door=getDoors('outside').find(
    d=>d.destination==='cafe'
  );

  assert.ok(isValidDoor(door));
});

test('Cafe door is reachable',()=>{
  const door=findNearestDoor(
    CAFE_RETURN_SPAWN,'outside'
  );

  assert.equal(door?.destination,'cafe');
});

test('Cafe exit is reachable',()=>{
  const door=findNearestDoor(
    {x:304,y:284},'cafe'
  );

  assert.equal(door?.destination,'outside');
});

test('Cafe round trip',()=>{
  const manager=createMapManager({
    initialMap:'outside',
    availableMaps:['outside','cafe']
  });

  assert.ok(manager.travel('cafe'));
  assert.ok(manager.travel('outside'));
});

test('Cafe save restoration',()=>{
  const options={
    initialMap:'outside',
    availableMaps:['outside','cafe']
  };

  const first=createMapManager(options);

  first.travel('cafe');

  const second=createMapManager(options);

  assert.ok(second.restore(first.serialize()));
  assert.equal(second.getCurrentMapId(),'cafe');
});

test('Cafe furniture blocks movement',()=>{
  for(const o of CAFE_FURNITURE) {
    assert.equal(checkCafeCollision(
      o.x+o.width/2-16,
      o.y+o.height/2-44
    ),true,o.id);
  }
});

test('Cafe boundaries',()=>{
  for(const [x,y] of [
    [-1,100],[610,100],
    [100,0],[100,340]
  ]) {
    assert.equal(checkCafeCollision(x,y),true);
  }
});

test('Cafe renderer',()=>{
  let depth=0;
  let draws=0;
  let players=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isFinite));
      assert.ok(w>=0&&h>=0);
      draws++;
    },
    fillText(){}
  };

  drawCafe(ctx,CAFE_SPAWN,()=>players++);

  assert.equal(depth,0);
  assert.equal(players,1);
  assert.ok(draws>500);
});