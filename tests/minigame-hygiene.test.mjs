import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  HYGIENE_ROUNDS,
  HAND_ZONES,
  generateDirt,
  createHygieneGame,
  createHygieneController
} from '../src/minigame-hygiene.mjs';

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

  const game = createHygieneGame({
    random,
    now: () => time
  });

  function advance(ms) {
    time += ms;
    game.tick();
  }

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function prepare() {
    start();
    assert.equal(game.applySoap(), true);

    return game.getState().zones.filter(
      zone => zone.dirty
    );
  }

  function perfectRound() {
    const dirty = prepare();

    for (const zone of dirty) {
      assert.equal(game.scrub(zone.index), true);
    }

    assert.equal(game.rinse(), true);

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

test('Sixteen unique hand zones', () => {
  assert.equal(HAND_ZONES.length, 16);
  assert.equal(new Set(HAND_ZONES).size, 16);
});

test('Three progressive rounds', () => {
  assert.deepEqual(
    HYGIENE_ROUNDS.map(round => round.dirt),
    [6, 9, 12]
  );

  assert.deepEqual(
    HYGIENE_ROUNDS.map(round => round.duration),
    [25000, 22000, 20000]
  );
});

test('Generated contamination has unique positions', () => {
  for (let count = 1; count <= 16; count++) {
    const dirt = generateDirt(count);

    assert.equal(dirt.length, count);
    assert.equal(new Set(dirt).size, count);

    assert.ok(
      dirt.every(index => index >= 0 && index < 16)
    );
  }
});

test('Invalid contamination count rejected', () => {
  for (const count of [0, -1, 17, 2.5, NaN]) {
    assert.throws(() => generateDirt(count));
  }
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateDirt(6, () => value)
    );
  }
});

test('Randomization changes contamination positions', () => {
  assert.notDeepEqual(
    generateDirt(6, () => 0),
    generateDirt(6, () => 0.99)
  );
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot act before game starts', () => {
  const { game } = setup();

  assert.equal(game.applySoap(), false);
  assert.equal(game.scrub(0), false);
  assert.equal(game.rinse(), false);
});

test('Round begins with soap stage', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.phase, 'soap');
  assert.equal(state.dirtCount, 6);
  assert.equal(state.remainingMs, 25000);
});

test('Cannot start overlapping rounds', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Cannot scrub before applying soap', () => {
  const { game, start } = setup();

  const state = start();

  const dirty = state.zones.find(
    zone => zone.dirty
  );

  assert.equal(game.scrub(dirty.index), false);
  assert.equal(game.getState().cleanedCount, 0);
});

test('Cannot rinse before applying soap', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.rinse(), false);
});

test('Applying soap unlocks washing', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.applySoap(), true);
  assert.equal(game.getState().phase, 'washing');
  assert.equal(game.applySoap(), false);
});

test('Invalid zone indices rejected', () => {
  const { game, prepare } = setup();

  prepare();

  for (const index of [-1, 16, 2.5, NaN, '1']) {
    assert.equal(game.scrub(index), false);
  }

  assert.equal(game.getState().mistakes, 0);
});

test('Scrubbing removes contamination', () => {
  const { game, prepare } = setup();

  const dirty = prepare();

  assert.equal(game.scrub(dirty[0].index), true);

  const state = game.getState();

  assert.equal(state.cleanedCount, 1);
  assert.equal(
    state.zones[dirty[0].index].cleaned,
    true
  );
});

test('Repeated scrub does not increase score', () => {
  const { game, prepare } = setup();

  const dirty = prepare();

  game.scrub(dirty[0].index);

  assert.equal(game.scrub(dirty[0].index), false);
  assert.equal(game.getState().cleanedCount, 1);
});

test('Wrong zone increases mistakes', () => {
  const { game, prepare } = setup();

  prepare();

  const normal = game.getState().zones.find(
    zone => !zone.dirty
  );

  assert.equal(game.scrub(normal.index), false);
  assert.equal(game.getState().mistakes, 1);
});

test('Early rinse earns partial points', () => {
  const { game, prepare } = setup();

  const dirty = prepare();

  game.scrub(dirty[0].index);
  game.rinse();

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.perfect, false);
  assert.ok(state.lastResult.earned > 0);
  assert.ok(state.lastResult.earned < 100);
});

test('Empty rinse earns zero points', () => {
  const { game, prepare } = setup();

  prepare();
  game.rinse();

  assert.equal(game.getState().score, 0);
});

test('Perfect round earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.lastResult.coverage, 100);
  assert.equal(state.completedRounds, 1);
});

