import {HQ_MAP_IDS,getHQSpawn} from '../src/hq-campus.mjs';
import {RESEARCH_MAP_ID,RESEARCH_SPAWN} from '../src/research-district.mjs';

import {
  readOfficeSnapshot,
  normalizeOfficePosition,
  restoreOfficeTimeAndMoney
} from '../src/office-save.mjs';

import { RESTAURANT_SPAWN } from '../src/restaurant.mjs';
import { FINANCE_SPAWN } from '../src/finance.mjs';
import { HOTEL_SPAWN } from '../src/hotel.mjs';
import { HOTEL_ROOM_SPAWN } from '../src/hotel.mjs';
import { SHOP_SPAWN } from '../src/shop-world.mjs';

import {
  isCommunityMap,
  COMMUNITY_SPAWN,
  checkCommunityCollision,
  getCommunityReturnSpawn
} from '../src/community.mjs';

import {
  isTowerMap,
  TOWER_SPAWN,
  checkTowerCollision,
  getTowerTravelSpawn
} from '../src/tower.mjs';

import {
  restoreHomePosition as kanetRestoreHomePosition
} from '../src/home.mjs';
import { OFFICE_ENTRY } from '../src/office-expansion.mjs';
import { CAFE_SPAWN, checkCafeCollision } from '../src/cafe.mjs';
import { HOME_SPAWN, checkHomeCollision } from '../src/home.mjs';
import { createCafeStore } from '../src/cafe-system.mjs';
import { createLifeStore } from '../src/life-system.mjs';
import { createWarpStore } from '../src/warp-system.mjs';
import { OUTSIDE_SPAWN } from '../src/outside.mjs';
import { createExecutiveAwardStore } from '../src/executive-awards.mjs';
import { createAffinityStore } from '../src/npc-affinity.mjs';
import { createMeetingStore } from '../src/meeting-system.mjs';
import { createConditionStore } from '../src/condition-system.mjs';
import { createLoungeStore } from '../src/lounge-system.mjs';
import { createRestroomStore } from '../src/restroom-system.mjs';
import { createEconomyStore } from '../src/economy-system.mjs';
import { createMinigameStore } from '../src/minigame-system.mjs';
import { checkCEOOfficeCollision } from '../src/ceo-office.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import {
  createMapManager,
  MAP_VERSION
} from '../src/map-manager.mjs';

import { getDoors, isValidDoor } from '../src/door-system.mjs';

const maps = [
  'office',
  'hallway',
  'server-room',
  'meeting-room',
  'lounge',
  'cafeteria',
  'restroom',
  'lobby',
  'ceo-office'
];

function manager(initialMap = 'office') {
  return createMapManager({
    initialMap,
    availableMaps: maps
  });
}

for (const id of maps) {
  test(`${id}: available`, () => {
    assert.equal(manager().isAvailable(id), true);
  });

  test(`${id}: save and restore`, () => {
    const original = manager(id);
    const restored = manager();

    assert.equal(
      restored.restore(original.serialize()),
      true
    );

    assert.equal(restored.getCurrentMapId(), id);
  });

  test(`${id}: registered doors are valid`, () => {
    const doors = getDoors(id);

    assert.ok(doors.length > 0);

    for (const door of doors) {
      assert.equal(isValidDoor(door), true);
    }
  });

  test(`${id}: reset returns to office`, () => {
    const map = manager(id);

    map.reset();

    assert.equal(map.getCurrentMapId(), 'office');
    assert.equal(map.getPreviousMapId(), null);
    assert.equal(map.isTransitioning(), false);
  });
}

for (const id of maps.filter(id => id !== 'hallway')) {
  test(`${id}: round trip through hallway`, () => {
    const map = manager('hallway');

    assert.equal(map.travel(id), true);
    assert.equal(map.travel('hallway'), true);
  });
}

for (const invalid of [
  null,
  {},
  { version: 999, mapId: 'lobby' },
  { version: MAP_VERSION, mapId: 'unknown' },
  { version: MAP_VERSION, mapId: 'outside' }
]) {
  test(`Invalid save recovery: ${JSON.stringify(invalid)}`, () => {
    const map = manager('server-room');

    assert.equal(map.restore(invalid), false);
    assert.equal(map.getCurrentMapId(), 'office');
  });
}

test('Invalid previous map is discarded', () => {
  const map = manager();

  assert.equal(map.restore({
    version: MAP_VERSION,
    mapId: 'lobby',
    previousMapId: 'server-room'
  }), true);

  assert.equal(map.getPreviousMapId(), null);
});

test('Pending transition is not persisted', () => {
  const map = manager('hallway');

  assert.equal(map.beginTransition('lobby'), true);

  const restored = manager();

  restored.restore(map.serialize());

  assert.equal(restored.getCurrentMapId(), 'hallway');
  assert.equal(restored.isTransitioning(), false);
});

