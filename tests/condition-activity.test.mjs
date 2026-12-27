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

test('Work condition connected', () => {
  assert.ok(
    /function showReward\(quest\)\s*\{[\s\S]*?conditionStore\.apply\('work'\)/.test(source)
  );
});

test('Repeated reward popup guarded', () => {
  assert.ok(
    /function showReward\(quest\)\s*\{\s*if \(isRewardOpen\) return;/.test(source)
  );
});

test('Work condition saved', () => {
  assert.ok(
    /conditionStore\.apply\('work'\);\s*saveOffice\(\);/.test(source)
  );
});

test('Meeting condition connected after attendance', () => {
  assert.ok(
    /if \(!record\) \{\s*throw new Error\('Attendance recording failed'\);\s*\}\s*conditionStore\.apply\('meeting'\);/.test(source)
  );
});

test('Meeting condition applied once in source', () => {
  assert.equal(
    source.split("conditionStore.apply('meeting');").length - 1,
    1
  );
});

test('Work condition applied once in source', () => {
  assert.equal(
    source.split("conditionStore.apply('work');").length - 1,
    1
  );
});

test('One completed work and meeting', () => {
  const store = createConditionStore();

  store.apply('work');
  store.apply('meeting');

  assert.equal(store.getState().energy, 89);
  assert.equal(store.getState().fatigue, 16);
});

test('Multiple daily activities', () => {
  const store = createConditionStore();

  store.apply('work', 3);
  store.apply('meeting', 2);

  assert.equal(store.getState().energy, 70);
  assert.equal(store.getState().fatigue, 44);
});

test('Exhaustion does not block recovery', () => {
  const store = createConditionStore();

  store.apply('work', 30);

  assert.equal(store.getState().energy, 0);
  assert.equal(store.getState().fatigue, 100);

  store.apply('rest');
  store.apply('meal');

  assert.equal(store.getState().energy, 50);
  assert.equal(store.getState().fatigue, 65);
});

test('Activity condition survives reload', () => {
  const store = createConditionStore();

  store.apply('work', 2);
  store.apply('meeting');

  const restored = createConditionStore();

  restored.restore(
    JSON.parse(JSON.stringify(store.serialize()))
  );

  assert.deepEqual(
    restored.getState(),
    store.getState()
  );
});