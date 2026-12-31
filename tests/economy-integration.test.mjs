import {advanceOfficeClock} from '../src/office-clock.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createEconomyStore,
  payDailySalary
} from '../src/economy-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const checks = [
  [
    'Economy store initialized',
    /const economyStore = createEconomyStore\(\);/
  ],
  [
    'Economy state saved',
    /economy: economyStore.serialize\(\)/
  ],
  [
    'Economy state restored',
    /economyStore.restore\(saved.economy \?\? null\)/
  ],
  [
    'New game resets economy',
    /restroomStore.reset\(\);\s*economyStore.reset\(\);/
  ],
  [
    'Existing mission reward preserved',
    /career.money \+= quest.money;/
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(source), name);
  });
}

const salarySource = source.match(
  /^function processDailySalary\(\) \{[\s\S]*?^\}/m
)?.[0];

const timeSource = source.match(
  /^function updateGameTime\(dt\) \{[\s\S]*?^\}/m
)?.[0];

assert.ok(salarySource);
assert.ok(timeSource);

function setup(overrides = {}) {
  const career = {
    money: 0,
    salary: 80000
  };

  const economyStore = createEconomyStore();

  const gameTime = {
    day: 1,
    hour: 9,
    minute: 0,
    elapsed: 0,
    speed: 3
  };

  let saved = null;
  let saveCount = 0;
  let hudCount = 0;

  const context = vm.createContext({
    advanceOfficeClock,
    minigamePanel: { hidden: true },
    career,
    economyStore,
    gameTime,
    payDailySalary,
    playerProfile: { nickname: 'Tester' },
    titleScreen: { hidden: true },

    saveOffice() {
      saveCount++;

      saved = JSON.parse(JSON.stringify({
        money: career.money,
        economy: economyStore.serialize()
      }));

      return true;
    },

    drawHUD() {
      hudCount++;
    },

    console: {
      info() {},
      warn() {}
    },

    ...overrides
  });

  vm.runInContext(
    salarySource + '\n' + timeSource,
    context
  );

  return {
    career,
    economyStore,
    gameTime,
    context,
    pay: () => context.processDailySalary(),
    tick: () => context.updateGameTime(3),
    getSaved: () => saved,
    getSaveCount: () => saveCount,
    getHudCount: () => hudCount
  };
}

test('No salary before 09:00', () => {
  const game = setup();

  game.gameTime.hour = 8;
  game.gameTime.minute = 58;

  game.tick();

  assert.equal(game.career.money, 0);
  assert.equal(game.getSaveCount(), 0);
});

test('Salary paid at 09:00', () => {
  const game = setup();

  game.gameTime.hour = 8;
  game.gameTime.minute = 59;

  game.tick();

  assert.equal(game.gameTime.hour, 9);
  assert.equal(game.gameTime.minute, 0);
  assert.equal(game.career.money, 80000);
  assert.equal(game.getSaveCount(), 1);
});

test('First day salary paid on first eligible tick', () => {
  const game = setup();

  game.tick();

  assert.equal(game.career.money, 80000);
});

test('Repeated ticks do not duplicate salary', () => {
  const game = setup();

  for (let i = 0; i < 100; i++) {
    game.tick();
  }

  assert.equal(game.career.money, 80000);
  assert.equal(game.getSaveCount(), 1);
});

test('Next day receives new salary', () => {
  const game = setup();

  game.pay();

  game.gameTime.day = 2;
  game.gameTime.hour = 9;

  game.pay();

  assert.equal(game.career.money, 160000);
});

test('Midnight does not pay salary', () => {
  const game = setup();

  game.pay();

  game.gameTime.hour = 23;
  game.gameTime.minute = 59;

  game.tick();

  assert.equal(game.gameTime.day, 2);
  assert.equal(game.gameTime.hour, 0);
  assert.equal(game.career.money, 80000);
});

test('Promotion changes next daily salary', () => {
  const game = setup();

  game.pay();

  game.career.salary = 120000;
  game.gameTime.day = 2;

  game.pay();

  assert.equal(game.career.money, 200000);
});

test('Promotion does not duplicate same day salary', () => {
  const game = setup();

  game.pay();
  game.career.salary = 120000;
  game.pay();

  assert.equal(game.career.money, 80000);
});

test('No salary on title screen', () => {
  const game = setup({
    titleScreen: { hidden: false }
  });

  game.pay();

  assert.equal(game.career.money, 0);
});

test('No salary without player profile', () => {
  const game = setup({
    playerProfile: null
  });

  game.pay();

  assert.equal(game.career.money, 0);
});

test('Salary and economy saved together', () => {
  const game = setup();

  game.pay();

  const saved = game.getSaved();

  assert.equal(saved.money, 80000);
  assert.equal(saved.economy.lastSalaryDay, 1);
  assert.equal(saved.economy.totalIncome, 80000);
  assert.equal(saved.economy.history[0].category, 'salary');
});

test('Reload cannot duplicate salary', () => {
  const first = setup();

  first.pay();

  const saved = first.getSaved();
  const second = setup();

  second.career.money = saved.money;
  second.economyStore.restore(saved.economy);

  second.pay();

  assert.equal(second.career.money, 80000);
  assert.equal(second.getSaveCount(), 0);
});

test('Failed save rolls back salary', () => {
  const game = setup({
    saveOffice: () => false
  });

  const result = game.pay();

  assert.equal(result.success, false);
  assert.equal(game.career.money, 0);
  assert.equal(game.economyStore.canReceiveSalary(1), true);
});

test('Failed salary can retry next tick', () => {
  let fail = true;

  const game = setup({
    saveOffice: () => !fail
  });

  game.tick();

  assert.equal(game.career.money, 0);

  fail = false;

  game.tick();

  assert.equal(game.career.money, 80000);
});

test('HUD refreshed after salary', () => {
  const game = setup();

  game.pay();

  assert.equal(game.getHudCount(), 1);
});