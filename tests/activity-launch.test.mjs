import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

import {
  findNearbyActivity,
  ACTIVITY_STATIONS
} from '../src/activity-stations.mjs';

import {
  getMinigamesByMap
} from '../src/minigame-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

function extract(name) {
  const pattern = new RegExp(
    '^function '+name+'\\([^\\n]*\\) \\{[\\s\\S]*?^\\}',
    'm'
  );

  const match = source.match(pattern);

  assert.ok(match,name);

  return match[0];
}

function setup(mapId='lounge') {
  const context = vm.createContext({
    selectedActivityGameId: null,
    minigamePanel: {hidden:true},
    player: {x:0,y:0},
    allowed: true,
    findNearbyActivity,
    getMinigamesByMap,

    officeMapManager: {
      getCurrentMap:()=>({id:mapId}),
      getCurrentMapId:()=>mapId
    }
  });

  vm.runInContext(`
    function canOpenMinigamePanel() {
      return allowed &&
        getCurrentMinigames().length > 0;
    }

    function openMinigamePanel() {
      minigamePanel.hidden = false;
    }

    ${extract('getCurrentMinigames')}
    ${extract('openActivityGame')}
    ${extract('openNearbyActivity')}
  `,context);

  return context;
}

test('Coffee machine only offers coffee game',()=>{
  const ctx=setup();

  assert.equal(
    ctx.openActivityGame('lounge-coffee'),
    true
  );

  assert.equal(ctx.getCurrentMinigames().length,1);

  assert.equal(
    ctx.getCurrentMinigames()[0].id,
    'lounge-coffee'
  );
});

test('Memory table only offers memory game',()=>{
  const ctx=setup();

  assert.equal(
    ctx.openActivityGame('lounge-memory'),
    true
  );

  assert.equal(ctx.getCurrentMinigames().length,1);

  assert.equal(
    ctx.getCurrentMinigames()[0].id,
    'lounge-memory'
  );
});

test('Wrong map game rejected',()=>{
  const ctx=setup();

  assert.equal(
    ctx.openActivityGame('restroom-hygiene'),
    false
  );

  assert.equal(ctx.minigamePanel.hidden,true);
});

test('Blocked gameplay rejected',()=>{
  const ctx=setup();

  ctx.allowed=false;

  assert.equal(
    ctx.openActivityGame('lounge-coffee'),
    false
  );
});

test('Open panel cannot change activity',()=>{
  const ctx=setup();

  ctx.openActivityGame('lounge-coffee');

  assert.equal(
    ctx.openActivityGame('lounge-memory'),
    false
  );

  assert.equal(
    ctx.selectedActivityGameId,
    'lounge-coffee'
  );
});

test('Distant player cannot open activity',()=>{
  const ctx=setup();

  ctx.player={x:-1000,y:-1000};

  assert.equal(ctx.openNearbyActivity(),false);
  assert.equal(ctx.minigamePanel.hidden,true);
});

for(const station of ACTIVITY_STATIONS) {
  test(`${station.objectId}: correct activity opens`,()=>{
    const ctx=setup(station.mapId);

    ctx.player={
      x:station.x+station.width/2-16,
      y:station.bottom-40
    };

    assert.equal(ctx.openNearbyActivity(),true);

    assert.equal(
      ctx.selectedActivityGameId,
      station.gameId
    );

    assert.equal(ctx.getCurrentMinigames().length,1);
  });
}

test('Launch checks selected activity',()=>{
  assert.ok(
    extract('launchMinigame').includes(
      '!getCurrentMinigames().some(game => game.id === id)'
    )
  );
});

test('Closing panel resets selected activity',()=>{
  assert.ok(
    extract('closeMinigamePanel').includes(
      'selectedActivityGameId = null;'
    )
  );
});