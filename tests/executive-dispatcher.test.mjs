import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMissionDispatcher
} from '../src/mission-dispatcher.mjs';

import {
  createMissionStore
} from '../src/mission-store.mjs';

import {
  EXECUTIVE_MISSIONS
} from '../src/mission-generator.mjs';

function memoryStorage() {
  const data = new Map();

  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

for (const definition of EXECUTIVE_MISSIONS) {
  const { id, requiredXP, requiredAffinity } = definition;

  test(`${id}: CEO requester`, () => {
    const dispatcher = createMissionDispatcher(
      memoryStorage()
    );

    const quest = dispatcher.dispatchExecutive(
      id, requiredXP, requiredAffinity
    );

    assert.ok(quest);
    assert.equal(quest.npcId, 'ceo');
    assert.equal(quest.requester, '가상진 대표이사');
    assert.equal(quest.department, '경영진');
    assert.equal(quest.executive, true);
    assert.equal(quest.executiveType, id);
    assert.equal(quest.status, 'available');
    assert.equal(quest.stage, 0);
  });

  test(`${id}: rank restriction`, () => {
    const dispatcher = createMissionDispatcher(
      memoryStorage()
    );

    assert.equal(
      dispatcher.dispatchExecutive(
        id, requiredXP - 1, 100
      ),
      null
    );
  });

  test(`${id}: existing mission cannot bypass access`, () => {
    const dispatcher = createMissionDispatcher(
      memoryStorage()
    );

    assert.ok(dispatcher.dispatchExecutive(
      id, requiredXP, requiredAffinity
    ));

    assert.equal(
      dispatcher.dispatchExecutive(
        id, requiredXP - 1, 100
      ),
      null
    );
  });

  test(`${id}: persistent requester and active quest`, () => {
    const storage = memoryStorage();

    const dispatcher = createMissionDispatcher(storage);

    const quest = dispatcher.dispatchExecutive(
      id, requiredXP, requiredAffinity
    );

    assert.equal(
      dispatcher.acceptQuest(quest.id),
      true
    );

    const restored = createMissionDispatcher(storage);
    const active = restored.getActiveQuest();

    assert.equal(active.id, quest.id);
    assert.equal(active.npcId, 'ceo');
    assert.equal(active.executiveType, id);
    assert.equal(active.status, 'active');

    assert.equal(
      restored.completeQuest(quest.id),
      false
    );
  });

  test(`${id}: repeated dispatch reuses mission`, () => {
    const dispatcher = createMissionDispatcher(
      memoryStorage()
    );

    const first = dispatcher.dispatchExecutive(
      id, requiredXP, requiredAffinity
    );

    const second = dispatcher.dispatchExecutive(
      id, requiredXP, requiredAffinity
    );

    assert.equal(first.id, second.id);
    assert.equal(dispatcher.getExecutiveQuests().length, 1);
  });
}

test('Normal dispatcher excludes executive offers', () => {
  const dispatcher = createMissionDispatcher(
    memoryStorage()
  );

  const executive = dispatcher.dispatchExecutive(
    'enterprise', 8000, 100
  );

  const normal = dispatcher.dispatch(8000);

  assert.notEqual(normal.id, executive.id);
  assert.notEqual(normal.npcId, 'ceo');
  assert.notEqual(normal.executive, true);
});

test('CEO mission cannot appear at normal NPC', () => {
  const dispatcher = createMissionDispatcher(
    memoryStorage()
  );

  const executive = dispatcher.dispatchExecutive(
    'emergency', 1900, 0
  );

  for (const npc of ['sales', 'developer', 'manager']) {
    assert.equal(dispatcher.getQuestByNPC(npc), null);
  }

  assert.equal(
    dispatcher.getQuestByNPC('ceo').id,
    executive.id
  );
});

test('Active executive mission blocks another acceptance', () => {
  const dispatcher = createMissionDispatcher(
    memoryStorage()
  );

  const first = dispatcher.dispatchExecutive(
    'emergency', 8000, 100
  );

  const second = dispatcher.dispatchExecutive(
    'expansion', 8000, 100
  );

  assert.equal(dispatcher.acceptQuest(first.id), true);
  assert.equal(dispatcher.acceptQuest(second.id), false);

  assert.equal(
    dispatcher.dispatchExecutive(
      'enterprise', 8000, 100
    ),
    null
  );
});

test('Executive history survives reload and reset', () => {
  const storage = memoryStorage();
  const dispatcher = createMissionDispatcher(storage);

  for (const mission of EXECUTIVE_MISSIONS) {
    dispatcher.dispatchExecutive(
      mission.id, 8000, 100
    );
  }

  const restored = createMissionDispatcher(storage);

  assert.equal(restored.getExecutiveQuests().length, 3);

  createMissionStore(storage).clear();

  assert.equal(restored.getExecutiveQuests().length, 0);
});