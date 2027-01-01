import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OUTSIDE_OBSTACLES,
  HQ_OFFSET_X, HQ_OFFSET_Y,
  OUTSIDE_SPAWN,
  OUTSIDE_DOORS,
  checkOutsideCollision,
  drawOutside
} from '../src/outside.mjs';

import {
  LOBBY_DOORS,
  checkLobbyCollision
} from '../src/lobby.mjs';

import {
  createMapManager,
  areMapsConnected
} from '../src/map-manager.mjs';

import {
  getDoors,
  isValidDoor,
  findNearestDoor,
  requestDoorTravel
} from '../src/door-system.mjs';

test('Outside map is connected to lobby', () => {
  assert.equal(areMapsConnected('lobby', 'outside'), true);
});

test('Outside spawn is safe', () => {
  assert.equal(
    checkOutsideCollision(
      OUTSIDE_SPAWN.x,
      OUTSIDE_SPAWN.y
    ),
    false
  );
});

test('Lobby return spawn is safe', () => {
  assert.equal(checkLobbyCollision(304, 236), false);
});

test('Company building blocks movement', () => {
  const b=OUTSIDE_OBSTACLES.find(o=>o.id==='COMPANY');
  assert.ok(b);
  assert.equal(
    checkOutsideCollision(
      b.x+b.width/2-16,
      b.y+b.height/2-44
    ),
    true
  );
});

test('Outdoor forecourt is walkable', () => {
  assert.equal(checkOutsideCollision(304+HQ_OFFSET_X,200+HQ_OFFSET_Y), false);
});

for (const [x,y] of [
  [-1,100],
  [1889,100],
  [100,-1],
  [100,1033],
  [NaN,100],
  [100,Infinity]
]) {
  test(`Outside rejects invalid position ${x},${y}`, () => {
    assert.equal(checkOutsideCollision(x,y), true);
  });
}

test('Lobby has outdoor exit', () => {
  assert.ok(
    LOBBY_DOORS.some(d => d.destination === 'outside')
  );
});

test('Outside entrance is registered', () => {
  assert.deepEqual(
    getDoors('outside').map(d=>d.destination).sort(),
    ['cafe','finance','gallery','home','hotel','lobby','market','plaza','research-district','restaurant','shops','tower-lobby']
  );
  for(const door of getDoors('outside')){
    assert.ok(isValidDoor(door));
  }
  assert.ok(isValidDoor(OUTSIDE_DOORS[0]));
});

test('Company entrance is approachable', () => {
  const player = {
    x:OUTSIDE_DOORS[0].interactionX-16,
    y:OUTSIDE_DOORS[0].interactionY-36
  };

  assert.equal(
    checkOutsideCollision(player.x,player.y),
    false
  );

  assert.equal(
    findNearestDoor(player,'outside')?.destination,
    'lobby'
  );
});

test('Lobby exit is approachable', () => {
  const player = { x:304, y:282 };

  assert.equal(
    checkLobbyCollision(player.x,player.y),
    false
  );

  assert.equal(
    findNearestDoor(player,'lobby')?.destination,
    'outside'
  );
});

test('Outdoor spawn does not immediately trigger door', () => {
  assert.equal(
    findNearestDoor(OUTSIDE_SPAWN,'outside'),
    null
  );
});

test('Bidirectional travel works', () => {
  const manager = createMapManager({
    initialMap:'lobby',
    availableMaps:['lobby','outside']
  });

  const player = {x:304,y:282};

  const result = requestDoorTravel({
    player,
    door:findNearestDoor(player,'lobby'),
    mapManager:manager
  });

  assert.equal(result.success,true);
  assert.equal(manager.travel('outside'),true);
  assert.equal(manager.travel('lobby'),true);
});

test('Outdoor save restores correctly', () => {
  const options = {
    initialMap:'lobby',
    availableMaps:['lobby','outside']
  };

  const first = createMapManager(options);
  first.travel('outside');

  const second = createMapManager(options);

  assert.equal(second.restore(first.serialize()),true);
  assert.equal(second.getCurrentMapId(),'outside');
  assert.equal(second.getPreviousMapId(),'lobby');
});

test('Outside renderer preserves player and draws once', () => {
  let calls = 0;
  let rectangles = 0;

  const ctx = {
    save(){},
    restore(){},
    translate(){},
    scale(){},
    drawImage(){},
    fillRect(){ rectangles++; },
    fillText(){}
  };

  const player = {...OUTSIDE_SPAWN};
  const original = {...player};

  drawOutside(ctx,player,() => calls++);

  assert.equal(calls,1);
  assert.ok(rectangles > 100);
  assert.deepEqual(player,original);
});

test('Outside renderer supports no player', () => {
  const ctx = {
    save(){},
    restore(){},
    translate(){},
    scale(){},
    drawImage(){},
    fillRect(){},
    fillText(){}
  };

  assert.doesNotThrow(() => drawOutside(ctx,null));
});