import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { createRoomNPCStore } from '../src/room-npcs.mjs';
import { getNPCSchedule } from '../src/npc-schedule.mjs';
import { getDoors } from '../src/door-system.mjs';

const ids = [
  'infra_engineer',
  'project_manager',
  'colleague',
  'cafeteria_staff',
  'receptionist',
  'security'
];

function simulate(store, seconds, playerMap = null, player = null) {
  const history = new Map(ids.map(id => [
    id,
    [store.getNPC(id).mapId]
  ]));

  for (let i = 0; i < seconds * 10; i++) {
    store.updateTravel(0.1, playerMap, player);

    for (const id of ids) {
      const npc = store.getNPC(id);
      const route = history.get(id);
      const previous = route.at(-1);

      if (previous !== npc.mapId) {
        assert.ok(
          getDoors(previous).some(
            door => door.destination === npc.mapId
          ),
          `${id}: invalid map transition`
        );

        route.push(npc.mapId);
      }
    }
  }

  return history;
}

test('Initial schedule places NPCs correctly', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);

  for (const id of ids) {
    assert.equal(
      store.getNPC(id).mapId,
      getNPCSchedule(id, 9).mapId
    );
  }
});

test('Schedule change does not teleport NPC', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  assert.equal(
    store.getNPC('infra_engineer').mapId,
    'server-room'
  );

  assert.equal(
    store.isTraveling('infra_engineer'),
    true
  );
});

test('Security walks into hallway', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(10);

  simulate(store, 90);

  assert.equal(
    store.getNPC('security').mapId,
    'hallway'
  );

  assert.equal(
    store.isTraveling('security'),
    false
  );
});

test('Infrastructure engineer travels via hallway', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(16);

  const history = simulate(store, 120);

  assert.deepEqual(
    history.get('infra_engineer'),
    ['server-room', 'hallway', 'lounge']
  );
});

test('Travel activity is displayed', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  assert.equal(
    store.getNPC('infra_engineer').activity,
    'travel'
  );
});

test('Player proximity pauses traveling NPC', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  const npc = store.getNPC('infra_engineer');

  const before = {
    x: npc.x,
    y: npc.y,
    mapId: npc.mapId
  };

  simulate(store, 10, npc.mapId, {
    x: npc.x + 25,
    y: npc.y
  });

  assert.equal(npc.x, before.x);
  assert.equal(npc.y, before.y);
  assert.equal(npc.mapId, before.mapId);
});

test('Same schedule does not restart travel', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  assert.equal(
    store.syncLiveSchedule(12.1),
    false
  );

  assert.equal(
    store.isTraveling('infra_engineer'),
    true
  );
});

test('Reset cancels travel', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);
  store.reset();

  for (const id of ids) {
    assert.equal(store.isTraveling(id), false);
  }
});

test('Schedule can change while traveling', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);
  store.syncLiveSchedule(13);

  const npc = store.getNPC('infra_engineer');

  assert.equal(npc.mapId, 'server-room');
  assert.equal(npc.activity, 'maintenance');

  assert.equal(
    store.isTraveling(npc.id),
    false
  );
});

test('Lunch travel completes for all employees', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  simulate(store, 180);

  assert.equal(
    store.getNPCs('cafeteria').length,
    6
  );

  for (const id of ids) {
    assert.equal(store.isTraveling(id), false);
  }
});

test('Employees return to work after lunch', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(12);
  store.syncLiveSchedule(13);

  simulate(store, 180);

  for (const id of ids) {
    assert.equal(
      store.getNPC(id).mapId,
      getNPCSchedule(id, 13).mapId
    );
  }
});

test('NPCs never duplicate across rooms', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  for (let i = 0; i < 1200; i++) {
    store.updateTravel(0.1, null, null);

    const all = [
      'hallway',
      'server-room',
      'meeting-room',
      'lounge',
      'cafeteria',
      'restroom',
      'lobby',
      'ceo-office'
    ].flatMap(map => store.getNPCs(map));

    assert.equal(all.length, 7);
    assert.equal(new Set(all.map(n => n.id)).size, 7);
  }
});

test('Game loop connects live schedule and travel', () => {
  const source = fs.readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes(
    'roomNPCStore.syncLiveSchedule('
  ));

  assert.ok(source.includes(
    'roomNPCStore.updateTravel('
  ));
});