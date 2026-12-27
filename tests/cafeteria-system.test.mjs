import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAFETERIA_MENU,
  getFood,
  isCafeteriaOpen,
  evaluateFoodPurchase
} from '../src/cafeteria-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const defaults = {
  id: 'lunch',
  money: 30000,
  energy: 50,
  fatigue: 40,
  mapId: 'cafeteria',
  hour: 12,
  minute: 0
};

const purchase = overrides =>
  evaluateFoodPurchase({
    ...defaults,
    ...overrides
  });

test('Five cafeteria menu items', () => {
  assert.equal(CAFETERIA_MENU.length, 5);
});

test('Unique menu identifiers', () => {
  assert.equal(
    new Set(CAFETERIA_MENU.map(food => food.id)).size,
    CAFETERIA_MENU.length
  );
});

for (const food of CAFETERIA_MENU) {
  test(`Purchase ${food.id}`, () => {
    const result = purchase({ id: food.id });

    assert.equal(result.success, true);
    assert.equal(
      result.remainingMoney,
      defaults.money - food.price
    );
  });

  test(`Recovery ${food.id}`, () => {
    const store = createConditionStore();

    store.restore({
      version: 1,
      energy: 30,
      fatigue: 60
    });

    store.apply(food.action, food.amount);

    assert.ok(store.getState().energy > 30);
    assert.ok(store.getState().fatigue < 60);
  });

  test(`Exact balance ${food.id}`, () => {
    const result = purchase({
      id: food.id,
      money: food.price
    });

    assert.equal(result.success, true);
    assert.equal(result.remainingMoney, 0);
  });
}

for (const [hour, minute, expected] of [
  [8, 59, false],
  [9, 0, true],
  [12, 30, true],
  [17, 59, true],
  [18, 0, false],
  [23, 59, false],
  [24, 0, false],
  [12, 60, false],
  [-1, 0, false]
]) {
  test(`Opening hours ${hour}:${minute}`, () => {
    assert.equal(
      isCafeteriaOpen(hour, minute),
      expected
    );
  });
}

test('Insufficient balance rejected', () => {
  assert.equal(
    purchase({ money: 100 }).reason,
    'insufficient-money'
  );
});

test('Purchase outside cafeteria rejected', () => {
  assert.equal(
    purchase({ mapId: 'office' }).reason,
    'wrong-location'
  );
});

test('Purchase after closing rejected', () => {
  assert.equal(
    purchase({ hour: 20 }).reason,
    'closed'
  );
});

test('Unknown food rejected', () => {
  assert.equal(
    purchase({ id: 'unknown' }).reason,
    'unknown-food'
  );
});

test('Fully restored player cannot waste money', () => {
  assert.equal(
    purchase({
      energy: 100,
      fatigue: 0
    }).reason,
    'fully-restored'
  );
});

test('Full energy with fatigue allows food', () => {
  assert.equal(
    purchase({
      energy: 100,
      fatigue: 50
    }).success,
    true
  );
});

test('Exhausted player can purchase food', () => {
  assert.equal(
    purchase({
      energy: 0,
      fatigue: 100
    }).success,
    true
  );
});

test('Invalid balance rejected', () => {
  for (const money of [-1, NaN, Infinity, '6000']) {
    assert.equal(
      purchase({ money }).reason,
      'invalid-state'
    );
  }
});

test('Invalid condition rejected', () => {
  for (const energy of [-1, 101, NaN, Infinity]) {
    assert.equal(
      purchase({ energy }).reason,
      'invalid-state'
    );
  }
});

test('Menu cannot be modified', () => {
  assert.ok(Object.isFrozen(CAFETERIA_MENU));
  assert.ok(Object.isFrozen(getFood('lunch')));
});

test('Returned food isolated', () => {
  const result = purchase();

  result.food.price = 0;

  assert.equal(getFood('lunch').price, 6000);
});

test('Price cannot be overridden', () => {
  const result = purchase({ price: 0 });

  assert.equal(result.remainingMoney, 24000);
});

test('Purchase evaluation has no side effects', () => {
  const state = { ...defaults };

  evaluateFoodPurchase(state);

  assert.deepEqual(state, defaults);
});

test('Premium meal recovery', () => {
  const store = createConditionStore();

  store.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  const result = purchase({ id: 'premium' });

  store.apply(
    result.food.action,
    result.food.amount
  );

  assert.equal(store.getState().energy, 82.5);
  assert.equal(store.getState().fatigue, 45);
  assert.equal(result.remainingMoney, 21000);
});