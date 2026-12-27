import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RESTROOM_ACTIONS,
  getRestroomAction,
  createRestroomStore,
  evaluateRestroomActivity,
  useRestroom
} from '../src/restroom-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

function setup() {
  const conditionStore = createConditionStore();
  const restroomStore = createRestroomStore();

  conditionStore.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  let saves = 0;

  function options(overrides = {}) {
    return {
      id: 'wash-face',
      conditionStore,
      restroomStore,
      mapId: 'restroom',
      day: 1,
      hour: 12,
      minute: 0,
      save() {
        saves++;
        return true;
      },
      ...overrides
    };
  }

  return {
    conditionStore,
    restroomStore,
    options,
    use: overrides => useRestroom(options(overrides)),
    getSaves: () => saves
  };
}

test('Three restroom actions', () => {
  assert.equal(RESTROOM_ACTIONS.length, 3);
});

for (const action of RESTROOM_ACTIONS) {
  test(`Recovery: ${action.id}`, () => {
    const game = setup();

    const result = game.use({
      id: action.id
    });

    assert.equal(result.success, true);
    assert.equal(result.energyRecovered, action.energy);
    assert.equal(result.fatigueReduced, -action.fatigue);
    assert.equal(game.getSaves(), 1);
  });

  test(`Cooldown: ${action.id}`, () => {
    const game = setup();

    game.use({ id: action.id });

    const result = game.use({
      id: action.id,
      minute: 1
    });

    assert.equal(result.reason, 'cooldown');
    assert.equal(result.remaining, action.cooldown - 1);
  });

  test(`Available after cooldown: ${action.id}`, () => {
    const game = setup();

    game.use({ id: action.id });

    const result = game.use({
      id: action.id,
      hour: 12 + Math.floor(action.cooldown / 60),
      minute: action.cooldown % 60
    });

    assert.equal(result.success, true);
  });
}

test('Unknown action rejected', () => {
  const game = setup();

  assert.equal(
    game.use({ id: 'invalid' }).reason,
    'unknown-action'
  );

  assert.equal(getRestroomAction('invalid'), null);
});

test('Wrong location rejected', () => {
  const game = setup();

  assert.equal(
    game.use({ mapId: 'office' }).reason,
    'wrong-location'
  );

  assert.equal(game.getSaves(), 0);
});

test('Invalid game time rejected', () => {
  const game = setup();

  assert.equal(
    game.use({ hour: 25 }).reason,
    'invalid-time'
  );
});

test('Independent cooldowns', () => {
  const game = setup();

  for (const action of RESTROOM_ACTIONS) {
    assert.equal(
      game.use({ id: action.id }).success,
      true
    );
  }
});

test('Preview does not change state', () => {
  const game = setup();

  const before = game.conditionStore.serialize();
  const records = game.restroomStore.serialize();

  const result = evaluateRestroomActivity(
    game.options()
  );

  assert.equal(result.success, true);
  assert.equal(result.energy, 35);
  assert.equal(result.fatigue, 52);

  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );

  assert.deepEqual(
    game.restroomStore.serialize(),
    records
  );

  assert.equal(game.getSaves(), 0);
});

test('Fully restored player rejected', () => {
  const game = setup();

  game.conditionStore.apply('sleep');

  assert.equal(
    game.use().reason,
    'fully-restored'
  );
});

test('No unnecessary recovery action', () => {
  const game = setup();

  game.conditionStore.restore({
    version: 1,
    energy: 50,
    fatigue: 0
  });

  assert.equal(
    game.use({ id: 'wash-hands' }).reason,
    'fully-restored'
  );
});

test('Recovery clamped to limits', () => {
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

test('Cooldown crosses midnight', () => {
  const game = setup();

  game.use({
    id: 'toilet',
    hour: 23,
    minute: 30
  });

  const result = game.use({
    id: 'toilet',
    day: 2,
    hour: 0,
    minute: 30
  });

  assert.equal(result.reason, 'cooldown');
  assert.equal(result.remaining, 60);
});

test('Cooldown survives serialization', () => {
  const game = setup();

  game.use();

  const restored = createRestroomStore();

  assert.equal(
    restored.restore(
      JSON.parse(JSON.stringify(
        game.restroomStore.serialize()
      ))
    ),
    true
  );

  assert.equal(
    restored.getRemaining('wash-face', 750),
    30
  );
});

test('Legacy save supported', () => {
  const store = createRestroomStore();

  assert.equal(store.restore(null), false);
  assert.equal(store.getRemaining('toilet', 720), 0);
});

test('Invalid saved records ignored', () => {
  const store = createRestroomStore();

  store.restore({
    version: 1,
    records: {
      'wash-hands': -1,
      'wash-face': 'invalid',
      unknown: 720
    }
  });

  assert.deepEqual(store.serialize().records, {});
});

test('Reset removes cooldowns', () => {
  const game = setup();

  game.use();
  game.restroomStore.reset();

  assert.deepEqual(
    game.restroomStore.serialize().records,
    {}
  );
});

test('Failed save rolls back condition and cooldown', () => {
  const game = setup();

  const before = game.conditionStore.serialize();
  const records = game.restroomStore.serialize();

  const result = game.use({
    save: () => false
  });

  assert.equal(result.reason, 'save-failed');
  assert.equal(result.rollbackSaved, false);

  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );

  assert.deepEqual(
    game.restroomStore.serialize(),
    records
  );
});

test('Rollback can be saved', () => {
  const game = setup();
  let attempts = 0;

  const result = game.use({
    save: () => ++attempts === 2
  });

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, true);
  assert.equal(attempts, 2);
});

test('Clock rollback cannot bypass cooldown', () => {
  const game = setup();

  game.use();

  assert.equal(
    game.use({ hour: 11 }).reason,
    'cooldown'
  );
});

test('Immutable action definitions', () => {
  assert.ok(Object.isFrozen(RESTROOM_ACTIONS));

  for (const action of RESTROOM_ACTIONS) {
    assert.ok(Object.isFrozen(action));
  }
});