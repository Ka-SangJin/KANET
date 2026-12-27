import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getCurrentMeeting,
  getNextMeeting,
  createMeetingStore
} from '../src/meeting-system.mjs';

const schedule = [
  [9, 59, null],
  [10, 0, 'morning'],
  [10, 30, 'morning'],
  [10, 59, 'morning'],
  [11, 0, null],
  [14, 59, null],
  [15, 0, 'afternoon'],
  [15, 30, 'afternoon'],
  [15, 59, 'afternoon'],
  [16, 0, null],
  [23, 59, null]
];

for (const [hour, minute, expected] of schedule) {
  test(`Meeting schedule ${hour}:${minute}`, () => {
    assert.equal(
      getCurrentMeeting(hour, minute)?.id ?? null,
      expected
    );
  });
}

test('Full day schedule', () => {
  let morning = 0;
  let afternoon = 0;

  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute++) {
      const meeting = getCurrentMeeting(hour, minute);

      if (meeting?.id === 'morning') morning++;
      if (meeting?.id === 'afternoon') afternoon++;
    }
  }

  assert.equal(morning, 60);
  assert.equal(afternoon, 60);
});

test('Next morning meeting', () => {
  assert.equal(getNextMeeting(9).id, 'morning');
});

test('Next afternoon meeting', () => {
  assert.equal(getNextMeeting(11).id, 'afternoon');
});

test('Next day meeting', () => {
  assert.equal(getNextMeeting(18).tomorrow, true);
});

test('Invalid time rejected', () => {
  for (const hour of [-1, 24, NaN, Infinity, 1.5]) {
    assert.equal(getCurrentMeeting(hour), null);
    assert.equal(getNextMeeting(hour), null);
  }

  assert.equal(getCurrentMeeting(10, 60), null);
});

const morning = {
  day: 1,
  hour: 10,
  minute: 15,
  mapId: 'meeting-room',
  meetingId: 'morning'
};

test('Attend morning meeting', () => {
  const store = createMeetingStore();
  assert.equal(store.attend(morning).xp, 20);
});

test('Attendance recorded', () => {
  const store = createMeetingStore();
  store.attend(morning);
  assert.equal(store.hasAttended(1, 'morning'), true);
});

test('Duplicate reward prevented', () => {
  const store = createMeetingStore();
  store.attend(morning);
  assert.equal(store.attend(morning), null);
});

test('Wrong location rejected', () => {
  const store = createMeetingStore();

  assert.equal(store.attend({
    ...morning,
    mapId: 'office'
  }), null);
});

test('Wrong time rejected', () => {
  const store = createMeetingStore();

  assert.equal(store.attend({
    ...morning,
    hour: 12
  }), null);
});

test('Wrong meeting rejected', () => {
  const store = createMeetingStore();

  assert.equal(store.attend({
    ...morning,
    meetingId: 'afternoon'
  }), null);
});

test('Invalid day rejected', () => {
  const store = createMeetingStore();

  assert.equal(store.attend({
    ...morning,
    day: 0
  }), null);
});

test('Next day attendance allowed', () => {
  const store = createMeetingStore();

  store.attend(morning);

  assert.equal(store.attend({
    ...morning,
    day: 2
  }).xp, 20);
});

test('Both daily meetings allowed', () => {
  const store = createMeetingStore();

  store.attend(morning);

  store.attend({
    ...morning,
    hour: 15,
    meetingId: 'afternoon'
  });

  assert.deepEqual(store.getStats(), {
    attended: 2,
    totalXP: 50
  });
});

test('Save and restore', () => {
  const a = createMeetingStore();
  const b = createMeetingStore();

  a.attend(morning);

  assert.equal(b.restore(
    JSON.parse(JSON.stringify(a.serialize()))
  ), true);

  assert.deepEqual(a.serialize(), b.serialize());
  assert.equal(b.attend(morning), null);
});

test('Corrupted XP normalized', () => {
  const store = createMeetingStore();

  store.restore({
    version: 1,
    records: [
      { day: 1, id: 'morning', xp: 999999 },
      { day: 1, id: 'morning', xp: 999999 },
      { day: -1, id: 'morning', xp: 20 },
      { day: 1, id: 'unknown', xp: 20 }
    ]
  });

  assert.deepEqual(store.getStats(), {
    attended: 1,
    totalXP: 20
  });
});

test('Legacy save compatibility', () => {
  const store = createMeetingStore();

  assert.equal(store.restore(null), false);
  assert.equal(store.getStats().attended, 0);
});

test('Reset clears attendance', () => {
  const store = createMeetingStore();

  store.attend(morning);
  store.reset();

  assert.equal(store.getStats().attended, 0);
});

test('Returned records isolated', () => {
  const store = createMeetingStore();

  store.attend(morning).xp = 999;
  store.serialize().records[0].xp = 999;

  assert.equal(store.getStats().totalXP, 20);
});