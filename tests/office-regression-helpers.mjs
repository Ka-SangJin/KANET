// STEP 108-A: run the real office entry points against small, isolated VM fixtures.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {isCommunityMap} from '../src/community.mjs';
import {isTowerMap} from '../src/tower.mjs';
import {isResearchFacility} from '../src/research-district.mjs';

function extract(source, name) {
  const match = source.match(new RegExp(`^function ${name}\\(`, 'm'));
  assert.ok(match, `Missing office function: ${name}`);
  const tail = source.slice(match.index);
  // Older source contains unindented nested braces. Parse each candidate
  // without executing it; the first complete declaration is the function.
  for (const end of tail.matchAll(/^}[ \t]*\r?$/gm)) {
    const candidate = tail.slice(0, end.index + end[0].length);
    try {
      new vm.Script(candidate);
      return candidate;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  assert.fail(`Incomplete office function: ${name}`);
}

function run(source, name, context, args = '') {
  vm.runInNewContext(
    extract(source, name) + '\n' + name + '(' + args + ');',
    context, { timeout: 1000 }
  );
}

export function assertPanelPauses(source, panel) {
  const calls = [];
  const keys = new Set(['KeyW', 'ArrowRight']);
  const player = { x: 50, y: 80, moving: true, walkFrame: 3 };
  const context = {
    kanetMobileControls: null, lastTime: 0, keys, player,
    homeSleepUI: { isOpen: () => false },
    lifeUI: { isOpen: () => false },
    cafeteriaPanel: { hidden: panel !== 'cafeteria' },
    meetingPanel: { hidden: panel !== 'meeting' },
    render: () => calls.push('render'),
    requestAnimationFrame: fn => {
      assert.equal(fn.name, 'gameLoop');
      calls.push('next-frame');
    }
  };
  run(source, 'gameLoop', context, '1000');
  assert.equal(context.lastTime, 1000);
  assert.equal(keys.size, 0);
  assert.equal(player.moving, false);
  assert.equal(player.walkFrame, 0);
  assert.equal(player.x, 50);
  assert.equal(player.y, 80);
  assert.deepEqual(calls, ['render', 'next-frame']);
}

export function renderOfficeFrame(source) {
  const calls = [];
  const background = [];
  const note = name => () => calls.push(name);
  const constant = name => {
    const match = source.match(new RegExp(`^const ${name}\\s*=\\s*(\\d+)\\s*;`, 'm'));
    assert.ok(match, `Missing viewport constant: ${name}`);
    return Number(match[1]);
  };
  const width = constant('WORLD_WIDTH');
  const height = constant('WORLD_HEIGHT');
  let depth = 0;
  const context = {
    WORLD_WIDTH: width, WORLD_HEIGHT: height,
    homeSleepUI: { update: note('homeSleepUI') },
    lifeUI: { update: note('lifeUI') },
    titleScreen: { hidden: true }, isTalking: false,
    officeTransition: { isActive: () => false },
    roomNPCStore: { syncLiveSchedule: note('syncLiveSchedule') },
    gameTime: { hour: 9, minute: 0 },
    officeMapManager: { getCurrentMapId: () => 'office' },
    isCommunityMap,
    isTowerMap,
    isResearchFacility,
    isOutsideOfficeMap: () => false,
    player: { x: 304, y: 82 },
    getOfficeCamera: () => ({ x: 0, y: 0 }),
    rect: (...args) => background.push(args),
    ctx: {
      save: () => { depth++; },
      restore: () => { depth--; },
      translate: () => {}
    }
  };
  for (const name of [
    'updateMeetingAccess', 'updateConditionHUD', 'updateCafeteriaAccess',
    'updateLoungeAccess', 'updateRestroomAccess', 'updateEconomyAccess',
    'updateCareerAccess', 'updateMinigameAccess',
    'drawFloor', 'drawWalls', 'drawDoor', 'drawFurniture'
  ]) context[name] = note(name);
  run(source, 'render', context);
  assert.equal(depth, 0, 'Canvas save/restore must balance');
  assert.ok(calls.includes('drawFurniture'));
  return { calls, background, width, height };
}

export function assertNewGameReset(source) {
  const calls = [];
  const note = name => () => calls.push(name);
  const keys = new Set(['KeyW']);
  const player = { x: 99, y: 99, moving: true, walkFrame: 3 };
  const gameTime = { day: 5, hour: 20, minute: 12 };
  const career = { xp: 100, money: 50000 };
  const context = {
    serverSignalCache: { invalidate: note('serverSignalCache.invalidate') },
    localStorage: { removeItem: key => calls.push('remove:' + key) },
    OFFICE_SAVE_KEY: 'router-academy-office-v1',
    updateMapTransitionOverlay: note('updateMapTransitionOverlay'),
    warpUI: { close: note('warpUI.close') },
    executiveAwardDataValid: false,
    resetQuests: note('resetQuests'),
    loadCareer: note('loadCareer'),
    career, player, gameTime, npcs: [],
    pendingPromotion: {}, nearbyNPC: {}, nearbyComputer: {},
    keys, console: { log() {} }
  };
  const stores = [
    'officeMapManager', 'roomNPCStore', 'officeTransition', 'npcAffinityStore',
    'meetingStore', 'conditionStore', 'loungeStore', 'cafeStore', 'lifeStore',
    'warpStore', 'restroomStore', 'economyStore', 'minigameStore', 'executiveAwardStore'
  ];
  for (const name of stores) context[name] = { reset: note(name + '.reset') };
  run(source, 'resetGameProgress', context);
  for (const call of [
    ...stores.map(name => name + '.reset'),
    'warpUI.close', 'serverSignalCache.invalidate',
    'updateMapTransitionOverlay', 'remove:router-academy-v1',
    'remove:router-academy-office-v1', 'resetQuests', 'loadCareer'
  ]) {
    assert.equal(calls.filter(x => x === call).length, 1, call);
  }
  const order = ['loungeStore.reset', 'cafeStore.reset', 'lifeStore.reset',
    'warpStore.reset', 'warpUI.close', 'restroomStore.reset'];
  for (let i = 1; i < order.length; i++) {
    assert.ok(calls.indexOf(order[i-1]) < calls.indexOf(order[i]), order[i]);
  }
  assert.equal(career.xp, 0);
  assert.equal(career.money, 0);
  assert.equal(gameTime.day, 1);
  assert.equal(gameTime.hour, 9);
  assert.equal(gameTime.minute, 0);
  assert.equal(player.moving, false);
  assert.equal(player.walkFrame, 0);
  assert.equal(keys.size, 0);
  assert.equal(context.pendingPromotion, null);
  assert.equal(context.nearbyNPC, null);
  assert.equal(context.nearbyComputer, null);
  assert.equal(context.executiveAwardDataValid, true);
}