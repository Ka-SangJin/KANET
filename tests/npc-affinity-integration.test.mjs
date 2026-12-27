import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAffinityStore } from '../src/npc-affinity.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

test('Affinity engine imported', () => {
  assert.match(source, /import.*createAffinityStore.*npc-affinity/);
});

test('Affinity store initialized once', () => {
  assert.equal(
    [...source.matchAll(/const npcAffinityStore = createAffinityStore\(\)/g)].length,
    1
  );
});

test('Office save includes affinity', () => {
  assert.match(
    source,
    /function saveOffice\(\)[\s\S]*?npcAffinity: npcAffinityStore\.serialize\(\)/
  );
});

test('Office load restores affinity', () => {
  assert.match(
    source,
    /function loadOffice\(\)[\s\S]*?npcAffinityStore\.restore\(saved\.npcAffinity \?\? null\)/
  );
});

test('New game clears affinity', () => {
  assert.match(
    source,
    /localStorage\.removeItem\(OFFICE_SAVE_KEY\);\s*npcAffinityStore\.reset\(\);/
  );
});

test('Legacy save compatibility', () => {
  const store = createAffinityStore();
  const saved = { nickname: 'Engineer' };

  store.restore(saved.npcAffinity ?? null);

  assert.equal(store.get('colleague').score, 0);
});

test('Office save round trip', () => {
  const a = createAffinityStore();
  const b = createAffinityStore();

  a.gain('colleague', 'casual', 1);

  const saved = JSON.parse(JSON.stringify({
    nickname: 'Engineer',
    npcAffinity: a.serialize()
  }));

  b.restore(saved.npcAffinity);

  assert.deepEqual(a.serialize(), b.serialize());
});

test('New game removes previous relationships', () => {
  const store = createAffinityStore();

  store.gain('colleague', 'casual', 1);
  store.gain('security', 'work', 1);

  store.reset();

  assert.deepEqual(store.serialize().records, {});
});