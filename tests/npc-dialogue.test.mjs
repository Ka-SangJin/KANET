import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getTimeGreeting,
  getTechnicalTip,
  createContextualDialogue
} from '../src/npc-dialogue.mjs';

import {
  createRoomNPCStore,
  getRoomNPCDialogue,
  ROOM_NPC_DEFINITIONS
} from '../src/room-npcs.mjs';

import {
  getNPCSchedule
} from '../src/npc-schedule.mjs';

test('Morning greeting', () => {
  assert.equal(getTimeGreeting(9), '좋은 아침입니다.');
});

test('Afternoon greeting', () => {
  assert.equal(
    getTimeGreeting(14),
    '오후에도 수고 많으십니다.'
  );
});

test('Evening greeting', () => {
  assert.equal(getTimeGreeting(20), '안녕하세요.');
});

test('Invalid hour fallback', () => {
  assert.equal(getTimeGreeting(NaN), '안녕하세요.');
});

test('Unknown NPC tip', () => {
  assert.equal(getTechnicalTip('unknown'), null);
});

test('Technical tips change with time', () => {
  assert.notEqual(
    getTechnicalTip('infra_engineer', 1, 9),
    getTechnicalTip('infra_engineer', 1, 10)
  );
});

test('Technical tips change with day', () => {
  assert.notEqual(
    getTechnicalTip('colleague', 1, 9),
    getTechnicalTip('colleague', 2, 9)
  );
});

for (const npc of ROOM_NPC_DEFINITIONS) {
  for (const hour of [0, 9, 10, 12, 13, 15, 18]) {
    test(`${npc.id}: ${hour} contextual dialogue`, () => {
      const schedule = getNPCSchedule(npc.id, hour);

      const lines = getRoomNPCDialogue(
        npc.id,
        'Tester',
        {
          hour,
          day: 1,
          activity: schedule.activity
        }
      );

      assert.ok(lines.length >= 3);
      assert.ok(lines[0].includes('Tester'));

      assert.ok(lines.every(
        line => typeof line === 'string' && line.length
      ));

      assert.equal(
        new Set(lines).size,
        lines.length
      );
    });
  }
}

test('Lunch dialogue matches activity', () => {
  const lines = getRoomNPCDialogue(
    'infra_engineer',
    'Tester',
    {
      activity: 'lunch',
      hour: 12,
      day: 1
    }
  );

  assert.ok(lines.some(
    line => line.includes('점심시간')
  ));
});

test('Travel dialogue matches activity', () => {
  const lines = getRoomNPCDialogue(
    'security',
    'Tester',
    {
      activity: 'travel',
      hour: 10,
      day: 1
    }
  );

  assert.ok(lines.some(
    line => line.includes('이동')
  ));
});

test('Patrol dialogue matches activity', () => {
  const lines = getRoomNPCDialogue(
    'security',
    'Tester',
    {
      activity: 'patrol',
      hour: 10,
      day: 1
    }
  );

  assert.ok(lines.some(
    line => line.includes('순찰')
  ));
});

test('Network engineer provides technical tip', () => {
  const lines = getRoomNPCDialogue(
    'infra_engineer',
    'Tester',
    {
      activity: 'inspection',
      hour: 9,
      day: 1
    }
  );

  assert.ok(lines.includes(
    getTechnicalTip('infra_engineer', 1, 9)
  ));
});

test('Lunch dialogue does not include technical tip', () => {
  const lines = getRoomNPCDialogue(
    'infra_engineer',
    'Tester',
    {
      activity: 'lunch',
      hour: 12,
      day: 1
    }
  );

  assert.ok(!lines.includes(
    getTechnicalTip('infra_engineer', 1, 12)
  ));
});

test('Existing dialogue API remains compatible', () => {
  const lines = getRoomNPCDialogue(
    'colleague',
    'Tester'
  );

  assert.ok(lines.length >= 3);
});

test('Unknown activity uses fallback', () => {
  const lines = createContextualDialogue({
    npc: {
      id: 'unknown',
      activity: 'unknown'
    },
    nickname: 'Tester',
    fallback: ['Fallback dialogue']
  });

  assert.ok(lines.includes('Fallback dialogue'));
});

test('Unknown NPC returns null', () => {
  assert.equal(
    getRoomNPCDialogue('unknown', 'Tester', {}),
    null
  );
});

test('Live traveling NPC uses travel dialogue', () => {
  const store = createRoomNPCStore();

  store.syncLiveSchedule(9);
  store.syncLiveSchedule(12);

  const npc = store.getNPC('infra_engineer');

  const lines = getRoomNPCDialogue(
    npc.id,
    'Tester',
    {
      activity: npc.activity,
      hour: 12,
      day: 1
    }
  );

  assert.ok(lines.some(
    line => line.includes('이동')
  ));
});