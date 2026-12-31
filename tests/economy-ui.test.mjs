import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createEconomyStore,
  ECONOMY_CATEGORIES
} from '../src/economy-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'economy-open',
  'economy-panel',
  'economy-close',
  'economy-title',
  'economy-balance',
  'economy-salary',
  'economy-income',
  'economy-expense',
  'economy-net',
  'economy-salary-status',
  'economy-filter',
  'economy-history'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

function extract(name) {
  const pattern = new RegExp(
    `^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`,
    'm'
  );

  const result = source.match(pattern)?.[0];

  assert.ok(result, name);

  return result;
}

function element() {
  return {
    children: [],
    dataset: {},
    textContent: '',
    className: '',
    value: '',
    hidden: true,

    append(...children) {
      this.children.push(...children);
    },

    appendChild(child) {
      this.children.push(child);
    },

    replaceChildren() {
      this.children = [];
    },

    focus() {}
  };
}

function setup() {
  const elements = new Map();

  const document = {
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, element());
      }

      return elements.get(id);
    },

    createElement() {
      return element();
    }
  };

  const economyStore = createEconomyStore();

  const career = {
    money: 84000,
    salary: 80000
  };

  const gameTime = { day: 1 };

  const economyHistory =
    document.getElementById('economy-history');

  const economyFilter =
    document.getElementById('economy-filter');

  economyFilter.value = 'all';

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    document,
    career,
    economyStore,
    economyHistory,
    economyFilter,
    ECONOMY_CATEGORIES,
    gameTime
  });

  vm.runInContext(
    extract('formatEconomyMoney') +
    '\n' +
    extract('renderEconomyPanel'),
    context
  );

  function add(type, category, amount, balance) {
    assert.equal(economyStore.record({
      type,
      category,
      amount,
      day: 1,
      description: category,
      balance
    }), true);
  }

  function seed() {
    add('income', 'salary', 80000, 80000);
    add('income', 'mission', 10000, 90000);
    add('expense', 'cafeteria', 6000, 84000);
  }

  return {
    document,
    career,
    gameTime,
    economyStore,
    economyHistory,
    economyFilter,
    add,
    seed,
    render: () => context.renderEconomyPanel(),
    text: id => document.getElementById(id).textContent
  };
}

test('Balance and salary displayed correctly', () => {
  const game = setup();

  game.render();

  assert.equal(game.text('economy-balance'), '84,000원');
  assert.equal(game.text('economy-salary'), '80,000원');
});

test('Income expense and net totals', () => {
  const game = setup();

  game.seed();
  game.render();

  assert.equal(game.text('economy-income'), '90,000원');
  assert.equal(game.text('economy-expense'), '6,000원');
  assert.equal(game.text('economy-net'), '84,000원');
});

test('All transactions displayed', () => {
  const game = setup();

  game.seed();
  game.render();

  assert.equal(game.economyHistory.children.length, 3);
});

test('Income filter', () => {
  const game = setup();

  game.seed();
  game.economyFilter.value = 'income';
  game.render();

  assert.equal(game.economyHistory.children.length, 2);

  assert.ok(
    game.economyHistory.children.every(
      row => row.dataset.type === 'income'
    )
  );
});

test('Expense filter', () => {
  const game = setup();

  game.seed();
  game.economyFilter.value = 'expense';
  game.render();

  assert.equal(game.economyHistory.children.length, 1);

  assert.equal(
    game.economyHistory.children[0].dataset.type,
    'expense'
  );
});

test('Newest transactions first', () => {
  const game = setup();

  game.seed();
  game.render();

  assert.equal(
    game.economyHistory.children[0].dataset.type,
    'expense'
  );
});

test('Transaction amount and balance displayed', () => {
  const game = setup();

  game.seed();
  game.render();

  const row = game.economyHistory.children[0];

  assert.equal(
    row.children[1].children[0].textContent,
    '-6,000원'
  );

  assert.equal(
    row.children[1].children[1].textContent,
    '잔액 84,000원'
  );
});

test('Empty history supported', () => {
  const game = setup();

  game.render();

  assert.equal(
    game.economyHistory.children[0].textContent,
    '거래 내역이 없습니다.'
  );
});

test('Empty filtered history supported', () => {
  const game = setup();

  game.add('income', 'salary', 80000, 80000);

  game.economyFilter.value = 'expense';
  game.render();

  assert.equal(
    game.economyHistory.children[0].className,
    'economy-empty'
  );
});

test('Salary status updates', () => {
  const game = setup();

  game.render();

  assert.equal(
    game.text('economy-salary-status'),
    '오늘 급여 지급 대기 중'
  );

  game.seed();
  game.render();

  assert.equal(
    game.text('economy-salary-status'),
    '오늘 급여 지급 완료'
  );

  game.gameTime.day = 2;
  game.render();

  assert.equal(
    game.text('economy-salary-status'),
    '오늘 급여 지급 대기 중'
  );
});

test('Rendering does not modify economy data', () => {
  const game = setup();

  game.seed();

  const before = game.economyStore.serialize();

  game.render();
  game.render();

  assert.deepEqual(
    game.economyStore.serialize(),
    before
  );

  assert.equal(game.career.money, 84000);
  assert.equal(game.economyHistory.children.length, 3);
});

test('History uses safe text rendering', () => {
  const render = extract('renderEconomyPanel');

  assert.ok(render.includes('title.textContent'));
  assert.ok(!render.includes('innerHTML'));
});

test('Other modal windows block finance access', () => {
  const guard = extract('canOpenEconomy');

  for (const check of [
    'meetingPanel.hidden',
    'cafeteriaPanel.hidden',
    'loungePanel.hidden',
    'restroomPanel.hidden',
    '!serverDevicePanel.isOpen()',
    '!isComputerOpen',
    '!isRewardOpen'
  ]) {
    assert.ok(guard.includes(check), check);
  }
});

test('Game pauses while finance panel is open', () => {
  const loop = extract('gameLoop');

  assert.ok(
    /if \(!economyPanel.hidden\)\s*\{[^}]*keys.clear\(\);[^}]*requestAnimationFrame\(gameLoop\);[^}]*return;/
      .test(loop)
  );
});

test('Render updates finance access', () => {
  assert.ok(
    /updateRestroomAccess\(\);\s*updateEconomyAccess\(\);/
      .test(source)
  );
});

test('Filter event connected', () => {
  assert.ok(
    source.includes(
      "economyFilter.addEventListener('change', renderEconomyPanel)"
    )
  );
});

test('Accessible modal and mobile layout', () => {
  assert.ok(
    html.includes('aria-labelledby="economy-title"')
  );

  assert.ok(
    html.includes('.kanet-mobile .economy-window')
  );

  assert.ok(
    html.includes('#economy-panel[hidden]')
  );
});