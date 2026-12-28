import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createMinigameStore,
  getMinigame,
  getMinigamesByMap,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

function setup(money = 10000) {
  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();

  const career = { money };

  let saveCount = 0;
  let saved = null;

  function save() {
    saveCount++;

    saved = {
      money: career.money,
      minigames: minigameStore.serialize(),
      economy: economyStore.serialize()
    };

    return true;
  }

  function start(
    id = 'lounge-memory',
    day = 1
  ) {
    const game = getMinigame(id);

    const result = minigameStore.start({
      id,
      mapId: game.mapId,
      day
    });

    assert.equal(result.success, true);

    return result.session;
  }

  function settle(session, score = 100, extra = {}) {
    return settleMinigameResult({
      minigameStore,
      economyStore,
      career,
      token: session.token,
      score,
      mapId: session.mapId,
      day: session.day,
      save,
      ...extra
    });
  }

  return {
    minigameStore,
    economyStore,
    career,
    start,
    settle,
    save,
    getSaveCount: () => saveCount,
    getSaved: () => saved
  };
}

test('Successful game credits actual money', () => {
  const game = setup();

  const result = game.settle(game.start());

  assert.equal(result.success, true);
  assert.equal(result.reward, 2000);
  assert.equal(game.career.money, 12000);
  assert.equal(result.balance, 12000);
  assert.equal(result.saved, true);
});

test('Reward appears in economy income', () => {
  const game = setup();

  game.settle(game.start());

  const summary = game.economyStore.getSummary();

  assert.equal(summary.totalIncome, 2000);
  assert.equal(summary.totalExpense, 0);
  assert.equal(summary.netIncome, 2000);
});

test('Reward transaction metadata', () => {
  const game = setup();

  game.settle(game.start());

  const history = game.economyStore.getHistory();

  assert.equal(history.length, 1);
  assert.equal(history[0].type, 'income');
  assert.equal(history[0].category, 'minigame');
  assert.equal(history[0].amount, 2000);
  assert.equal(history[0].balance, 12000);
  assert.equal(history[0].day, 1);

  assert.equal(
    history[0].description,
    getMinigame('lounge-memory').name
  );
});

test('Successful settlement saved once', () => {
  const game = setup();

  game.settle(game.start());

  assert.equal(game.getSaveCount(), 1);
});

test('Saved balance and records are synchronized', () => {
  const game = setup();

  game.settle(game.start());

  const saved = game.getSaved();

  assert.equal(saved.money, 12000);

  assert.equal(
    saved.minigames.records['lounge-memory'].totalReward,
    2000
  );

  assert.deepEqual(
    saved.economy,
    game.economyStore.serialize()
  );
});

test('Partial score earns scaled reward', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    80
  );

  assert.equal(result.reward, 1600);
  assert.equal(game.career.money, 11600);
});

test('Failed game records attempt without income', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    20
  );

  assert.equal(result.success, true);
  assert.equal(result.passed, false);
  assert.equal(result.reward, 0);
  assert.equal(game.career.money, 10000);
  assert.equal(game.economyStore.getHistory().length, 0);

  assert.equal(
    game.minigameStore.getSummary().attempts,
    1
  );

  assert.equal(game.getSaveCount(), 1);
});

test('Daily reward cap prevents additional income', () => {
  const game = setup();

  for (let i = 0; i < 5; i++) {
    game.settle(game.start());
  }

  assert.equal(game.career.money, 16000);
  assert.equal(game.economyStore.getHistory().length, 3);

  assert.equal(
    game.minigameStore.getSummary().attempts,
    5
  );
});

test('Next day allows new rewards', () => {
  const game = setup();

  for (let i = 0; i < 3; i++) {
    game.settle(game.start());
  }

  const result = game.settle(
    game.start('lounge-memory', 2)
  );

  assert.equal(result.reward, 2000);
  assert.equal(game.career.money, 18000);
});

test('Duplicate settlement rejected', () => {
  const game = setup();
  const session = game.start();

  assert.equal(
    game.settle(session).success,
    true
  );

  assert.equal(
    game.settle(session).reason,
    'invalid-session'
  );

  assert.equal(game.career.money, 12000);
  assert.equal(game.economyStore.getHistory().length, 1);
  assert.equal(game.getSaveCount(), 1);
});

test('Invalid score does not change money', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    101
  );

  assert.equal(result.reason, 'invalid-score');
  assert.equal(game.career.money, 10000);
  assert.equal(game.getSaveCount(), 0);
  assert.ok(game.minigameStore.getActiveSession());
});

test('Wrong map rejected', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    100,
    { mapId: 'office' }
  );

  assert.equal(result.reason, 'wrong-map');
  assert.equal(game.career.money, 10000);
});

test('Wrong day rejected', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    100,
    { day: 2 }
  );

  assert.equal(result.reason, 'invalid-day');
  assert.equal(game.career.money, 10000);
});

