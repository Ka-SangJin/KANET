import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LOUNGE_ACTIONS,
  createLoungeStore,
  getGameMinute,
  useLounge
} from '../src/lounge-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

function setup(money = 30000) {
  const career = { money };
  const conditionStore = createConditionStore();
  const loungeStore = createLoungeStore();

  conditionStore.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  let saves = 0;

  function use(overrides = {}) {
    return useLounge({
      id: 'sofa',
      career,
      conditionStore,
      loungeStore,
      mapId: 'lounge',
      day: 1,
      hour: 12,
      minute: 0,
      save() {
        saves++;
        return true;
      },
      ...overrides
    });
  }

  return {
    career,
    conditionStore,
    loungeStore,
    use,
    getSaves: () => saves
  };
}

test('Three lounge activities', () => {
  assert.equal(LOUNGE_ACTIONS.length, 3);
});

for (const action of LOUNGE_ACTIONS) {
  test(`Recovery: ${action.id}`, () => {
    const game = setup();

    const result = game.use({ id: action.id });

    assert.equal(result.success, true);
    assert.equal(result.energyRecovered, action.energy);
    assert.equal(result.fatigueReduced, -action.fatigue);

    assert.equal(
      game.career.money,
      30000 - action.price
    );

    assert.equal(game.getSaves(), 1);
  });
}

test('Free rest without money', () => {
  const game = setup(0);

  assert.equal(game.use().success, true);
  assert.equal(game.career.money, 0);
});

test('Insufficient money', () => {
  const game = setup(1000);

  assert.equal(
    game.use({ id: 'americano' }).reason,
    'insufficient-money'
  );

  assert.equal(game.career.money, 1000);
  assert.equal(game.getSaves(), 0);
});

test('Wrong location rejected', () => {
  const game = setup();

  assert.equal(
    game.use({ mapId: 'office' }).reason,
    'wrong-location'
  );
});

test('Unknown action rejected', () => {
  const game = setup();

  assert.equal(
    game.use({ id: 'unknown' }).reason,
    'unknown-action'
  );
});

test('Rest cooldown enforced', () => {
  const game = setup();

  assert.equal(game.use().success, true);

  const result = game.use({ minute: 30 });

  assert.equal(result.reason, 'cooldown');
  assert.equal(result.remaining, 30);
});

test('Rest available after one hour', () => {
  const game = setup();

  game.use();

  assert.equal(
    game.use({ hour: 13 }).success,
    true
  );
});

test('Coffee cooldown shared between drinks', () => {
  const game = setup();

  game.use({ id: 'americano' });

  const result = game.use({
    id: 'latte',
    minute: 10
  });

  assert.equal(result.reason, 'cooldown');
  assert.equal(result.remaining, 20);
});

test('Coffee available after thirty minutes', () => {
  const game = setup();

  game.use({ id: 'americano' });

  assert.equal(
    game.use({
      id: 'latte',
      minute: 30
    }).success,
    true
  );
});

test('Coffee and rest have separate cooldowns', () => {
  const game = setup();

  assert.equal(game.use().success, true);

  assert.equal(
    game.use({ id: 'americano' }).success,
    true
  );
});

test('Cooldown crosses midnight', () => {
  const game = setup();

  game.use({
    hour: 23,
    minute: 45
  });

  const result = game.use({
    day: 2,
    hour: 0,
    minute: 15
  });

  assert.equal(result.reason, 'cooldown');
  assert.equal(result.remaining, 30);
});

test('Cooldown persists after reload', () => {
  const game = setup();

  game.use();

  const restored = createLoungeStore();

  restored.restore(
    JSON.parse(JSON.stringify(
      game.loungeStore.serialize()
    ))
  );

  assert.equal(
    restored.getRemaining(
      'sofa',
      getGameMinute(1, 12, 30)
    ),
    30
  );
});

test('Reset clears cooldowns', () => {
  const game = setup();

  game.use();
  game.loungeStore.reset();

  assert.equal(
    game.loungeStore.getRemaining('sofa', 720),
    0
  );
});

test('Legacy save supported', () => {
  const store = createLoungeStore();

  assert.equal(store.restore(null), false);
  assert.equal(store.getRemaining('sofa', 720), 0);
});

test('Invalid saved records ignored', () => {
  const store = createLoungeStore();

  store.restore({
    version: 1,
    records: {
      rest: -1,
      coffee: 'invalid',
      unknown: 999
    }
  });

  assert.deepEqual(store.serialize().records, {});
});

test('Failed save restores all state', () => {
  const game = setup();

  const before = game.conditionStore.serialize();
  const lounge = game.loungeStore.serialize();

  const result = game.use({
    id: 'latte',
    save: () => false
  });

  assert.equal(result.reason, 'save-failed');
  assert.equal(game.career.money, 30000);

  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );

  assert.deepEqual(
    game.loungeStore.serialize(),
    lounge
  );
});

test('Rollback can be saved successfully', () => {
  const game = setup();
  let attempts = 0;

  const result = game.use({
    save: () => ++attempts === 2
  });

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, true);
  assert.equal(attempts, 2);
});

test('Fully restored player cannot waste money', () => {
  const game = setup();

  game.conditionStore.apply('sleep');

  assert.equal(
    game.use({ id: 'latte' }).reason,
    'fully-restored'
  );

  assert.equal(game.career.money, 30000);
});

test('Recovery stays within limits', () => {
  const game = setup();

  game.conditionStore.restore({
    version: 1,
    energy: 98,
    fatigue: 2
  });

  const result = game.use();

  assert.equal(result.condition.energy, 100);
  assert.equal(result.condition.fatigue, 0);
  assert.equal(result.energyRecovered, 2);
  assert.equal(result.fatigueReduced, 2);
});

test('Invalid game time rejected', () => {
  for (const args of [
    [0, 12, 0],
    [1, 24, 0],
    [1, 12, 60],
    [1, -1, 0],
    [NaN, 12, 0]
  ]) {
    assert.equal(getGameMinute(...args), null);
  }
});

test('Absolute game time calculation', () => {
  assert.equal(getGameMinute(1, 0, 0), 0);
  assert.equal(getGameMinute(2, 0, 0), 1440);
  assert.equal(getGameMinute(2, 12, 30), 2190);
});

test('Invalid money rejected', () => {
  const game = setup(-1);

  assert.equal(
    game.use().reason,
    'invalid-state'
  );
});

test('Menu definitions immutable', () => {
  assert.ok(Object.isFrozen(LOUNGE_ACTIONS));

  for (const action of LOUNGE_ACTIONS) {
    assert.ok(Object.isFrozen(action));
  }
});