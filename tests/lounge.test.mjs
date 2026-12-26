import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LOUNGE_SPAWN,
  LOUNGE_DOORS,
  LOUNGE_FURNITURE,
  checkLoungeCollision,
  drawLounge
} from '../src/lounge.mjs';

import {
  getDoors,
  isValidDoor,
  findNearestDoor,
  requestDoorTravel
} from '../src/door-system.mjs';

import {
  createMapManager
} from '../src/map-manager.mjs';

function manager(initialMap = 'hallway') {
  return createMapManager({
    initialMap,
    availableMaps: [
      'office',
      'hallway',
      'server-room',
      'meeting-room',
      'lounge'
    ]
  });
}

test('Lounge spawn is safe', () => {
  assert.equal(
    checkLoungeCollision(LOUNGE_SPAWN.x, LOUNGE_SPAWN.y),
    false
  );
});

test('Lounge contains eleven furniture objects', () => {
  assert.equal(LOUNGE_FURNITURE.length, 11);
});

test('Furniture IDs are unique', () => {
  assert.equal(
    new Set(LOUNGE_FURNITURE.map(obj => obj.id)).size,
    LOUNGE_FURNITURE.length
  );
});

for (const obj of LOUNGE_FURNITURE) {
  test(`${obj.id} collision`, () => {
    assert.equal(
      checkLoungeCollision(
        obj.x + obj.width / 2 - 16,
        obj.y + obj.height / 2 - 44
      ),
      true
    );
  });
}

test('Central walking aisle is accessible', () => {
  for (let y = 44; y <= 292; y += 4) {
    assert.equal(checkLoungeCollision(304, y), false);
  }
});

test('Room boundaries block movement', () => {
  for (const [x, y] of [
    [31, 100],
    [577, 100],
    [100, 43],
    [100, 293]
  ]) {
    assert.equal(checkLoungeCollision(x, y), true);
  }
});

test('Invalid coordinates rejected', () => {
  assert.equal(checkLoungeCollision(NaN, 100), true);
  assert.equal(checkLoungeCollision(100, Infinity), true);
});

test('Hallway entrance registered', () => {
  assert.ok(
    getDoors('hallway').some(
      door => door.destination === 'lounge'
    )
  );
});

test('Lounge exit registered', () => {
  assert.equal(getDoors('lounge').length, 1);
  assert.equal(isValidDoor(LOUNGE_DOORS[0]), true);
});

test('Lounge exit detected', () => {
  assert.equal(
    findNearestDoor({ x: 304, y: 44 }, 'lounge')
      ?.destination,
    'hallway'
  );
});

test('Distant player cannot use exit', () => {
  assert.equal(
    findNearestDoor({ x: 304, y: 240 }, 'lounge'),
    null
  );
});

test('Hallway to lounge travel', () => {
  const map = manager();

  assert.equal(map.travel('lounge'), true);
  assert.equal(map.getCurrentMapId(), 'lounge');
});

test('Lounge to hallway travel', () => {
  const map = manager('lounge');

  const result = requestDoorTravel({
    player: { x: 304, y: 44 },
    door: LOUNGE_DOORS[0],
    mapManager: map
  });

  assert.equal(result.success, true);
  assert.equal(map.travel(result.destination), true);
});

test('Direct lounge to server room travel blocked', () => {
  assert.equal(
    manager('lounge').travel('server-room'),
    false
  );
});

test('Lounge save and restore', () => {
  const map = manager();

  map.travel('lounge');

  const restored = manager();

  assert.equal(restored.restore(map.serialize()), true);
  assert.equal(restored.getCurrentMapId(), 'lounge');
});

test('Reset returns to office', () => {
  const map = manager('lounge');

  map.reset();

  assert.equal(map.getCurrentMapId(), 'office');
});

test('Lounge renders furniture and player', () => {
  let rectangles = 0;
  let players = 0;

  const ctx = {
    save() {},
    restore() {},
    fillRect() { rectangles++; },
    fillText() {}
  };

  drawLounge(
    ctx,
    { x: 304, y: 102, height: 48 },
    () => players++
  );

  assert.ok(rectangles > 100);
  assert.equal(players, 1);
});

test('Lounge renders without player', () => {
  const ctx = {
    save() {},
    restore() {},
    fillRect() {},
    fillText() {}
  };

  assert.doesNotThrow(() => drawLounge(ctx));
});