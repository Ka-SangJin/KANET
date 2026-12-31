import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  COFFEE_INGREDIENTS,
  COFFEE_RECIPES,
  COFFEE_ROUNDS,
  generateCoffeeOrders,
  getExtractionPosition,
  createCoffeeGame,
  createCoffeeController
} from '../src/minigame-coffee.mjs';

import {
  createMinigameStore,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup(random = () => 0) {
  let time = 0;

  const game = createCoffeeGame({
    random,
    now: () => time
  });

  function advance(ms) {
    time += ms;
    game.tick();
  }

  function start() {
    assert.equal(game.startRound(), true);

    return game.getState().recipe;
  }

  function prepare() {
    const recipe = start();

    for (const id of recipe.ingredients) {
      assert.equal(game.addIngredient(id), true);
    }

    return recipe;
  }

  function perfectRound() {
    prepare();

    assert.equal(game.beginExtraction(), true);

    advance(600);

    assert.equal(game.stopExtraction(), true);

    return game.getState();
  }

  return {
    game,
    advance,
    start,
    prepare,
    perfectRound,
    jump(ms) {
      time += ms;
    }
  };
}

test('Six unique ingredients', () => {
  assert.equal(COFFEE_INGREDIENTS.length, 6);

  assert.equal(
    new Set(
      COFFEE_INGREDIENTS.map(item => item.id)
    ).size,
    6
  );
});

test('Five valid recipes', () => {
  assert.equal(COFFEE_RECIPES.length, 5);

  for (const recipe of COFFEE_RECIPES) {
    assert.equal(recipe.ingredients[0], 'espresso');

    for (const id of recipe.ingredients) {
      assert.ok(
        COFFEE_INGREDIENTS.some(
          ingredient => ingredient.id === id
        )
      );
    }
  }
});

test('Orders contain every recipe exactly once', () => {
  const orders = generateCoffeeOrders();

  assert.equal(orders.length, 5);

  assert.equal(
    new Set(orders.map(recipe => recipe.id)).size,
    5
  );
});

test('Randomization changes order sequence', () => {
  assert.notDeepEqual(
    generateCoffeeOrders(() => 0),
    generateCoffeeOrders(() => 0.99)
  );
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateCoffeeOrders(() => value)
    );
  }
});

test('Difficulty progressively increases', () => {
  for (let i = 1; i < COFFEE_ROUNDS.length; i++) {
    assert.ok(
      COFFEE_ROUNDS[i].duration <
      COFFEE_ROUNDS[i - 1].duration
    );

    assert.ok(
      COFFEE_ROUNDS[i].tolerance <
      COFFEE_ROUNDS[i - 1].tolerance
    );
  }
});

test('Extraction gauge moves in both directions', () => {
  for (const [time, expected] of [
    [0, 0],
    [300, 25],
    [600, 50],
    [900, 75],
    [1200, 100],
    [1800, 50],
    [2400, 0],
    [3000, 50]
  ]) {
    assert.equal(
      getExtractionPosition(time),
      expected
    );
  }
});

test('Invalid extraction time handled safely', () => {
  assert.equal(getExtractionPosition(NaN), 0);
  assert.equal(getExtractionPosition(Infinity), 0);
  assert.equal(getExtractionPosition(-100), 0);
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot act before starting', () => {
  const { game } = setup();

  assert.equal(game.addIngredient('milk'), false);
  assert.equal(game.beginExtraction(), false);
  assert.equal(game.stopExtraction(), false);
});

test('Starting round opens ingredient phase', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.getState().phase, 'ingredients');
  assert.equal(game.getState().remainingMs, 30000);
});

test('Cannot start overlapping rounds', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Invalid ingredients rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.addIngredient('unknown'), false);
  assert.equal(game.addIngredient(null), false);
  assert.equal(game.getState().ingredients.length, 0);
});

test('Ingredient capacity is limited', () => {
  const { game, start } = setup();

  start();

  for (let i = 0; i < 5; i++) {
    assert.equal(game.addIngredient('milk'), true);
  }

  assert.equal(game.addIngredient('milk'), false);
  assert.equal(game.getState().ingredients.length, 5);
});

test('Undo removes last ingredient', () => {
  const { game, start } = setup();

  start();

  game.addIngredient('espresso');
  game.addIngredient('milk');

  assert.equal(game.undo(), true);

  assert.deepEqual(
    game.getState().ingredients,
    ['espresso']
  );
});

test('Cannot undo empty cup', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.undo(), false);
});

test('Empty cup cannot begin extraction', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.beginExtraction(), false);
});

test('Extraction starts at zero position', () => {
  const { game, prepare } = setup();

  prepare();

  assert.equal(game.beginExtraction(), true);

  assert.equal(
    game.getState().extractionPosition,
    0
  );
});

test('Extraction locks ingredient changes', () => {
  const { game, prepare } = setup();

  prepare();
  game.beginExtraction();

  assert.equal(game.addIngredient('milk'), false);
  assert.equal(game.undo(), false);
  assert.equal(game.beginExtraction(), false);
});

test('Perfect extraction earns full quality', () => {
  const { game, prepare, advance } = setup();

  prepare();
  game.beginExtraction();
  advance(600);
  game.stopExtraction();

  assert.equal(
    game.getState().lastResult.extractionQuality,
    100
  );
});

test('Poor timing reduces extraction quality', () => {
  const { game, prepare, advance } = setup();

  prepare();
  game.beginExtraction();
  advance(1200);
  game.stopExtraction();

  assert.equal(
    game.getState().lastResult.extractionQuality,
    0
  );
});

