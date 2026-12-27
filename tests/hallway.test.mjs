import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMapManager,
  areMapsConnected
} from '../src/map-manager.mjs';

import {
  HALLWAY_ROOM,
  HALLWAY_SPAWN,
  HALLWAY_DOORS,
  HALLWAY_OBSTACLES,
  checkHallwayCollision,
  drawHallway
} from '../src/hallway.mjs';

import {
  findNearestDoor,
  getDoors,
  isValidDoor,
  requestDoorTravel
} from '../src/door-system.mjs';

import {
  createMapTransition
} from '../src/map-transition.mjs';

function world() {
  return createMapManager({
    availableMaps: ['office', 'hallway']
  });
}

test('Hallway 01 - room width', () => {
  assert.equal(HALLWAY_ROOM.width, 576);
});

test('Hallway 02 - room height', () => {
  assert.equal(HALLWAY_ROOM.height, 320);
});

test('Hallway 03 - eight doors', () => {
  assert.equal(HALLWAY_DOORS.length, 8);
});

test('Hallway 04 - five obstacles', () => {
  assert.equal(HALLWAY_OBSTACLES.length, 5);
});

test('Hallway 05 - registered doors', () => {
  assert.equal(getDoors('hallway').length, 8);
});

test('Hallway 06 - valid spawn', () => {
  assert.equal(
    checkHallwayCollision(
      HALLWAY_SPAWN.x,
      HALLWAY_SPAWN.y
    ),
    false
  );
});

test('Hallway 07 - left boundary', () => {
  assert.equal(checkHallwayCollision(10, 120), true);
});

test('Hallway 08 - right boundary', () => {
  assert.equal(checkHallwayCollision(600, 120), true);
});

test('Hallway 09 - upper boundary', () => {
  assert.equal(checkHallwayCollision(300, 10), true);
});

test('Hallway 10 - lower boundary', () => {
  assert.equal(checkHallwayCollision(300, 320), true);
});

test('Hallway 11 - bench collision', () => {
  assert.equal(checkHallwayCollision(300, 225), true);
});

test('Hallway 12 - left plant collision', () => {
  assert.equal(checkHallwayCollision(38, 98), true);
});

test('Hallway 13 - right plant collision', () => {
  assert.equal(checkHallwayCollision(568, 98), true);
});

test('Hallway 14 - water dispenser collision', () => {
  assert.equal(checkHallwayCollision(40, 180), true);
});

test('Hallway 15 - extinguisher collision', () => {
  assert.equal(checkHallwayCollision(570, 182), true);
});

test('Hallway 16 - central path open', () => {
  assert.equal(checkHallwayCollision(300, 150), false);
});

test('Hallway 17 - invalid coordinates', () => {
  assert.equal(checkHallwayCollision(NaN, 50), true);
  assert.equal(checkHallwayCollision(50, Infinity), true);
});

test('Hallway 18 - all doors valid', () => {
  for (const door of HALLWAY_DOORS) {
    assert.equal(isValidDoor(door), true);
  }
});

test('Hallway 19 - unique door IDs', () => {
  const ids = HALLWAY_DOORS.map(door => door.id);

  assert.equal(new Set(ids).size, 8);
});

test('Hallway 20 - valid destinations', () => {
  for (const door of HALLWAY_DOORS) {
    assert.equal(
      areMapsConnected('hallway', door.destination),
      true
    );
  }
});

test('Hallway 21 - office door detected', () => {
  const door = findNearestDoor(
    { x: 304, y: 50 },
    'hallway'
  );

  assert.equal(door.destination, 'office');
});

test('Hallway 22 - lobby door detected', () => {
  const door = findNearestDoor(
    { x: 448, y: 285 },
    'hallway'
  );

  assert.equal(door.destination, 'lobby');
});

test('Hallway 23 - spawn outside interaction range', () => {
  assert.equal(
    findNearestDoor(HALLWAY_SPAWN, 'hallway'),
    null
  );
});

test('Hallway 24 - all doors approachable', () => {
  for (const door of HALLWAY_DOORS) {
    const player = {
      x: door.interactionX - 16,
      y: door.side === 'top' ? 50 : 285
    };

    assert.equal(
      checkHallwayCollision(player.x, player.y),
      false
    );

    assert.equal(
      findNearestDoor(player, 'hallway').id,
      door.id
    );
  }
});

test('Hallway 25 - office to hallway', () => {
  const manager = world();

  assert.equal(manager.travel('hallway'), true);

  assert.equal(
    manager.getCurrentMapId(),
    'hallway'
  );
});

test('Hallway 26 - return to office', () => {
  const manager = world();

  manager.travel('hallway');

  assert.equal(manager.travel('office'), true);
  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Hallway 27 - unfinished server room blocked', () => {
  const manager = world();

  manager.travel('hallway');

  assert.equal(manager.travel('server-room'), false);
});

test('Hallway 28 - door travel request', () => {
  const manager = world();

  const player = { x: 304, y: 50 };

  const result = requestDoorTravel({
    player,
    door: findNearestDoor(player, 'office'),
    mapManager: manager
  });

  assert.equal(result.success, true);
  assert.equal(result.destination, 'hallway');
});

test('Hallway 29 - saved location restored', () => {
  const manager = world();

  manager.travel('hallway');

  const saved = JSON.parse(
    JSON.stringify(manager.serialize())
  );

  const restored = world();

  restored.restore(saved);

  assert.equal(
    restored.getCurrentMapId(),
    'hallway'
  );
});

test('Hallway 30 - legacy office save supported', () => {
  const manager = world();

  manager.restore(undefined);

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Hallway 31 - new game returns to office', () => {
  const manager = world();

  manager.travel('hallway');
  manager.reset();

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Hallway 32 - fade transition integration', () => {
  const manager = world();

  const transition = createMapTransition();

  manager.beginTransition('hallway');

  transition.start({
    target: 'hallway',

    switchMap() {
      return manager.finishTransition();
    }
  });

  transition.update(0.1);

  assert.equal(manager.getCurrentMapId(), 'office');

  transition.update(1);

  assert.equal(manager.getCurrentMapId(), 'hallway');
  assert.equal(transition.isActive(), false);
});

test('Hallway 33 - repeated round trips', () => {
  const manager = world();

  for (let i = 0; i < 100; i++) {
    assert.equal(manager.travel('hallway'), true);
    assert.equal(manager.travel('office'), true);
  }

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Hallway 34 - renderer draws player once', () => {
  let playerDraws = 0;
  let rectangles = 0;

  const ctx = {
    save() {},
    restore() {},
    fillText() {},

    fillRect() {
      rectangles++;
    }
  };

  drawHallway(
    ctx,
    { ...HALLWAY_SPAWN },
    () => {
      playerDraws++;
    }
  );

  assert.equal(playerDraws, 1);
  assert.ok(rectangles > 100);
});

test('Hallway 35 - renderer does not mutate player', () => {
  const player = {
    ...HALLWAY_SPAWN
  };

  const original = { ...player };

  drawHallway(
    {
      save() {},
      restore() {},
      fillText() {},
      fillRect() {}
    },
    player,
    () => {}
  );

  assert.deepEqual(player, original);
});