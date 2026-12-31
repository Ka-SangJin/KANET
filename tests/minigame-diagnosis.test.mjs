import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  DIAGNOSIS_CASES,
  DIAGNOSTIC_TOOLS,
  REPAIR_ACTIONS,
  DIAGNOSIS_DURATION,
  generateDiagnosis,
  createDiagnosisGame,
  createDiagnosisController
} from '../src/minigame-diagnosis.mjs';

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

  const game = createDiagnosisGame({
    random,
    now: () => time
  });

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function incident() {
    return DIAGNOSIS_CASES.find(
      item => item.id === game.getState().incident.id
    );
  }

  function wrongAction() {
    return game.getState().incident.options.find(
      id => id !== incident().repair
    );
  }

  function perfectRound() {
    start();

    const item = incident();

    for (const id of item.essential) {
      assert.equal(game.inspect(id).success, true);
    }

    assert.equal(
      game.repair(item.repair).repaired,
      true
    );

    return game.getState();
  }

  return {
    game,
    start,
    incident,
    wrongAction,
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

test('Twelve unique incident scenarios', () => {
  assert.equal(DIAGNOSIS_CASES.length, 12);

  assert.equal(
    new Set(DIAGNOSIS_CASES.map(c => c.id)).size,
    12
  );
});

test('All incidents have valid diagnostic evidence', () => {
  for (const item of DIAGNOSIS_CASES) {
    assert.ok(Object.hasOwn(REPAIR_ACTIONS, item.repair));
    assert.equal(item.essential.length, 2);
    assert.ok(item.explanation.length > 0);

    for (const id of Object.keys(DIAGNOSTIC_TOOLS)) {
      assert.ok(item.evidence[id]);
    }

    for (const id of item.essential) {
      assert.ok(Object.hasOwn(DIAGNOSTIC_TOOLS, id));
    }
  }
});

test('Scenario definitions are immutable', () => {
  assert.ok(Object.isFrozen(DIAGNOSIS_CASES));

  for (const item of DIAGNOSIS_CASES) {
    assert.ok(Object.isFrozen(item));
    assert.ok(Object.isFrozen(item.evidence));
    assert.ok(Object.isFrozen(item.essential));
  }
});

test('Five unique randomized incidents', () => {
  const cases = generateDiagnosis();

  assert.equal(cases.length, 5);
  assert.equal(new Set(cases.map(c => c.id)).size, 5);
});

test('Four unique repair options include correct action', () => {
  for (const item of generateDiagnosis()) {
    assert.equal(item.options.length, 4);
    assert.equal(new Set(item.options).size, 4);
    assert.ok(item.options.includes(item.repair));
  }
});

test('Randomization changes incidents and options', () => {
  assert.notDeepEqual(
    generateDiagnosis(() => 0),
    generateDiagnosis(() => 0.99)
  );
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(() => generateDiagnosis(() => value));
  }
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot inspect or repair before starting', () => {
  const { game } = setup();

  assert.equal(game.inspect('config').success, false);
  assert.equal(game.repair('enable').success, false);
});

test('Round begins with 60 second deadline', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.phase, 'diagnosis');
  assert.equal(state.remainingMs, DIAGNOSIS_DURATION);
});

test('Cannot start overlapping incidents', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Uninspected evidence and solution are hidden', () => {
  const { start } = setup();

  const state = start();

  assert.deepEqual(state.evidence, {});
  assert.equal(state.incident.repair, undefined);
  assert.equal(state.incident.essential, undefined);
  assert.equal(state.incident.explanation, undefined);
});

test('Diagnostic command reveals corresponding evidence', () => {
  const { game, start, incident } = setup();

  start();

  const result = game.inspect('interfaces');

  assert.equal(result.success, true);
  assert.equal(result.output, incident().evidence.interfaces);
  assert.equal(game.getState().inspections, 1);
});

test('Repeated inspection is not counted twice', () => {
  const { game, start } = setup();

  start();

  game.inspect('config');

  assert.equal(game.inspect('config').repeated, true);
  assert.equal(game.getState().inspections, 1);
});