test('Off-center extraction earns partial quality', () => {
  const { game, prepare, advance } = setup();

  prepare();
  game.beginExtraction();
  advance(300);
  game.stopExtraction();

  const quality =
    game.getState().lastResult.extractionQuality;

  assert.ok(quality > 0);
  assert.ok(quality < 100);
});

test('Missing espresso prevents extraction points', () => {
  const { game, start, advance } = setup();

  start();
  game.addIngredient('milk');
  game.beginExtraction();
  advance(600);
  game.stopExtraction();

  assert.equal(
    game.getState().lastResult.extractionQuality,
    0
  );
});

test('Incorrect recipe reduces score', () => {
  const { game, start, advance } = setup();

  start();
  game.addIngredient('espresso');
  game.addIngredient('espresso');

  game.beginExtraction();
  advance(600);
  game.stopExtraction();

  const state = game.getState();

  assert.equal(state.lastResult.exact, false);
  assert.equal(state.lastResult.perfect, false);
  assert.ok(state.score < 20);
});

test('Ingredient order matters', () => {
  const { game, start, advance } = setup();

  const recipe = start();

  for (const id of [...recipe.ingredients].reverse()) {
    game.addIngredient(id);
  }

  game.beginExtraction();
  advance(600);
  game.stopExtraction();

  assert.equal(game.getState().lastResult.exact, false);
});

test('Extra ingredients receive a penalty', () => {
  const { game, prepare, advance } = setup();

  prepare();
  game.addIngredient('water');
  game.beginExtraction();
  advance(600);
  game.stopExtraction();

  assert.ok(
    game.getState().lastResult.recipeQuality < 100
  );
});

test('Ingredient timeout ends order', () => {
  const { game, start, advance } = setup();

  start();
  advance(30000);

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.timedOut, true);
  assert.equal(state.score, 0);
});

test('Extraction timeout ends order', () => {
  const { game, prepare, advance } = setup();

  prepare();
  game.beginExtraction();

  advance(30000);

  assert.equal(
    game.getState().lastResult.timedOut,
    true
  );
});

test('Late ingredient action cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  start();
  jump(30000);

  assert.equal(game.addIngredient('milk'), false);
  assert.equal(game.getState().phase, 'result');
});

test('Late extraction cannot earn reward', () => {
  const { game, prepare, jump } = setup();

  prepare();
  game.beginExtraction();
  jump(30000);

  assert.equal(game.stopExtraction(), false);
  assert.equal(game.getState().score, 0);
});

test('Perfect round earns 20 points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.score, 20);
  assert.equal(state.streak, 1);
  assert.equal(state.perfectOrders, 1);
});

test('Perfect rounds increase streak', () => {
  const { perfectRound } = setup();

  perfectRound();

  const state = perfectRound();

  assert.equal(state.score, 40);
  assert.equal(state.streak, 2);
  assert.equal(state.bestStreak, 2);
});

test('Imperfect order resets streak', () => {
  const {
    game,
    perfectRound,
    prepare
  } = setup();

  perfectRound();
  prepare();

  game.beginExtraction();
  game.stopExtraction();

  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 1);
});

test('Five perfect orders earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.completedOrders, 5);
  assert.equal(state.perfectOrders, 5);
  assert.equal(state.bestStreak, 5);
});

test('Finished game rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.addIngredient('milk'), false);
  assert.equal(game.beginExtraction(), false);
  assert.equal(game.stopExtraction(), false);
  assert.equal(game.tick(), false);

  assert.deepEqual(game.getState(), before);
});

test('Returned state cannot modify recipe', () => {
  const { game, start } = setup();

  start();

  const state = game.getState();

  state.recipe.ingredients[0] = 'water';
  state.ingredients.push('milk');

  assert.equal(
    game.getState().recipe.ingredients[0],
    'espresso'
  );

  assert.equal(
    game.getState().ingredients.length,
    0
  );
});

test('Perfect coffee gameplay earns economy reward', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: 'lounge-coffee',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'lounge',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.ok(result.reward > 0);

  assert.equal(
    career.money,
    10000 + result.reward
  );

  assert.equal(
    economyStore.getSummary().totalIncome,
    result.reward
  );
});

test('1000 randomized order sequences remain valid', () => {
  for (let i = 0; i < 1000; i++) {
    const orders = generateCoffeeOrders();

    assert.equal(orders.length, 5);

    assert.equal(
      new Set(orders.map(recipe => recipe.id)).size,
      5
    );
  }
});

test('500 randomized games maintain score bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < 5; round++) {
      const recipe = start();

      for (const id of recipe.ingredients) {
        game.addIngredient(
          Math.random() < 0.8
            ? id
            : COFFEE_INGREDIENTS[
                Math.floor(
                  Math.random() * COFFEE_INGREDIENTS.length
                )
              ].id
        );
      }

      game.beginExtraction();

      advance(
        Math.floor(Math.random() * 2400)
      );

      game.stopExtraction();
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
  }
});

test('Controller registered in office', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      "registerMinigameController('lounge-coffee', createCoffeeController)"
    )
  );
});

test('Controller prevents repeated submissions', () => {
  const source = createCoffeeController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up interval', () => {
  assert.ok(
    createCoffeeController.toString()
      .includes('clearInterval(timer)')
  );
});

test('Controller uses safe DOM rendering', () => {
  const source = createCoffeeController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Extraction gauge and mobile layout exist', () => {
  const html = readOfficeHTMLForTest();

  for (const name of [
    '.coffee-gauge',
    '.coffee-target',
    '.coffee-marker',
    '.coffee-action'
  ]) {
    assert.ok(html.includes(name));
  }
});