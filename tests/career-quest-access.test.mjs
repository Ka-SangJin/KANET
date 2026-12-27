import test from 'node:test';
import assert from 'node:assert/strict';

class MemoryStorage {
  constructor() {
    this.data = new Map();
  }

  getItem(key) {
    return this.data.get(key) ?? null;
  }

  setItem(key, value) {
    this.data.set(key, String(value));
  }

  removeItem(key) {
    this.data.delete(key);
  }

  clear() {
    this.data.clear();
  }
}

globalThis.localStorage = new MemoryStorage();

const quests = await import('../src/quest.mjs');

const {
  createMissionStore
} = await import('../src/mission-store.mjs');

function setXP(xp) {
  localStorage.setItem(
    'router-academy-v1',
    JSON.stringify({
      version: 1,
      xp,
      completed: [],
      labs: {}
    })
  );
}

function reset(xp = 0) {
  localStorage.clear();
  quests.resetQuests();
  setXP(xp);
}

function finishTraining() {
  localStorage.setItem(
    'router-academy-quests-v1',
    JSON.stringify({
      activeQuestId: null,
      quests: [
        'sales_network',
        'server_network',
        'branch_network',
        'internet_network',
        'routing_error',
        'device_inventory'
      ].map(id => ({
        id,
        status: 'completed',
        stage: 2
      }))
    })
  );

  quests.loadQuests();
}

test('Intern can receive first training mission', () => {
  reset();

  const quest = quests.getQuestByNPC('sales');

  assert.equal(quest.id, 'sales_network');
  assert.equal(quests.acceptQuest(quest.id), true);
});

test('Existing training prerequisite preserved', () => {
  reset(8000);

  assert.equal(
    quests.acceptQuest('branch_network'),
    false
  );
});

test('Invalid quest access rejected', () => {
  reset();

  assert.equal(
    quests.getQuestAccess(null).allowed,
    false
  );
});

test('Intern cannot access difficulty two', () => {
  reset();

  const result = quests.getQuestAccess({
    difficulty: 2
  });

  assert.equal(result.allowed, false);
  assert.equal(result.requiredXP, 400);
});

test('Junior can access difficulty two', () => {
  reset(400);

  assert.equal(
    quests.getQuestAccess({
      difficulty: 2
    }).allowed,
    true
  );
});

test('Specialized permission enforced', () => {
  reset(4000);

  assert.equal(
    quests.getQuestAccess({
      difficulty: 5,
      permission: 'architecture'
    }).allowed,
    false
  );
});

test('Architect can access specialized mission', () => {
  reset(8000);

  assert.equal(
    quests.getQuestAccess({
      difficulty: 5,
      permission: 'architecture'
    }).allowed,
    true
  );
});

test('Training missions follow rank progression', () => {
  reset();

  const sequence = [
    ['sales_network', 0],
    ['server_network', 150],
    ['branch_network', 400],
    ['internet_network', 800],
    ['routing_error', 1150],
    ['device_inventory', 1600]
  ];

  for (const [id, xp] of sequence) {
    setXP(xp);

    assert.equal(
      quests.acceptQuest(id),
      true,
      id
    );

    assert.equal(quests.advanceQuest(), true);
    assert.equal(quests.advanceQuest(), true);
    assert.equal(quests.completeQuest()?.id, id);
  }

  assert.equal(
    quests.isTrainingCompleted(),
    true
  );
});

test('Unlocked prerequisite does not bypass rank', () => {
  reset();

  for (const id of [
    'sales_network',
    'server_network'
  ]) {
    assert.equal(quests.acceptQuest(id), true);
    quests.advanceQuest();
    quests.advanceQuest();
    quests.completeQuest();
  }

  assert.equal(
    quests.getQuestByNPC('manager'),
    null
  );

  assert.equal(
    quests.acceptQuest('branch_network'),
    false
  );

  setXP(400);

  assert.equal(
    quests.acceptQuest('branch_network'),
    true
  );
});

test('Active mission survives rank change', () => {
  reset();

  assert.equal(
    quests.acceptQuest('sales_network'),
    true
  );

  setXP(8000);

  assert.equal(
    quests.activeQuest.id,
    'sales_network'
  );
});

test('Dynamic missions require completed training', () => {
  reset(8000);

  assert.equal(
    quests.ensureDynamicQuest(),
    null
  );
});

test('Dynamic mission respects current rank', () => {
  reset(1900);
  finishTraining();

  const quest = quests.ensureDynamicQuest();

  assert.ok(quest);
  assert.equal(quest.dynamic, true);

  assert.equal(
    quests.getQuestAccess(quest).allowed,
    true
  );

  assert.equal(
    quests.acceptQuest(quest.id),
    true
  );
});

test('Higher difficulty dynamic mission cannot be accepted by intern', () => {
  reset(8000);
  finishTraining();

  const store = createMissionStore(localStorage);

  let record = null;

  for (let i = 0; i < 100; i++) {
    const candidate = store.create(8000);

    if (candidate.difficulty > 1) {
      record = candidate;
      break;
    }
  }

  assert.ok(record, 'Higher difficulty mission required');

  setXP(0);

  assert.equal(
    quests.acceptQuest(record.id),
    false
  );

  assert.equal(
    store.get(record.id).status,
    'available'
  );

  setXP(8000);

  assert.equal(
    quests.acceptQuest(record.id),
    true
  );
});

test('Unknown mission cannot be accepted', () => {
  reset(8000);
  finishTraining();

  assert.equal(
    quests.acceptQuest('invalid-mission-id'),
    false
  );
});

test('Active mission prevents second acceptance', () => {
  reset(8000);
  finishTraining();

  const quest = quests.ensureDynamicQuest();

  assert.equal(
    quests.acceptQuest(quest.id),
    true
  );

  assert.equal(
    quests.acceptQuest(quest.id),
    false
  );
});