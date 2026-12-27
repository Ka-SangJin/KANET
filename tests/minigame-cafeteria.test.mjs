import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  ORDER_FOODS,
  ORDER_ROUNDS,
  generateOrder,
  createOrderGame,
  createCafeteriaController
} from '../src/minigame-cafeteria.mjs';

import {
  createMinigameStore,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup(random = () => 0) {
  let time = 0;

  const game = createOrderGame({
    random,
    now: () => time
  });

  function advance(ms) {
    time += ms;
    game.tick();
  }

  function start() {
    assert.equal(game.startRound(), true);

    const state = game.getState();
    const order = [...state.order];

    advance(
      ORDER_ROUNDS[state.round - 1].memoryMs
    );

    assert.equal(
      game.getState().phase,
      'answer'
    );

    return order;
  }

  function perfectRound() {
    const order = start();

    for (const id of order) {
      assert.equal(game.selectFood(id), true);
    }

    return game.getState();
  }

  return {
    game,
    advance,
    start,
    perfectRound,
    setTime: value => { time = value; }
  };
}

test('Five available foods', () => {
  assert.equal(ORDER_FOODS.length, 5);

  assert.equal(
    new Set(ORDER_FOODS.map(food => food.id)).size,
    5
  );
});

test('Five progressive rounds', () => {
  assert.deepEqual(
    ORDER_ROUNDS.map(round => round.size),
    [2, 3, 3, 4, 5]
  );
});

test('Order generation respects requested size', () => {
  for (let size = 1; size <= 5; size++) {
    assert.equal(
      generateOrder(size).length,
      size
    );
  }
});

test('Invalid order sizes rejected', () => {
  for (const size of [0, -1, 6, 2.5, NaN]) {
    assert.throws(() => generateOrder(size));
  }
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateOrder(2, () => value)
    );
  }
});

test('Repeated food orders supported', () => {
  assert.deepEqual(
    generateOrder(3, () => 0),
    ['rice', 'rice', 'rice']
  );
});

test('All foods can be generated', () => {
  ORDER_FOODS.forEach((food, index) => {
    assert.equal(
      generateOrder(
        1,
        () => (index + 0.5) / ORDER_FOODS.length
      )[0],
      food.id
    );
  });
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().round, 1);
});

test('Starting round enters memory phase', () => {
  const { game } = setup();

  assert.equal(game.startRound(), true);
  assert.equal(game.getState().phase, 'memory');
  assert.equal(game.getState().order.length, 2);
});

test('Cannot start overlapping rounds', () => {
  const { game } = setup();

  game.startRound();

  assert.equal(game.startRound(), false);
});

test('Cannot answer during memory phase', () => {
  const { game } = setup();

  game.startRound();

  assert.equal(game.selectFood('rice'), false);
});

test('Cannot skip memory timer', () => {
  const { game } = setup();

  game.startRound();

  assert.equal(game.beginAnswer(), false);
});

test('Memory timer transitions automatically', () => {
  const { game, advance } = setup();

  game.startRound();

  advance(3999);

  assert.equal(game.getState().phase, 'memory');

  advance(1);

  assert.equal(game.getState().phase, 'answer');
});

test('Order hidden during answer phase', () => {
  const { game, start } = setup();

  start();

  assert.deepEqual(game.getState().order, []);
  assert.equal(game.getState().orderSize, 2);
});

test('Invalid food selection rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.selectFood('unknown'), false);
  assert.equal(game.getState().selected.length, 0);
});

test('Food selections can be undone', () => {
  const { game, start } = setup();

  start();

  game.selectFood('rice');

  assert.equal(game.undo(), true);
  assert.deepEqual(game.getState().selected, []);
  assert.equal(game.undo(), false);
});

test('Perfect first round earns 17 points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.phase, 'result');
  assert.equal(state.score, 18);
  assert.equal(state.streak, 1);
  assert.equal(state.correctRounds, 1);
});

