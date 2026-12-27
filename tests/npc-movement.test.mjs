import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { createRoomNPCStore } from '../src/room-npcs.mjs';
import { getDoors } from '../src/door-system.mjs';

import { checkHallwayCollision } from '../src/hallway.mjs';
import { checkServerRoomCollision } from '../src/server-room.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkLobbyCollision } from '../src/lobby.mjs';

const maps = {
  hallway: checkHallwayCollision,
  'server-room': checkServerRoomCollision,
  'meeting-room': checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  lobby: checkLobbyCollision
};

function seededRandom(seed = 12345) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function simulate(store, mapId, seconds, player = null) {
  const random = seededRandom();
  let moved = false;

  for (let i = 0; i < seconds * 20; i++) {
    store.updateMovement(
      0.05,
      mapId,
      player,
      random
    );

    const npcs = store.getNPCs(mapId);

    for (const npc of npcs) {
      assert.equal(
        maps[mapId](npc.x, npc.y),
        false,
        `${npc.id}: furniture collision`
      );

      for (const door of getDoors(mapId)) {
        assert.ok(
          Math.hypot(
            npc.x + 16 - door.interactionX,
            npc.y + 44 - door.interactionY
          ) >= 64,
          `${npc.id}: door blocked`
        );
      }

      for (const other of npcs) {
        if (npc === other) continue;

        assert.ok(
          Math.hypot(
            npc.x - other.x,
            npc.y - other.y
          ) >= 36,
          'NPC overlap'
        );
      }

      if (npc.moving) moved = true;
    }
  }

  return moved;
}

for (const hour of [9, 10, 12, 13, 15, 16, 18]) {
  for (const mapId of Object.keys(maps)) {
    test(`${hour}: ${mapId} movement safety`, () => {
      const store = createRoomNPCStore();

      store.syncSchedule(hour);
      simulate(store, mapId, 20);
    });
  }
}

test('Security actually patrols hallway', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(10);

  assert.equal(
    simulate(store, 'hallway', 60),
    true
  );
});

test('Infrastructure engineer moves while working', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  assert.equal(
    simulate(store, 'server-room', 60),
    true
  );
});

test('Lunch NPC remains stationary', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(12);

  const npc = store.getNPC('infra_engineer');
  const before = { x: npc.x, y: npc.y };

  simulate(store, 'cafeteria', 30);

  assert.equal(npc.x, before.x);
  assert.equal(npc.y, before.y);
});

test('NPC stops near player', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  const npc = store.getNPC('infra_engineer');
  const before = { x: npc.x, y: npc.y };

  simulate(store, 'server-room', 20, {
    x: npc.x + 30,
    y: npc.y
  });

  assert.equal(npc.x, before.x);
  assert.equal(npc.y, before.y);
  assert.equal(npc.moving, false);
  assert.equal(npc.direction, 'right');
});

test('Inactive room NPC does not move', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  const npc = store.getNPC('infra_engineer');
  const before = JSON.stringify(npc);

  simulate(store, 'lobby', 30);

  assert.equal(JSON.stringify(npc), before);
});

test('Schedule change resets movement path', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);
  simulate(store, 'server-room', 20);

  store.syncSchedule(12);

  assert.equal(
    store.getNPC('infra_engineer').mapId,
    'cafeteria'
  );

  simulate(store, 'cafeteria', 20);
});

test('Reset clears movement state', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(10);
  simulate(store, 'hallway', 20);

  store.reset();

  assert.equal(
    store.getNPC('security').mapId,
    'lobby'
  );

  assert.equal(
    store.getNPC('security').moving,
    false
  );
});

test('Invalid delta time is ignored', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  const before = JSON.stringify(
    store.getNPCs('server-room')
  );

  for (const dt of [NaN, Infinity, -1, 0]) {
    store.updateMovement(dt, 'server-room', null);
  }

  assert.equal(
    JSON.stringify(store.getNPCs('server-room')),
    before
  );
});

test('Game loop invokes NPC movement', () => {
  const source = fs.readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes('roomNPCStore.updateMovement(')
  );
});