test('Mistakes reduce final round score', () => {
  const { game, prepare } = setup();

  const dirty = prepare();

  const normal = game.getState().zones.find(
    zone => !zone.dirty
  );

  game.scrub(normal.index);

  for (const zone of dirty) {
    game.scrub(zone.index);
  }

  game.rinse();

  assert.equal(game.getState().lastResult.earned, 96);
});

test('Slow completion reduces time bonus', () => {
  const { game, prepare, advance } = setup();

  const dirty = prepare();

  advance(12500);

  for (const zone of dirty) {
    game.scrub(zone.index);
  }

  game.rinse();

  assert.equal(game.getState().lastResult.earned, 95);
});

test('Soap stage can time out', () => {
  const { game, start, advance } = setup();

  start();
  advance(25000);

  assert.equal(game.getState().phase, 'result');
  assert.equal(game.getState().lastResult.timedOut, true);
  assert.equal(game.getState().score, 0);
});

test('Washing stage can time out', () => {
  const { game, prepare, advance } = setup();

  const dirty = prepare();

  game.scrub(dirty[0].index);
  advance(25000);

  assert.equal(game.getState().phase, 'result');
  assert.equal(game.getState().lastResult.timedOut, true);
  assert.equal(game.getState().lastResult.cleaned, 1);
});

test('Late soap action rejected', () => {
  const { game, start, jump } = setup();

  start();
  jump(25000);

  assert.equal(game.applySoap(), false);
  assert.equal(game.getState().phase, 'result');
});

test('Late scrub cannot bypass deadline', () => {
  const { game, prepare, jump } = setup();

  const dirty = prepare();

  jump(25000);

  assert.equal(game.scrub(dirty[0].index), false);
  assert.equal(game.getState().lastResult.cleaned, 0);
});

test('Late rinse cannot earn completion bonus', () => {
  const { game, prepare, jump } = setup();

  const dirty = prepare();

  for (const zone of dirty) {
    game.scrub(zone.index);
  }

  jump(25000);

  assert.equal(game.rinse(), false);
  assert.equal(game.getState().lastResult.perfect, false);
  assert.equal(game.getState().lastResult.earned, 80);
});

test('Three perfect rounds earn 100 final points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.totalCleaned, 27);
  assert.equal(state.totalMistakes, 0);
  assert.equal(state.completedRounds, 3);
});

test('Finished game rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.applySoap(), false);
  assert.equal(game.scrub(0), false);
  assert.equal(game.rinse(), false);
  assert.equal(game.tick(), false);

  assert.deepEqual(game.getState(), before);
});

test('Returned zone state cannot modify game', () => {
  const { game, prepare } = setup();

  const dirty = prepare();
  const state = game.getState();

  state.zones[dirty[0].index].cleaned = true;

  assert.equal(game.getState().cleanedCount, 0);
});

test('Perfect gameplay integrates with economy', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const games = getMinigamesByMap('restroom');

  assert.equal(games.length, 1);

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: games[0].id,
    mapId: 'restroom',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'restroom',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.ok(result.reward > 0);
  assert.equal(career.money, 10000 + result.reward);

  assert.equal(
    economyStore.getSummary().totalIncome,
    result.reward
  );
});

test('1000 randomized contamination layouts', () => {
  for (let i = 0; i < 1000; i++) {
    for (const config of HYGIENE_ROUNDS) {
      const dirt = generateDirt(config.dirt);

      assert.equal(dirt.length, config.dirt);
      assert.equal(new Set(dirt).size, config.dirt);
    }
  }
});

test('500 randomized games preserve score bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, prepare, advance } = setup(Math.random);

    for (const config of HYGIENE_ROUNDS) {
      prepare();

      for (let action = 0; action < 20; action++) {
        if (game.getState().phase !== 'washing') break;

        game.scrub(
          Math.floor(Math.random() * 16)
        );

        advance(
          Math.floor(Math.random() * 1000)
        );
      }

      if (game.getState().phase === 'washing') {
        game.rinse();
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
    assert.ok(state.totalCleaned <= 27);
  }
});

test('Controller registered with actual restroom game ID', () => {
  const [game] = getMinigamesByMap('restroom');

  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      `registerMinigameController('${game.id}', createHygieneController)`
    )
  );
});

test('Controller prevents repeated submissions', () => {
  const source = createHygieneController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up interval', () => {
  assert.ok(
    createHygieneController.toString()
      .includes('clearInterval(timer)')
  );
});

test('Controller uses safe DOM rendering', () => {
  const source = createHygieneController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Responsive hygiene interface exists', () => {
  const html = readOfficeHTMLForTest();

  for (const selector of [
    '.hygiene-hands',
    '.hygiene-zone',
    '.hygiene-action',
    '.hygiene-bar'
  ]) {
    assert.ok(html.includes(selector));
  }
});