import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createMeetingStore
} from '../src/meeting-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const checks = [
  [
    'Meeting module imported',
    /from '\.\/meeting-system\.mjs'/
  ],
  [
    'Meeting store initialized',
    /const meetingStore = createMeetingStore\(\)/
  ],
  [
    'Attendance saved',
    /meetings: meetingStore\.serialize\(\)/
  ],
  [
    'Attendance restored',
    /meetingStore\.restore\(saved\.meetings \?\? null\)/
  ],
  [
    'New game resets attendance',
    /npcAffinityStore\.reset\(\);\s*meetingStore\.reset\(\)/
  ],
  [
    'Existing affinity save preserved',
    /npcAffinity: npcAffinityStore\.serialize\(\)/
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(source), name);
  });
}

const attendance = {
  day: 1,
  hour: 10,
  minute: 30,
  mapId: 'meeting-room',
  meetingId: 'morning'
};

test('Office save round trip', () => {
  const store = createMeetingStore();

  store.attend(attendance);

  const saved = JSON.parse(JSON.stringify({
    nickname: 'Engineer',
    money: 30000,
    meetings: store.serialize()
  }));

  const restored = createMeetingStore();

  restored.restore(saved.meetings ?? null);

  assert.equal(
    restored.hasAttended(1, 'morning'),
    true
  );

  assert.equal(restored.attend(attendance), null);
});

test('Old save remains compatible', () => {
  const store = createMeetingStore();
  const saved = { nickname: 'Engineer' };

  store.restore(saved.meetings ?? null);

  assert.equal(store.getStats().attended, 0);
  assert.equal(store.attend(attendance).xp, 20);
});

test('New game clears previous attendance', () => {
  const store = createMeetingStore();

  store.attend(attendance);
  store.reset();

  assert.equal(store.getStats().totalXP, 0);
  assert.equal(store.attend(attendance).xp, 20);
});