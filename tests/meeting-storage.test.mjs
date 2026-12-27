import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  normalizeCareerProgress,
  grantMeetingXP
} from '../src/meeting-system.mjs';

import {
  VERSION,
  initialProgress
} from '../src/engine.mjs';

const key = 'router-academy-v1';

function createStorage(initial = null) {
  const data = new Map();

  if (initial !== null) {
    data.set(key, JSON.stringify(initial));
  }

  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
}

test('New progress uses engine defaults', () => {
  assert.deepEqual(
    normalizeCareerProgress(null),
    initialProgress()
  );
});

test('Meeting before first mission', () => {
  const storage = createStorage();

  grantMeetingXP(storage, {
    day: 1,
    id: 'morning'
  });

  const saved = JSON.parse(storage.getItem(key));

  assert.equal(saved.version, VERSION);
  assert.equal(saved.xp, 20);
  assert.deepEqual(saved.completed, []);
  assert.deepEqual(saved.labs, {});
});

test('Incomplete legacy progress recovered', () => {
  const restored = normalizeCareerProgress({
    xp: 50,
    completed: [],
    meetingRewards: ['1:morning', '1:afternoon']
  });

  assert.equal(restored.version, VERSION);
  assert.equal(restored.xp, 50);
  assert.deepEqual(restored.labs, {});
  assert.equal(restored.meetingRewards.length, 2);
});

test('Existing lab records preserved', () => {
  const restored = normalizeCareerProgress({
    ...initialProgress(),
    xp: 200,
    completed: ['mission-1'],
    labs: {
      'mission-1': { completed: true }
    },
    meetingRewards: ['1:morning']
  });

  assert.equal(restored.xp, 200);
  assert.equal(
    restored.labs['mission-1'].completed,
    true
  );
});

test('Mission reward preserves meeting history', () => {
  const storage = createStorage();

  grantMeetingXP(storage, {
    day: 1,
    id: 'morning'
  });

  const progress = normalizeCareerProgress(
    JSON.parse(storage.getItem(key))
  );

  progress.completed.push('mission-1');
  progress.xp += 150;

  storage.setItem(
    key,
    JSON.stringify({ ...progress, selected: 'mission-1' })
  );

  const duplicate = grantMeetingXP(storage, {
    day: 1,
    id: 'morning'
  });

  assert.equal(duplicate.granted, false);
  assert.equal(duplicate.totalXP, 170);
});

test('Unsupported version rejected', () => {
  assert.throws(() => normalizeCareerProgress({
    ...initialProgress(),
    version: VERSION + 1
  }));
});

test('Invalid lab records rejected', () => {
  assert.throws(() => normalizeCareerProgress({
    ...initialProgress(),
    labs: []
  }));
});

test('Career normalization connected to work mode', () => {
  const source = readFileSync(
    new URL('../src/ui.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      'stored = normalizeCareerProgress(stored);'
    )
  );

  assert.ok(
    source.includes('if (isWorkMode && stored !== null)')
  );
});

test('Office save failure is detected', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes('if (!saveOffice())'));
  assert.ok(source.includes(
    'meetingAttendButton.disabled = saveOffice();'
  ));
});