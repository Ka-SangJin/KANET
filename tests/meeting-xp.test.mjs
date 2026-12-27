import test from 'node:test';
import assert from 'node:assert/strict';

import {
  grantMeetingXP
} from '../src/meeting-system.mjs';

import {
  getRank
} from '../src/career.mjs';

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

const morning = { day: 1, id: 'morning' };
const afternoon = { day: 1, id: 'afternoon' };

test('First reward initializes progress', () => {
  const storage = createStorage();

  assert.deepEqual(
    grantMeetingXP(storage, morning),
    { granted: true, xp: 20, totalXP: 20 }
  );
});

test('Existing XP preserved', () => {
  const storage = createStorage({
    xp: 100,
    completed: ['mission-1']
  });

  grantMeetingXP(storage, morning);

  const saved = JSON.parse(storage.getItem(key));

  assert.equal(saved.xp, 120);
  assert.deepEqual(saved.completed, ['mission-1']);
});

test('Duplicate reward prevented', () => {
  const storage = createStorage();

  grantMeetingXP(storage, morning);

  assert.deepEqual(
    grantMeetingXP(storage, morning),
    { granted: false, xp: 0, totalXP: 20 }
  );
});

test('Both daily meetings rewarded', () => {
  const storage = createStorage();

  grantMeetingXP(storage, morning);

  assert.equal(
    grantMeetingXP(storage, afternoon).totalXP,
    50
  );
});

test('Next day reward allowed', () => {
  const storage = createStorage();

  grantMeetingXP(storage, morning);

  assert.equal(
    grantMeetingXP(storage, {
      ...morning,
      day: 2
    }).totalXP,
    40
  );
});

test('Reload preserves reward history', () => {
  const storage = createStorage();

  grantMeetingXP(storage, morning);

  const restored = createStorage(
    JSON.parse(storage.getItem(key))
  );

  assert.equal(
    grantMeetingXP(restored, morning).granted,
    false
  );
});

test('Promotion threshold reached', () => {
  const storage = createStorage({
    xp: 140,
    completed: []
  });

  const result = grantMeetingXP(storage, morning);

  assert.equal(result.totalXP, 160);
  assert.equal(getRank(result.totalXP).id, 'entry');
});

test('Invalid day rejected', () => {
  const storage = createStorage();

  for (const day of [0, -1, NaN, Infinity, 1.5]) {
    assert.equal(
      grantMeetingXP(storage, {
        day,
        id: 'morning'
      }),
      null
    );
  }

  assert.equal(storage.getItem(key), null);
});

test('Unknown meeting rejected', () => {
  const storage = createStorage();

  assert.equal(
    grantMeetingXP(storage, {
      day: 1,
      id: 'unknown'
    }),
    null
  );
});

test('Reward amount cannot be overridden', () => {
  const storage = createStorage();

  assert.equal(
    grantMeetingXP(storage, {
      ...morning,
      xp: 999999
    }).xp,
    20
  );
});

test('Invalid progress rejected', () => {
  for (const xp of [-1, '100', 1.5]) {
    const storage = createStorage({
      xp,
      completed: []
    });

    assert.throws(
      () => grantMeetingXP(storage, morning)
    );
  }
});

test('Other progress fields preserved', () => {
  const storage = createStorage({
    xp: 100,
    completed: [],
    dynamicRewards: ['dynamic-1'],
    customField: true
  });

  grantMeetingXP(storage, morning);

  const saved = JSON.parse(storage.getItem(key));

  assert.deepEqual(
    saved.dynamicRewards,
    ['dynamic-1']
  );

  assert.equal(saved.customField, true);
});

test('Storage failure reported', () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('Storage unavailable');
    }
  };

  assert.throws(
    () => grantMeetingXP(storage, morning),
    /Storage unavailable/
  );
});

test('Invalid reward history rejected', () => {
  const storage = createStorage({
    xp: 100,
    completed: [],
    meetingRewards: 'invalid'
  });

  assert.throws(
    () => grantMeetingXP(storage, morning)
  );
});

test('100 days of meetings', () => {
  const storage = createStorage();

  for (let day = 1; day <= 100; day++) {
    for (const id of ['morning', 'afternoon']) {
      assert.equal(
        grantMeetingXP(storage, { day, id }).granted,
        true
      );

      assert.equal(
        grantMeetingXP(storage, { day, id }).granted,
        false
      );
    }
  }

  const saved = JSON.parse(storage.getItem(key));

  assert.equal(saved.xp, 5000);
  assert.equal(saved.meetingRewards.length, 200);
});