test('Invalid context rejected', () => {
  assert.equal(
    settleMinigameResult().reason,
    'invalid-context'
  );
});

test('Invalid balance rejected', () => {
  const game = setup(-100);

  assert.equal(
    game.settle(game.start()).reason,
    'invalid-context'
  );
});

test('Balance overflow rejected', () => {
  const game = setup(Number.MAX_SAFE_INTEGER);

  assert.equal(
    game.settle(game.start()).reason,
    'overflow'
  );

  assert.equal(game.getSaveCount(), 0);
  assert.ok(game.minigameStore.getActiveSession());
});

test('Save failure rolls back all state', () => {
  const game = setup();

  const beforeMinigames =
    game.minigameStore.serialize();

  const beforeEconomy =
    game.economyStore.serialize();

  let calls = 0;

  const result = game.settle(
    game.start(),
    100,
    {
      save() {
        calls++;
        return calls === 2;
      }
    }
  );

  assert.equal(result.success, false);
  assert.equal(result.reason, 'save-failed');
  assert.equal(result.rollbackSaved, true);
  assert.equal(result.sessionClosed, true);
  assert.equal(game.career.money, 10000);

  assert.deepEqual(
    game.minigameStore.serialize(),
    beforeMinigames
  );

  assert.deepEqual(
    game.economyStore.serialize(),
    beforeEconomy
  );

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );

  assert.equal(calls, 2);
});

test('Thrown save error rolls back all state', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    100,
    {
      save() {
        throw new Error('Storage unavailable');
      }
    }
  );

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, false);
  assert.equal(game.career.money, 10000);
  assert.equal(game.economyStore.getHistory().length, 0);
  assert.equal(game.minigameStore.getSummary().attempts, 0);
});

test('Economy recording failure rolls back', () => {
  const game = setup();

  const failingEconomyStore = {
    ...game.economyStore,
    record: () => false
  };

  const result = game.settle(
    game.start(),
    100,
    { economyStore: failingEconomyStore }
  );

  assert.equal(result.success, false);
  assert.equal(result.reason, 'economy-record-failed');
  assert.equal(result.rollbackSaved, true);
  assert.equal(game.career.money, 10000);
  assert.equal(game.minigameStore.getSummary().attempts, 0);
});

test('Failed settlement preserves previous records', () => {
  const game = setup();

  game.settle(game.start());

  const previousMinigames =
    game.minigameStore.serialize();

  const previousEconomy =
    game.economyStore.serialize();

  game.settle(
    game.start(),
    100,
    { save: () => false }
  );

  assert.equal(game.career.money, 12000);

  assert.deepEqual(
    game.minigameStore.serialize(),
    previousMinigames
  );

  assert.deepEqual(
    game.economyStore.serialize(),
    previousEconomy
  );
});

test('Failed settlement does not consume reward quota', () => {
  const game = setup();

  game.settle(
    game.start(),
    100,
    { save: () => false }
  );

  for (let i = 0; i < 3; i++) {
    assert.equal(
      game.settle(game.start()).reward,
      2000
    );
  }

  assert.equal(
    game.settle(game.start()).reward,
    0
  );
});

test('Failed zero-reward save rolls back attempt', () => {
  const game = setup();

  const result = game.settle(
    game.start(),
    10,
    { save: () => false }
  );

  assert.equal(result.success, false);
  assert.equal(game.minigameStore.getSummary().attempts, 0);
  assert.equal(game.career.money, 10000);
});

test('All nine games integrate with economy', () => {
  const game = setup();

  let expectedReward = 0;

  for (const map of [
    'cafeteria',
    'lounge',
    'restroom',
    'meeting-room',
    'server-room',
    'lobby',
    'hallway'
  ]) {
    for (const definition of getMinigamesByMap(map)) {
      const result = game.settle(
        game.start(definition.id)
      );

      assert.equal(result.success, true);

      expectedReward += definition.reward;
    }
  }

  assert.equal(
    game.career.money,
    10000 + expectedReward
  );

  assert.equal(
    game.economyStore.getSummary().totalIncome,
    expectedReward
  );

  assert.equal(game.economyStore.getHistory().length, 9);
});

test('Save restoration preserves daily reward limit', () => {
  const game = setup();

  for (let i = 0; i < 3; i++) {
    game.settle(game.start());
  }

  const saved = JSON.parse(
    JSON.stringify(game.getSaved())
  );

  const restored = setup(saved.money);

  restored.minigameStore.restore(saved.minigames);
  restored.economyStore.restore(saved.economy);

  const result = restored.settle(restored.start());

  assert.equal(result.reward, 0);
  assert.equal(restored.career.money, 16000);
});

function extract(name) {
  const pattern = new RegExp(
    `^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`,
    'm'
  );

  const result = source.match(pattern)?.[0];

  assert.ok(result, name);

  return result;
}

test('Office save contains minigame statistics', () => {
  assert.ok(
    extract('saveOffice').includes(
      'minigames: minigameStore.serialize()'
    )
  );
});

