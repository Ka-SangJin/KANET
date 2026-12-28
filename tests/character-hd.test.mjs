import test from 'node:test';
import assert from 'node:assert/strict';

import {
  avatars,
  drawCharacter
} from '../src/character.mjs';

function capture(
  avatar = 0,
  direction = 'down',
  frame = 0,
  scale = 2
) {
  const calls = [];

  const ctx = {
    fillStyle: '',
    fillRect(x, y, w, h) {
      calls.push({
        x, y, w, h,
        color: this.fillStyle
      });
    }
  };

  drawCharacter(
    ctx, 0, 0,
    avatar, scale,
    direction, frame
  );

  return calls;
}

test('Existing avatar IDs preserved', () => {
  assert.equal(avatars.length, 8);
});

for (let avatar = 0; avatar < avatars.length; avatar++) {
  for (const direction of [
    'down', 'up', 'left', 'right'
  ]) {
    for (let frame = 0; frame < 4; frame++) {
      test(
        `Avatar ${avatar} ${direction} frame ${frame}`,
        () => {
          const calls = capture(
            avatar, direction, frame
          );

          const sprite = calls.slice(1);

          assert.ok(sprite.length > 40);

          for (const pixel of sprite) {
            assert.ok(
              /^#[0-9a-f]{6}$/i.test(pixel.color)
            );

            assert.ok(pixel.x >= 0);
            assert.ok(pixel.y >= -1);

            assert.ok(pixel.x + pixel.w <= 32);
            assert.ok(pixel.y + pixel.h <= 48);

            assert.equal(pixel.h, 1);
            assert.ok(pixel.w >= 1);
          }

          assert.ok(
            new Set(
              sprite.map(p => p.color)
            ).size > 5
          );
        }
      );
    }
  }
}

test('Avatar preview scaling preserved', () => {
  const calls = capture(0, 'down', 0, 4);

  for (const pixel of calls.slice(1)) {
    assert.ok(pixel.x + pixel.w <= 64);
    assert.ok(pixel.y + pixel.h <= 96);
    assert.equal(pixel.h, 2);
  }
});

test('Unknown avatar falls back safely', () => {
  assert.deepEqual(
    capture(999),
    capture(0)
  );
});

test('Unknown direction falls back safely', () => {
  assert.deepEqual(
    capture(0, 'unknown'),
    capture(0, 'down')
  );
});

test('Cached rendering is deterministic', () => {
  const expected = capture();

  for (let i = 0; i < 1000; i++) {
    assert.deepEqual(
      capture(),
      expected
    );
  }
});

test('Avatar colors remain distinct', () => {
  const results = avatars.map(
    (_, id) => JSON.stringify(capture(id))
  );

  assert.equal(
    new Set(results).size,
    avatars.length
  );
});

test('Walking animation remains distinct', () => {
  assert.notDeepEqual(
    capture(0, 'down', 0),
    capture(0, 'down', 1)
  );

  assert.notDeepEqual(
    capture(0, 'down', 1),
    capture(0, 'down', 3)
  );
});

test('All four directions remain distinct', () => {
  const results = [
    'down', 'up', 'left', 'right'
  ].map(direction =>
    JSON.stringify(capture(0, direction))
  );

  assert.equal(new Set(results).size, 4);
});