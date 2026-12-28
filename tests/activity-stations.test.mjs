import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTIVITY_STATIONS,
  getActivityStations,
  findNearbyActivity
} from '../src/activity-stations.mjs';

import { checkRestroomCollision } from '../src/restroom.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkServerRoomCollision } from '../src/server-room.mjs';

import { checkHallwayCollision } from '../src/hallway.mjs';

const collisions = {
  hallway: checkHallwayCollision,
  restroom: checkRestroomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  'meeting-room': checkMeetingRoomCollision,
  'server-room': checkServerRoomCollision
};

test('Ten physical activity stations', () => {
  assert.equal(ACTIVITY_STATIONS.length, 10);
});

test('Three sinks are interactive', () => {
  assert.equal(
    getActivityStations('restroom').length,
    3
  );
});

test('Eight activity types registered', () => {
  assert.equal(
    new Set(ACTIVITY_STATIONS.map(s => s.gameId)).size,
    8
  );
});

test('Invalid map returns no activities', () => {
  assert.deepEqual(getActivityStations('unknown'), []);
});

test('Invalid player rejected', () => {
  for (const player of [
    null, {}, { x: NaN, y: 0 },
    { x: 0, y: Infinity }
  ]) {
    assert.equal(
      findNearbyActivity('restroom', player),
      null
    );
  }
});

for (const station of ACTIVITY_STATIONS) {
  const name = `${station.mapId}/${station.objectId}`;

  test(`${name}: immutable`, () => {
    assert.ok(Object.isFrozen(station));
  });

  test(`${name}: accessible interaction position`, () => {
    let found = false;

    for (
      let x = station.x - 24;
      x <= station.x + station.width + 24;
      x += 2
    ) {
      for (
        let y = station.bottom - 44;
        y <= station.bottom - 44 + station.range;
        y += 2
      ) {
        if (collisions[station.mapId](x, y)) continue;

        const result = findNearbyActivity(
          station.mapId,
          { x, y }
        );

        if (result === station) {
          found = true;
          break;
        }
      }

      if (found) break;
    }

    assert.ok(found, name);
  });

  test(`${name}: distant player rejected`, () => {
    assert.equal(
      findNearbyActivity(station.mapId, {
        x: -1000,
        y: -1000
      }),
      null
    );
  });

  test(`${name}: wrong map rejected`, () => {
    assert.equal(
      findNearbyActivity('office', {
        x: station.x,
        y: station.bottom - 38
      }),
      null
    );
  });
}