test('Office load restores minigame statistics', () => {
  assert.ok(
    extract('loadOffice').includes(
      'minigameStore.restore(saved.minigames ?? null)'
    )
  );
});

test('New game resets minigame records', () => {
  assert.ok(
    /economyStore\.reset\(\);\s*minigameStore\.reset\(\);/
      .test(source)
  );
});

test('Minigame store initialized once', () => {
  assert.equal(
    source.split(
      'const minigameStore = createMinigameStore();'
    ).length - 1,
    1
  );
});

function setupOffice() {
  const game = setup();

  let mapId = 'lounge';
  let allowed = true;
  let hudUpdates = 0;

  const player = {
    moving: true,
    walkFrame: 3
  };

  const keys = new Set(['KeyW']);

  const careerPanel = { hidden: true };
  const economyPanel = { hidden: true };

  const context = vm.createContext({
    selectedActivityGameId: null,
    minigamePanel: { hidden: true },
    minigameStore: game.minigameStore,
    economyStore: game.economyStore,
    career: game.career,

    officeMapManager: {
      getCurrentMap() {
        return { id: mapId };
      }
    },

    gameTime: { day: 1 },
    player,
    keys,
    careerPanel,
    economyPanel,
    console,

    getMinigamesByMap,
    settleMinigameResult,

    canOpenEconomy: () => allowed,
    saveOffice: game.save,

    drawHUD() {
      hudUpdates++;
    }
  });

  vm.runInContext(
    [
      'getCurrentMinigames',
      'startOfficeMinigame',
      'cancelOfficeMinigame',
      'finishOfficeMinigame'
    ].map(extract).join('\n'),
    context
  );

  return {
    ...game,
    context,
    player,
    keys,
    careerPanel,
    economyPanel,

    setMap: value => { mapId = value; },
    setAllowed: value => { allowed = value; },
    getHudUpdates: () => hudUpdates
  };
}

test('Office shows games for current room', () => {
  const game = setupOffice();

  assert.equal(
    game.context.getCurrentMinigames().length,
    2
  );

  game.setMap('office');

  assert.equal(
    game.context.getCurrentMinigames().length,
    0
  );
});

test('Starting minigame stops player movement', () => {
  const game = setupOffice();

  const result = game.context.startOfficeMinigame(
    'lounge-memory'
  );

  assert.equal(result.success, true);
  assert.equal(game.keys.size, 0);
  assert.equal(game.player.moving, false);
  assert.equal(game.player.walkFrame, 0);
});

test('Office blocks games from another room', () => {
  const game = setupOffice();

  assert.equal(
    game.context.startOfficeMinigame(
      'server-cabling'
    ).reason,
    'wrong-map'
  );
});

test('Office blocks games during other interactions', () => {
  const game = setupOffice();

  game.setAllowed(false);

  assert.equal(
    game.context.startOfficeMinigame(
      'lounge-memory'
    ).reason,
    'gameplay-blocked'
  );
});

test('Career modal blocks minigame start', () => {
  const game = setupOffice();

  game.careerPanel.hidden = false;

  assert.equal(
    game.context.startOfficeMinigame(
      'lounge-memory'
    ).reason,
    'gameplay-blocked'
  );
});

test('Economy modal blocks minigame start', () => {
  const game = setupOffice();

  game.economyPanel.hidden = false;

  assert.equal(
    game.context.startOfficeMinigame(
      'lounge-memory'
    ).reason,
    'gameplay-blocked'
  );
});

test('Office completion updates balance and HUD', () => {
  const game = setupOffice();

  const started = game.context.startOfficeMinigame(
    'lounge-memory'
  );

  const result = game.context.finishOfficeMinigame(
    started.session.token,
    100
  );

  assert.equal(result.success, true);
  assert.equal(game.career.money, 12000);
  assert.equal(game.getHudUpdates(), 1);
});

test('Office cancellation grants no reward', () => {
  const game = setupOffice();

  const started = game.context.startOfficeMinigame(
    'lounge-memory'
  );

  assert.equal(
    game.context.cancelOfficeMinigame(
      started.session.token
    ),
    true
  );

  assert.equal(game.career.money, 10000);
  assert.equal(game.minigameStore.getSummary().attempts, 0);
});

test('Office rejects completion after room change', () => {
  const game = setupOffice();

  const started = game.context.startOfficeMinigame(
    'lounge-memory'
  );

  game.setMap('office');

  const result = game.context.finishOfficeMinigame(
    started.session.token,
    100
  );

  assert.equal(result.reason, 'wrong-map');
  assert.equal(game.career.money, 10000);
});

test('Office rejects completion after day change', () => {
  const game = setupOffice();

  const started = game.context.startOfficeMinigame(
    'lounge-memory'
  );

  game.context.gameTime.day = 2;

  const result = game.context.finishOfficeMinigame(
    started.session.token,
    100
  );

  assert.equal(result.reason, 'invalid-day');
  assert.equal(game.career.money, 10000);
});