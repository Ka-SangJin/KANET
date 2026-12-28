import test from 'node:test';
import assert from 'node:assert/strict';
import { assertPanelPauses } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';

import {
  createMeetingStore,
  grantMeetingXP
} from '../src/meeting-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const checks = [
  [
    'Attendance handler',
    /function attendCurrentMeeting\(/
  ],
  [
    'XP grant connected',
    /grantMeetingXP\(localStorage,/
  ],
  [
    'Attendance recorded',
    /meetingStore\.attend\(\{/
  ],
  [
    'Career refreshed',
    /loadCareer\(\);\s*if \(!saveOffice\(\)\)/
  ],
  [
    'Promotion connected',
    /closeMeetingBriefing\(\);\s*showPromotion\(oldRank, newRank\)/
  ],
  [
    'Attendance button connected',
    /meetingAttendButton\.addEventListener\(\s*'click',\s*attendCurrentMeeting/
  ],
  [
    'Game paused during meeting',
    () => assertPanelPauses(source, 'meeting')
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    if (typeof pattern === 'function') pattern();
    else assert.ok(pattern.test(source), name);
  });
}

test('Reward recovery without duplicate XP', () => {
  const data = new Map();

  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };

  const store = createMeetingStore();

  const reward = {
    day: 1,
    id: 'morning'
  };

  assert.equal(
    grantMeetingXP(storage, reward).totalXP,
    20
  );

  // XP saved, attendance save interrupted.
  const retry = grantMeetingXP(storage, reward);

  assert.equal(retry.granted, false);
  assert.equal(retry.totalXP, 20);

  const record = store.attend({
    day: 1,
    hour: 10,
    minute: 30,
    mapId: 'meeting-room',
    meetingId: 'morning'
  });

  assert.ok(record);
  assert.equal(store.hasAttended(1, 'morning'), true);
});

test('Repeated attendance blocked', () => {
  const store = createMeetingStore();

  const attendance = {
    day: 1,
    hour: 10,
    mapId: 'meeting-room',
    meetingId: 'morning'
  };

  assert.ok(store.attend(attendance));
  assert.equal(store.attend(attendance), null);
});