import { checkCafeCollision } from '../src/cafe.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ROOM_NPC_DEFINITIONS,
  createRoomNPCStore,
  getRoomNPCDialogue
} from '../src/room-npcs.mjs';

import { checkServerRoomCollision } from '../src/server-room.mjs';
import { checkMeetingRoomCollision } from '../src/meeting-room.mjs';
import { checkLoungeCollision } from '../src/lounge.mjs';
import { checkCafeteriaCollision } from '../src/cafeteria.mjs';
import { checkLobbyCollision } from '../src/lobby.mjs';
import { checkCEOOfficeCollision } from '../src/ceo-office.mjs';

const checks = {
  cafe: checkCafeCollision,
  'server-room': checkServerRoomCollision,
  'meeting-room': checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  lobby: checkLobbyCollision,
  'ceo-office': checkCEOOfficeCollision
};

test('Eight additional NPCs', () => {
  assert.equal(ROOM_NPC_DEFINITIONS.length, 8);
});

test('Unique NPC IDs', () => {
  assert.equal(
    new Set(ROOM_NPC_DEFINITIONS.map(n => n.id)).size,
    ROOM_NPC_DEFINITIONS.length
  );
});

for (const definition of ROOM_NPC_DEFINITIONS) {
  test(`${definition.id}: safe position`, () => {
    const store = createRoomNPCStore();
    const npc = store.getNPC(definition.id);

    assert.equal(
      checks[npc.mapId](npc.x, npc.y),
      false
    );
  });

  test(`${definition.id}: correct map`, () => {
    const store = createRoomNPCStore();

    assert.ok(
      store.getNPCs(definition.mapId)
        .some(npc => npc.id === definition.id)
    );
  });

  test(`${definition.id}: proximity detection`, () => {
    const store = createRoomNPCStore();
    const npc = store.getNPC(definition.id);

    assert.equal(
      store.getNearbyNPC(npc.mapId, npc)?.id,
      npc.id
    );
  });

  test(`${definition.id}: collision`, () => {
    const store = createRoomNPCStore();
    const npc = store.getNPC(definition.id);

    assert.equal(
      store.collides(npc.mapId, npc.x, npc.y),
      true
    );
  });

  test(`${definition.id}: dialogue`, () => {
    const lines = getRoomNPCDialogue(
      definition.id,
      'Tester'
    );

    assert.ok(lines.length >= 3);
    assert.ok(lines[0].includes('Tester'));
  });

  test(`${definition.id}: no quest interference`, () => {
    const store = createRoomNPCStore();

    assert.equal(
      store.getNPC(definition.id).hasQuest,
      false
    );
  });
}

for (const mapId of ['office', 'hallway', 'restroom']) {
  test(`${mapId}: no additional NPCs`, () => {
    assert.equal(
      createRoomNPCStore().getNPCs(mapId).length,
      0
    );
  });
}

test('Lobby has two NPCs', () => {
  assert.equal(
    createRoomNPCStore().getNPCs('lobby').length,
    2
  );
});

test('Unknown NPC returns null', () => {
  assert.equal(
    createRoomNPCStore().getNPC('unknown'),
    null
  );

  assert.equal(
    getRoomNPCDialogue('unknown'),
    null
  );
});

test('Different maps do not share collisions', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('infra_engineer');

  assert.equal(
    store.collides('restroom', npc.x, npc.y),
    false
  );
});

test('Distant player cannot interact', () => {
  const store = createRoomNPCStore();

  assert.equal(
    store.getNearbyNPC('lobby', { x: -100, y: -100 }),
    null
  );
});

test('NPC faces player', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('colleague');

  for (const [dx, dy, direction] of [
    [40, 0, 'right'],
    [-40, 0, 'left'],
    [0, 40, 'down'],
    [0, -40, 'up']
  ]) {
    store.facePlayer(npc, {
      x: npc.x + dx,
      y: npc.y + dy
    });

    assert.equal(npc.direction, direction);
  }
});

test('NPC stores are independent', () => {
  const first = createRoomNPCStore();
  const second = createRoomNPCStore();

  first.getNPC('security').x = -100;

  assert.notEqual(
    second.getNPC('security').x,
    -100
  );
});

test('Reset restores NPC position', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('security');
  const original = npc.x;

  npc.x = -100;
  store.reset();

  assert.equal(npc.x, original);
});

test('Invalid player coordinates are rejected', () => {
  assert.equal(
    createRoomNPCStore().getNearbyNPC(
      'lobby',
      { x: NaN, y: 100 }
    ),
    null
  );
});