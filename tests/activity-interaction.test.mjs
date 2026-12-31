import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  ACTIVITY_STATIONS,
  findNearbyActivity
} from '../src/activity-stations.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

function extract(name) {
  const pattern = new RegExp(
    '^function '+name+'\\([^\\n]*\\) \\{[\\s\\S]*?^\\}',
    'm'
  );

  const result = source.match(pattern)?.[0];

  assert.ok(result,name);
  return result;
}

function setup(station) {
  const calls = [];

  const context = vm.createContext({
    player: {
      x: station.x + station.width/2 - 16,
      y: station.bottom - 36
    },

    selectedActivityGameId: station.gameId,
    minigamePanel: {hidden:true},

    officeMapManager: {
      getCurrentMapId:()=>station.mapId
    },

    findNearbyActivity,

    canOpenMinigamePanel:()=>true,

    findNearbyServerDevice:()=>({
      id:station.objectId
    }),

    closeMinigamePanel() {
      calls.push('close');
    },

    openRestroom() {
      calls.push('restroom');
    },

    openLounge() {
      calls.push('lounge');
    },

    openCafeteria() {
      calls.push('cafeteria');
    },

    serverDevicePanel: {
      open(id) {
        calls.push(id);
      }
    }
  });

  vm.runInContext([
    extract('getNearbyActivityStation'),
    extract('openActivityUtility')
  ].join('\n'),context);

  return {context,calls};
}

for(const station of ACTIVITY_STATIONS) {
  test(`${station.objectId}: interaction detected`,()=>{
    const {context}=setup(station);

    assert.equal(
      context.getNearbyActivityStation()?.gameId,
      station.gameId
    );
  });

  test(`${station.objectId}: blocked while panel open`,()=>{
    const {context}=setup(station);

    context.minigamePanel.hidden=false;

    assert.equal(
      context.getNearbyActivityStation(),
      null
    );
  });

  test(`${station.objectId}: distant utility rejected`,()=>{
    const {context,calls}=setup(station);

    context.player.x=-1000;

    assert.equal(
      context.openActivityUtility(station.gameId),
      false
    );

    assert.equal(calls.length,0);
  });
}

const utilities = {
  'restroom-hygiene':'restroom',
  'lounge-coffee':'lounge',
  'cafeteria-order':'cafeteria',
  'server-cabling':'RACK-02',
  'server-diagnosis':'NOC-01'
};

for(const [id,expected] of Object.entries(utilities)) {
  test(`${id}: original utility preserved`,()=>{
    const station=ACTIVITY_STATIONS.find(
      item=>item.gameId===id
    );

    const {context,calls}=setup(station);

    assert.equal(
      context.openActivityUtility(id),
      true
    );

    assert.deepEqual(calls,['close',expected]);
  });
}

test('Wrong activity utility rejected',()=>{
  const station=ACTIVITY_STATIONS[0];
  const {context,calls}=setup(station);

  assert.equal(
    context.openActivityUtility('lounge-coffee'),
    false
  );

  assert.equal(calls.length,0);
});

test('Door interaction retains priority',()=>{
  const code=extract('handleDoorInteraction');

  assert.ok(
    code.indexOf('const door = getNearbyOfficeDoor()') <
    code.indexOf('openNearbyActivity()')
  );
});

test('Repeated E key does not start activity',()=>{
  assert.ok(
    /!event\.repeat\s*&&\s*openNearbyActivity\(\)/
      .test(extract('handleDoorInteraction'))
  );
});

test('Physical activity prompt connected',()=>{
  assert.ok(
    extract('updateDoorInteraction').includes(
      'renderActivityPrompt('
    )
  );
});

test('Global minigame button stays hidden',()=>{
  assert.ok(
    /#minigame-open\s*\{\s*display:\s*none\s*!important/
      .test(html)
  );

  assert.ok(
    !source.includes(
      "minigameOpenButton.addEventListener("
    )
  );
});

test('Closing activity does not restore global button',()=>{
  assert.ok(
    extract('closeMinigamePanel').includes(
      'minigameOpenButton.hidden = true;'
    )
  );
});