import {getNPCDisplayName} from '../src/office-npc-interaction.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { avatars } from '../src/character.mjs';
import { createLifeStore, getLifeAvatar, OUTFITS } from '../src/life-system.mjs';

import {
  createRoomNPCStore,
  getRoomNPCDialogue,
  ROOM_NPC_DEFINITIONS
} from '../src/room-npcs.mjs';

const source = fs.readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

function extract(name) {
  const match = source.match(
    new RegExp(`^function ${name}\\(.*?^}`, 'ms')
  );

  assert.ok(match, `Missing function: ${name}`);
  return match[0];
}

function setup(mapId, position, options = {}) {
  const store = createRoomNPCStore();
  const drawn = [];
  const drawnAvatars = [];
  const lifeStore = createLifeStore();
  if (options.outfit) {
    assert.ok(lifeStore.restore({
      ...lifeStore.serialize(),
      outfit: options.outfit
    }));
  }
  const interactionUI = {
    hidden: true,
    style: {}
  };

  const context = vm.createContext({
    getNPCDisplayName,
    getWorldCamera: () => ({x:0,y:0}),
    WORLD_WIDTH: 640,
    WORLD_HEIGHT: 360,
    minigamePanel: { hidden: true },
    roomNPCStore: store,
    avatars,
    getLifeAvatar,
    lifeStore,
    officeMapManager: {
      getCurrentMapId: () => mapId
    },
    player: {
      ...position,
      avatar: 0,
      direction: 'down',
      walkFrame: 0
    },
    ctx: {},
    nearbyNPC: null,
    nearbyComputer: null,
    interactionUI,
    npcNameUI: { textContent: '' },
    canvas: {
      width: 640,
      height: 360,
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 640,
        height: 360
      })
    },
    updateDoorInteraction: () => !!options.door,
    serverDevicePanel: {
      isOpen: () => !!options.device
    },
    officeTransition: {
      isActive: () => !!options.transition
    },
    canInteractWithDoor: () => !options.blocked,
    getDoorInteractionState: () => ({}),
    drawRoomNPC: (ctx, npc) => drawn.push(npc.id),
    drawCharacter: (ctx, x, y, avatar) => {
      drawn.push('player');
      drawnAvatars.push(avatar);
    }
  });

  vm.runInContext(
    extract('drawRoomCharacters') + '\n' +
    extract('updateRoomNPCInteraction'),
    context
  );

  return {
    context,
    drawn,
    drawnAvatars,
    store,
    interactionUI
  };
}

for (const definition of ROOM_NPC_DEFINITIONS) {
  test(`${definition.id}: rendered in correct room`, () => {
    const env = setup(definition.mapId, {
      x: 304,
      y: 102
    });

    vm.runInContext('drawRoomCharacters()', env.context);

    assert.ok(env.drawn.includes(definition.id));
    assert.ok(env.drawn.includes('player'));
    assert.deepEqual(env.drawnAvatars, [avatars[0]]);
  });

  test(`${definition.id}: interaction prompt`, () => {
    const npc = createRoomNPCStore().getNPC(definition.id);

    const env = setup(definition.mapId, {
      x: npc.x + 20,
      y: npc.y
    });

    vm.runInContext(
      'updateRoomNPCInteraction()',
      env.context
    );

    assert.equal(env.context.nearbyNPC?.id, npc.id);
    assert.equal(env.interactionUI.hidden, false);
  });

  test(`${definition.id}: local dialogue`, () => {
    assert.ok(
      getRoomNPCDialogue(definition.id, 'Tester').length >= 3
    );
  });
}

for (const option of [
  'door',
  'device',
  'transition',
  'blocked'
]) {
  test(`NPC interaction blocked by ${option}`, () => {
    const npc = createRoomNPCStore().getNPC('colleague');

    const env = setup('lounge', npc, {
      [option]: true
    });

    vm.runInContext(
      'updateRoomNPCInteraction()',
      env.context
    );

    assert.equal(env.context.nearbyNPC, null);
    assert.equal(env.interactionUI.hidden, true);
  });
}

test('Distant NPC prompt remains hidden', () => {
  const env = setup('lobby', {
    x: -100,
    y: -100
  });

  vm.runInContext(
    'updateRoomNPCInteraction()',
    env.context
  );

  assert.equal(env.interactionUI.hidden, true);
});

test('Restroom contains only player', () => {
  const env = setup('restroom', {
    x: 304,
    y: 102
  });

  vm.runInContext('drawRoomCharacters()', env.context);

  assert.deepEqual(env.drawn, ['player']);
  assert.deepEqual(env.drawnAvatars, [avatars[0]]);
});

test('Equipped casual outfit is rendered in an interior', () => {
  const env = setup('restroom', { x: 304, y: 102 }, { outfit: 'casual' });
  vm.runInContext('drawRoomCharacters()', env.context);
  const outfit = OUTFITS.find(item => item.id === 'casual');
  assert.ok(outfit);
  assert.deepEqual(env.drawn, ['player']);
  assert.deepEqual(env.drawnAvatars, [{
    ...avatars[0], shirt: outfit.shirt, pants: outfit.pants
  }]);
});

test('Room NPC collision is connected', () => {
  assert.ok(source.includes('roomNPCStore.collides('));
});

test('Room NPC dialogue bypasses AI', () => {
  assert.ok(
    source.includes('roomLines ?? await prepareDialogue(')
  );
});

test('New game resets room NPCs', () => {
  assert.ok(source.includes('roomNPCStore.reset();'));
});

test('Room NPC keyboard interaction is connected', () => {
  const handler = extract('handleDoorInteraction');

  assert.ok(handler.includes('roomNPCStore.getNearbyNPC('));
  assert.ok(handler.includes('startDialogue(npc)'));
});

test('Original office NPC update remains connected', () => {
  assert.ok(source.includes(
    'updateNPCs(dt, player, obstacles);'
  ));
});