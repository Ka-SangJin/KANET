import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  VISITOR_CASES,
  SECURITY_ACTIONS,
  SECURITY_CHECKS,
  SECURITY_DURATION,
  SECURITY_ROUNDS,
  evaluateVisitor,
  generateVisitors,
  createSecurityGame,
  createSecurityController
} from '../src/minigame-security.mjs';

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

  const game = createSecurityGame({
    random,
    now: () => time
  });

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function visitor() {
    return VISITOR_CASES.find(
      item => item.id === game.getState().visitor.id
    );
  }

  function inspectAll() {
    for (const key of Object.keys(SECURITY_CHECKS)) {
      assert.equal(game.inspect(key).success, true);
    }
  }

  function perfectRound() {
    start();
    inspectAll();

    assert.equal(
      game.decide(visitor().decision).correct,
      true
    );

    return game.getState();
  }

  return {
    game,
    start,
    visitor,
    inspectAll,
    perfectRound,
    advance(ms) {
      time += ms;
      game.tick();
    },
    jump(ms) {
      time += ms;
    }
  };
}

test('Sixteen unique visitor scenarios', () => {
  assert.equal(VISITOR_CASES.length, 16);
  assert.equal(new Set(VISITOR_CASES.map(v => v.id)).size, 16);
});

test('Scenario definitions are immutable', () => {
  assert.ok(Object.isFrozen(VISITOR_CASES));

  for (const visitor of VISITOR_CASES) {
    assert.ok(Object.isFrozen(visitor));
  }
});

test('All scenarios have valid policy decisions', () => {
  for (const visitor of VISITOR_CASES) {
    assert.ok(Object.hasOwn(SECURITY_ACTIONS, visitor.decision));

    assert.equal(
      evaluateVisitor(visitor),
      visitor.decision
    );
  }
});

test('Fully verified visitor is approved', () => {
  assert.equal(evaluateVisitor({
    identity: 'valid',
    appointment: 'confirmed',
    permission: 'allowed',
    notice: 'clear'
  }), 'approve');
});

test('Forged identity overrides other valid conditions', () => {
  assert.equal(evaluateVisitor({
    identity: 'forged',
    appointment: 'confirmed',
    permission: 'allowed',
    notice: 'clear'
  }), 'deny');
});

test('Blocked visitor must be denied', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'blocked');

  assert.equal(evaluateVisitor(visitor), 'deny');
});

test('Restricted server room access must be denied', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'restricted');

  assert.equal(evaluateVisitor(visitor), 'deny');
});

test('Expired identity must be denied', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'expired');

  assert.equal(evaluateVisitor(visitor), 'deny');
});

test('Missing appointment requires verification', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'unregistered');

  assert.equal(evaluateVisitor(visitor), 'verify');
});

test('Identity mismatch requires verification', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'name-mismatch');

  assert.equal(evaluateVisitor(visitor), 'verify');
});

test('Pending server room approval requires verification', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'pending-access');

  assert.equal(evaluateVisitor(visitor), 'verify');
});

test('Missing escort requires verification', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'escort');

  assert.equal(evaluateVisitor(visitor), 'verify');
});

test('Cancelled appointment must be denied', () => {
  const visitor = VISITOR_CASES.find(v => v.id === 'cancelled');

  assert.equal(evaluateVisitor(visitor), 'deny');
});

test('Invalid visitor information rejected', () => {
  assert.equal(evaluateVisitor(null), null);
  assert.equal(evaluateVisitor({}), null);

  assert.equal(evaluateVisitor({
    identity: '__proto__',
    appointment: 'confirmed',
    permission: 'allowed',
    notice: 'clear'
  }), null);
});

test('Ten unique visitors generated', () => {
  const visitors = generateVisitors();

  assert.equal(visitors.length, SECURITY_ROUNDS);
  assert.equal(new Set(visitors.map(v => v.id)).size, 10);
});

test('Every game has balanced decision categories', () => {
  for (let i = 0; i < 100; i++) {
    const visitors = generateVisitors();

    assert.equal(
      visitors.filter(v => v.decision === 'approve').length,
      4
    );

    assert.equal(
      visitors.filter(v => v.decision === 'deny').length,
      3
    );

    assert.equal(
      visitors.filter(v => v.decision === 'verify').length,
      3
    );
  }
});

