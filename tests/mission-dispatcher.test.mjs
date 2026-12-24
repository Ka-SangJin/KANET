import assert from 'node:assert/strict';

import {
  createMissionDispatcher
} from '../src/mission-dispatcher.mjs';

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

let dispatcher = createMissionDispatcher(storage);
let quest;

console.log('====================================');
console.log('Router Academy Mission Dispatcher Test');
console.log('====================================');

test('Dispatch dynamic quest', () => {
  quest = dispatcher.dispatch(1900);

  assert.ok(quest.id);
  assert.equal(quest.dynamic, true);
  assert.equal(quest.status, 'available');
  assert.ok(quest.npcId);
  assert.ok(quest.requester);
});

test('Preserve existing quest', () => {
  const second = dispatcher.dispatch(1900);

  assert.equal(second.id, quest.id);
});

test('Assign correct NPC', () => {
  const offered = dispatcher.getQuestByNPC(
    quest.npcId
  );

  assert.ok(offered);
  assert.equal(offered.id, quest.id);
});

test('Reject unrelated NPC', () => {
  const otherNPC = [
    'sales',
    'developer',
    'manager'
  ].find(id => id !== quest.npcId);

  assert.equal(
    dispatcher.getQuestByNPC(otherNPC),
    null
  );
});

test('Accept dynamic quest', () => {
  assert.equal(
    dispatcher.acceptQuest(quest.id),
    true
  );
});

test('Reject duplicate acceptance', () => {
  assert.equal(
    dispatcher.acceptQuest(quest.id),
    false
  );
});

test('Retrieve active quest', () => {
  const active = dispatcher.getActiveQuest();

  assert.equal(active.id, quest.id);
  assert.equal(active.status, 'active');
});

test('Prevent additional quest generation', () => {
  const next = dispatcher.dispatch(1900);

  assert.equal(next.id, quest.id);
});

test('Hide offers during active quest', () => {
  assert.equal(
    dispatcher.getQuestByNPC(quest.npcId),
    null
  );
});

test('Restore active quest after reload', () => {
  dispatcher = createMissionDispatcher(storage);

  const active = dispatcher.getActiveQuest();

  assert.equal(active.id, quest.id);
  assert.equal(active.status, 'active');
});

test('Validate 100 generated assignments', () => {
  for (let i = 0; i < 100; i++) {
    const testMemory = new Map();

    const testStorage = {
      getItem(key) {
        return testMemory.get(key) ?? null;
      },

      setItem(key, value) {
        testMemory.set(key, String(value));
      }
    };

    const testDispatcher =
      createMissionDispatcher(testStorage);

    const xp = [0, 400, 800, 1900][i % 4];

    const generated = testDispatcher.dispatch(xp);

    assert.ok(generated.title);
    assert.ok(generated.description);
    assert.ok(generated.xp > 0);
    assert.ok(generated.money > 0);

    assert.ok(
      ['sales', 'developer', 'manager']
        .includes(generated.npcId)
    );

    assert.equal(
      testDispatcher.getQuestByNPC(
        generated.npcId
      ).id,
      generated.id
    );
  }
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