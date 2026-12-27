import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createEconomyStore,
  applyTransaction,
  payDailySalary
} from '../src/economy-system.mjs';

function setup(money = 10000) {
  const career = { money };
  const economyStore = createEconomyStore();

  let saves = 0;

  function transaction(overrides = {}) {
    return applyTransaction({
      career,
      economyStore,
      type: 'income',
      category: 'mission',
      amount: 30000,
      day: 1,
      save() {
        saves++;
        return true;
      },
      ...overrides
    });
  }

  function salary(overrides = {}) {
    return payDailySalary({
      career,
      economyStore,
      salary: 80000,
      day: 1,
      save() {
        saves++;
        return true;
      },
      ...overrides
    });
  }

  return {
    career,
    economyStore,
    transaction,
    salary,
    getSaves: () => saves
  };
}

test('Initial economy state', () => {
  const game = setup();

  assert.deepEqual(game.economyStore.getSummary(), {
    totalIncome: 0,
    totalExpense: 0,
    netIncome: 0,
    lastSalaryDay: 0,
    transactionCount: 0
  });
});

test('Mission income', () => {
  const game = setup();

  const result = game.transaction();

  assert.equal(result.success, true);
  assert.equal(game.career.money, 40000);
  assert.equal(game.getSaves(), 1);
});

test('Food expense', () => {
  const game = setup();

  const result = game.transaction({
    type: 'expense',
    category: 'cafeteria',
    amount: 6000
  });

  assert.equal(result.success, true);
  assert.equal(game.career.money, 4000);
  assert.equal(result.summary.totalExpense, 6000);
});

test('Insufficient money rejected', () => {
  const game = setup();

  const result = game.transaction({
    type: 'expense',
    amount: 10001
  });

  assert.equal(result.reason, 'insufficient-money');
  assert.equal(game.career.money, 10000);
  assert.equal(game.getSaves(), 0);
});

test('Exact balance accepted', () => {
  const game = setup();

  assert.equal(game.transaction({
    type: 'expense',
    amount: 10000
  }).success, true);

  assert.equal(game.career.money, 0);
});

test('Daily salary payment', () => {
  const game = setup();

  const result = game.salary();

  assert.equal(result.success, true);
  assert.equal(game.career.money, 90000);
  assert.equal(result.summary.lastSalaryDay, 1);
});

test('Duplicate salary rejected', () => {
  const game = setup();

  game.salary();

  assert.equal(
    game.salary().reason,
    'salary-already-paid'
  );

  assert.equal(game.career.money, 90000);
});

test('Next day salary accepted', () => {
  const game = setup();

  game.salary();

  assert.equal(
    game.salary({ day: 2 }).success,
    true
  );

  assert.equal(game.career.money, 170000);
});

test('Past salary day rejected', () => {
  const game = setup();

  game.salary({ day: 3 });

  assert.equal(
    game.salary({ day: 2 }).reason,
    'salary-already-paid'
  );
});

test('Rank salary can change', () => {
  const game = setup();

  game.salary();

  game.salary({
    day: 2,
    salary: 120000
  });

  assert.equal(game.career.money, 210000);
});

test('Income and expense totals', () => {
  const game = setup();

  game.salary();
  game.transaction();

  game.transaction({
    type: 'expense',
    category: 'coffee',
    amount: 2000
  });

  const summary = game.economyStore.getSummary();

  assert.equal(summary.totalIncome, 110000);
  assert.equal(summary.totalExpense, 2000);
  assert.equal(summary.netIncome, 108000);
});

test('History newest first', () => {
  const game = setup();

  game.salary();
  game.transaction();

  const history = game.economyStore.getHistory();

  assert.equal(history[0].category, 'mission');
  assert.equal(history[1].category, 'salary');
});

test('History cannot be mutated externally', () => {
  const game = setup();

  game.salary();

  const history = game.economyStore.getHistory();

  history[0].amount = 1;

  assert.equal(
    game.economyStore.getHistory()[0].amount,
    80000
  );
});

