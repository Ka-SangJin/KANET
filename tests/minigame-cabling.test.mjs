import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  CABLING_ROUNDS,
  CABLE_TYPES,
  generateCablingRound,
  createCablingGame,
  createCablingController
} from '../src/minigame-cabling.mjs';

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

  const game = createCablingGame({
    random,
    now: () => time
  });

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function advance(ms) {
    time += ms;
    game.tick();
  }

  function connectRequired(link) {
    const state = game.getState();

    const from = state.layout.devices
      .find(device => device.id === link.from)
      .ports.find(port =>
        !port.occupied &&
        port.medium === link.medium
      );

    const to = state.layout.devices
      .find(device => device.id === link.to)
      .ports.find(port =>
        !port.occupied &&
        port.medium === link.medium
      );

    assert.ok(from);
    assert.ok(to);

    return game.connect(
      from.id,
      to.id,
      link.medium
    );
  }

  function perfectRound() {
    const state = start();

    for (const link of state.layout.links) {
      const result = connectRequired(link);

      assert.equal(result.success, true);
      assert.equal(result.correct, true);
    }

    assert.equal(game.submit(), true);

    return game.getState();
  }

  return {
    game,
    start,
    advance,
    connectRequired,
    perfectRound,
    jump(ms) {
      time += ms;
    }
  };
}

test('Three progressive network topologies', () => {
  assert.equal(CABLING_ROUNDS.length, 3);

  assert.deepEqual(
    CABLING_ROUNDS.map(round => round.links.length),
    [3, 5, 7]
  );
});

test('Ethernet and fiber cable types', () => {
  assert.deepEqual(
    Object.keys(CABLE_TYPES),
    ['ethernet', 'fiber']
  );
});

test('Invalid round indices rejected', () => {
  for (const index of [-1, 3, 1.5, NaN]) {
    assert.throws(
      () => generateCablingRound(index)
    );
  }
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(
      () => generateCablingRound(2, () => value)
    );
  }
});

test('All devices have unique identifiers', () => {
  for (let i = 0; i < 3; i++) {
    const layout = generateCablingRound(i);

    assert.equal(
      new Set(layout.devices.map(d => d.id)).size,
      layout.devices.length
    );
  }
});

test('All ports have unique identifiers', () => {
  for (let i = 0; i < 3; i++) {
    const ports = generateCablingRound(i)
      .devices.flatMap(device => device.ports);

    assert.equal(
      new Set(ports.map(port => port.id)).size,
      ports.length
    );
  }
});

test('Each topology has sufficient compatible ports', () => {
  for (let i = 0; i < 3; i++) {
    const layout = generateCablingRound(i);

    for (const device of layout.devices) {
      for (const medium of Object.keys(CABLE_TYPES)) {
        const required = layout.links.filter(link =>
          link.medium === medium &&
          (link.from === device.id || link.to === device.id)
        ).length;

        assert.equal(
          device.ports.filter(p => p.medium === medium).length,
          required
        );
      }
    }
  }
});

test('Port order is randomized', () => {
  assert.notDeepEqual(
    generateCablingRound(2, () => 0),
    generateCablingRound(2, () => 0.99)
  );
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot connect before starting', () => {
  const { game } = setup();

  assert.equal(
    game.connect('a', 'b', 'ethernet').success,
    false
  );

  assert.equal(game.submit(), false);
});

test('Round begins with valid deadline', () => {
  const { start } = setup();
  const state = start();

  assert.equal(state.phase, 'wiring');
  assert.equal(state.remainingMs, 45000);
  assert.equal(state.required, 3);
});

test('Overlapping rounds rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(game.startRound(), false);
});

test('Unknown ports rejected', () => {
  const { game, start } = setup();

  start();

  assert.equal(
    game.connect('unknown', 'invalid', 'ethernet').reason,
    'invalid-port'
  );
});

test('Invalid cable type rejected', () => {
  const { game, start } = setup();

  const state = start();
  const [a, b] = state.layout.devices;

  assert.equal(
    game.connect(a.ports[0].id, b.ports[0].id, 'invalid').reason,
    'invalid-port'
  );
});

