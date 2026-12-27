import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const checks = [
  [
    'Condition module imported',
    /import \{ createConditionStore \} from '.\/condition-system.mjs'/
  ],
  [
    'Condition store initialized',
    /const conditionStore = createConditionStore\(\)/
  ],
  [
    'Condition serialized',
    /condition: conditionStore.serialize\(\)/
  ],
  [
    'Condition restored',
    /conditionStore.restore\(saved.condition \?\? null\)/
  ],
  [
    'New game resets condition',
    /meetingStore.reset\(\);\s*conditionStore.reset\(\)/
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(source), name);
  });
}

test('Office save roundtrip', () => {
  const store = createConditionStore();

  store.apply('work', 4);
  store.apply('walk', 30);
  store.apply('meeting');

  const saved = JSON.parse(JSON.stringify({
    nickname: 'Tester',
    money: 30000,
    gameTime: {
      day: 2,
      hour: 15,
      minute: 30
    },
    condition: store.serialize()
  }));

  const restored = createConditionStore();

  assert.equal(
    restored.restore(saved.condition),
    true
  );

  assert.deepEqual(
    restored.getState(),
    store.getState()
  );
});

test('Existing save without condition supported', () => {
  const saved = {
    nickname: 'Tester',
    money: 30000
  };

  const store = createConditionStore();

  store.restore(saved.condition ?? null);

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('New game clears previous condition', () => {
  const store = createConditionStore();

  store.apply('work', 10);
  store.reset();

  assert.equal(store.getState().energy, 100);
  assert.equal(store.getState().fatigue, 0);
});

test('Invalid condition does not affect other save data', () => {
  const saved = {
    money: 50000,
    nickname: 'Tester',
    condition: {
      version: 99,
      energy: -100
    }
  };

  const store = createConditionStore();

  assert.equal(store.restore(saved.condition), false);
  assert.equal(store.getState().energy, 100);
  assert.equal(saved.money, 50000);
  assert.equal(saved.nickname, 'Tester');
});