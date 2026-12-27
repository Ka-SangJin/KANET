import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findNPCPath,
  advanceNPCAlongPath
} from '../src/npc-pathfinding.mjs';

import {
  findDoorApproach
} from '../src/npc-travel.mjs';

import {
  createRoomNPCStore
} from '../src/room-npcs.mjs';

test('Path avoids another NPC', () => {
  const start = { x: 104, y: 84 };
  const goal = { x: 304, y: 160 };

  const collision = (x, y) =>
    Math.hypot(x - 110, y - 120) < 36;

  const path = findNPCPath(start, goal, collision);

  assert.ok(path.length > 0);

  const npc = { ...start };

  for (let i = 0; i < 2000 && path.length; i++) {
    advanceNPCAlongPath(
      npc,
      path,
      0.1,
      collision,
      48
    );

    assert.equal(collision(npc.x, npc.y), false);
  }

  assert.ok(
    Math.hypot(npc.x - goal.x, npc.y - goal.y) < 0.1
  );
});

test('Door approach rejects unreachable candidates', () => {
  let rejected = 0;

  const goal = findDoorApproach(
    {
      interactionX: 320,
      interactionY: 84
    },
    () => false,
    () => false,
    () => ++rejected > 3
  );

  assert.ok(goal);
  assert.ok(rejected >= 4);
});

test('Door approach returns null if all paths blocked', () => {
  assert.equal(
    findDoorApproach(
      {
        interactionX: 320,
        interactionY: 84
      },
      () => false,
      () => false,
      () => false
    ),
    null
  );
});

for (const [from, to, destination] of [
  [9, 10, 'meeting-room'],
  [10, 11, 'ceo-office'],
  [11, 12, 'cafeteria'],
  [12, 13, 'ceo-office'],
  [13, 15, 'hallway'],
  [15, 16, 'ceo-office']
]) {
  test(`CEO travel ${from} to ${to}: ${destination}`, () => {
    const store = createRoomNPCStore();

    store.syncLiveSchedule(from);
    store.syncLiveSchedule(to);

    for (let i = 0; i < 2400; i++) {
      store.updateTravel(0.1, null, null);

      if (!store.isTraveling('ceo')) break;
    }

    assert.equal(store.getNPC('ceo').mapId, destination);
    assert.equal(store.isTraveling('ceo'), false);
  });
}