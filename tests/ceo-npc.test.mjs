import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ROOM_NPC_DEFINITIONS,
  createRoomNPCStore,
  getRoomNPCDialogue
} from '../src/room-npcs.mjs';

import {
  getNPCSchedule,
  ACTIVITY_LABELS
} from '../src/npc-schedule.mjs';

import {
  findMapRoute,
  getTravelLeg
} from '../src/npc-travel.mjs';

import {
  getDialogueChoices,
  resolveDialogueChoice,
  getTechnicalTip
} from '../src/npc-dialogue.mjs';

import {
  createAffinityStore
} from '../src/npc-affinity.mjs';

import {
  checkCEOOfficeCollision
} from '../src/ceo-office.mjs';

test('CEO identity', () => {
  const ceo = ROOM_NPC_DEFINITIONS.find(n => n.id === 'ceo');

  assert.ok(ceo);
  assert.equal(ceo.name, '가상진');
  assert.equal(ceo.rank, '대표이사');
  assert.equal(ceo.department, '경영진');
  assert.equal(ceo.mapId, 'ceo-office');
});

test('CEO initial position is safe', () => {
  const store = createRoomNPCStore();
  const ceo = store.getNPC('ceo');

  assert.equal(
    checkCEOOfficeCollision(ceo.x, ceo.y),
    false
  );
});

test('CEO appears in executive office', () => {
  const store = createRoomNPCStore();

  assert.ok(
    store.getNPCs('ceo-office').some(n => n.id === 'ceo')
  );
});

const schedule = [
  [0, 'ceo-office', 'standby'],
  [9, 'ceo-office', 'executive'],
  [10, 'meeting-room', 'meeting'],
  [11, 'ceo-office', 'executive'],
  [12, 'cafeteria', 'lunch'],
  [13, 'ceo-office', 'executive'],
  [15, 'hallway', 'patrol'],
  [16, 'ceo-office', 'executive'],
  [18, 'ceo-office', 'standby']
];

for (const [hour, mapId, activity] of schedule) {
  test(`CEO schedule ${hour}:00`, () => {
    const result = getNPCSchedule('ceo', hour);

    assert.equal(result.mapId, mapId);
    assert.equal(result.activity, activity);
    assert.equal(result.label, ACTIVITY_LABELS[activity]);
  });
}

test('CEO has valid routes to all scheduled rooms', () => {
  for (const [, mapId] of schedule) {
    const route = findMapRoute('ceo-office', mapId);

    assert.equal(route[0], 'ceo-office');
    assert.equal(route.at(-1), mapId);
  }
});

test('CEO office connects through hallway', () => {
  assert.deepEqual(
    findMapRoute('ceo-office', 'meeting-room'),
    ['ceo-office', 'hallway', 'meeting-room']
  );
});

test('CEO office door travel is bidirectional', () => {
  assert.ok(getTravelLeg('ceo-office', 'hallway'));
  assert.ok(getTravelLeg('hallway', 'ceo-office'));
});

test('CEO follows schedule during full day', () => {
  const store = createRoomNPCStore();

  for (let hour = 0; hour < 24; hour += 0.25) {
    store.syncSchedule(hour);

    const ceo = store.getNPC('ceo');

    assert.equal(
      ceo.mapId,
      getNPCSchedule('ceo', hour).mapId
    );

    if (ceo.mapId === 'ceo-office') {
      assert.equal(
        checkCEOOfficeCollision(ceo.x, ceo.y),
        false
      );
    }
  }
});

test('CEO starts live travel to meeting room', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(10);

  assert.equal(store.isTraveling('ceo'), true);
  assert.equal(store.getNPC('ceo').activity, 'travel');
});

test('CEO completes live travel to meeting room', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(10);

  for (let i = 0; i < 2400; i++) {
    store.updateTravel(0.1, null, null);

    if (!store.isTraveling('ceo')) break;
  }

  assert.equal(store.getNPC('ceo').mapId, 'meeting-room');
  assert.equal(store.isTraveling('ceo'), false);
  assert.equal(store.getNPC('ceo').activity, 'meeting');
});

