import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isMobilePhone,
  getJoystickDirection,
  clampJoystick
} from '../src/mobile-controls.mjs';

const devices = [
  ['Windows PC', 'Windows NT 10.0', 0, false],
  ['Touch Laptop', 'Windows NT 10.0', 10, false],
  ['MacBook', 'Macintosh', 0, false],
  ['iPhone', 'iPhone Mobile', 5, true],
  ['Android', 'Android 15 Mobile', 5, true],
  ['Galaxy', 'Android 14 SM-S928N Mobile', 10, true],
  ['iPad', 'iPad Mobile', 5, false],
  ['Android Tablet', 'Android 14 Tablet', 10, false],
  ['Chromebook', 'CrOS', 5, false],
  ['No touch', 'Android Mobile', 0, false]
];

for (const [name, ua, touch, expected] of devices) {
  test('Mobile detection ' + name, () => {
    assert.equal(
      isMobilePhone({
        userAgent: ua,
        maxTouchPoints: touch
      }),
      expected
    );
  });
}

const directions = [
  [0, 0, []],
  [0, -50, ['KeyW']],
  [0, 50, ['KeyS']],
  [-50, 0, ['KeyA']],
  [50, 0, ['KeyD']],
  [50, -50, ['KeyW', 'KeyD']],
  [-50, -50, ['KeyW', 'KeyA']],
  [50, 50, ['KeyS', 'KeyD']],
  [-50, 50, ['KeyS', 'KeyA']],
  [3, 4, []],
  [10, 0, []],
  [11, 0, ['KeyD']],
  [100, 1, ['KeyD']],
  [NaN, 30, []],
  [Infinity, 0, []]
];

for (const [x, y, expected] of directions) {
  test(`Joystick ${x}, ${y}`, () => {
    assert.deepEqual(
      getJoystickDirection(x, y),
      expected
    );
  });
}

test('Joystick radius limit', () => {
  assert.deepEqual(
    clampJoystick(100, 0, 40),
    { x: 40, y: 0 }
  );
});

test('Joystick negative radius limit', () => {
  assert.deepEqual(
    clampJoystick(-100, 0, 40),
    { x: -40, y: 0 }
  );
});

test('Joystick center', () => {
  assert.deepEqual(
    clampJoystick(0, 0, 40),
    { x: 0, y: 0 }
  );
});

test('Joystick inside radius', () => {
  assert.deepEqual(
    clampJoystick(10, 20, 40),
    { x: 10, y: 20 }
  );
});

test('Joystick diagonal radius', () => {
  const result = clampJoystick(100, 100, 40);

  assert.ok(
    Math.abs(Math.hypot(result.x, result.y) - 40)
    < 0.0001
  );
});