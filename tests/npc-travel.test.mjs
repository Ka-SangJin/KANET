import test from 'node:test';
import assert from 'node:assert/strict';

import {
  NPC_TRAVEL_MAPS,
  findMapRoute,
  getTravelLeg,
  findDoorApproach,
  createNPCTravelState
} from '../src/npc-travel.mjs';

import { getDoors } from '../src/door-system.mjs';

import { checkHallwayCollision } from '../src/hallway.mjs';
import { checkServerRoomCollision } from '../src/server-room.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkRestroomCollision } from '../src/restroom.mjs';
import { checkLobbyCollision } from '../src/lobby.mjs';
import { checkCEOOfficeCollision } from '../src/ceo-office.mjs';

const checks = {
  hallway: checkHallwayCollision,
  'server-room': checkServerRoomCollision,
  'meeting-room': checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  restroom: checkRestroomCollision,
  lobby: checkLobbyCollision,
  'ceo-office': checkCEOOfficeCollision
};

for (const from of NPC_TRAVEL_MAPS) {
  for (const to of NPC_TRAVEL_MAPS) {
    test(`${from} -> ${to}: valid route`, () => {
      const route = findMapRoute(from, to);

      assert.equal(route[0], from);
      assert.equal(route.at(-1), to);

      assert.equal(
        new Set(route).size,
        route.length
      );

      for (let i = 0; i < route.length - 1; i++) {
        assert.ok(
          getDoors(route[i]).some(
            door => door.destination === route[i + 1]
          )
        );
      }

      if (from === to) {
        assert.equal(route.length, 1);
      } else if (
        from === 'hallway' ||
        to === 'hallway'
      ) {
        assert.equal(route.length, 2);
      } else {
        assert.equal(route.length, 3);
        assert.equal(route[1], 'hallway');
      }
    });
  }
}

for (const mapId of NPC_TRAVEL_MAPS) {
  const doors = getDoors(mapId).filter(
    door => NPC_TRAVEL_MAPS.includes(door.destination)
  );

  for (const door of doors) {
    test(`${mapId}: ${door.id} safe approach`, () => {
      const point = findDoorApproach(
        door,
        checks[mapId]
      );

      assert.ok(point);

      assert.equal(
        checks[mapId](point.x, point.y),
        false
      );

      assert.ok(
        Math.hypot(
          point.x + 16 - door.interactionX,
          point.y + 44 - door.interactionY
        ) >= 64
      );
    });

    test(`${mapId}: ${door.id} reciprocal travel`, () => {
      const leg = getTravelLeg(
        mapId,
        door.destination
      );

      assert.ok(leg);
      assert.equal(leg.nextMap, door.destination);
      assert.equal(leg.exit.destination, door.destination);
      assert.equal(leg.entrance.destination, mapId);
    });
  }
}

test('Server room to cafeteria uses hallway', () => {
  assert.deepEqual(
    findMapRoute('server-room', 'cafeteria'),
    ['server-room', 'hallway', 'cafeteria']
  );
});

test('Unknown map is rejected', () => {
  assert.deepEqual(
    findMapRoute('unknown', 'lobby'),
    []
  );
});

test('Outside travel is rejected', () => {
  assert.deepEqual(
    findMapRoute('lobby', 'outside'),
    []
  );
});

test('Office quest area remains excluded', () => {
  assert.deepEqual(
    findMapRoute('lobby', 'office'),
    []
  );
});

test('No travel leg in same room', () => {
  assert.equal(
    getTravelLeg('lobby', 'lobby'),
    null
  );
});

test('Fully occupied entrance is rejected', () => {
  const door = getDoors('lobby')[0];

  assert.equal(
    findDoorApproach(
      door,
      checks.lobby,
      () => true
    ),
    null
  );
});

test('Travel state initialization', () => {
  const state = createNPCTravelState(
    'server-room',
    'cafeteria'
  );

  assert.equal(state.destination, 'cafeteria');
  assert.equal(state.phase, 'approach');
  assert.deepEqual(state.path, []);
  assert.equal(state.blockedTime, 0);
});

test('Same room requires no travel state', () => {
  assert.equal(
    createNPCTravelState('lobby', 'lobby'),
    null
  );
});