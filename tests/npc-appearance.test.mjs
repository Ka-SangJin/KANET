import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  avatars,
  drawCharacter,
  NPC_APPEARANCES
} from '../src/character.mjs';

function capture(id, direction = 'down', frame = 0, scale = 2) {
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
    ctx, 0, 0, 0,
    scale, direction, frame, id
  );

  return calls;
}

test('All ten NPC appearances registered', () => {
  assert.equal(
    Object.keys(NPC_APPEARANCES).length,
    10
  );
});

test('Eight player avatars supported', () => {
  assert.equal(avatars.length, 8);
});

for (const id of Object.keys(NPC_APPEARANCES)) {
  for (const direction of [
    'down', 'up', 'left', 'right'
  ]) {
    for (let frame = 0; frame < 4; frame++) {
      test(`${id}: ${direction} frame ${frame}`, () => {
        const calls = capture(id, direction, frame);

        assert.ok(calls.length > 40);

        for (const pixel of calls.slice(1)) {
          assert.ok(/^#[0-9a-f]{6}$/i.test(pixel.color));
          assert.ok(pixel.x >= 0);
          assert.ok(pixel.y >= -1);
          assert.ok(pixel.x + pixel.w <= 32);
          assert.ok(pixel.y + pixel.h <= 48);
        }

        assert.notDeepEqual(
          calls,
          capture(null, direction, frame)
        );
      });
    }
  }

  test(`${id}: portrait matches world sprite`, () => {
    const world = capture(id).slice(1);
    const portrait = capture(id, 'down', 0, 4).slice(1);

    assert.deepEqual(
      portrait,
      world.map(pixel => ({
        ...pixel,
        x: pixel.x * 2,
        y: pixel.y * 2,
        w: pixel.w * 2,
        h: pixel.h * 2
      }))
    );
  });

  test(`${id}: walking animation preserved`, () => {
    assert.notDeepEqual(
      capture(id, 'down', 1),
      capture(id, 'down', 3)
    );
  });
}

test('All NPC appearances visually distinct', () => {
  const results = Object.keys(NPC_APPEARANCES)
    .map(id => JSON.stringify(capture(id)));

  assert.equal(new Set(results).size, 10);
});

test('Unknown NPC preserves default appearance', () => {
  assert.deepEqual(
    capture('unknown'),
    capture(null)
  );

  assert.deepEqual(
    capture('constructor'),
    capture(null)
  );
});

test('NPC rendering does not mutate player appearance', () => {
  const before = capture(null);

  for (const id of Object.keys(NPC_APPEARANCES)) {
    capture(id);
  }

  assert.deepEqual(capture(null), before);
});

for (const file of ['npc.mjs', 'room-npcs.mjs']) {
  test(`${file}: NPC identity passed to renderer`, () => {
    const source = readFileSync(
      new URL(`../src/${file}`, import.meta.url),
      'utf8'
    );

    assert.ok(
      /npc\.walkFrame,\s*npc\.id\s*\)/.test(source)
    );
  });
}

test('Dialogue portrait uses NPC identity', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    /npc\.avatar,\s*4,\s*'down',\s*0,\s*npc\.id/.test(source)
  );
});