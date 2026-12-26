import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMapManager
} from '../src/map-manager.mjs';

import {
  getDoors,
  getDoorDistance,
  isValidDoor,
  isNearDoor,
  findNearestDoor,
  canInteractWithDoor,
  getDoorLabel,
  requestDoorTravel
} from '../src/door-system.mjs';

const door = getDoors('office')[0];

const player = {
  x: 304,
  y: 48,
  width: 32,
  height: 48
};

function world() {
  return createMapManager({
    availableMaps: ['office', 'hallway']
  });
}

function request(overrides = {}) {
  return requestDoorTravel({
    player,
    door,
    mapManager: world(),
    ...overrides
  });
}

test('Door 01 - office door registered', () => {
  assert.equal(getDoors('office').length, 1);
});

test('Door 02 - hallway destination', () => {
  assert.equal(door.destination, 'hallway');
});

test('Door 03 - valid door', () => {
  assert.equal(isValidDoor(door), true);
});

test('Door 04 - unknown map', () => {
  assert.deepEqual(getDoors('unknown'), []);
});

test('Door 05 - near door detected', () => {
  assert.equal(isNearDoor(player, door), true);
});

test('Door 06 - distant player rejected', () => {
  assert.equal(
    isNearDoor({ x: 100, y: 200 }, door),
    false
  );
});

test('Door 07 - exact feet distance', () => {
  assert.equal(getDoorDistance(player, door), 8);
});

test('Door 08 - nearest door selection', () => {
  assert.equal(
    findNearestDoor(player, 'office').id,
    door.id
  );
});

test('Door 09 - destination label', () => {
  assert.equal(getDoorLabel(door), '중앙 복도');
});

test('Door 10 - unavailable destination', () => {
  const result = request({
    mapManager: createMapManager()
  });

  assert.equal(result.success, false);
  assert.equal(result.reason, 'unavailable');
});

test('Door 11 - available destination', () => {
  const result = request();

  assert.equal(result.success, true);
  assert.equal(result.destination, 'hallway');
});

test('Door 12 - too far', () => {
  const result = request({
    player: { x: 10, y: 200 }
  });

  assert.equal(result.reason, 'too-far');
});

test('Door 13 - invalid door', () => {
  assert.equal(
    request({ door: null }).reason,
    'invalid-door'
  );
});

test('Door 14 - wrong map', () => {
  const manager = world();

  manager.travel('hallway');

  assert.equal(
    request({ mapManager: manager }).reason,
    'wrong-map'
  );
});

test('Door 15 - invalid player', () => {
  assert.equal(getDoorDistance(null, door), Infinity);
});

test('Door 16 - invalid coordinates', () => {
  assert.equal(
    isNearDoor({ x: NaN, y: 40 }, door),
    false
  );
});

test('Door 17 - reject invalid connection', () => {
  assert.equal(
    isValidDoor({
      ...door,
      destination: 'outside'
    }),
    false
  );
});

test('Door 18 - interaction range boundary', () => {
  assert.equal(
    isNearDoor({ x: 346, y: 40 }, door),
    true
  );

  assert.equal(
    isNearDoor({ x: 347, y: 40 }, door),
    false
  );
});

test('Door 19 - interaction normally allowed', () => {
  assert.equal(canInteractWithDoor(), true);
});

for (const flag of [
  'isTalking',
  'isQuestOpen',
  'isComputerOpen',
  'isRewardOpen',
  'isPromotionOpen',
  'isTransitioning',
  'isTitleOpen'
]) {
  test(`Door - block interaction during ${flag}`, () => {
    assert.equal(
      canInteractWithDoor({ [flag]: true }),
      false
    );

    assert.equal(
      request({
        state: { [flag]: true }
      }).reason,
      'busy'
    );
  });
}

test('Door 27 - transition in progress', () => {
  const manager = world();

  manager.beginTransition('hallway');

  assert.equal(
    request({ mapManager: manager }).reason,
    'busy'
  );
});

test('Door 28 - request does not change map', () => {
  const manager = world();

  request({ mapManager: manager });

  assert.equal(manager.getCurrentMapId(), 'office');
  assert.equal(manager.isTransitioning(), false);
});

test('Door 29 - select closest of multiple doors', () => {
  const second = {
    ...door,
    id: 'second',
    interactionY: 92
  };

  const result = findNearestDoor(
    player,
    'office',
    [door, second]
  );

  assert.equal(result.id, 'second');
});

test('Door 30 - immutable door definition', () => {
  assert.equal(Object.isFrozen(door), true);
});