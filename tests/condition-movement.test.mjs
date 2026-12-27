import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const start = source.indexOf(
  'const previousX = player.x;'
);

const end = source.indexOf(
  'if (!isOutsideOfficeMap())',
  start
);

assert.ok(start >= 0 && end > start);

const movementCode = source.slice(start, end);

function simulate({
  energy = 100,
  fatigue = 0,
  blocked = false,
  frames = 20
} = {}) {
  const conditionStore = createConditionStore();

  conditionStore.restore({
    version: 1,
    energy,
    fatigue
  });

  const player = { x: 0, y: 0 };

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    player,
    conditionStore,
    dt: 0.05,
    updatePlayer(dt) {
      if (!blocked) {
        player.x += 100 * dt;
      }
    }
  });

  const script = new vm.Script(
    `{ ${movementCode} }`
  );

  for (let i = 0; i < frames; i++) {
    script.runInContext(context);
  }

  return {
    player,
    ...conditionStore.getState()
  };
}

test('Normal movement speed', () => {
  const result = simulate();

  assert.ok(
    Math.abs(result.player.x - 100) < 0.001
  );
});

test('Walking consumes energy', () => {
  const result = simulate();

  assert.ok(
    Math.abs(result.energy - 99.96) < 0.001
  );

  assert.ok(
    Math.abs(result.fatigue - 0.02) < 0.001
  );
});

test('Blocked movement consumes no energy', () => {
  const result = simulate({ blocked: true });

  assert.equal(result.energy, 100);
  assert.equal(result.fatigue, 0);
  assert.equal(result.player.x, 0);
});

test('Tired movement slowed', () => {
  const result = simulate({
    energy: 20,
    fatigue: 75
  });

  assert.ok(
    Math.abs(result.player.x - 85) < 0.001
  );
});

test('Exhausted movement remains possible', () => {
  const result = simulate({
    energy: 0,
    fatigue: 100
  });

  assert.ok(
    Math.abs(result.player.x - 65) < 0.001
  );

  assert.equal(result.energy, 0);
  assert.equal(result.fatigue, 100);
});

test('Long movement remains within limits', () => {
  const result = simulate({ frames: 12000 });

  assert.ok(result.energy >= 0);
  assert.ok(result.energy < 100);
  assert.ok(result.fatigue > 0);
  assert.ok(result.fatigue <= 100);
});

test('Movement integration follows pause guard', () => {
  const loop = source.indexOf(
    'function gameLoop(currentTime)'
  );

  const pause = source.indexOf(
    'if (!meetingPanel.hidden)',
    loop
  );

  assert.ok(loop >= 0);
  assert.ok(pause > loop && pause < start);
});