test('Outside area remains unavailable', () => {
  const map = manager('lobby');

  assert.equal(map.travel('outside'), false);
});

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

function restorePlayer(saved, collision = () => false) {
  const map = createMapManager({availableMaps:[...maps,'cafe','outside','home',RESEARCH_MAP_ID,...HQ_MAP_IDS]});
  const player = { x: 394, y: 185, direction: 'down' };

  const spawn = {
    x: 304,
    y: 102,
    direction: 'down'
  };

  const restoreErrors = [];

  const context = vm.createContext({
    readOfficeSnapshot,
    normalizeOfficePosition,
    restoreOfficeTimeAndMoney,
    isHomeMap: () => map.getCurrentMapId() === 'home',
    isResearchDistrict: () => map.getCurrentMapId() === RESEARCH_MAP_ID,
    RESEARCH_SPAWN,
    getHQSpawn,
    RESTAURANT_SPAWN,
    FINANCE_SPAWN,
    HOTEL_SPAWN,
    HOTEL_ROOM_SPAWN,
    SHOP_SPAWN,
    isCommunityMap,
    COMMUNITY_SPAWN,
    checkCommunityCollision,
    getCommunityReturnSpawn,
    isTowerMap,
    TOWER_SPAWN,
    checkTowerCollision,
    getTowerTravelSpawn,
    restoreHomePosition: kanetRestoreHomePosition,

    warpStore: createWarpStore(),
    cafeStore: createCafeStore(),
    lifeStore: createLifeStore(),
    npcAffinityStore: createAffinityStore(),
    meetingStore: createMeetingStore(),
    conditionStore: createConditionStore(),
    loungeStore: createLoungeStore(),
    restroomStore: createRestroomStore(),
    economyStore: createEconomyStore(),
    minigameStore: createMinigameStore(),    executiveAwardStore: createExecutiveAwardStore(),    executiveAwardDataValid: true,
    minigamePanel: { hidden: true },
    player,
    playerProfile: { nickname: 'Tester' },
    OFFICE_SAVE_KEY: 'test',
    localStorage: {
      getItem: () => JSON.stringify(saved)
    },
    officeMapManager: map,
    HALLWAY_SPAWN: spawn,
    SERVER_ROOM_SPAWN: spawn,
    MEETING_ROOM_SPAWN: spawn,
    LOUNGE_SPAWN: spawn,
    CAFETERIA_SPAWN: spawn,
    RESTROOM_SPAWN: spawn,
    LOBBY_SPAWN: spawn,
    CEO_OFFICE_SPAWN: spawn,
    OUTSIDE_SPAWN,
    OFFICE_ENTRY,
    CAFE_SPAWN,
    HOME_SPAWN,
    checkCollision: collision,
    isOutsideOfficeMap: () =>
      map.getCurrentMapId() !== 'office',
    resolvePlayerCollision() {},
    keys: new Set(),
    gameTime: { day: 1 },
    career: { money: 100 },
    loadCareer() {},
    console: {
      ...console,
      error(...args) {
        restoreErrors.push(args.map(String).join(' '));
      }
    }
  });

  vm.runInContext(
    extract('getCurrentMapSafeSpawn') + '\n' +
    extract('loadOffice') + '\nloadOffice();',
    context
  );

  assert.deepEqual(restoreErrors, []);

  return { player, map, context };
}

test('Legacy save without map preserves valid position', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    player: { x: 200, y: 150, direction: 'left' }
  });

  assert.equal(result.player.x, 200);
  assert.equal(result.player.direction, 'left');
  assert.equal(result.map.getCurrentMapId(), 'office');
});

test('Invalid coordinates and direction recover', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    map: { version: MAP_VERSION, mapId: 'lobby' },
    player: { x: 'invalid', y: null, direction: 'invalid' }
  });

  assert.equal(result.player.x, 304);
  assert.equal(result.player.y, 102);
  assert.equal(result.player.direction, 'down');
});

test('Blocked office position returns to spawn', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    player: { x: -100, y: -100 }
  }, (x, y) => x < 0 || y < 0);

  assert.equal(result.player.x, OFFICE_ENTRY.x);
  assert.equal(result.player.y, OFFICE_ENTRY.y);
});

test('Unknown map returns player to office spawn', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    map: { version: MAP_VERSION, mapId: 'unknown' },
    player: { x: 100, y: 100 }
  });

  assert.equal(result.map.getCurrentMapId(), 'office');
  assert.equal(result.player.x, OFFICE_ENTRY.x);
  assert.equal(result.player.y, OFFICE_ENTRY.y);
});

test('Invalid money does not overwrite career', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    money: -500
  });

  assert.equal(result.context.career.money, 100);
});

