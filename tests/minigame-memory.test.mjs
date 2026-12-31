import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  MEMORY_SYMBOLS,
  MEMORY_ROUNDS,
  generateMemoryDeck,
  createMemoryGame,
  createMemoryController
} from '../src/minigame-memory.mjs';

import {
  createMinigameStore,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup(random = () => 0) {
  let time = 0;

  const game = createMemoryGame({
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

    return generateMemoryDeck(
      state.pairs,
      () => 0
    );
  }

  function perfectRound() {
    const deck = start();
    const used = new Set();

    for (let i = 0; i < deck.length; i++) {
      if (used.has(i)) continue;

      const j = deck.findIndex(
        (symbol, index) =>
          index !== i &&
          !used.has(index) &&
          symbol === deck[i]
      );

      assert.ok(j >= 0);

      assert.equal(game.flip(i), true);
      assert.equal(game.flip(j), true);

      used.add(i);
      used.add(j);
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

test('Eight unique symbols', () => {
  assert.equal(MEMORY_SYMBOLS.length, 8);
  assert.equal(new Set(MEMORY_SYMBOLS).size, 8);
});

test('Three progressive rounds', () => {
  assert.deepEqual(
    MEMORY_ROUNDS.map(round => round.pairs),
    [4, 6, 8]
  );
});

test('Every symbol has exactly two cards', () => {
  for (let pairs = 1; pairs <= 8; pairs++) {
    const deck = generateMemoryDeck(pairs);

    assert.equal(deck.length, pairs * 2);

    for (const symbol of new Set(deck)) {
      assert.equal(
        deck.filter(card => card === symbol).length,
        2
      );
    }
  }
});

test('Deck randomization produces different layouts', () => {
  const first = generateMemoryDeck(8, () => 0);
  const second = generateMemoryDeck(8, () => 0.99);

  assert.notDeepEqual(first, second);
});

test('Invalid pair count rejected', () => {
  for (const count of [0, -1, 9, 2.5, NaN]) {
    assert.throws(
      () => generateMemoryDeck(count)
    );
  }
});

test('Invalid random value rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateMemoryDeck(4, () => value)
    );
  }
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Starting round creates eight cards', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.getState().cards.length, 8);
  assert.equal(game.getState().phase, 'playing');
});

test('Hidden cards do not expose symbols', () => {
  const { game, start } = setup();

  start();

  assert.ok(
    game.getState().cards.every(
      card => card.symbol === null
    )
  );
});

test('Cannot start overlapping rounds', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Cannot flip before game starts', () => {
  const { game } = setup();

  assert.equal(game.flip(0), false);
});

test('Invalid card index rejected', () => {
  const { game, start } = setup();

  start();

  for (const index of [-1, 8, 1.5, NaN, '1']) {
    assert.equal(game.flip(index), false);
  }
});

test('First flip reveals exactly one card', () => {
  const { game, start } = setup();

  start();

  game.flip(0);

  assert.equal(
    game.getState().cards.filter(
      card => card.revealed
    ).length,
    1
  );

  assert.equal(game.getState().attempts, 0);
});

test('Cannot flip same card twice', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.flip(0), true);
  assert.equal(game.flip(0), false);
});

test('Matching cards remain visible', () => {
  const { game, start } = setup();

  const deck = start();

  const second = deck.findIndex(
    (symbol, index) =>
      index !== 0 && symbol === deck[0]
  );

  game.flip(0);
  game.flip(second);

  const state = game.getState();

  assert.equal(state.matchedPairs, 1);
  assert.equal(state.attempts, 1);
  assert.equal(state.streak, 1);
  assert.equal(state.cards[0].matched, true);
  assert.equal(state.cards[second].matched, true);
});

test('Matched cards cannot be selected again', () => {
  const { game, start } = setup();

  const deck = start();

  const second = deck.findIndex(
    (symbol, index) =>
      index !== 0 && symbol === deck[0]
  );

  game.flip(0);
  game.flip(second);

  assert.equal(game.flip(0), false);
  assert.equal(game.flip(second), false);
});

test('Mismatch temporarily locks input', () => {
  const { game, start } = setup();

  const deck = start();

  const second = deck.findIndex(
    symbol => symbol !== deck[0]
  );

  game.flip(0);
  game.flip(second);

  assert.equal(game.getState().phase, 'checking');

  for (let i = 0; i < deck.length; i++) {
    assert.equal(game.flip(i), false);
  }
});

test('Mismatch cards hide after 850ms', () => {
  const { game, start, advance } = setup();

  const deck = start();

  game.flip(0);

  game.flip(
    deck.findIndex(symbol => symbol !== deck[0])
  );

  advance(849);

  assert.equal(game.getState().phase, 'checking');

  advance(1);

  assert.equal(game.getState().phase, 'playing');

  assert.ok(
    game.getState().cards.every(
      card => card.symbol === null
    )
  );
});

test('Mismatch resets consecutive match bonus', () => {
  const { game, start } = setup();

  const deck = start();

  const second = deck.findIndex(
    (symbol, index) =>
      index !== 0 && symbol === deck[0]
  );

  game.flip(0);
  game.flip(second);

  const firstWrong = deck.findIndex(
    (symbol, index) =>
      index !== 0 && index !== second
  );

  const secondWrong = deck.findIndex(
    (symbol, index) =>
      index !== 0 &&
      index !== second &&
      symbol !== deck[firstWrong]
  );

  game.flip(firstWrong);
  game.flip(secondWrong);

  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 1);
});

