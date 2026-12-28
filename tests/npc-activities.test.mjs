import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getNPCActivity
} from '../src/npc-activities.mjs';

import {
  getMinigamesByMap
} from '../src/minigame-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

test('Security offers security activity in lobby', () => {
  const result = getNPCActivity('lobby', {
    id: 'security',
    activity: 'work'
  });

  assert.equal(result.gameId, 'lobby-security');
});

test('Receptionist cannot offer security activity', () => {
  assert.equal(
    getNPCActivity('lobby', {
      id: 'receptionist',
      activity: 'work'
    }),
    null
  );
});

for (const id of [
  'sales',
  'developer',
  'manager',
  'colleague',
  'infra_engineer',
  'project_manager',
  'ceo',
  'security'
]) {
  test(`${id}: hallway activity available`, () => {
    assert.equal(
      getNPCActivity('hallway', {
        id,
        activity: 'patrol'
      }).gameId,
      'hallway-event'
    );
  });
}

for (const activity of [
  'travel',
  'meeting',
  'lunch',
  'standby'
]) {
  for (const map of ['lobby', 'hallway']) {
    test(`${map}: ${activity} blocks activity`, () => {
      assert.equal(
        getNPCActivity(map, {
          id: 'security',
          activity
        }),
        null
      );
    });
  }
}

for (const map of [
  'office',
  'restroom',
  'cafeteria',
  'lounge',
  'server-room',
  'meeting-room',
  'ceo-office',
  'outside'
]) {
  test(`${map}: unrelated NPC activity rejected`, () => {
    assert.equal(
      getNPCActivity(map, {
        id: 'security',
        activity: 'work'
      }),
      null
    );
  });
}

test('Invalid NPC rejected', () => {
  for (const npc of [
    null, {}, {id:''}, {id:123}
  ]) {
    assert.equal(
      getNPCActivity('hallway', npc),
      null
    );
  }
});

for (const map of ['lobby', 'hallway']) {
  test(`${map}: activity belongs to correct map`, () => {
    const activity = getNPCActivity(map, {
      id: 'security',
      activity: 'work'
    });

    assert.ok(
      getMinigamesByMap(map).some(
        game => game.id === activity.gameId
      )
    );
  });
}

test('NPC activity included in dialogue choices', () => {
  assert.ok(
    source.includes(
      'id: `activity:${activity.gameId}`'
    )
  );
});

test('NPC activity validates selected game', () => {
  assert.ok(
    source.includes(
      'choice !== `activity:${activity.gameId}`'
    )
  );
});

test('Dialogue closes before activity opens', () => {
  assert.ok(
    /endDialogue\(\);\s*openActivityGame\(activity.gameId\);/
      .test(source)
  );
});