import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  HALLWAY_CASES,
  HALLWAY_ROUNDS,
  HALLWAY_DURATION,
  generateHallwayEvents,
  createHallwayGame,
  createHallwayController
} from '../src/minigame-hallway.mjs';

import {
  createMinigameStore,
  getMinigamesByMap,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup(random = () => 0) {
  let time = 0;

  const game = createHallwayGame({
    random,
    now: () => time
  });

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function answerIndex() {
    const event = game.getState().event;

    const definition = HALLWAY_CASES.find(
      item => item.id === event.id
    );

    return event.choices.indexOf(definition.correct);
  }

  function perfectRound() {
    start();

    assert.equal(
      game.decide(answerIndex()).correct, true
    );

    return game.getState();
  }

  return {
    game,
    start,
    answerIndex,
    perfectRound,
    jump(ms) {
      time += ms;
    },
    advance(ms) {
      time += ms;
      game.tick();
    }
  };
}

test('Twenty unique incident definitions', () => {
  assert.equal(HALLWAY_CASES.length, 20);

  assert.equal(
    new Set(HALLWAY_CASES.map(item => item.id)).size,
    20
  );
});

test('Four categories contain five incidents each', () => {
  for (const category of ['보안', '네트워크', '시설', '업무']) {
    assert.equal(
      HALLWAY_CASES.filter(
        item => item.category === category
      ).length,
      5
    );
  }
});

test('Every incident has four unique choices', () => {
  for (const item of HALLWAY_CASES) {
    assert.equal(item.choices.length, 4);
    assert.equal(new Set(item.choices).size, 4);
    assert.ok(item.choices.includes(item.correct));
    assert.ok(item.explanation.length > 0);
  }
});

test('Incident definitions are immutable', () => {
  assert.ok(Object.isFrozen(HALLWAY_CASES));

  for (const item of HALLWAY_CASES) {
    assert.ok(Object.isFrozen(item));
    assert.ok(Object.isFrozen(item.choices));
  }
});

test('Ten unique incidents per game', () => {
  const events = generateHallwayEvents();

  assert.equal(events.length, 10);
  assert.equal(new Set(events.map(item => item.id)).size, 10);
});

test('Every game includes all four categories', () => {
  for (let i = 0; i < 1000; i++) {
    const events = generateHallwayEvents();

    for (const category of ['보안', '네트워크', '시설', '업무']) {
      assert.ok(
        events.filter(item => item.category === category)
          .length >= 2
      );
    }
  }
});

test('Correct answer positions are randomized', () => {
  const positions = new Set();

  for (let i = 0; i < 1000; i++) {
    for (const item of generateHallwayEvents()) {
      positions.add(item.choices.indexOf(item.correct));
    }
  }

  assert.equal(positions.size, 4);
});

test('Incident order is randomized', () => {
  assert.notDeepEqual(
    generateHallwayEvents(() => 0),
    generateHallwayEvents(() => 0.99)
  );
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateHallwayEvents(() => value)
    );
  }
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot decide before starting', () => {
  const { game } = setup();

  assert.equal(game.decide(0).success, false);
});

test('Round starts with thirty second deadline', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.phase, 'active');
  assert.equal(state.remainingMs, HALLWAY_DURATION);
});

test('Cannot overlap rounds', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Correct answer is hidden from active state', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.event.correct, undefined);
  assert.equal(state.event.explanation, undefined);
  assert.equal(state.lastResult, null);
});

test('Invalid answer index rejected', () => {
  const { game, start } = setup();

  start();

  for (const index of [-1, 4, NaN, 1.5, '0', null]) {
    assert.equal(game.decide(index).success, false);
  }

  assert.equal(game.getState().phase, 'active');
});

test('Perfect response earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.correct, 1);
});

test('Slow correct response earns fewer points', () => {
  const { game, start, jump, answerIndex } = setup();

  start();
  jump(20000);

  game.decide(answerIndex());

  assert.equal(game.getState().lastResult.earned, 90);
});

test('Wrong response earns zero points', () => {
  const { game, start, answerIndex } = setup();

  start();

  assert.equal(
    game.decide((answerIndex() + 1) % 4).correct,
    false
  );

  assert.equal(game.getState().lastResult.earned, 0);
});

test('Result includes explanation and correct response', () => {
  const { perfectRound } = setup();

  const result = perfectRound().lastResult;

  assert.ok(result.expected.length > 0);
  assert.ok(result.explanation.length > 0);
});

test('Timeout records zero points', () => {
  const { game, start, advance } = setup();

  start();
  advance(HALLWAY_DURATION);

  const state = game.getState();

  assert.equal(state.lastResult.timedOut, true);
  assert.equal(state.lastResult.earned, 0);
  assert.equal(state.timeouts, 1);
});

test('Late response cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  start();
  jump(HALLWAY_DURATION);

  assert.equal(game.decide(0).reason, 'timeout');
});