test('Invalid diagnostic tools rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.inspect('invalid').success, false);
  assert.equal(game.inspect('__proto__').success, false);
  assert.equal(game.getState().inspections, 0);
});

test('Invalid repair actions rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.repair('invalid').success, false);
  assert.equal(game.getState().mistakes, 0);
});

test('Perfect diagnosis earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.lastResult.success, true);
  assert.equal(state.lastResult.essentialCount, 2);
  assert.equal(state.solved, 1);
});

test('Guessing correct repair without evidence earns 80', () => {
  const { game, start, incident } = setup();

  start();
  game.repair(incident().repair);

  assert.equal(game.getState().lastResult.earned, 80);
});

test('Unnecessary inspection reduces score', () => {
  const { game, start, incident } = setup();

  start();

  const item = incident();

  for (const id of item.essential) {
    game.inspect(id);
  }

  const extra = Object.keys(DIAGNOSTIC_TOOLS).find(
    id => !item.essential.includes(id)
  );

  game.inspect(extra);
  game.repair(item.repair);

  assert.equal(game.getState().lastResult.earned, 98);
});

test('Wrong repair reduces remaining attempts', () => {
  const { game, start, wrongAction } = setup();

  start();

  const result = game.repair(wrongAction());

  assert.equal(result.repaired, false);
  assert.equal(result.remainingAttempts, 2);
  assert.equal(game.getState().mistakes, 1);
});

test('Wrong repair reduces final score', () => {
  const { game, start, incident, wrongAction } = setup();

  start();

  const item = incident();

  for (const id of item.essential) {
    game.inspect(id);
  }

  game.repair(wrongAction());
  game.repair(item.repair);

  assert.equal(game.getState().lastResult.earned, 85);
});

test('Three incorrect repairs end incident', () => {
  const { game, start, wrongAction } = setup();

  start();

  const id = wrongAction();

  for (let i = 0; i < 3; i++) {
    game.repair(id);
  }

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.lastResult.success, false);
  assert.equal(state.lastResult.mistakes, 3);
  assert.equal(state.totalMistakes, 3);
});

test('Slower diagnosis earns fewer points', () => {
  const { game, start, incident, advance } = setup();

  start();

  const item = incident();

  for (const id of item.essential) {
    game.inspect(id);
  }

  advance(30000);
  game.repair(item.repair);

  assert.equal(game.getState().lastResult.earned, 95);
});

test('Timeout ends incident', () => {
  const { game, start, advance } = setup();

  start();
  advance(DIAGNOSIS_DURATION);

  assert.equal(game.getState().phase, 'result');
  assert.equal(game.getState().lastResult.timedOut, true);
  assert.equal(game.getState().lastResult.success, false);
});

test('Late repair cannot bypass deadline', () => {
  const { game, start, incident, jump } = setup();

  start();

  const repair = incident().repair;

  jump(DIAGNOSIS_DURATION);

  assert.equal(game.repair(repair).reason, 'timeout');
  assert.equal(game.getState().solved, 0);
});

test('Late inspection cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  start();
  jump(DIAGNOSIS_DURATION);

  assert.equal(game.inspect('config').reason, 'timeout');
});

test('Timeout preserves evidence-based partial credit', () => {
  const { game, start, incident, advance } = setup();

  start();

  for (const id of incident().essential) {
    game.inspect(id);
  }

  advance(DIAGNOSIS_DURATION);

  assert.equal(game.getState().lastResult.earned, 20);
});

test('Result includes correct repair and explanation', () => {
  const { perfectRound } = setup();

  const result = perfectRound().lastResult;

  assert.ok(result.correctRepair);
  assert.ok(result.explanation);
});

test('Next incident clears previous evidence and mistakes', () => {
  const { game, start, incident, wrongAction } = setup();

  start();
  game.inspect('config');
  game.repair(wrongAction());
  game.repair(incident().repair);

  const state = start();

  assert.equal(state.inspections, 0);
  assert.equal(state.mistakes, 0);
  assert.equal(state.totalMistakes, 1);
  assert.deepEqual(state.evidence, {});
});

