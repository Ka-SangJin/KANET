import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createLoungeStore,
  useLounge
} from '../src/lounge-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const checks = [
  [
    'Lounge store initialized',
    /const loungeStore = createLoungeStore\(\);/
  ],
  [
    'Lounge state saved',
    /lounge: loungeStore.serialize\(\)/
  ],
  [
    'Lounge state restored',
    /loungeStore.restore\(saved.lounge \?\? null\)/
  ],
  [
    'New game resets lounge',
    /conditionStore.reset\(\);\s*loungeStore.reset\(\);/
  ],
  [
    'Activity handler exists',
    /function useLoungeActivity\(id\)/
  ],
  [
    'Activity handler calls engine',
    /const result = useLounge\(\{/
  ],
  [
    'Game time connected',
    /day: gameTime.day,\s*hour: gameTime.hour,\s*minute: gameTime.minute/
  ],
  [
    'Activity saved',
    /minute: gameTime.minute,\s*save: saveOffice/
  ],
  [
    'HUD refreshed',
    /drawHUD\(\);\s*updateConditionHUD\(\);\s*return result;/
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(source), name);
  });
}

test('Money, condition and cooldown saved together', () => {
  const career = { money: 10000 };
  const conditionStore = createConditionStore();
  const loungeStore = createLoungeStore();

  conditionStore.restore({
    version: 1,
    energy: 30,
    fatigue: 60
  });

  let saved;

  const result = useLounge({
    id: 'latte',
    career,
    conditionStore,
    loungeStore,
    mapId: 'lounge',
    day: 1,
    hour: 12,
    minute: 0,
    save() {
      saved = JSON.parse(JSON.stringify({
        money: career.money,
        condition: conditionStore.serialize(),
        lounge: loungeStore.serialize()
      }));

      return true;
    }
  });

  assert.equal(result.success, true);
  assert.equal(saved.money, 7000);
  assert.equal(saved.condition.energy, 40);
  assert.equal(saved.condition.fatigue, 40);
  assert.equal(saved.lounge.records.coffee, 720);

  const restored = createLoungeStore();
  restored.restore(saved.lounge);

  assert.equal(
    restored.getRemaining('americano', 730),
    20
  );
});

test('Old save without lounge data remains compatible', () => {
  const saved = {
    money: 10000,
    condition: {
      version: 1,
      energy: 50,
      fatigue: 30
    }
  };

  const loungeStore = createLoungeStore();

  loungeStore.restore(saved.lounge ?? null);

  assert.equal(
    loungeStore.getRemaining('sofa', 720),
    0
  );

  assert.equal(
    loungeStore.getRemaining('latte', 720),
    0
  );
});

test('New game removes previous cooldowns', () => {
  const loungeStore = createLoungeStore();

  loungeStore.record('sofa', 720);
  loungeStore.record('latte', 720);

  loungeStore.reset();

  assert.deepEqual(
    loungeStore.serialize().records,
    {}
  );
});