test('Cannot submit same round twice', () => {
  const { game, perfectRound } = setup();

  perfectRound();

  const previous = game.getState();

  assert.equal(game.decide(0).success, false);
  assert.deepEqual(game.getState(), previous);
});

test('Next round clears previous result', () => {
  const { perfectRound, start } = setup();

  perfectRound();

  const state = start();

  assert.equal(state.lastResult, null);
  assert.equal(state.round, 2);
});

test('Ten perfect responses earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < HALLWAY_ROUNDS; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.correct, 10);
  assert.equal(state.history.length, 10);
});

test('Ten timeouts earn zero points', () => {
  const { game, start, advance } = setup();

  for (let i = 0; i < HALLWAY_ROUNDS; i++) {
    start();
    advance(HALLWAY_DURATION);
  }

  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().timeouts, 10);
});

test('Finished game rejects further actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < HALLWAY_ROUNDS; i++) {
    perfectRound();
  }

  const previous = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.decide(0).success, false);
  assert.equal(game.tick(), false);
  assert.deepEqual(game.getState(), previous);
});

test('Returned choices cannot modify game state', () => {
  const { game, start } = setup();

  const state = start();

  state.event.choices[0] = 'invalid';

  assert.notEqual(
    game.getState().event.choices[0], 'invalid'
  );
});

test('Returned history cannot modify game state', () => {
  const { game, perfectRound } = setup();

  const state = perfectRound();

  state.history[0].earned = -999;
  state.lastResult.success = false;

  assert.equal(game.getState().history[0].earned, 100);
  assert.equal(game.getState().lastResult.success, true);
});

test('1000 randomized games remain solvable', () => {
  const encountered = new Set();

  for (let i = 0; i < 1000; i++) {
    const { game, perfectRound } = setup(Math.random);

    for (let round = 0; round < HALLWAY_ROUNDS; round++) {
      const state = perfectRound();
      encountered.add(state.lastResult.id);
    }

    assert.equal(game.getState().score, 100);
    assert.equal(game.getState().correct, 10);
  }

  assert.equal(encountered.size, 20);
});

test('500 randomized games preserve valid score bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < HALLWAY_ROUNDS; round++) {
      start();

      advance(Math.floor(Math.random() * 40000));

      if (game.getState().phase === 'active') {
        game.decide(Math.floor(Math.random() * 4));
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0 && state.score <= 100);
    assert.ok(state.correct + state.timeouts <= 10);
    assert.equal(state.history.length, 10);
  }
});

test('Hallway reward configuration is unchanged', () => {
  const definition = getMinigamesByMap('hallway')
    .find(item => item.id === 'hallway-event');

  assert.ok(definition);
  assert.equal(definition.passingScore, 70);
  assert.equal(definition.reward, 4000);
  assert.equal(definition.dailyLimit, 2);
});

test('Perfect game integrates with economy', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < HALLWAY_ROUNDS; i++) {
    perfectRound();
  }

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: 'hallway-event',
    mapId: 'hallway',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'hallway',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.reward, 4000);
  assert.equal(career.money, 14000);
});

test('Daily reward limited to two payments', () => {
  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 0 };

  for (let i = 0; i < 3; i++) {
    const started = minigameStore.start({
      id: 'hallway-event',
      mapId: 'hallway',
      day: 1
    });

    assert.equal(started.success, true);

    const result = settleMinigameResult({
      minigameStore,
      economyStore,
      career,
      token: started.session.token,
      score: 100,
      mapId: 'hallway',
      day: 1,
      save: () => true
    });

    assert.equal(result.success, true);
    assert.equal(result.reward, i < 2 ? 4000 : 0);
  }

  assert.equal(career.money, 8000);
});

test('Failed score earns no reward', () => {
  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: 'hallway-event',
    mapId: 'hallway',
    day: 1
  });

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: 69,
    mapId: 'hallway',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, false);
  assert.equal(result.reward, 0);
  assert.equal(career.money, 10000);
});

test('Controller registered with actual hallway ID', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes(
    "registerMinigameController('hallway-event', createHallwayController)"
  ));
});

test('All nine minigame controllers registered', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  const registrations = [
    ...source.matchAll(
      /^registerMinigameController\('([^']+)',/gm
    )
  ].map(match => match[1]);

  assert.equal(registrations.length, 9);
  assert.equal(new Set(registrations).size, 9);
});

test('Controller prevents duplicate submission', () => {
  const source = createHallwayController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer and DOM', () => {
  const source = createHallwayController.toString();

  assert.ok(source.includes('clearInterval(timer)'));
  assert.ok(source.includes('root.remove()'));
});

test('Controller uses safe text rendering', () => {
  const source = createHallwayController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Answer requires explicit confirmation', () => {
  const source = createHallwayController.toString();

  assert.ok(source.includes(
    'confirm.disabled = selected === null'
  ));
});

test('Deployment includes hallway module', () => {
  const source = readFileSync(
    new URL('../tools/build.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes("'minigame-hallway.mjs'"));
});