test('History capped at 200 records', () => {
  const game = setup();

  for (let i = 0; i < 250; i++) {
    assert.equal(
      game.transaction({ amount: 1 }).success,
      true
    );
  }

  assert.equal(
    game.economyStore.getHistory().length,
    200
  );

  assert.equal(
    game.economyStore.getSummary().totalIncome,
    250
  );
});

test('Salary protection survives history trimming', () => {
  const game = setup();

  game.salary();

  for (let i = 0; i < 210; i++) {
    game.transaction({ amount: 1 });
  }

  assert.equal(
    game.salary().reason,
    'salary-already-paid'
  );
});

test('Serialization and restore', () => {
  const game = setup();

  game.salary();
  game.transaction();

  const restored = createEconomyStore();

  assert.equal(
    restored.restore(JSON.parse(JSON.stringify(
      game.economyStore.serialize()
    ))),
    true
  );

  assert.deepEqual(
    restored.getSummary(),
    game.economyStore.getSummary()
  );

  assert.equal(restored.canReceiveSalary(1), false);
  assert.equal(restored.canReceiveSalary(2), true);
});

test('Legacy save supported', () => {
  const store = createEconomyStore();

  assert.equal(store.restore(null), false);
  assert.equal(store.canReceiveSalary(1), true);
});

test('Reset clears all records', () => {
  const game = setup();

  game.salary();
  game.economyStore.reset();

  assert.equal(
    game.economyStore.getHistory().length,
    0
  );

  assert.equal(
    game.economyStore.getSummary().lastSalaryDay,
    0
  );
});

test('Invalid transaction amounts rejected', () => {
  const game = setup();

  for (const amount of [0, -1, 1.5, NaN, Infinity]) {
    assert.equal(
      game.transaction({ amount }).success,
      false
    );
  }

  assert.equal(game.career.money, 10000);
});

test('Invalid category rejected', () => {
  const game = setup();

  assert.equal(
    game.transaction({ category: 'unknown' }).success,
    false
  );
});

test('Invalid day rejected', () => {
  const game = setup();

  assert.equal(
    game.salary({ day: 0 }).success,
    false
  );
});

test('Salary cannot be an expense', () => {
  const game = setup();

  assert.equal(game.transaction({
    type: 'expense',
    category: 'salary',
    amount: 1000
  }).success, false);
});

test('Money overflow rejected', () => {
  const game = setup(Number.MAX_SAFE_INTEGER);

  assert.equal(
    game.transaction({ amount: 1 }).success,
    false
  );
});

test('Failed save rolls back salary', () => {
  const game = setup();

  const result = game.salary({
    save: () => false
  });

  assert.equal(result.reason, 'save-failed');
  assert.equal(game.career.money, 10000);
  assert.equal(game.economyStore.canReceiveSalary(1), true);
  assert.equal(game.economyStore.getHistory().length, 0);
});

test('Failed expense rolls back balance', () => {
  const game = setup();

  game.transaction({
    type: 'expense',
    category: 'coffee',
    amount: 2000,
    save: () => false
  });

  assert.equal(game.career.money, 10000);
  assert.equal(
    game.economyStore.getSummary().totalExpense,
    0
  );
});

test('Rollback save retry', () => {
  const game = setup();
  let attempts = 0;

  const result = game.salary({
    save: () => ++attempts === 2
  });

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, true);
  assert.equal(attempts, 2);
});

test('Invalid stored data rejected', () => {
  const store = createEconomyStore();

  assert.equal(store.restore({
    version: 1,
    history: [],
    totalIncome: -1,
    totalExpense: 0,
    lastSalaryDay: 0
  }), false);
});

test('Stored totals cannot contradict history', () => {
  const game = setup();

  game.salary();

  const saved = game.economyStore.serialize();
  saved.totalIncome = 0;

  assert.equal(
    createEconomyStore().restore(saved),
    false
  );
});

test('Duplicate saved salary records rejected', () => {
  const game = setup();

  game.salary();

  const saved = game.economyStore.serialize();

  saved.history.push({ ...saved.history[0] });
  saved.totalIncome *= 2;

  assert.equal(
    createEconomyStore().restore(saved),
    false
  );
});