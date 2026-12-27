import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findNPCPath,
  canWalkSegment,
  advanceNPCAlongPath
} from '../src/npc-pathfinding.mjs';

import { checkHallwayCollision } from '../src/hallway.mjs';
import { checkServerRoomCollision } from '../src/server-room.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkLobbyCollision } from '../src/lobby.mjs';

const empty = () => false;

const wall = (x, y) =>
  x >= 180 && x <= 220 &&
  y >= 100 && y <= 220;

test('Direct path', () => {
  const goal = { x: 400, y: 100 };

  assert.deepEqual(
    findNPCPath({ x: 100, y: 100 }, goal, empty),
    [goal]
  );
});

test('Wall blocks direct movement', () => {
  assert.equal(
    canWalkSegment(
      { x: 100, y: 160 },
      { x: 300, y: 160 },
      wall
    ),
    false
  );
});

test('A* routes around obstacle', () => {
  const start = { x: 100, y: 160 };
  const goal = { x: 300, y: 160 };

  const path = findNPCPath(start, goal, wall);

  assert.ok(path.length > 1);
  assert.deepEqual(path.at(-1), goal);

  let previous = start;

  for (const point of path) {
    assert.ok(canWalkSegment(previous, point, wall));
    previous = point;
  }
});

test('Unreachable destination', () => {
  const barrier = x => x >= 180 && x <= 220;

  assert.deepEqual(
    findNPCPath(
      { x: 100, y: 160 },
      { x: 300, y: 160 },
      barrier
    ),
    []
  );
});

test('Blocked goal', () => {
  assert.deepEqual(
    findNPCPath(
      { x: 100, y: 160 },
      { x: 200, y: 160 },
      wall
    ),
    []
  );
});

test('Invalid start', () => {
  assert.deepEqual(
    findNPCPath(
      { x: NaN, y: 100 },
      { x: 300, y: 160 },
      empty
    ),
    []
  );
});

test('Out of bounds', () => {
  assert.deepEqual(
    findNPCPath(
      { x: 100, y: 100 },
      { x: 700, y: 100 },
      empty
    ),
    []
  );
});

test('NPC follows path to destination', () => {
  const npc = { x: 100, y: 160 };
  const goal = { x: 300, y: 160 };

  const path = findNPCPath(npc, goal, wall);

  assert.ok(path.length);

  for (let i = 0; i < 2000 && path.length; i++) {
    advanceNPCAlongPath(npc, path, 0.05, wall);

    assert.equal(wall(npc.x, npc.y), false);
  }

  assert.equal(path.length, 0);
  assert.ok(Math.hypot(
    npc.x - goal.x,
    npc.y - goal.y
  ) < 0.01);
});

test('Dynamic obstacle stops NPC', () => {
  const npc = { x: 100, y: 160 };
  const path = [{ x: 300, y: 160 }];

  advanceNPCAlongPath(npc, path, 10, wall);

  assert.equal(npc.x, 100);
  assert.equal(npc.moving, false);
});

test('NPC direction follows movement', () => {
  const npc = { x: 100, y: 100 };
  const path = [{ x: 200, y: 100 }];

  advanceNPCAlongPath(npc, path, 0.5, empty);

  assert.equal(npc.direction, 'right');
  assert.equal(npc.moving, true);
});

test('Idle NPC stops animation', () => {
  const npc = {
    x: 100,
    y: 100,
    moving: true,
    walkFrame: 2
  };

  advanceNPCAlongPath(npc, [], 0.1, empty);

  assert.equal(npc.moving, false);
  assert.equal(npc.walkFrame, 0);
});

test('Invalid grid is rejected', () => {
  assert.deepEqual(
    findNPCPath(
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      empty,
      { grid: 0 }
    ),
    []
  );
});

const rooms = {
  hallway: checkHallwayCollision,
  server: checkServerRoomCollision,
  meeting: checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  lobby: checkLobbyCollision
};

for (const [name, collision] of Object.entries(rooms)) {
  test(`${name}: real map path safety`, () => {
    const points = [];

    for (let y = 60; y <= 280; y += 32) {
      for (let x = 48; x <= 560; x += 32) {
        if (!collision(x, y)) {
          points.push({ x, y });
        }
      }
    }

    assert.ok(points.length > 2);

    let successful = 0;

    for (let i = 0; i < 12; i++) {
      const start = points[i % points.length];
      const goal = points[points.length - 1 - i];

      const path = findNPCPath(
        start, goal, collision
      );

      if (!path.length) continue;

      successful++;

      let previous = start;

      for (const point of path) {
        assert.equal(
          collision(point.x, point.y),
          false
        );

        assert.ok(
          canWalkSegment(previous, point, collision)
        );

        previous = point;
      }

      assert.deepEqual(path.at(-1), goal);
    }

    assert.ok(successful > 0);
  });
}