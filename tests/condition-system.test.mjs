import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createConditionStore,
  getConditionLevel,
  getMovementMultiplier
} from '../src/condition-system.mjs';

test('Initial condition', () => {
  const store = createConditionStore();

  assert.deepEqual(store.getState(), {
    energy: 100,
    fatigue: 0,
    level: 'good',
    movementMultiplier: 1
  });
});

test('Walking consumes energy', () => {
  const store = createConditionStore();

  store.apply('walk', 50);

  assert.equal(store.getState().energy, 98);
  assert.equal(store.getState().fatigue, 1);
});

test('Work consumes energy', () => {
  const store = createConditionStore();

  store.apply('work');

  assert.equal(store.getState().energy, 92);
  assert.equal(store.getState().fatigue, 12);
});

test('Meeting consumes energy', () => {
  const store = createConditionStore();

  store.apply('meeting');

  assert.equal(store.getState().energy, 97);
  assert.equal(store.getState().fatigue, 4);
});

test('Meal restores condition', () => {
  const store = createConditionStore();

  store.apply('work', 5);
  store.apply('meal');

  assert.equal(store.getState().energy, 95);
  assert.equal(store.getState().fatigue, 50);
});

test('Snack restores energy', () => {
  const store = createConditionStore();

  store.apply('work', 5);
  store.apply('snack');

  assert.equal(store.getState().energy, 75);
  assert.equal(store.getState().fatigue, 57);
});

test('Rest reduces fatigue', () => {
  const store = createConditionStore();

  store.apply('work', 5);
  store.apply('rest');

  assert.equal(store.getState().energy, 75);
  assert.equal(store.getState().fatigue, 35);
});

test('Sleep restores full condition', () => {
  const store = createConditionStore();

  store.apply('work', 20);
  store.apply('sleep');

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('Condition lower and upper limits', () => {
  const store = createConditionStore();

  store.apply('work', 60);

  assert.equal(store.getState().energy, 0);
  assert.equal(store.getState().fatigue, 100);

  store.apply('meal', 60);

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

for (const [energy, fatigue, expected] of [
  [100, 0, 'good'],
  [61, 39, 'good'],
  [60, 0, 'normal'],
  [100, 40, 'normal'],
  [30, 0, 'tired'],
  [100, 70, 'tired'],
  [10, 0, 'exhausted'],
  [100, 90, 'exhausted'],
  [0, 100, 'exhausted']
]) {
  test(`Condition ${energy}/${fatigue}`, () => {
    assert.equal(
      getConditionLevel(energy, fatigue),
      expected
    );
  });
}

test('Movement speed by condition', () => {
  assert.equal(getMovementMultiplier(100, 0), 1);
  assert.equal(getMovementMultiplier(50, 30), 1);
  assert.equal(getMovementMultiplier(20, 70), 0.85);
  assert.equal(getMovementMultiplier(0, 100), 0.65);
});

test('Exhausted player can still move', () => {
  assert.ok(getMovementMultiplier(0, 100) > 0);
});

test('Invalid actions rejected', () => {
  const store = createConditionStore();

  for (const action of [
    'unknown',
    '__proto__',
    'constructor',
    null
  ]) {
    assert.equal(store.apply(action), null);
  }

  assert.equal(store.getState().energy, 100);
});

test('Invalid amounts rejected', () => {
  const store = createConditionStore();

  for (const amount of [
    0, -1, NaN, Infinity, 61, '10'
  ]) {
    assert.equal(
      store.apply('work', amount),
      null
    );
  }

  assert.equal(store.getState().energy, 100);
});

test('Save and restore', () => {
  const a = createConditionStore();
  const b = createConditionStore();

  a.apply('work', 3);
  a.apply('walk', 20);

  assert.equal(
    b.restore(JSON.parse(JSON.stringify(a.serialize()))),
    true
  );

  assert.deepEqual(a.getState(), b.getState());
});

test('Legacy save compatibility', () => {
  const store = createConditionStore();

  store.apply('work', 3);

  assert.equal(store.restore(null), false);
  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('Corrupted range normalized', () => {
  const store = createConditionStore();

  store.restore({
    version: 1,
    energy: 999,
    fatigue: -50
  });

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('Invalid save rejected', () => {
  const store = createConditionStore();

  assert.equal(store.restore({
    version: 1,
    energy: '100',
    fatigue: 0
  }), false);
});

test('Reset restores condition', () => {
  const store = createConditionStore();

  store.apply('work', 5);
  store.reset();

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('Returned state isolated', () => {
  const store = createConditionStore();

  store.getState().energy = 0;
  store.serialize().fatigue = 100;

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('10000 simulated actions', () => {
  const store = createConditionStore();

  const actions = [
    'walk', 'work', 'meeting',
    'meal', 'snack', 'rest', 'sleep'
  ];

  for (let i = 0; i < 10000; i++) {
    store.apply(actions[i % actions.length]);

    const state = store.getState();

    assert.ok(state.energy >= 0 && state.energy <= 100);
    assert.ok(state.fatigue >= 0 && state.fatigue <= 100);
    assert.ok(state.movementMultiplier > 0);
  }
});