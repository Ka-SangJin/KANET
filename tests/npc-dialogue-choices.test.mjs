import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getDialogueChoices,
  resolveDialogueChoice
} from '../src/npc-dialogue.mjs';

import {
  createAffinityStore
} from '../src/npc-affinity.mjs';

const ids = [
  'infra_engineer',
  'project_manager',
  'colleague',
  'cafeteria_staff',
  'receptionist',
  'security'
];

const technical = [
  'infra_engineer',
  'project_manager',
  'colleague',
  'security'
];

const activities = [
  'standby', 'inspection', 'maintenance',
  'lunch', 'break', 'planning',
  'meeting', 'reporting', 'preparation',
  'serving', 'cleaning', 'reception',
  'security', 'patrol', 'travel'
];

for (const id of ids) {
  for (const activity of activities) {
    test(`${id}: ${activity}`, () => {
      const npc = { id, activity };
      const choices = getDialogueChoices(npc);

      assert.ok(choices.length > 0);
      assert.ok(choices.some(c => c.id === 'close'));

      assert.equal(
        new Set(choices.map(c => c.id)).size,
        choices.length
      );

      if (activity === 'travel') {
        assert.equal(choices.length, 1);
      }

      for (const choice of choices) {
        const result = resolveDialogueChoice({
          npc,
          choice: choice.id
        });

        assert.ok(result);

        if (choice.id === 'close') {
          assert.equal(result.close, true);
          assert.equal(result.reward, null);
        } else {
          assert.equal(result.close, false);
          assert.ok(result.lines.length > 0);
          assert.equal(result.reward, choice.id);

          assert.ok(result.lines.every(
            line => typeof line === 'string' && line.length > 0
          ));
        }
      }
    });
  }
}

for (const id of ids) {
  test(`${id}: technical advice eligibility`, () => {
    const choices = getDialogueChoices({
      id,
      activity: 'inspection'
    });

    assert.equal(
      choices.some(c => c.id === 'advice'),
      technical.includes(id)
    );
  });

  test(`${id}: affinity changes dialogue`, () => {
    const npc = { id, activity: 'break' };

    const low = resolveDialogueChoice({
      npc, choice: 'casual', affinity: 0
    });

    const high = resolveDialogueChoice({
      npc, choice: 'casual', affinity: 80
    });

    assert.ok(high.lines.length > low.lines.length);
  });
}

test('Quest NPCs remain unchanged', () => {
  for (const id of ['sales', 'developer', 'manager']) {
    assert.deepEqual(getDialogueChoices({ id }), []);
  }
});

test('Unknown NPC rejected', () => {
  assert.deepEqual(getDialogueChoices({ id: 'unknown' }), []);
  assert.deepEqual(getDialogueChoices({ id: 'constructor' }), []);
  assert.deepEqual(getDialogueChoices(null), []);
});

test('Invalid choice rejected', () => {
  assert.equal(resolveDialogueChoice({
    npc: { id: 'colleague' },
    choice: 'unknown'
  }), null);
});

test('Advice unavailable during lunch', () => {
  assert.equal(resolveDialogueChoice({
    npc: { id: 'colleague', activity: 'lunch' },
    choice: 'advice'
  }), null);
});

test('Dialogue rewards respect daily limit', () => {
  const store = createAffinityStore();
  const npc = { id: 'colleague', activity: 'break' };

  for (let i = 0; i < 20; i++) {
    const result = resolveDialogueChoice({
      npc,
      choice: 'casual',
      affinity: store.get(npc.id).score
    });

    store.gain(npc.id, result.reward, 1);
  }

  assert.equal(store.get(npc.id).score, 5);
});

test('Dialogue choices are isolated', () => {
  const npc = { id: 'colleague', activity: 'break' };

  const choices = getDialogueChoices(npc);
  choices.length = 0;

  assert.ok(getDialogueChoices(npc).length > 0);
});