import assert from 'node:assert/strict';

import {
  createMissionStore
} from '../src/mission-store.mjs';

import {
  execute
} from '../src/engine.mjs';

// 테스트용 가상 localStorage
const memory = new Map();

const storage = {
  getItem(key) {
    return memory.get(key) ?? null;
  },

  setItem(key, value) {
    memory.set(key, String(value));
  },

  removeItem(key) {
    memory.delete(key);
  }
};

let passed = 0;
let failed = 0;

function test(name, callback) {
  try {
    callback();

    passed++;

    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;

    console.error(`[FAIL] ${name}`);
    console.error(error.message);
  }
}

let store = createMissionStore(storage);
let mission;
let original;

console.log('====================================');
console.log('Router Academy Mission Store Test');
console.log('====================================');

test('Create dynamic mission', () => {
  mission = store.create(1900);

  assert.ok(mission.id);
  assert.equal(mission.status, 'available');

  assert.equal(
    mission.original.id,
    mission.working.id
  );

  original = store.getLab(mission.id);
});

test('Retrieve mission', () => {
  const record = store.get(mission.id);

  assert.equal(record.id, mission.id);
  assert.equal(record.title, mission.title);
});

test('Accept mission', () => {
  assert.equal(
    store.accept(mission.id),
    true
  );

  assert.equal(
    store.get(mission.id).status,
    'active'
  );
});

test('Reject duplicate acceptance', () => {
  assert.equal(
    store.accept(mission.id),
    false
  );
});

test('Save working configuration', () => {
  const lab = store.getLab(mission.id);

  execute(lab, 'R1', 'enable');
  execute(lab, 'R1', 'configure terminal');
  execute(lab, 'R1', 'hostname TEST-R1');
  execute(lab, 'R1', 'end');

  assert.equal(
    lab.routers[0].hostname,
    'TEST-R1'
  );

  assert.equal(
    store.saveLab(mission.id, lab),
    true
  );

  assert.equal(
    store.getLab(mission.id).routers[0].hostname,
    'TEST-R1'
  );
});

test('Preserve original configuration', () => {
  const record = store.get(mission.id);

  assert.deepEqual(
    record.original,
    original
  );
});

test('Restore after reload', () => {
  store = createMissionStore(storage);

  const lab = store.getLab(mission.id);

  assert.equal(
    lab.routers[0].hostname,
    'TEST-R1'
  );

  assert.equal(
    store.get(mission.id).status,
    'active'
  );
});

test('Reset original configuration', () => {
  assert.equal(
    store.resetLab(mission.id),
    true
  );

  assert.deepEqual(
    store.getLab(mission.id),
    original
  );
});

test('Prevent external mutation', () => {
  const lab = store.getLab(mission.id);

  lab.routers[0].hostname = 'INVALID';

  assert.deepEqual(
    store.getLab(mission.id),
    original
  );
});

test('Create 100 unique missions', () => {
  const ids = new Set();

  for (let i = 0; i < 100; i++) {
    const record = store.create(1900);

    assert.equal(
      ids.has(record.id),
      false
    );

    ids.add(record.id);
  }

  assert.equal(ids.size, 100);
});

test('Filter available missions', () => {
  assert.equal(
    store.list('available').length,
    100
  );
});

test('Reject saving unaccepted mission', () => {
  const record = store.list('available')[0];

  assert.equal(
    store.saveLab(record.id, record.working),
    false
  );
});

test('Mission statistics', () => {
  const stats = store.getStats();

  assert.equal(stats.total, 101);
  assert.equal(stats.active, 1);
  assert.equal(stats.available, 100);
  assert.equal(stats.completed, 0);
});

test('Clear all missions', () => {
  store.clear();

  assert.equal(
    store.getStats().total,
    0
  );

  store = createMissionStore(storage);

  assert.equal(
    store.getStats().total,
    0
  );
});

console.log('');
console.log('====================================');
console.log('Total:', passed + failed);
console.log('Passed:', passed);
console.log('Failed:', failed);
console.log(
  'Success Rate:',
  `${(passed / (passed + failed) * 100).toFixed(2)}%`
);

if (failed > 0) {
  process.exitCode = 1;
}