test('Five perfect incidents earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.solved, 5);
  assert.equal(state.history.length, 5);
});

test('Five empty timeouts earn zero points', () => {
  const { game, start, advance } = setup();

  for (let i = 0; i < 5; i++) {
    start();
    advance(DIAGNOSIS_DURATION);
  }

  assert.equal(game.getState().phase, 'finished');
  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().solved, 0);
});

test('Finished game rejects further actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.inspect('config').success, false);
  assert.equal(game.repair('enable').success, false);
  assert.equal(game.tick(), false);
  assert.deepEqual(game.getState(), before);
});

test('Returned state cannot mutate internal data', () => {
  const { game, start, incident } = setup();

  start();
  game.inspect('config');

  const state = game.getState();

  state.evidence.config = 'fake';
  state.incident.options.length = 0;

  assert.equal(
    game.getState().evidence.config,
    incident().evidence.config
  );

  assert.equal(game.getState().incident.options.length, 4);
});

test('Returned review history is independent', () => {
  const { game, perfectRound } = setup();

  const state = perfectRound();

  state.history[0].success = false;
  state.lastResult.earned = 0;

  assert.equal(game.getState().history[0].success, true);
  assert.equal(game.getState().lastResult.earned, 100);
});

test('Perfect gameplay integrates with actual economy', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 5; i++) {
    perfectRound();
  }

  const definition = getMinigamesByMap('server-room')
    .find(item => /diagnos/i.test(item.id));

  assert.ok(definition);

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: definition.id,
    mapId: 'server-room',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'server-room',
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

    for (let round = 0; round < 5; round++) {
      const state = perfectRound();

      encountered.add(state.lastResult.id);
    }

    assert.equal(game.getState().score, 100);
    assert.equal(game.getState().solved, 5);
  }

  assert.equal(encountered.size, DIAGNOSIS_CASES.length);
});

test('500 randomized games preserve score and state bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < 5; round++) {
      start();

      for (let action = 0; action < 20; action++) {
        const state = game.getState();

        if (state.phase !== 'diagnosis') break;

        if (Math.random() < 0.6) {
          const tools = Object.keys(DIAGNOSTIC_TOOLS);

          game.inspect(
            tools[Math.floor(Math.random() * tools.length)]
          );
        } else {
          const options = state.incident.options;

          game.repair(
            options[Math.floor(Math.random() * options.length)]
          );
        }

        advance(Math.floor(Math.random() * 10000));
      }

      if (game.getState().phase === 'diagnosis') {
        advance(DIAGNOSIS_DURATION);
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
    assert.ok(state.solved >= 0 && state.solved <= 5);
    assert.ok(state.totalMistakes <= 15);
    assert.equal(state.history.length, 5);
  }
});

test('Controller registered with actual diagnosis ID', () => {
  const definition = getMinigamesByMap('server-room')
    .find(item => /diagnos/i.test(item.id));

  assert.ok(definition);

  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      `registerMinigameController('${definition.id}', createDiagnosisController)`
    )
  );
});

test('Controller prevents duplicate submissions', () => {
  const source = createDiagnosisController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer and DOM', () => {
  const source = createDiagnosisController.toString();

  assert.ok(source.includes('clearInterval(timer)'));
  assert.ok(source.includes('root.remove()'));
});

test('Controller uses safe text rendering', () => {
  const source = createDiagnosisController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Repair requires explicit selection and confirmation', () => {
  const source = createDiagnosisController.toString();

  assert.ok(source.includes('selectedRepair'));
  assert.ok(source.includes('apply.disabled = !selectedRepair'));
});

test('Responsive diagnostic interface exists', () => {
  const html = readOfficeHTMLForTest();

  for (const selector of [
    '.diagnosis-incident',
    '.diagnosis-tools',
    '.diagnosis-terminal',
    '.diagnosis-result',
    '.diagnosis-review'
  ]) {
    assert.ok(html.includes(selector));
  }
});