test('CEO can return to executive office', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(10);
  store.syncLiveSchedule(11);

  for (let i = 0; i < 2400; i++) {
    store.updateTravel(0.1, null, null);

    if (!store.isTraveling('ceo')) break;
  }

  assert.equal(store.getNPC('ceo').mapId, 'ceo-office');
  assert.equal(store.isTraveling('ceo'), false);
});

test('CEO can be approached and interacted with', () => {
  const store = createRoomNPCStore();
  const ceo = store.getNPC('ceo');

  const nearby = store.getNearbyNPC(
    'ceo-office',
    { x: ceo.x + 30, y: ceo.y }
  );

  assert.equal(nearby.id, 'ceo');
});

test('CEO has character collision', () => {
  const store = createRoomNPCStore();
  const ceo = store.getNPC('ceo');

  assert.equal(
    store.collides('ceo-office', ceo.x, ceo.y),
    true
  );
});

test('CEO introduction includes company and name', () => {
  const lines = getRoomNPCDialogue('ceo', 'Tester');

  assert.ok(lines.some(line => line.includes('가상진')));
  assert.ok(lines.some(line => line.includes('KANET')));
});

test('CEO contextual executive dialogue', () => {
  const lines = getRoomNPCDialogue('ceo', 'Tester', {
    activity: 'executive',
    hour: 9,
    day: 1
  });

  assert.ok(lines.some(line => line.includes('Tester')));
  assert.ok(lines.some(line => line.includes('인프라')));
});

test('CEO has rotating advice', () => {
  const tips = new Set();

  for (let day = 1; day <= 12; day++) {
    tips.add(getTechnicalTip('ceo', day, 9));
  }

  assert.equal(tips.size, 6);
});

test('CEO supports all normal dialogue choices', () => {
  const choices = getDialogueChoices({
    id: 'ceo',
    activity: 'executive'
  });

  assert.deepEqual(
    choices.map(choice => choice.id),
    ['casual', 'work', 'advice', 'close']
  );
});

test('Traveling CEO cannot start extended dialogue', () => {
  const choices = getDialogueChoices({
    id: 'ceo',
    activity: 'travel'
  });

  assert.deepEqual(
    choices.map(choice => choice.id),
    ['close']
  );
});

test('CEO dialogue grants affinity', () => {
  const store = createAffinityStore();

  const result = resolveDialogueChoice({
    npc: { id: 'ceo', activity: 'executive' },
    choice: 'casual'
  });

  assert.ok(result.lines.length > 0);
  assert.equal(store.gain('ceo', result.reward, 1), 2);
  assert.equal(store.get('ceo').score, 2);
});

test('CEO affinity respects daily limit', () => {
  const store = createAffinityStore();

  for (let i = 0; i < 100; i++) {
    store.gain('ceo', 'casual', 1);
  }

  assert.equal(store.get('ceo').score, 5);
});

test('CEO affinity survives save and restore', () => {
  const store = createAffinityStore();

  store.gain('ceo', 'casual', 1);

  const restored = createAffinityStore();

  assert.equal(restored.restore(store.serialize()), true);
  assert.equal(restored.get('ceo').score, 2);
});

test('Reset returns CEO to office', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(12);
  store.reset();

  assert.equal(store.getNPC('ceo').mapId, 'ceo-office');
});

test('CEO does not wander during executive work', () => {
  const store = createRoomNPCStore();

  store.syncSchedule(9);

  const ceo = store.getNPC('ceo');
  const position = { x: ceo.x, y: ceo.y };

  for (let i = 0; i < 600; i++) {
    store.updateMovement(0.1, 'ceo-office', null);
  }

  assert.equal(ceo.x, position.x);
  assert.equal(ceo.y, position.y);
});