test('Visitor queue is randomized', () => {
  assert.notDeepEqual(
    generateVisitors(() => 0),
    generateVisitors(() => 0.99)
  );
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(() => generateVisitors(() => value));
  }
});

test('Initial game state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot inspect or decide before starting', () => {
  const { game } = setup();

  assert.equal(game.inspect('identity').success, false);
  assert.equal(game.decide('approve').success, false);
});

test('Round starts with correct deadline', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.phase, 'inspection');
  assert.equal(state.remainingMs, SECURITY_DURATION);
});

test('Cannot start overlapping rounds', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Private evidence and correct decision are hidden', () => {
  const { start } = setup();

  const state = start();

  assert.deepEqual(state.evidence, {});
  assert.equal(state.visitor.identity, undefined);
  assert.equal(state.visitor.permission, undefined);
  assert.equal(state.visitor.decision, undefined);
});

test('Inspection reveals corresponding evidence', () => {
  const { game, start } = setup();

  start();

  const result = game.inspect('identity');

  assert.equal(result.success, true);
  assert.ok(result.output.length > 0);
  assert.equal(game.getState().checks, 1);
});

test('Repeated inspection is counted once', () => {
  const { game, start } = setup();

  start();
  game.inspect('identity');

  assert.equal(game.inspect('identity').repeated, true);
  assert.equal(game.getState().checks, 1);
});

test('Invalid inspection rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.inspect('invalid').success, false);
  assert.equal(game.inspect('__proto__').success, false);
  assert.equal(game.getState().checks, 0);
});

test('Invalid decision rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.decide('invalid').success, false);
  assert.equal(game.getState().phase, 'inspection');
});

test('Perfect inspection earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.correct, 1);
});

test('Correct guess without inspection earns 65 points', () => {
  const { game, start, visitor } = setup();

  start();
  game.decide(visitor().decision);

  assert.equal(game.getState().lastResult.earned, 65);
});

test('Incomplete inspection reduces score', () => {
  const { game, start, visitor } = setup();

  start();

  game.inspect('identity');
  game.inspect('appointment');

  game.decide(visitor().decision);

  assert.equal(game.getState().lastResult.earned, 83);
});

test('Slower processing reduces time bonus', () => {
  const { game, start, visitor, inspectAll, advance } = setup();

  start();
  inspectAll();
  advance(15000);

  game.decide(visitor().decision);

  assert.equal(game.getState().lastResult.earned, 95);
});

test('Unauthorized approval creates security breach', () => {
  const { game, start, visitor } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    start();

    if (visitor().decision !== 'approve') {
      const result = game.decide('approve');

      assert.equal(result.breach, true);
      assert.equal(game.getState().breaches, 1);
      assert.equal(game.getState().lastResult.earned, -25);

      return;
    }

    game.decide('approve');
  }

  assert.fail('No restricted visitor generated');
});

test('Incorrect rejection is recorded', () => {
  const { game, start, visitor } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    start();

    if (visitor().decision === 'approve') {
      game.decide('deny');

      assert.equal(game.getState().falseDenials, 1);
      assert.equal(game.getState().lastResult.earned, 0);

      return;
    }

    game.decide(visitor().decision);
  }

  assert.fail('No approved visitor generated');
});

test('Timeout does not automatically approve visitor', () => {
  const { game, start, advance } = setup();

  start();
  advance(SECURITY_DURATION);

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.timedOut, true);
  assert.equal(state.lastResult.action, null);
  assert.equal(state.breaches, 0);
  assert.equal(state.timeouts, 1);
});

test('Late decision cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  start();
  jump(SECURITY_DURATION);

  assert.equal(game.decide('approve').reason, 'timeout');
});

test('Late inspection cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  start();
  jump(SECURITY_DURATION);

  assert.equal(game.inspect('identity').reason, 'timeout');
});

test('Next visitor clears previous evidence', () => {
  const { perfectRound, start } = setup();

  perfectRound();

  const state = start();

  assert.equal(state.checks, 0);
  assert.deepEqual(state.evidence, {});
  assert.equal(state.lastResult, null);
  assert.equal(state.correct, 1);
});

