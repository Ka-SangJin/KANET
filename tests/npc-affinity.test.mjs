import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createAffinityStore,
  getAffinityLevel
} from '../src/npc-affinity.mjs';

test('Initial affinity', () => {
  const s = createAffinityStore();
  assert.equal(s.get('colleague').score, 0);
});

test('Casual conversation reward', () => {
  const s = createAffinityStore();
  assert.equal(s.gain('colleague', 'casual', 1), 2);
});

test('Work conversation reward', () => {
  const s = createAffinityStore();
  assert.equal(s.gain('colleague', 'work', 1), 1);
});

test('Advice reward', () => {
  const s = createAffinityStore();
  assert.equal(s.gain('colleague', 'advice', 1), 1);
});

test('Daily limit', () => {
  const s = createAffinityStore();

  for (let i = 0; i < 100; i++) {
    s.gain('colleague', 'casual', 1);
  }

  assert.equal(s.get('colleague').score, 5);
  assert.equal(s.get('colleague').earnedToday, 5);
});

test('Daily limit resets next day', () => {
  const s = createAffinityStore();

  for (let i = 0; i < 10; i++) {
    s.gain('colleague', 'casual', 1);
  }

  assert.equal(s.gain('colleague', 'casual', 2), 2);
  assert.equal(s.get('colleague').score, 7);
});

test('NPC records are independent', () => {
  const s = createAffinityStore();
  s.gain('colleague', 'casual', 1);
  assert.equal(s.get('security').score, 0);
});

test('Maximum affinity', () => {
  const s = createAffinityStore();

  for (let day = 1; day <= 100; day++) {
    for (let i = 0; i < 5; i++) {
      s.gain('colleague', 'casual', day);
    }
  }

  assert.equal(s.get('colleague').score, 100);
});

test('Invalid actions rejected', () => {
  const s = createAffinityStore();

  for (const action of ['unknown', 'constructor', 'toString']) {
    assert.equal(s.gain('colleague', action, 1), 0);
  }
});

test('Invalid NPC IDs rejected', () => {
  const s = createAffinityStore();

  for (const id of ['', null, 123, '__proto__']) {
    assert.equal(s.gain(id, 'casual', 1), 0);
  }
});

test('Invalid days rejected', () => {
  const s = createAffinityStore();

  for (const day of [0, -1, NaN, Infinity, 1.5]) {
    assert.equal(s.gain('colleague', 'casual', day), 0);
  }
});

test('Time rollback rejected', () => {
  const s = createAffinityStore();
  s.gain('colleague', 'casual', 3);
  assert.equal(s.gain('colleague', 'casual', 2), 0);
});

test('Save and restore', () => {
  const a = createAffinityStore();
  const b = createAffinityStore();

  a.gain('colleague', 'casual', 1);
  a.gain('security', 'advice', 2);

  assert.equal(b.restore(
    JSON.parse(JSON.stringify(a.serialize()))
  ), true);

  assert.deepEqual(a.serialize(), b.serialize());
});

test('Daily limit survives reload', () => {
  const a = createAffinityStore();
  const b = createAffinityStore();

  for (let i = 0; i < 10; i++) {
    a.gain('colleague', 'casual', 1);
  }

  b.restore(a.serialize());

  assert.equal(b.gain('colleague', 'casual', 1), 0);
});

test('Invalid save handled', () => {
  const s = createAffinityStore();
  assert.equal(s.restore(null), false);
  assert.equal(s.restore({version: 99}), false);
});

test('Corrupted scores clamped', () => {
  const s = createAffinityStore();

  s.restore({
    version: 1,
    records: {
      colleague: {
        score: 999,
        day: 1,
        earnedToday: 999
      }
    }
  });

  assert.equal(s.get('colleague').score, 100);
  assert.equal(s.get('colleague').earnedToday, 5);
});

test('Reset clears affinity', () => {
  const s = createAffinityStore();
  s.gain('colleague', 'casual', 1);
  s.reset();
  assert.equal(s.get('colleague').score, 0);
});

test('Returned records are isolated', () => {
  const s = createAffinityStore();
  s.gain('colleague', 'casual', 1);

  s.get('colleague').score = 999;
  s.serialize().records.colleague.score = 999;

  assert.equal(s.get('colleague').score, 2);
});

const levels = [
  [0, '낯선 사이'],
  [9, '낯선 사이'],
  [10, '안면 있는 사이'],
  [29, '안면 있는 사이'],
  [30, '친근한 사이'],
  [59, '친근한 사이'],
  [60, '신뢰하는 동료'],
  [79, '신뢰하는 동료'],
  [80, '절친한 동료'],
  [100, '절친한 동료']
];

for (const [score, level] of levels) {
  test(`Affinity level ${score}`, () => {
    assert.equal(getAffinityLevel(score), level);
  });
}