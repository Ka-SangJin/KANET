import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EXECUTIVE_AWARDS,
  createExecutiveAwardStore,
  getExecutiveRankDialogue,
  settleExecutiveAward
} from '../src/executive-awards.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

import { RANKS } from '../src/career.mjs';

const context = {
  xp: 8000,
  affinity: 100,
  completedMissions: 3,
  trainingCompleted: true
};

function fixture() {
  return {
    awardStore: createExecutiveAwardStore(),
    economyStore: createEconomyStore(),
    career: { xp: 8000, money: 100000 },
    context: { ...context },
    day: 20,
    save: () => true
  };
}

test('Three award definitions', () => {
  assert.equal(EXECUTIVE_AWARDS.length, 3);
});

test('Seven unique rank dialogues', () => {
  const lines = RANKS.map(
    rank => getExecutiveRankDialogue(rank.xp)
  );

  assert.equal(new Set(lines).size, 7);
  assert.ok(lines.every(line => line.length > 0));
});

for (const award of EXECUTIVE_AWARDS) {
  test(`${award.id}: exact unlock threshold`, () => {
    const store = createExecutiveAwardStore();

    assert.equal(store.evaluate(award.id, {
      xp: award.requiredXP,
      affinity: award.requiredAffinity,
      completedMissions: award.requiredMissions,
      trainingCompleted: true
    }).allowed, true);
  });

  test(`${award.id}: rank restriction`, () => {
    const store = createExecutiveAwardStore();

    assert.equal(store.evaluate(award.id, {
      ...context,
      xp: award.requiredXP - 1
    }).allowed, false);
  });

  test(`${award.id}: affinity restriction`, () => {
    const store = createExecutiveAwardStore();

    if (award.requiredAffinity > 0) {
      assert.equal(store.evaluate(award.id, {
        ...context,
        affinity: award.requiredAffinity - 1
      }).allowed, false);
    }
  });

  test(`${award.id}: mission restriction`, () => {
    const store = createExecutiveAwardStore();

    if (award.requiredMissions > 0) {
      assert.equal(store.evaluate(award.id, {
        ...context,
        completedMissions: award.requiredMissions - 1
      }).allowed, false);
    }
  });

  test(`${award.id}: training restriction`, () => {
    const store = createExecutiveAwardStore();

    assert.equal(store.evaluate(award.id, {
      ...context,
      trainingCompleted: false
    }).reason, 'training-required');
  });

  test(`${award.id}: reward and economy record`, () => {
    const state = fixture();

    const result = settleExecutiveAward({
      ...state,
      id: award.id
    });

    assert.equal(result.success, true);
    assert.equal(result.amount, award.money);
    assert.equal(
      state.career.money,
      100000 + award.money
    );

    const history = state.economyStore.getHistory();

    assert.equal(history.length, 1);
    assert.equal(history[0].category, 'bonus');
    assert.equal(history[0].amount, award.money);
    assert.equal(state.career.xp, 8000);
  });

  test(`${award.id}: repeated claim blocked`, () => {
    const state = fixture();

    assert.equal(settleExecutiveAward({
      ...state,
      id: award.id
    }).success, true);

    for (let i = 0; i < 100; i++) {
      assert.equal(settleExecutiveAward({
        ...state,
        id: award.id,
        day: 21 + i
      }).success, false);
    }

    assert.equal(
      state.career.money,
      100000 + award.money
    );

    assert.equal(
      state.economyStore.getHistory().length,
      1
    );
  });

  test(`${award.id}: save and restore`, () => {
    const state = fixture();

    settleExecutiveAward({
      ...state,
      id: award.id
    });

    const saved = JSON.parse(JSON.stringify(
      state.awardStore.serialize()
    ));

    const restored = createExecutiveAwardStore();

    assert.equal(restored.restore(saved), true);
    assert.deepEqual(restored.serialize(), saved);

    assert.equal(
      restored.evaluate(award.id, context).reason,
      'already-claimed'
    );
  });

  test(`${award.id}: failed save rolls back`, () => {
    const state = fixture();
    let calls = 0;

    const result = settleExecutiveAward({
      ...state,
      id: award.id,
      save: () => ++calls > 1
    });

    assert.equal(result.success, false);
    assert.equal(result.reason, 'save-failed');
    assert.equal(result.rollbackSaved, true);

    assert.equal(state.career.money, 100000);
    assert.equal(state.awardStore.getRecords().length, 0);
    assert.equal(state.economyStore.getHistory().length, 0);

    assert.equal(settleExecutiveAward({
      ...state,
      id: award.id
    }).success, true);
  });

  test(`${award.id}: thrown save error rolls back`, () => {
    const state = fixture();

    const result = settleExecutiveAward({
      ...state,
      id: award.id,
      save() {
        throw new Error('Storage unavailable');
      }
    });

    assert.equal(result.success, false);
    assert.equal(result.rollbackSaved, false);
    assert.equal(state.career.money, 100000);
    assert.equal(state.awardStore.getRecords().length, 0);
    assert.equal(state.economyStore.getHistory().length, 0);
  });
}

