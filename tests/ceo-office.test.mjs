import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CEO_OFFICE_SPAWN,
  CEO_OFFICE_DOORS,
  CEO_OFFICE_FURNITURE,
  checkCEOOfficeCollision,
  drawCEOOffice
} from '../src/ceo-office.mjs';

import {
  createMapManager,
  getMap,
  MAP_VERSION
} from '../src/map-manager.mjs';

import {
  getDoors,
  findNearestDoor,
  requestDoorTravel,
  isValidDoor
} from '../src/door-system.mjs';

import {
  checkHallwayCollision
} from '../src/hallway.mjs';

function manager(initialMap = 'hallway') {
  return createMapManager({
    initialMap,
    availableMaps: ['office', 'hallway', 'ceo-office']
  });
}

test('CEO office registered', () => {
  assert.equal(getMap('ceo-office').name, '사장실');
});

test('CEO office spawn is safe', () => {
  assert.equal(checkCEOOfficeCollision(
    CEO_OFFICE_SPAWN.x,
    CEO_OFFICE_SPAWN.y
  ), false);
});

test('Furniture IDs are unique', () => {
  const ids = CEO_OFFICE_FURNITURE.map(obj => obj.id);
  assert.equal(new Set(ids).size, ids.length);
});

for (const obj of CEO_OFFICE_FURNITURE) {
  test(`${obj.id}: blocks movement`, () => {
    assert.equal(checkCEOOfficeCollision(
      obj.x + obj.width / 2 - 16,
      obj.y + obj.height / 2 - 44
    ), true);
  });
}

for (const [x, y] of [
  [0, 100],
  [600, 100],
  [300, 0],
  [300, 320],
  [NaN, 100],
  [300, Infinity]
]) {
  test(`Invalid position ${x}, ${y}`, () => {
    assert.equal(checkCEOOfficeCollision(x, y), true);
  });
}

test('Central walking aisle is clear', () => {
  for (let y = 44; y <= 292; y += 4) {
    assert.equal(checkCEOOfficeCollision(304, y), false);
  }
});

test('CEO furniture is immutable', () => {
  assert.ok(Object.isFrozen(CEO_OFFICE_FURNITURE));
  assert.ok(CEO_OFFICE_FURNITURE.every(Object.isFrozen));
});

test('Hallway entrance is approachable', () => {
  const player = { x: 544, y: 285 };

  assert.equal(checkHallwayCollision(player.x, player.y), false);

  assert.equal(
    findNearestDoor(player, 'hallway').destination,
    'ceo-office'
  );
});

test('Hallway return position is safe', () => {
  assert.equal(checkHallwayCollision(544, 240), false);
  assert.equal(findNearestDoor({ x: 544, y: 240 }, 'hallway'), null);
});

test('CEO exit is valid', () => {
  assert.equal(isValidDoor(CEO_OFFICE_DOORS[0]), true);
});

test('CEO exit is approachable', () => {
  assert.equal(
    findNearestDoor({ x: 304, y: 44 }, 'ceo-office').destination,
    'hallway'
  );
});

test('Distant player cannot use exit', () => {
  assert.equal(
    findNearestDoor({ x: 304, y: 250 }, 'ceo-office'),
    null
  );
});

test('Actual door travel request', () => {
  const map = manager();

  const door = getDoors('hallway').find(
    obj => obj.destination === 'ceo-office'
  );

  const result = requestDoorTravel({
    player: { x: 544, y: 285 },
    door,
    mapManager: map
  });

  assert.equal(result.success, true);
  assert.equal(map.travel(result.destination), true);
  assert.equal(map.getCurrentMapId(), 'ceo-office');
});

test('Round trip through hallway', () => {
  const map = manager();

  assert.equal(map.travel('ceo-office'), true);
  assert.equal(map.travel('hallway'), true);
});

test('Direct office travel blocked', () => {
  assert.equal(manager('ceo-office').travel('office'), false);
});

test('CEO office survives save restoration', () => {
  const map = manager('ceo-office');
  const restored = manager();

  assert.equal(restored.restore(map.serialize()), true);
  assert.equal(restored.getCurrentMapId(), 'ceo-office');
});

test('Old save remains compatible', () => {
  const map = manager();

  assert.equal(map.restore({
    version: MAP_VERSION,
    mapId: 'office'
  }), true);

  assert.equal(map.getCurrentMapId(), 'office');
});

test('New game resets CEO office', () => {
  const map = manager('ceo-office');

  map.reset();

  assert.equal(map.getCurrentMapId(), 'office');
});

test('CEO office renders distinct room', () => {
  let rectangles = 0;
  let players = 0;
  const labels = [];

  const ctx = {
    save() {},
    restore() {},
    fillRect() { rectangles++; },
    fillText(value) { labels.push(value); }
  };

  drawCEOOffice(ctx, CEO_OFFICE_SPAWN, () => players++);

  assert.ok(rectangles > 100);
  assert.equal(players, 1);
  assert.ok(labels.includes('가상진 대표이사'));
});

test('Rendering without player', () => {
  assert.doesNotThrow(() => drawCEOOffice({
    save() {},
    restore() {},
    fillRect() {},
    fillText() {}
  }));
});