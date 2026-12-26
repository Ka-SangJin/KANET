import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAFETERIA_SPAWN,
  CAFETERIA_DOORS,
  CAFETERIA_FURNITURE,
  checkCafeteriaCollision,
  drawCafeteria
} from '../src/cafeteria.mjs';

import {
  RESTROOM_SPAWN,
  RESTROOM_DOORS,
  RESTROOM_FURNITURE,
  checkRestroomCollision,
  drawRestroom
} from '../src/restroom.mjs';

import {
  getDoors,
  isValidDoor,
  findNearestDoor,
  requestDoorTravel
} from '../src/door-system.mjs';

import { createMapManager } from '../src/map-manager.mjs';

const rooms = [
  {
    id: 'cafeteria',
    spawn: CAFETERIA_SPAWN,
    doors: CAFETERIA_DOORS,
    furniture: CAFETERIA_FURNITURE,
    collision: checkCafeteriaCollision,
    draw: drawCafeteria,
    count: 14
  },
  {
    id: 'restroom',
    spawn: RESTROOM_SPAWN,
    doors: RESTROOM_DOORS,
    furniture: RESTROOM_FURNITURE,
    collision: checkRestroomCollision,
    draw: drawRestroom,
    count: 8
  }
];

function manager(initialMap = 'hallway') {
  return createMapManager({
    initialMap,
    availableMaps: [
      'office',
      'hallway',
      'server-room',
      'meeting-room',
      'lounge',
      'cafeteria',
      'restroom'
    ]
  });
}

for (const room of rooms) {
  const { id, spawn, doors, furniture, collision, draw } = room;

  test(`${id}: safe spawn`, () => {
    assert.equal(collision(spawn.x, spawn.y), false);
  });

  test(`${id}: furniture count`, () => {
    assert.equal(furniture.length, room.count);
  });

  test(`${id}: unique furniture IDs`, () => {
    assert.equal(
      new Set(furniture.map(obj => obj.id)).size,
      furniture.length
    );
  });

  for (const obj of furniture) {
    test(`${id}: ${obj.id} collision`, () => {
      assert.equal(
        collision(
          obj.x + obj.width / 2 - 16,
          obj.y + obj.height / 2 - 44
        ),
        true
      );
    });
  }

  test(`${id}: central aisle`, () => {
    for (let y = 44; y <= 292; y += 4) {
      assert.equal(collision(304, y), false);
    }
  });

  test(`${id}: room boundaries`, () => {
    for (const [x, y] of [
      [31, 100],
      [577, 100],
      [100, 43],
      [100, 293]
    ]) {
      assert.equal(collision(x, y), true);
    }
  });

  test(`${id}: invalid coordinates`, () => {
    assert.equal(collision(NaN, 100), true);
    assert.equal(collision(100, Infinity), true);
  });

  test(`${id}: hallway entrance`, () => {
    assert.ok(
      getDoors('hallway').some(
        door => door.destination === id
      )
    );
  });

  test(`${id}: exit registered`, () => {
    assert.equal(getDoors(id).length, 1);
    assert.equal(isValidDoor(doors[0]), true);
  });

  test(`${id}: exit detection`, () => {
    assert.equal(
      findNearestDoor({ x: 304, y: 44 }, id)
        ?.destination,
      'hallway'
    );
  });

  test(`${id}: distant exit blocked`, () => {
    assert.equal(
      findNearestDoor({ x: 304, y: 240 }, id),
      null
    );
  });

  test(`${id}: entrance travel`, () => {
    const map = manager();

    assert.equal(map.travel(id), true);
    assert.equal(map.getCurrentMapId(), id);
  });

  test(`${id}: return travel`, () => {
    const map = manager(id);

    const result = requestDoorTravel({
      player: { x: 304, y: 44 },
      door: doors[0],
      mapManager: map
    });

    assert.equal(result.success, true);
    assert.equal(map.travel(result.destination), true);
  });

  test(`${id}: invalid direct travel blocked`, () => {
    assert.equal(manager(id).travel('server-room'), false);
  });

  test(`${id}: save and restore`, () => {
    const map = manager();
    map.travel(id);

    const restored = manager();

    assert.equal(restored.restore(map.serialize()), true);
    assert.equal(restored.getCurrentMapId(), id);
  });

  test(`${id}: reset`, () => {
    const map = manager(id);
    map.reset();

    assert.equal(map.getCurrentMapId(), 'office');
  });

  test(`${id}: canvas rendering`, () => {
    let rectangles = 0;
    let players = 0;

    const ctx = {
      save() {},
      restore() {},
      fillRect() { rectangles++; },
      fillText() {}
    };

    draw(ctx, { x: 304, y: 102, height: 48 }, () => players++);

    assert.ok(rectangles > 100);
    assert.equal(players, 1);
    assert.doesNotThrow(() => draw(ctx));
  });
}