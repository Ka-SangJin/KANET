import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

import {
  purchaseFood
} from '../src/cafeteria-system.mjs';

import {
  createLoungeStore,
  useLounge
} from '../src/lounge-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const helper = source.match(
  /^function createExpenseSave\(category, description\) \{[\s\S]*?^\}/m
)?.[0];

assert.ok(helper);

function setup(money = 30000, save = () => true) {
  const career = { money };
  const economyStore = createEconomyStore();
  const conditionStore = createConditionStore();
  const loungeStore = createLoungeStore();

  const gameTime = {
    day: 1,
    hour: 12,
    minute: 0
  };

  conditionStore.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  let saved = null;
  let attempts = 0;

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    career,
    economyStore,
    gameTime,
    console,

    saveOffice() {
      attempts++;

      if (!save(attempts)) return false;

      saved = JSON.parse(JSON.stringify({
        money: career.money,
        condition: conditionStore.serialize(),
        lounge: loungeStore.serialize(),
        economy: economyStore.serialize()
      }));

      return true;
    }
  });

  vm.runInContext(helper, context);

  function food(id = 'lunch') {
    return purchaseFood({
      id,
      career,
      conditionStore,
      mapId: 'cafeteria',
      hour: 12,
      minute: 0,
      save: context.createExpenseSave('cafeteria', id)
    });
  }

  function lounge(id = 'americano') {
    return useLounge({
      id,
      career,
      conditionStore,
      loungeStore,
      mapId: 'lounge',
      day: gameTime.day,
      hour: gameTime.hour,
      minute: gameTime.minute,
      save: context.createExpenseSave('coffee', id)
    });
  }

  return {
    career,
    economyStore,
    conditionStore,
    loungeStore,
    gameTime,
    food,
    lounge,
    getSaved: () => saved,
    getAttempts: () => attempts
  };
}

test('Cafeteria expense recorded exactly once', () => {
  const game = setup();

  assert.equal(game.food().success, true);
  assert.equal(game.career.money, 24000);

  const history = game.economyStore.getHistory();

  assert.equal(history.length, 1);
  assert.equal(history[0].category, 'cafeteria');
  assert.equal(history[0].type, 'expense');
  assert.equal(history[0].amount, 6000);
  assert.equal(history[0].balance, 24000);
});

test('Coffee expense recorded exactly once', () => {
  const game = setup();

  assert.equal(game.lounge().success, true);
  assert.equal(game.career.money, 28000);

  const history = game.economyStore.getHistory();

  assert.equal(history.length, 1);
  assert.equal(history[0].category, 'coffee');
  assert.equal(history[0].amount, 2000);
});

test('Free rest creates no expense', () => {
  const game = setup();

  assert.equal(game.lounge('sofa').success, true);
  assert.equal(game.career.money, 30000);
  assert.equal(game.economyStore.getHistory().length, 0);
  assert.equal(game.getAttempts(), 1);
});

test('Combined expense totals', () => {
  const game = setup();

  game.food();
  game.lounge();

  assert.equal(game.career.money, 22000);
  assert.equal(
    game.economyStore.getSummary().totalExpense,
    8000
  );

  assert.equal(game.economyStore.getHistory().length, 2);
});

test('Insufficient money creates no transaction', () => {
  const game = setup(1000);

  assert.equal(game.food().success, false);
  assert.equal(game.lounge().success, false);

  assert.equal(game.career.money, 1000);
  assert.equal(game.economyStore.getHistory().length, 0);
  assert.equal(game.getAttempts(), 0);
});

test('Coffee cooldown creates no duplicate expense', () => {
  const game = setup();

  game.lounge();

  assert.equal(
    game.lounge('latte').reason,
    'cooldown'
  );

  assert.equal(game.career.money, 28000);
  assert.equal(game.economyStore.getHistory().length, 1);
});

test('Food expense saved with balance and condition', () => {
  const game = setup();

  game.food();

  const saved = game.getSaved();

  assert.equal(saved.money, 24000);
  assert.equal(saved.condition.energy, 65);
  assert.equal(saved.economy.totalExpense, 6000);
});

test('Coffee expense saved with cooldown', () => {
  const game = setup();

  game.lounge();

  const saved = game.getSaved();

  assert.equal(saved.money, 28000);
  assert.equal(saved.economy.totalExpense, 2000);
  assert.equal(saved.lounge.records.coffee, 720);
});

test('Failed food save rolls back all state', () => {
  const game = setup(30000, () => false);

  const before = game.conditionStore.serialize();

  const result = game.food();

  assert.equal(result.reason, 'save-failed');
  assert.equal(game.career.money, 30000);

  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );

  assert.equal(game.economyStore.getHistory().length, 0);
});

test('Failed coffee save rolls back all state', () => {
  const game = setup(30000, () => false);

  const condition = game.conditionStore.serialize();
  const lounge = game.loungeStore.serialize();

  const result = game.lounge();

  assert.equal(result.reason, 'save-failed');
  assert.equal(game.career.money, 30000);

  assert.deepEqual(
    game.conditionStore.serialize(),
    condition
  );

  assert.deepEqual(
    game.loungeStore.serialize(),
    lounge
  );

  assert.equal(game.economyStore.getHistory().length, 0);
});

test('Rollback save contains no failed expense', () => {
  const game = setup(30000, attempt => attempt === 2);

  const result = game.food();

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, true);

  const saved = game.getSaved();

  assert.equal(saved.money, 30000);
  assert.equal(saved.economy.totalExpense, 0);
  assert.equal(saved.economy.history.length, 0);
});

test('Rollback preserves earlier successful purchases', () => {
  const game = setup(
    30000,
    attempt => attempt !== 2
  );

  assert.equal(game.food().success, true);
  assert.equal(game.lounge().success, false);

  assert.equal(game.career.money, 24000);
  assert.equal(game.economyStore.getHistory().length, 1);
  assert.equal(
    game.economyStore.getSummary().totalExpense,
    6000
  );
});

test('Expense history survives reload', () => {
  const game = setup();

  game.food();
  game.lounge();

  const restored = createEconomyStore();

  assert.equal(
    restored.restore(game.getSaved().economy),
    true
  );

  assert.equal(restored.getSummary().totalExpense, 8000);
  assert.equal(restored.getHistory().length, 2);
});

test('Cafeteria connected to expense callback', () => {
  assert.ok(
    /save: createExpenseSave\('cafeteria',/.test(source)
  );
});

test('Lounge connected to expense callback', () => {
  assert.ok(
    /save: createExpenseSave\('coffee',/.test(source)
  );
});

test('Mission reward records existing balance change', () => {
  const block = source.match(
    /career.money \+= quest.money;[\s\S]*?playerProfile.money = career.money;/
  )?.[0];

  assert.ok(block);
  assert.ok(block.includes("category: 'mission'"));
  assert.ok(block.includes("type: 'income'"));
  assert.ok(block.includes('amount: quest.money'));
  assert.ok(block.includes('balance: career.money'));

  const career = { money: 10000 };
  const economyStore = createEconomyStore();

  const playerProfile = { money: 10000 };

  vm.runInNewContext(block, {
    career,
    economyStore,
    playerProfile,
    gameTime: { day: 1 },
    quest: {
      title: '네트워크 장애 복구',
      money: 30000
    },
    console
  });

  assert.equal(career.money, 40000);
  assert.equal(playerProfile.money, 40000);
  assert.equal(economyStore.getHistory().length, 1);
  assert.equal(economyStore.getSummary().totalIncome, 30000);
});

test('Mission reward amount not added twice', () => {
  assert.equal(
    source.split('career.money += quest.money;').length - 1,
    1
  );
});