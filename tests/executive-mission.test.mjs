import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EXECUTIVE_MISSIONS,
  getExecutiveMissionAccess,
  generateExecutiveMission,
  generateMission
} from '../src/mission-generator.mjs';

import {
  createMissionStore
} from '../src/mission-store.mjs';

import { evaluate } from '../src/engine.mjs';

function memoryStorage() {
  const data = new Map();

  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

test('Three executive mission tiers', () => {
  assert.equal(EXECUTIVE_MISSIONS.length, 3);
});

test('Unknown executive mission rejected', () => {
  assert.equal(
    getExecutiveMissionAccess('invalid', 8000, 100).allowed,
    false
  );
});

for (const mission of EXECUTIVE_MISSIONS) {
  const { id, requiredXP, requiredAffinity } = mission;

  test(`${id}: rank restriction`, () => {
    assert.equal(
      getExecutiveMissionAccess(id, requiredXP - 1, 100).allowed,
      false
    );
  });

  test(`${id}: exact unlock threshold`, () => {
    assert.equal(
      getExecutiveMissionAccess(
        id, requiredXP, requiredAffinity
      ).allowed,
      true
    );
  });

  test(`${id}: invalid affinity rejected`, () => {
    for (const affinity of [-1, 101, NaN, 1.5]) {
      assert.equal(
        getExecutiveMissionAccess(
          id, requiredXP, affinity
        ).allowed,
        false
      );
    }
  });

  test(`${id}: affinity restriction`, () => {
    if (requiredAffinity > 0) {
      assert.equal(
        getExecutiveMissionAccess(
          id, requiredXP, requiredAffinity - 1
        ).allowed,
        false
      );
    }
  });

  test(`${id}: 500 generated network scenarios`, () => {
    const ids = new Set();

    for (let i = 0; i < 500; i++) {
      const lab = generateExecutiveMission(
        id, requiredXP, requiredAffinity
      );

      assert.equal(lab.executive, true);
      assert.equal(lab.requesterId, 'ceo');
      assert.equal(lab.executiveType, id);
      assert.equal(lab.routers.length, mission.routers);
      assert.equal(lab.links.length, mission.routers + 1);
      assert.equal(lab.difficulty, mission.difficulty);
      assert.equal(lab.xp, mission.xp);
      assert.equal(lab.money, mission.money);

      assert.equal(
        lab.requirements.routes.length,
        2 * (mission.routers - 1)
      );

      assert.equal(lab.requirements.interfaces.length, 1);
      assert.equal(evaluate(lab).success, false);

      assert.equal(ids.has(lab.id), false);
      ids.add(lab.id);
    }
  });

  test(`${id}: persistence and duplicate prevention`, () => {
    const storage = memoryStorage();
    const store = createMissionStore(storage);

    const record = store.createExecutive(
      id, requiredXP, requiredAffinity
    );

    assert.ok(record);
    assert.equal(record.requesterId, 'ceo');

    assert.equal(
      store.createExecutive(
        id, requiredXP, requiredAffinity
      ),
      null
    );

    const restored = createMissionStore(storage);
    const saved = restored.get(record.id);

    assert.deepEqual(saved, record);
    assert.equal(saved.working.executiveType, id);

    assert.equal(restored.accept(record.id), true);
    assert.equal(restored.complete(record.id), false);

    restored.clear();
    assert.equal(restored.list().length, 0);
  });
}

test('Active normal mission blocks executive creation', () => {
  const store = createMissionStore(memoryStorage());
  const record = store.create(8000);

  assert.equal(store.accept(record.id), true);

  assert.equal(
    store.createExecutive('emergency', 8000, 100),
    null
  );
});

test('Normal mission generation remains unchanged', () => {
  for (let i = 0; i < 500; i++) {
    const lab = generateMission(8000);

    assert.notEqual(lab.executive, true);
    assert.ok(lab.routers.length <= 4);
  }
});