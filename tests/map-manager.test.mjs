import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAPS,
  MAP_IDS,
  MAP_VERSION,
  DEFAULT_MAP_ID,
  getMap,
  getAllMaps,
  isValidMap,
  getConnectedMaps,
  areMapsConnected,
  createMapManager
} from '../src/map-manager.mjs';

function createWorld() {
  return createMapManager({
    availableMaps: Object.values(MAP_IDS)
  });
}

test('Map 01 - register twenty-nine maps', () => {
  assert.equal(getAllMaps().length, 32);
  assert.deepEqual(
    getAllMaps().map(m=>m.id).sort(),
    [
  "cafe",
  "cafeteria",
  "ceo-office",
  "education-center",
  "finance",
  "gallery",
  "hallway",
  "home",
  "hotel",
  "hotel-room",
  "hq-cloud",
  "hq-data",
  "hq-development",
  "hq-elevator",
  "hq-security",
  "lobby",
  "lounge",
  "market",
  "meeting-room",
  "office",
  "outside",
  "plaza",
  "research-center",
  "research-district",
  "restaurant",
  "restroom",
  "server-room",
  "shops",
  "tech-library",
  "tower-lobby",
  "tower-office",
  "tower-server"
]
  );
});

test('Map 02 - default office', () => {
  assert.equal(DEFAULT_MAP_ID, 'office');
});

test('Map 03 - valid map', () => {
  assert.equal(isValidMap('office'), true);
});

test('Map 04 - invalid map', () => {
  assert.equal(isValidMap('invalid'), false);
});

test('Map 05 - reject inherited properties', () => {
  assert.equal(isValidMap('constructor'), false);
  assert.equal(isValidMap('__proto__'), false);
});

test('Map 06 - office information', () => {
  assert.equal(
    getMap('office').name,
    '네트워크 사무실'
  );
});

test('Map 07 - unknown map returns null', () => {
  assert.equal(getMap('unknown'), null);
});

test('Map 08 - office hallway connection', () => {
  assert.equal(
    areMapsConnected('office', 'hallway'),
    true
  );
});

test('Map 09 - prevent direct office lobby travel', () => {
  assert.equal(
    areMapsConnected('office', 'lobby'),
    false
  );
});

test('Map 10 - all connections bidirectional', () => {
  for (const map of getAllMaps()) {
    for (const destination of map.connections) {
      assert.equal(
        areMapsConnected(map.id, destination),
        true
      );
    }
  }
});

test('Map 11 - hallway has eight exits', () => {
  assert.equal(
    getConnectedMaps('hallway').length,
    8
  );
});

test('Map 12 - map definitions immutable', () => {
  assert.equal(Object.isFrozen(MAPS), true);
  assert.equal(Object.isFrozen(MAPS.office), true);
  assert.equal(
    Object.isFrozen(MAPS.office.connections),
    true
  );
});

test('Map 13 - initial player location', () => {
  const manager = createMapManager();

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 14 - unfinished maps blocked', () => {
  const manager = createMapManager();

  assert.equal(manager.canTravel('hallway'), false);
});

test('Map 15 - enable hallway', () => {
  const manager = createMapManager();

  manager.enableMap('hallway');

  assert.equal(manager.canTravel('hallway'), true);
});

test('Map 16 - reject unknown map activation', () => {
  const manager = createMapManager();

  assert.equal(manager.enableMap('unknown'), false);
});

test('Map 17 - travel to hallway', () => {
  const manager = createWorld();

  assert.equal(manager.travel('hallway'), true);
  assert.equal(manager.getCurrentMapId(), 'hallway');
});

test('Map 18 - previous map saved', () => {
  const manager = createWorld();

  manager.travel('hallway');

  assert.equal(manager.getPreviousMapId(), 'office');
});

test('Map 19 - return to office', () => {
  const manager = createWorld();

  manager.travel('hallway');
  manager.travel('office');

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 20 - block inaccessible destination', () => {
  const manager = createWorld();

  assert.equal(manager.travel('server-room'), false);
});

test('Map 21 - prevent same map travel', () => {
  const manager = createWorld();

  assert.equal(manager.travel('office'), false);
});

test('Map 22 - begin transition', () => {
  const manager = createWorld();

  manager.beginTransition('hallway');

  assert.equal(manager.isTransitioning(), true);
  assert.equal(manager.getCurrentMapId(), 'office');
  assert.equal(manager.getPendingMapId(), 'hallway');
});