test('Correct link occupies both ports', () => {
  const { game, start, connectRequired } = setup();

  const state = start();

  assert.equal(
    connectRequired(state.layout.links[0]).correct,
    true
  );

  const next = game.getState();

  assert.equal(next.correct, 1);

  assert.equal(
    next.layout.devices.flatMap(d => d.ports)
      .filter(p => p.occupied).length,
    2
  );
});

test('Occupied ports cannot be reused', () => {
  const { game, start, connectRequired } = setup();

  const state = start();
  connectRequired(state.layout.links[0]);

  const link = game.getState().connections[0];

  assert.equal(
    game.connect(link.from, link.to, link.medium).reason,
    'occupied'
  );
});

test('Same-device connection rejected', () => {
  const { game, start } = setup();

  const state = start();

  const device = state.layout.devices.find(
    d => d.ports.length >= 2
  );

  assert.equal(
    game.connect(
      device.ports[0].id,
      device.ports[1].id,
      'ethernet'
    ).reason,
    'same-device'
  );

  assert.equal(game.getState().mistakes, 1);
});

test('Wrong cable medium rejected', () => {
  const { game, start } = setup();

  const state = start();
  const [a, b] = state.layout.devices;

  assert.equal(
    game.connect(
      a.ports[0].id,
      b.ports[0].id,
      'fiber'
    ).reason,
    'wrong-medium'
  );

  assert.equal(game.getState().mistakes, 1);
  assert.equal(game.getState().connections.length, 0);
});

test('Incorrect topology connection recorded', () => {
  const { game, start } = setup();

  const state = start();

  const a = state.layout.devices.find(d => d.id === 'PC1');
  const b = state.layout.devices.find(d => d.id === 'SRV1');

  const result = game.connect(
    a.ports[0].id,
    b.ports[0].id,
    'ethernet'
  );

  assert.equal(result.success, true);
  assert.equal(result.correct, false);
  assert.equal(game.getState().mistakes, 1);
  assert.equal(game.getState().correct, 0);
});

test('Disconnect releases both ports', () => {
  const { game, start, connectRequired } = setup();

  const state = start();

  connectRequired(state.layout.links[0]);

  const link = game.getState().connections[0];

  assert.equal(game.disconnect(link.from), true);
  assert.equal(game.getState().connections.length, 0);

  assert.equal(
    game.getState().layout.devices.flatMap(d => d.ports)
      .filter(p => p.occupied).length,
    0
  );
});

test('Disconnecting unused port rejected', () => {
  const { game, start } = setup();

  const state = start();

  assert.equal(
    game.disconnect(state.layout.devices[0].ports[0].id),
    false
  );
});

test('Reverse connection direction is valid', () => {
  const { game, start } = setup();

  const state = start();
  const link = state.layout.links[0];

  const a = state.layout.devices.find(d => d.id === link.from);
  const b = state.layout.devices.find(d => d.id === link.to);

  assert.equal(
    game.connect(
      b.ports[0].id,
      a.ports[0].id,
      'ethernet'
    ).correct,
    true
  );
});

test('Empty submission earns zero points', () => {
  const { game, start } = setup();

  start();
  game.submit();

  assert.equal(game.getState().lastResult.earned, 0);
});

test('Partial connection earns partial points', () => {
  const { game, start, connectRequired } = setup();

  const state = start();

  connectRequired(state.layout.links[0]);
  game.submit();

  const result = game.getState().lastResult;

  assert.ok(result.earned > 0);
  assert.ok(result.earned < 100);
  assert.equal(result.perfect, false);
});

test('Perfect round earns 100 round points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.lastResult.earned, 100);
  assert.equal(state.completedRounds, 1);
});

test('Mistakes reduce score even after correction', () => {
  const { game, start, connectRequired } = setup();

  const state = start();
  const [a, b] = state.layout.devices;

  game.connect(a.ports[0].id, b.ports[0].id, 'fiber');

  for (const link of state.layout.links) {
    connectRequired(link);
  }

  game.submit();

  assert.equal(game.getState().lastResult.earned, 97);
});

test('Timeout ends active round', () => {
  const { game, start, advance } = setup();

  start();
  advance(45000);

  assert.equal(game.getState().phase, 'result');
  assert.equal(game.getState().lastResult.timedOut, true);
});

