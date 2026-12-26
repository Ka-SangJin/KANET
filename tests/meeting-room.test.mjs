import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MEETING_ROOM_SPAWN,
  MEETING_ROOM_DOORS,
  MEETING_TABLE,
  MEETING_CHAIRS,
  MEETING_OBSTACLES,
  checkMeetingRoomCollision,
  drawMeetingRoom
} from '../src/meeting-room.mjs';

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
      'meeting-room'
    ]
  });
}

test('Meeting room spawn is collision-free', () => {
  assert.equal(
    checkMeetingRoomCollision(
      MEETING_ROOM_SPAWN.x,
      MEETING_ROOM_SPAWN.y
    ),
    false
  );
});

test('Meeting room has eight chairs', () => {
  assert.equal(MEETING_CHAIRS.length, 8);
});

test('Meeting room has thirteen furniture obstacles', () => {
  assert.equal(MEETING_OBSTACLES.length, 13);
});

test('Conference table blocks player movement', () => {
  assert.equal(
    checkMeetingRoomCollision(
      MEETING_TABLE.x + 20,
      MEETING_TABLE.y - 40
    ),
    true
  );
});

test('Every chair blocks player movement', () => {
  for (const chair of MEETING_CHAIRS) {
    assert.equal(
      checkMeetingRoomCollision(
        chair.x + 4,
        chair.y - 40
      ),
      true
    );
  }
});

test('Every furniture obstacle blocks movement', () => {
  for (const obj of MEETING_OBSTACLES) {
    assert.equal(
      checkMeetingRoomCollision(
        obj.x + obj.width / 2 - 16,
        obj.y + obj.height / 2 - 44
      ),
      true
    );
  }
});

test('Left room boundary', () => {
  assert.equal(checkMeetingRoomCollision(31, 100), true);
});

test('Right room boundary', () => {
  assert.equal(checkMeetingRoomCollision(577, 100), true);
});

test('Top room boundary', () => {
  assert.equal(checkMeetingRoomCollision(100, 43), true);
});

test('Bottom room boundary', () => {
  assert.equal(checkMeetingRoomCollision(100, 293), true);
});

test('Invalid player coordinates are rejected', () => {
  assert.equal(checkMeetingRoomCollision(NaN, 100), true);
  assert.equal(checkMeetingRoomCollision(100, Infinity), true);
});

test('Left walking aisle is accessible', () => {
  for (let y = 44; y <= 292; y += 4) {
    assert.equal(
      checkMeetingRoomCollision(110, y),
      false
    );
  }
});

test('Right walking aisle is accessible', () => {
  for (let y = 44; y <= 292; y += 4) {
    assert.equal(
      checkMeetingRoomCollision(490, y),
      false
    );
  }
});

test('Meeting room exit is registered', () => {
  assert.equal(getDoors('meeting-room').length, 1);
  assert.equal(isValidDoor(MEETING_ROOM_DOORS[0]), true);
});

test('Hallway has meeting room entrance', () => {
  assert.ok(
    getDoors('hallway').some(
      door => door.destination === 'meeting-room'
    )
  );
});

test('Meeting room exit can be detected', () => {
  const door = findNearestDoor(
    { x: 304, y: 44 },
    'meeting-room'
  );

  assert.equal(door?.destination, 'hallway');
});

test('Distant player cannot use exit', () => {
  assert.equal(
    findNearestDoor(
      { x: 110, y: 240 },
      'meeting-room'
    ),
    null
  );
});

test('Hallway to meeting room travel', () => {
  const map = manager();

  assert.equal(map.travel('meeting-room'), true);
  assert.equal(map.getCurrentMapId(), 'meeting-room');
});

test('Meeting room to hallway travel', () => {
  const map = manager('meeting-room');

  const result = requestDoorTravel({
    player: { x: 304, y: 44 },
    door: MEETING_ROOM_DOORS[0],
    mapManager: map
  });

  assert.equal(result.success, true);
  assert.equal(map.travel(result.destination), true);
  assert.equal(map.getCurrentMapId(), 'hallway');
});

test('Direct travel from meeting room to server room blocked', () => {
  assert.equal(
    manager('meeting-room').travel('server-room'),
    false
  );
});

test('Meeting room save and restore', () => {
  const map = manager();

  map.travel('meeting-room');

  const restored = manager();

  assert.equal(restored.restore(map.serialize()), true);
  assert.equal(restored.getCurrentMapId(), 'meeting-room');
  assert.equal(restored.getPreviousMapId(), 'hallway');
});

test('New game resets map to office', () => {
  const map = manager('meeting-room');

  map.reset();

  assert.equal(map.getCurrentMapId(), 'office');
});

test('Meeting room renders without error', () => {
  let playerDraws = 0;
  let rectangles = 0;

  const ctx = {
    save() {},
    restore() {},
    fillRect() { rectangles++; },
    fillText() {}
  };

  drawMeetingRoom(
    ctx,
    { x: 110, y: 100, height: 48 },
    () => playerDraws++
  );

  assert.ok(rectangles > 100);
  assert.equal(playerDraws, 1);
});

test('Meeting room renders without player', () => {
  const ctx = {
    save() {},
    restore() {},
    fillRect() {},
    fillText() {}
  };

  assert.doesNotThrow(() => drawMeetingRoom(ctx));
});