test('Foreign profile save is ignored', () => {
  const result = restorePlayer({
    nickname: 'Other',
    player: { x: 100, y: 100 },
    money: 999999
  });

  assert.equal(result.player.x, 394);
  assert.equal(result.context.career.money, 100);
});
test('CEO office player position survives restore', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    map: {
      version: MAP_VERSION,
      mapId: 'ceo-office'
    },
    player: {
      x: 304,
      y: 200,
      direction: 'left'
    }
  }, checkCEOOfficeCollision);

  assert.equal(result.map.getCurrentMapId(), 'ceo-office');
  assert.equal(result.player.x, 304);
  assert.equal(result.player.y, 200);
  assert.equal(result.player.direction, 'left');
});

test('CEO office invalid saved position recovers', () => {
  const result = restorePlayer({
    nickname: 'Tester',
    map: {
      version: MAP_VERSION,
      mapId: 'ceo-office'
    },
    player: {
      x: -100,
      y: -100,
      direction: 'invalid'
    }
  }, checkCEOOfficeCollision);

  assert.equal(result.map.getCurrentMapId(), 'ceo-office');
  assert.equal(result.player.x, 304);
  assert.equal(result.player.y, 102);
  assert.equal(result.player.direction, 'down');
});
test('Cafe save and warp history restore',()=>{
  const result=restorePlayer({
    nickname:'Tester',
    map:{version:MAP_VERSION,mapId:'cafe'},
    player:CAFE_SPAWN,
    warp:{
      version:1,
      visited:['office','lobby','outside','cafe']
    }
  },checkCafeCollision);

  assert.equal(result.map.getCurrentMapId(),'cafe');
  assert.equal(result.player.x,CAFE_SPAWN.x);
  assert.equal(result.player.y,CAFE_SPAWN.y);
  assert.equal(result.context.warpStore.has('outside'),true);
  assert.equal(result.context.warpStore.has('cafe'),true);
});


test('Home save and warp history restore',()=>{

  const result=restorePlayer({
    nickname:'Tester',
    map:{version:MAP_VERSION,mapId:'home'},
    player:HOME_SPAWN,
    warp:{
      version:1,
      visited:['office','lobby','outside','home']
    }
  },checkHomeCollision);

  assert.equal(result.map.getCurrentMapId(),'home');
  assert.equal(result.player.x,HOME_SPAWN.x);
  assert.equal(result.player.y,HOME_SPAWN.y);
  assert.equal(result.context.warpStore.has('home'),true);
});

test('Invalid home position recovers',()=>{

  const result=restorePlayer({
    nickname:'Tester',
    map:{version:MAP_VERSION,mapId:'home'},
    player:{x:-100,y:-100,direction:'invalid'}
  },checkHomeCollision);

  assert.equal(result.map.getCurrentMapId(),'home');
  assert.equal(result.player.x,HOME_SPAWN.x);
  assert.equal(result.player.y,HOME_SPAWN.y);
});


test('Life save restored by office loader',()=>{

  const store=createLifeStore();
  store.start(1);

  const life=store.serialize();

  life.stock.meal=5;
  life.outfit='casual';

  const result=restorePlayer({
    nickname:'Tester',
    life
  });

  assert.equal(
    result.context.lifeStore.serialize().stock.meal,
    5
  );

  assert.equal(
    result.context.lifeStore.serialize().outfit,
    'casual'
  );
});


test('Research district saved position survives restore',()=>{
  const district=createMapManager({
    initialMap:RESEARCH_MAP_ID,
    availableMaps:[RESEARCH_MAP_ID]
  });

  const result=restorePlayer({
    nickname:'Tester',
    map:district.serialize(),
    player:{x:1200,y:480,direction:'right'}
  });

  assert.equal(result.map.getCurrentMapId(),RESEARCH_MAP_ID);
  assert.equal(result.player.x,1200);
  assert.equal(result.player.y,480);
  assert.equal(result.player.direction,'right');
});

test('Research district invalid position recovers safely',()=>{
  const district=createMapManager({
    initialMap:RESEARCH_MAP_ID,
    availableMaps:[RESEARCH_MAP_ID]
  });

  const result=restorePlayer({
    nickname:'Tester',
    map:district.serialize(),
    player:{x:null,y:null,direction:'invalid'}
  });

  assert.equal(result.map.getCurrentMapId(),RESEARCH_MAP_ID);
  assert.equal(result.player.x,RESEARCH_SPAWN.x);
  assert.equal(result.player.y,RESEARCH_SPAWN.y);
  assert.equal(result.player.direction,RESEARCH_SPAWN.direction);
});


for(const id of HQ_MAP_IDS){
  test(id+': office loader restores map and position',()=>{
    const original=createMapManager({
      initialMap:id,availableMaps:[id]
    });

    const result=restorePlayer({
      nickname:'Tester',
      map:original.serialize(),
      player:getHQSpawn(id)
    });

    assert.equal(result.map.getCurrentMapId(),id);
    const expected=getHQSpawn(id);
    assert.equal(result.player.x,expected.x);
    assert.equal(result.player.y,expected.y);
  });
}