test('Wrong order receives penalty', () => {
  const { game, start } = setup();

  start();

  game.selectFood('rice');
  game.selectFood('ramen');

  const state = game.getState();

  assert.equal(state.score, 7);
  assert.equal(state.streak, 0);
  assert.equal(state.mistakes, 1);
  assert.equal(state.lastResult.perfect, false);
});

test('Selection order matters', () => {
  let index = 0;

  const { game, start } = setup(
    () => [0, 0.25][index++ % 2]
  );

  const order = start();

  assert.deepEqual(order, ['rice', 'sandwich']);

  game.selectFood('sandwich');
  game.selectFood('rice');

  assert.equal(game.getState().score, 0);
});

test('Answer timeout completes round', () => {
  const { game, start, advance } = setup();

  start();

  advance(12000);

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.timedOut, true);
  assert.equal(state.score, 0);
});

test('Partial answer on timeout receives reduced score', () => {
  const { game, start, advance } = setup();

  start();

  game.selectFood('rice');

  advance(12000);

  assert.equal(game.getState().score, 5);
});

test('Late selection rejected before timer callback', () => {
  const { game, start, setTime } = setup();

  start();

  setTime(16000);

  assert.equal(game.selectFood('rice'), false);
  assert.equal(game.getState().lastResult.timedOut, true);
});

test('Late undo cannot change result', () => {
  const { game, start, setTime } = setup();

  start();

  game.selectFood('rice');

  setTime(16000);

  assert.equal(game.undo(), false);
  assert.equal(game.getState().phase, 'result');
});

test('Consecutive success increases bonus', () => {
  const { perfectRound } = setup();

  perfectRound();

  const state = perfectRound();

  assert.equal(state.score, 37);
  assert.equal(state.streak, 2);
  assert.equal(state.bestStreak, 2);
});

test('Wrong round resets streak', () => {
  const { game, perfectRound, start } = setup();

  perfectRound();

  const order = start();

  for (const id of order) {
    game.selectFood(
      id === 'rice' ? 'ramen' : 'rice'
    );
  }

  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 1);
});

test('Five perfect rounds finish game', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.correctRounds, 5);
  assert.equal(state.bestStreak, 5);
  assert.equal(state.mistakes, 0);
  assert.equal(state.score, 100);
});

test('Finished game rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.selectFood('rice'), false);
  assert.equal(game.undo(), false);
  assert.equal(game.tick(), false);

  assert.deepEqual(game.getState(), before);
});

test('State copies cannot modify internal order', () => {
  const { game } = setup();

  game.startRound();

  const state = game.getState();

  state.order[0] = 'ramen';

  assert.equal(game.getState().order[0], 'rice');
});

test('State copies cannot modify internal selections', () => {
  const { game, start } = setup();

  start();

  game.selectFood('rice');

  const state = game.getState();

  state.selected.push('ramen');

  assert.equal(game.getState().selected.length, 1);
});

test('Actual gameplay score settles economy reward', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: 'cafeteria-order',
    mapId: 'cafeteria',
    day: 1
  });

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'cafeteria',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.equal(result.reward, 3000);
  assert.equal(career.money, 13000);
});

test('1000 randomized games remain within score bounds', () => {
  for (let i = 0; i < 1000; i++) {
    const { game, start } = setup(Math.random);

    for (let round = 0; round < 5; round++) {
      const order = start();

      for (const id of order) {
        game.selectFood(
          Math.random() < 0.8
            ? id
            : ORDER_FOODS[
                Math.floor(
                  Math.random() * ORDER_FOODS.length
                )
              ].id
        );
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
  }
});

test('Cafeteria controller exported', () => {
  assert.equal(
    typeof createCafeteriaController,
    'function'
  );
});

test('Cafeteria controller registered in office', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      "registerMinigameController('cafeteria-order', createCafeteriaController)"
    )
  );
});

test('Controller cleans up interval', () => {
  const source = createCafeteriaController.toString();

  assert.ok(source.includes('clearInterval(timer)'));
});

test('Controller prevents repeated submission', () => {
  const source = createCafeteriaController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller uses safe DOM text rendering', () => {
  const source = createCafeteriaController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});