import { checkCafeCollision } from '../src/cafe.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

import { createRoomNPCStore, ROOM_NPC_DEFINITIONS } from '../src/room-npcs.mjs';
import { getNPCSchedule } from '../src/npc-schedule.mjs';
import { getDoors } from '../src/door-system.mjs';

import { checkHallwayCollision } from '../src/hallway.mjs';
import { checkServerRoomCollision } from '../src/server-room.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkLobbyCollision } from '../src/lobby.mjs';
import { checkCEOOfficeCollision } from '../src/ceo-office.mjs';

const checks = {
  cafe: checkCafeCollision,
  hallway: checkHallwayCollision,
  'server-room': checkServerRoomCollision,
  'meeting-room': checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  lobby: checkLobbyCollision,
  'ceo-office': checkCEOOfficeCollision
};

const maps = Object.keys(checks);

function getAll(store) {
  return maps.flatMap(map => store.getNPCs(map));
}

function validate(store, hour) {
  const all = getAll(store);

  assert.equal(all.length, ROOM_NPC_DEFINITIONS.length);
  assert.equal(new Set(all.map(n => n.id)).size, ROOM_NPC_DEFINITIONS.length);

  for (const npc of all) {
    const expected = getNPCSchedule(npc.id, hour);

    assert.equal(npc.mapId, expected.mapId);
    assert.equal(npc.activity, expected.activity);

    assert.equal(
      checks[npc.mapId](npc.x, npc.y),
      false
    );

    for (const door of getDoors(npc.mapId)) {
      assert.ok(Math.hypot(
        npc.x + 16 - door.interactionX,
        npc.y + 44 - door.interactionY
      ) >= 64);
    }

    for (const other of all) {
      if (
        npc.id === other.id ||
        npc.mapId !== other.mapId
      ) continue;

      assert.ok(
        Math.hypot(
          npc.x - other.x,
          npc.y - other.y
        ) >= 48
      );
    }
  }
}

const dailyStore = createRoomNPCStore();

for (let hour = 0; hour < 24; hour += 0.25) {
  test(`Daily schedule ${hour}: safe placement`, () => {
    dailyStore.syncSchedule(hour);
    validate(dailyStore, hour);
  });
}

test('Six NPCs gather for lunch', () => {
  const store = createRoomNPCStore();

  assert.equal(store.syncSchedule(12), true);
  assert.equal(store.getNPCs('cafeteria').length, 6);
});

test('Security patrol moves to hallway', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(10);

  assert.equal(
    store.getNPC('security').mapId,
    'hallway'
  );
});

test('NPCs return after lunch', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(12);
  store.syncSchedule(13);

  validate(store, 13);

  assert.equal(
    store.getNPCs('cafeteria').length,
    1
  );
});

test('Unchanged schedule preserves positions', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  const before = JSON.stringify(getAll(store));

  assert.equal(store.syncSchedule(9.1), false);
  assert.equal(JSON.stringify(getAll(store)), before);
});

test('NPCs avoid player during schedule change', () => {
  const store = createRoomNPCStore();

  const player = { x: 304, y: 160 };

  store.syncSchedule(12, 'cafeteria', player);

  for (const npc of store.getNPCs('cafeteria')) {
    assert.ok(
      Math.hypot(
        npc.x - player.x,
        npc.y - player.y
      ) >= 48
    );
  }
});

test('Reset restores original room', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(12);
  store.reset();

  assert.equal(
    store.getNPC('infra_engineer').mapId,
    'server-room'
  );
});

test('Schedule works again after reset', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(12);
  store.reset();

  assert.equal(store.syncSchedule(12), true);

  validate(store, 12);
});

test('Midnight rollover', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(23.75);
  store.syncSchedule(24);

  validate(store, 0);
});

test('Invalid hour is rejected', () => {
  const store = createRoomNPCStore();

  assert.equal(store.syncSchedule(NaN), false);
});