import test from 'node:test';
import assert from 'node:assert/strict';

import {
  NPC_SCHEDULES,
  ACTIVITY_LABELS,
  normalizeHour,
  getNPCSchedule,
  getScheduledNPCs,
  getScheduleChanges
} from '../src/npc-schedule.mjs';

import {
  ROOM_NPC_DEFINITIONS
} from '../src/room-npcs.mjs';

const validMaps = [
  'office',
  'hallway',
  'server-room',
  'meeting-room',
  'lounge',
  'cafeteria',
  'restroom',
  'lobby',
  'ceo-office',
  'cafe'
];

test('Eight NPC schedules', () => {
  assert.equal(Object.keys(NPC_SCHEDULES).length, 8);
});

for (const npc of ROOM_NPC_DEFINITIONS) {
  test(`${npc.id}: schedule exists`, () => {
    assert.ok(NPC_SCHEDULES[npc.id]);
  });

  test(`${npc.id}: complete daily schedule`, () => {
    for (let hour = 0; hour < 24; hour += 0.25) {
      const entry = getNPCSchedule(npc.id, hour);

      assert.ok(entry);
      assert.ok(validMaps.includes(entry.mapId));
      assert.ok(ACTIVITY_LABELS[entry.activity]);
    }
  });

  test(`${npc.id}: chronological schedule`, () => {
    const entries = NPC_SCHEDULES[npc.id];

    assert.equal(entries[0].hour, 0);

    for (let i = 1; i < entries.length; i++) {
      assert.ok(entries[i].hour > entries[i - 1].hour);
    }
  });

  test(`${npc.id}: daily repetition`, () => {
    assert.deepEqual(
      getNPCSchedule(npc.id, 9),
      getNPCSchedule(npc.id, 33)
    );
  });
}

for (const [id, hour, mapId, activity] of [
  ['infra_engineer', 9, 'server-room', 'inspection'],
  ['infra_engineer', 12, 'cafeteria', 'lunch'],
  ['infra_engineer', 13, 'server-room', 'maintenance'],
  ['infra_engineer', 16, 'lounge', 'break'],
  ['project_manager', 10, 'meeting-room', 'meeting'],
  ['project_manager', 12, 'cafeteria', 'lunch'],
  ['colleague', 11, 'lounge', 'break'],
  ['colleague', 12, 'cafeteria', 'lunch'],
  ['cafeteria_staff', 11, 'cafeteria', 'serving'],
  ['cafeteria_staff', 14, 'cafeteria', 'cleaning'],
  ['receptionist', 12, 'cafeteria', 'lunch'],
  ['receptionist', 13, 'lobby', 'reception'],
  ['security', 10, 'hallway', 'patrol'],
  ['security', 10.5, 'lobby', 'security'],
  ['security', 12.5, 'cafeteria', 'lunch']
]) {
  test(`${id}: ${hour} ${activity}`, () => {
    const entry = getNPCSchedule(id, hour);

    assert.equal(entry.mapId, mapId);
    assert.equal(entry.activity, activity);
  });
}

test('Lunch gathering', () => {
  assert.equal(
    getScheduledNPCs('cafeteria', 12).length,
    6
  );
});

test('Security patrol', () => {
  assert.equal(
    getScheduledNPCs('hallway', 10)[0].id,
    'security'
  );
});

test('No NPC duplication between maps', () => {
  for (let hour = 0; hour < 24; hour += 0.5) {
    const all = validMaps.flatMap(
      mapId => getScheduledNPCs(mapId, hour)
    );

    assert.equal(all.length, ROOM_NPC_DEFINITIONS.length);
    assert.equal(new Set(all.map(n => n.id)).size, ROOM_NPC_DEFINITIONS.length);
  }
});

test('Schedule change detection', () => {
  const changes = getScheduleChanges(11.9, 12);

  assert.ok(changes.some(
    n => n.id === 'infra_engineer' && n.moved
  ));
});

test('No change within same period', () => {
  assert.deepEqual(getScheduleChanges(9.1, 9.2), []);
});

test('Unknown NPC', () => {
  assert.equal(getNPCSchedule('unknown', 12), null);
});

test('Hour normalization', () => {
  assert.equal(normalizeHour(24), 0);
  assert.equal(normalizeHour(-1), 23);
  assert.equal(normalizeHour(NaN), 0);
  assert.equal(normalizeHour(Infinity), 0);
});

test('Schedule definitions are immutable', () => {
  assert.ok(Object.isFrozen(NPC_SCHEDULES));

  for (const entries of Object.values(NPC_SCHEDULES)) {
    assert.ok(Object.isFrozen(entries));
    assert.ok(entries.every(Object.isFrozen));
  }
});