test('Ten perfect decisions earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.correct, 10);
  assert.equal(state.breaches, 0);
  assert.equal(state.history.length, 10);
});

test('Ten timeouts earn zero points', () => {
  const { game, start, advance } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    start();
    advance(SECURITY_DURATION);
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 0);
  assert.equal(state.timeouts, 10);
});

test('Finished game rejects further actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.inspect('identity').success, false);
  assert.equal(game.decide('approve').success, false);
  assert.equal(game.tick(), false);
  assert.deepEqual(game.getState(), before);
});

test('Returned state cannot modify internal evidence', () => {
  const { game, start } = setup();

  start();
  game.inspect('identity');

  const state = game.getState();

  state.evidence.identity = 'fake';
  state.visitor.name = 'fake';

  assert.notEqual(game.getState().evidence.identity, 'fake');
  assert.notEqual(game.getState().visitor.name, 'fake');
});

test('Review history is independent', () => {
  const { game, perfectRound } = setup();

  const state = perfectRound();

  state.history[0].earned = 0;
  state.lastResult.success = false;

  assert.equal(game.getState().history[0].earned, 100);
  assert.equal(game.getState().lastResult.success, true);
});

test('Perfect gameplay integrates with economy', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < SECURITY_ROUNDS; i++) {
    perfectRound();
  }

  const definition = getMinigamesByMap('lobby')
    .find(item => /security/i.test(item.id));

  assert.ok(definition);

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: definition.id,
    mapId: 'lobby',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'lobby',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.equal(result.reward, definition.reward);
  assert.equal(career.money, 10000 + definition.reward);

  assert.equal(
    economyStore.getSummary().totalIncome,
    definition.reward
  );
});

test('1000 randomized games remain solvable', () => {
  const encountered = new Set();

  for (let i = 0; i < 1000; i++) {
    const { game, perfectRound } = setup(Math.random);

    for (let round = 0; round < SECURITY_ROUNDS; round++) {
      const state = perfectRound();

      encountered.add(state.lastResult.id);
    }

    assert.equal(game.getState().score, 100);
    assert.equal(game.getState().correct, 10);
  }

  assert.equal(encountered.size, VISITOR_CASES.length);
});

test('500 randomized games preserve valid score bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < SECURITY_ROUNDS; round++) {
      start();

      for (const key of Object.keys(SECURITY_CHECKS)) {
        if (Math.random() < 0.6) {
          game.inspect(key);
        }
      }

      advance(Math.floor(Math.random() * 40000));

      if (game.getState().phase === 'inspection') {
        const actions = Object.keys(SECURITY_ACTIONS);

        game.decide(
          actions[Math.floor(Math.random() * actions.length)]
        );
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0 && state.score <= 100);
    assert.ok(state.correct >= 0 && state.correct <= 10);
    assert.ok(state.breaches <= 6);
    assert.ok(state.falseDenials <= 4);
    assert.equal(state.history.length, 10);
  }
});

test('Controller registered with actual security ID', () => {
  const definition = getMinigamesByMap('lobby')
    .find(item => /security/i.test(item.id));

  assert.ok(definition);

  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes(
    `registerMinigameController('${definition.id}', createSecurityController)`
  ));
});

test('Controller prevents duplicate submissions', () => {
  const source = createSecurityController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer and DOM', () => {
  const source = createSecurityController.toString();

  assert.ok(source.includes('clearInterval(timer)'));
  assert.ok(source.includes('root.remove()'));
});

test('Controller uses safe text rendering', () => {
  const source = createSecurityController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Decision requires explicit confirmation', () => {
  const source = createSecurityController.toString();

  assert.ok(source.includes('confirm.disabled = !selected'));
});

test('Responsive security interface exists', () => {
  const html = readOfficeHTMLForTest();

  for (const selector of [
    '.security-visitor',
    '.security-checks',
    '.security-actions',
    '.security-evidence',
    '.security-result',
    '.security-review'
  ]) {
    assert.ok(html.includes(selector));
  }
});