test('Unknown award rejected', () => {
  const state = fixture();

  assert.equal(settleExecutiveAward({
    ...state,
    id: 'invalid'
  }).success, false);
});

test('Invalid affinity rejected', () => {
  const store = createExecutiveAwardStore();

  for (const affinity of [-1, 101, NaN, 1.5]) {
    assert.equal(store.evaluate('excellent-employee', {
      ...context,
      affinity
    }).allowed, false);
  }
});

test('Invalid mission counts rejected', () => {
  const store = createExecutiveAwardStore();

  for (const completedMissions of [-1, 4, NaN, 1.5]) {
    assert.equal(store.evaluate('technical-merit', {
      ...context,
      completedMissions
    }).allowed, false);
  }
});

test('Career XP cannot be overridden by context', () => {
  const state = fixture();
  state.career.xp = 0;

  assert.equal(settleExecutiveAward({
    ...state,
    id: 'best-engineer'
  }).success, false);
});

test('Money overflow rejected', () => {
  const state = fixture();
  state.career.money = Number.MAX_SAFE_INTEGER;

  assert.equal(settleExecutiveAward({
    ...state,
    id: 'best-engineer'
  }).success, false);

  assert.equal(state.awardStore.getRecords().length, 0);
});

test('Invalid day rejected', () => {
  const state = fixture();

  for (const day of [0, -1, NaN, 1.5]) {
    assert.equal(settleExecutiveAward({
      ...state,
      day,
      id: 'excellent-employee'
    }).success, false);
  }
});

test('Corrupted records rejected without losing valid records', () => {
  const store = createExecutiveAwardStore();

  store.claim('excellent-employee', context, 20);

  const previous = store.serialize();

  for (const data of [
    { version: 99, records: [] },
    { version: 1, records: [{ id: 'invalid' }] },
    {
      version: 1,
      records: [
        { id: 'excellent-employee', day: 20, money: 1 }
      ]
    },
    {
      version: 1,
      records: [
        previous.records[0],
        previous.records[0]
      ]
    }
  ]) {
    assert.equal(store.restore(data), false);
    assert.deepEqual(store.serialize(), previous);
  }
});

test('Economy failure rolls back award claim', () => {
  const state = fixture();

  const economyStore = {
    ...state.economyStore,
    record: () => false
  };

  const result = settleExecutiveAward({
    ...state,
    economyStore,
    id: 'excellent-employee'
  });

  assert.equal(result.success, false);
  assert.equal(state.career.money, 100000);
  assert.equal(state.awardStore.getRecords().length, 0);
});

test('Legacy save compatibility and new game reset', () => {
  const store = createExecutiveAwardStore();

  assert.equal(store.restore(null), true);
  assert.equal(store.getRecords().length, 0);

  store.claim('excellent-employee', context, 20);
  store.reset();

  assert.equal(store.getRecords().length, 0);
  assert.equal(
    store.evaluate('excellent-employee', context).allowed,
    true
  );
});

test('Award survives economy history eviction', () => {
  const state = fixture();

  settleExecutiveAward({
    ...state,
    id: 'excellent-employee'
  });

  for (let i = 0; i < 250; i++) {
    assert.equal(state.economyStore.record({
      type: 'income',
      category: 'other',
      amount: 1,
      day: 20,
      balance: state.career.money + i + 1
    }), true);
  }

  assert.equal(
    state.economyStore.getHistory().length,
    200
  );

  assert.equal(
    state.awardStore.evaluate(
      'excellent-employee', context
    ).reason,
    'already-claimed'
  );
});

test('All awards total 1.7 million won', () => {
  const state = fixture();

  for (const award of EXECUTIVE_AWARDS) {
    assert.equal(settleExecutiveAward({
      ...state,
      id: award.id
    }).success, true);
  }

  assert.equal(state.career.money, 1800000);
  assert.equal(state.awardStore.getRecords().length, 3);

  assert.equal(
    state.economyStore.getSummary().totalIncome,
    1700000
  );
});