test('Map 23 - block duplicate transitions', () => {
  const manager = createWorld();

  manager.beginTransition('hallway');

  assert.equal(
    manager.beginTransition('hallway'),
    false
  );
});

test('Map 24 - finish transition', () => {
  const manager = createWorld();

  manager.beginTransition('hallway');

  assert.equal(manager.finishTransition(), true);
  assert.equal(manager.getCurrentMapId(), 'hallway');
  assert.equal(manager.isTransitioning(), false);
});

test('Map 25 - cancel transition', () => {
  const manager = createWorld();

  manager.beginTransition('hallway');
  manager.cancelTransition();

  assert.equal(manager.getCurrentMapId(), 'office');
  assert.equal(manager.getPendingMapId(), null);
});

test('Map 26 - prevent invalid transition completion', () => {
  const manager = createWorld();

  assert.equal(manager.finishTransition(), false);
});

test('Map 27 - save current location', () => {
  const manager = createWorld();

  manager.travel('hallway');

  assert.deepEqual(manager.serialize(), {
    version: MAP_VERSION,
    mapId: 'hallway',
    previousMapId: 'office'
  });
});

test('Map 28 - restore saved location', () => {
  const manager = createWorld();

  manager.travel('hallway');
  manager.travel('server-room');

  const restored = createWorld();

  assert.equal(
    restored.restore(manager.serialize()),
    true
  );

  assert.equal(
    restored.getCurrentMapId(),
    'server-room'
  );

  assert.equal(
    restored.getPreviousMapId(),
    'hallway'
  );
});

test('Map 29 - legacy save fallback', () => {
  const manager = createWorld();

  manager.travel('hallway');
  manager.restore(null);

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 30 - corrupted save fallback', () => {
  const manager = createWorld();

  assert.equal(
    manager.restore({
      version: MAP_VERSION,
      mapId: 'invalid'
    }),
    false
  );

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 31 - unsupported save version', () => {
  const manager = createWorld();

  assert.equal(
    manager.restore({
      version: 999,
      mapId: 'hallway'
    }),
    false
  );
});

test('Map 32 - unavailable saved map fallback', () => {
  const manager = createMapManager();

  manager.restore({
    version: MAP_VERSION,
    mapId: 'server-room'
  });

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 33 - new game reset', () => {
  const manager = createWorld();

  manager.travel('hallway');
  manager.travel('lobby');
  manager.reset();

  assert.equal(manager.getCurrentMapId(), 'office');
  assert.equal(manager.getPreviousMapId(), null);
  assert.equal(manager.isTransitioning(), false);
});

test('Map 34 - travel to outside through lobby', () => {
  const manager = createWorld();

  assert.equal(manager.travel('hallway'), true);
  assert.equal(manager.travel('lobby'), true);
  assert.equal(manager.travel('outside'), true);

  assert.equal(manager.getCurrentMapId(), 'outside');
});

test('Map 35 - all registered maps reachable', () => {
  const visited = new Set(['office']);
  const queue = ['office'];

  while (queue.length > 0) {
    const current = queue.shift();

    for (const map of getConnectedMaps(current)) {
      if (!visited.has(map.id)) {
        visited.add(map.id);
        queue.push(map.id);
      }
    }
  }

  assert.equal(
    visited.size,
    getAllMaps().length
  );
});

test('Map 36 - independent manager instances', () => {
  const first = createWorld();
  const second = createWorld();

  first.travel('hallway');

  assert.equal(first.getCurrentMapId(), 'hallway');
  assert.equal(second.getCurrentMapId(), 'office');
});

test('Map 37 - invalid map configuration rejected', () => {
  assert.throws(() => {
    createMapManager({
      availableMaps: ['unknown']
    });
  });
});

test('Map 38 - available destinations filtered', () => {
  const manager = createMapManager({
    availableMaps: ['office', 'hallway']
  });

  manager.travel('hallway');

  assert.deepEqual(
    manager.getDestinations().map(map => map.id),
    ['office']
  );
});

test('Map 39 - invalid initial map fallback', () => {
  const manager = createMapManager({
    initialMap: 'unknown'
  });

  assert.equal(manager.getCurrentMapId(), 'office');
});

test('Map 40 - save during transition', () => {
  const manager = createWorld();

  manager.beginTransition('hallway');

  assert.equal(
    manager.serialize().mapId,
    'office'
  );
});