test('Late connection cannot bypass deadline', () => {
  const { game, start, jump } = setup();

  const state = start();
  const [a, b] = state.layout.devices;

  jump(45000);

  assert.equal(
    game.connect(
      a.ports[0].id,
      b.ports[0].id,
      'ethernet'
    ).reason,
    'timeout'
  );
});

test('Late submission cannot earn completion bonus', () => {
  const { game, start, jump, connectRequired } = setup();

  const state = start();

  for (const link of state.layout.links) {
    connectRequired(link);
  }

  jump(45000);

  assert.equal(game.submit(), false);
  assert.equal(game.getState().lastResult.earned, 85);
});

test('Third round requires two fiber connections', () => {
  const { perfectRound, start } = setup();

  perfectRound();
  perfectRound();

  const state = start();

  assert.equal(
    state.layout.links.filter(
      link => link.medium === 'fiber'
    ).length,
    2
  );
});

test('Three perfect rounds earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.totalCorrect, 15);
  assert.equal(state.completedRounds, 3);
});

test('Finished game rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.submit(), false);
  assert.equal(game.disconnect('invalid'), false);
  assert.equal(game.tick(), false);

  assert.deepEqual(game.getState(), before);
});

test('Returned state cannot mutate internal topology', () => {
  const { game, start } = setup();

  const state = start();

  state.layout.devices[0].ports[0].id = 'fake';
  state.layout.links.length = 0;

  assert.notEqual(
    game.getState().layout.devices[0].ports[0].id,
    'fake'
  );

  assert.equal(game.getState().required, 3);
});

test('Perfect gameplay integrates with economy', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 3; i++) {
    perfectRound();
  }

  const cabling = getMinigamesByMap('server-room')
    .find(item => /cabl/i.test(item.id));

  assert.ok(cabling);

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: cabling.id,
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
  assert.ok(result.reward > 0);
  assert.equal(career.money, 10000 + result.reward);

  assert.equal(
    economyStore.getSummary().totalIncome,
    result.reward
  );
});

test('1000 randomized layouts remain solvable', () => {
  for (let i = 0; i < 1000; i++) {
    const { game, perfectRound } = setup(Math.random);

    for (let round = 0; round < 3; round++) {
      perfectRound();
    }

    assert.equal(game.getState().score, 100);
    assert.equal(game.getState().totalCorrect, 15);
  }
});

test('500 randomized games preserve score bounds', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < 3; round++) {
      start();

      for (let action = 0; action < 20; action++) {
        const state = game.getState();

        if (state.phase !== 'wiring') break;

        const ports = state.layout.devices.flatMap(
          device => device.ports
        );

        const a = ports[Math.floor(Math.random() * ports.length)];
        const b = ports[Math.floor(Math.random() * ports.length)];

        if (Math.random() < 0.2) {
          game.disconnect(a.id);
        } else {
          game.connect(
            a.id,
            b.id,
            Math.random() < 0.8 ? 'ethernet' : 'fiber'
          );
        }

        advance(Math.floor(Math.random() * 5000));
      }

      if (game.getState().phase === 'wiring') {
        game.submit();
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);
    assert.ok(state.totalCorrect <= 15);
  }
});

test('Controller registered with actual cabling ID', () => {
  const game = getMinigamesByMap('server-room')
    .find(item => /cabl/i.test(item.id));

  assert.ok(game);

  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      `registerMinigameController('${game.id}', createCablingController)`
    )
  );
});

test('Controller prevents duplicate submissions', () => {
  const source = createCablingController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer', () => {
  assert.ok(
    createCablingController.toString()
      .includes('clearInterval(timer)')
  );
});

test('Safe DOM and SVG rendering', () => {
  const source = createCablingController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(source.includes('createElementNS'));
  assert.ok(!source.includes('innerHTML'));
});

test('Responsive cabling interface exists', () => {
  const html = readOfficeHTMLForTest();

  for (const selector of [
    '.cabling-topology',
    '.cabling-device',
    '.cabling-port',
    '.cabling-tools',
    '.cabling-feedback'
  ]) {
    assert.ok(html.includes(selector));
  }
});