test('Timeout ends unfinished round', () => {
  const { game, start, advance } = setup();

  start();

  advance(45000);

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.timedOut, true);
  assert.equal(state.lastResult.completed, false);
  assert.equal(state.score, 0);
});

test('Late flip rejected before timer callback', () => {
  const { game, start, setTime } = setup();

  start();
  setTime(45000);

  assert.equal(game.flip(0), false);
  assert.equal(game.getState().phase, 'result');
});

test('Timeout also works during mismatch lock', () => {
  const { game, start, advance } = setup();

  const deck = start();

  advance(44800);

  game.flip(0);

  game.flip(
    deck.findIndex(symbol => symbol !== deck[0])
  );

  assert.equal(game.getState().phase, 'checking');

  advance(200);

  assert.equal(game.getState().phase, 'result');
  assert.equal(game.getState().lastResult.timedOut, true);
});

test('Perfect first round earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.lastResult.accuracy, 100);
  assert.equal(state.lastResult.completed, true);
});

test('Second round creates twelve cards', () => {
  const { game, perfectRound, start } = setup();

  perfectRound();
  start();

  assert.equal(game.getState().cards.length, 12);
});

test('Third round creates sixteen cards', () => {
  const { game, perfectRound, start } = setup();

  perfectRound();
  perfectRound();
  start();

  assert.equal(game.getState().cards.length, 16);
});

test('Three perfect rounds earn 100 final points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.totalMatches, 18);
  assert.equal(state.totalAttempts, 18);
  assert.equal(state.bestStreak, 8);
});

test('Slow completion reduces round score', () => {
  const { game, start, advance } = setup();

  const deck = start();

  advance(20000);

  const used = new Set();

  for (let i = 0; i < deck.length; i++) {
    if (used.has(i)) continue;

    const j = deck.findIndex(
      (symbol, index) =>
        index !== i &&
        !used.has(index) &&
        symbol === deck[i]
    );

    game.flip(i);
    game.flip(j);

    used.add(i);
    used.add(j);
  }

  assert.ok(
    game.getState().lastResult.earned < 100
  );
});

test('Incomplete round earns partial points', () => {
  const { game, start, advance } = setup();

  const deck = start();

  game.flip(0);

  game.flip(
    deck.findIndex(
      (symbol, index) =>
        index !== 0 && symbol === deck[0]
    )
  );

  advance(45000);

  const result = game.getState().lastResult;

  assert.equal(result.matchedPairs, 1);
  assert.ok(result.earned > 0);
  assert.ok(result.earned < 100);
});

test('Finished game rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.flip(0), false);
  assert.equal(game.tick(), false);

  assert.deepEqual(game.getState(), before);
});

test('Returned cards cannot modify internal state', () => {
  const { game, start } = setup();

  start();

  const state = game.getState();

  state.cards[0].matched = true;
  state.cards[0].symbol = 'fake';

  assert.equal(
    game.getState().cards[0].matched,
    false
  );

  assert.equal(
    game.getState().cards[0].symbol,
    null
  );
});

test('Perfect gameplay earns actual economy reward', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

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
  assert.equal(result.reward, 2000);
  assert.equal(career.money, 12000);

  assert.equal(
    economyStore.getSummary().totalIncome,
    2000
  );
});

test('1000 randomized decks preserve all pairs', () => {
  for (let i = 0; i < 1000; i++) {
    for (const config of MEMORY_ROUNDS) {
      const deck = generateMemoryDeck(config.pairs);

      assert.equal(deck.length, config.pairs * 2);

      assert.equal(
        new Set(deck).size,
        config.pairs
      );

      for (const symbol of new Set(deck)) {
        assert.equal(
          deck.filter(card => card === symbol).length,
          2
        );
      }
    }
  }
});

test('300 randomized games maintain valid scores', () => {
  for (let i = 0; i < 300; i++) {
    const { game, advance } = setup(Math.random);

    for (const config of MEMORY_ROUNDS) {
      assert.equal(game.startRound(), true);

      for (let action = 0; action < 40; action++) {
        const state = game.getState();

        if (
          state.phase === 'result' ||
          state.phase === 'finished'
        ) break;

        if (state.phase === 'checking') {
          advance(850);
          continue;
        }

        const available = state.cards.filter(
          card => !card.matched && !card.revealed
        );

        if (available.length) {
          const card = available[
            Math.floor(Math.random() * available.length)
          ];

          game.flip(card.index);
        }

        advance(100);
      }

      advance(config.duration);
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
    assert.ok(state.totalMatches <= 18);
  }
});

test('Controller registered in office', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      "registerMinigameController('lounge-memory', createMemoryController)"
    )
  );
});

test('Controller prevents repeated submissions', () => {
  const source = createMemoryController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer', () => {
  assert.ok(
    createMemoryController.toString()
      .includes('clearInterval(timer)')
  );
});

test('Controller uses safe DOM rendering', () => {
  const source = createMemoryController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Card flip animation and reduced motion support', () => {
  const html = readOfficeHTMLForTest();

  assert.ok(html.includes('rotateY(180deg)'));
  assert.ok(html.includes('prefers-reduced-motion'));
  assert.ok(html.includes('.memory-card-inner'));
});