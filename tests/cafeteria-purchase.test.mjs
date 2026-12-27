import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  purchaseFood,
  CAFETERIA_MENU
} from '../src/cafeteria-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

function setup(money = 30000) {
  const career = { money };
  const conditionStore = createConditionStore();

  conditionStore.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  let saves = 0;

  function buy(overrides = {}) {
    return purchaseFood({
      id: 'lunch',
      career,
      conditionStore,
      mapId: 'cafeteria',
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
    buy,
    getSaves: () => saves
  };
}

for (const food of CAFETERIA_MENU) {
  test(`Complete purchase: ${food.id}`, () => {
    const game = setup();
    const result = game.buy({ id: food.id });

    assert.equal(result.success, true);
    assert.equal(
      game.career.money,
      30000 - food.price
    );

    assert.ok(result.energyRecovered > 0);
    assert.ok(result.fatigueReduced > 0);
    assert.equal(game.getSaves(), 1);
  });
}

test('Lunch recovery and payment', () => {
  const game = setup();
  const result = game.buy();

  assert.equal(result.success, true);
  assert.equal(game.career.money, 24000);
  assert.equal(result.condition.energy, 65);
  assert.equal(result.condition.fatigue, 50);
});

test('Insufficient funds do not change state', () => {
  const game = setup(1000);
  const before = game.conditionStore.serialize();

  assert.equal(game.buy().success, false);
  assert.equal(game.career.money, 1000);
  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );

  assert.equal(game.getSaves(), 0);
});

test('Wrong location rejected', () => {
  const game = setup();

  assert.equal(
    game.buy({ mapId: 'office' }).reason,
    'wrong-location'
  );

  assert.equal(game.career.money, 30000);
  assert.equal(game.getSaves(), 0);
});

test('Closed cafeteria rejected', () => {
  const game = setup();

  assert.equal(
    game.buy({ hour: 20 }).reason,
    'closed'
  );

  assert.equal(game.career.money, 30000);
});

test('Failed save rolls back money and condition', () => {
  const game = setup();
  const before = game.conditionStore.serialize();

  const result = game.buy({
    save: () => false
  });

  assert.equal(result.success, false);
  assert.equal(result.reason, 'save-failed');
  assert.equal(result.rollbackSaved, false);
  assert.equal(game.career.money, 30000);

  assert.deepEqual(
    game.conditionStore.serialize(),
    before
  );
});

test('Thrown save error rolls back state', () => {
  const game = setup();

  const result = game.buy({
    save() {
      throw new Error('Storage unavailable');
    }
  });

  assert.equal(result.success, false);
  assert.equal(game.career.money, 30000);
  assert.equal(
    game.conditionStore.getState().energy,
    30
  );
});

test('Partial save followed by successful rollback', () => {
  const game = setup();
  let saved;
  let attempts = 0;

  const result = game.buy({
    save() {
      saved = {
        money: game.career.money,
        condition: game.conditionStore.serialize()
      };

      return ++attempts > 1;
    }
  });

  assert.equal(result.success, false);
  assert.equal(result.rollbackSaved, true);
  assert.equal(saved.money, 30000);
  assert.equal(saved.condition.energy, 30);
});

test('Exact balance purchase', () => {
  const game = setup(6000);

  assert.equal(game.buy().success, true);
  assert.equal(game.career.money, 0);
});

test('Repeated purchase cannot overspend', () => {
  const game = setup(6000);

  assert.equal(game.buy().success, true);
  assert.equal(game.buy().success, false);
  assert.equal(game.career.money, 0);
});

test('Fully recovered purchase rejected', () => {
  const game = setup();

  game.conditionStore.apply('sleep');

  assert.equal(
    game.buy().reason,
    'fully-restored'
  );

  assert.equal(game.career.money, 30000);
});

test('Office purchase handler connected', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(source.includes(
    'function buyCafeteriaFood(id)'
  ));

  assert.ok(source.includes(
    'const result = purchaseFood({'
  ));

  assert.ok(source.includes('save: saveOffice'));
  assert.ok(source.includes('drawHUD();'));
  assert.ok(source.includes('updateConditionHUD();'));
});