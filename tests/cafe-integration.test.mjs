import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  ROOM_NPC_DEFINITIONS,
  createRoomNPCStore
} from '../src/room-npcs.mjs';

import {
  getNPCSchedule
} from '../src/npc-schedule.mjs';

import {
  getDialogueChoices,
  createContextualDialogue
} from '../src/npc-dialogue.mjs';

import {
  checkCafeCollision
} from '../src/cafe.mjs';

import {
  CAFE_MENU,
  createCafeStore,
  purchaseCafeItem
} from '../src/cafe-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const barista=ROOM_NPC_DEFINITIONS.find(
  npc=>npc.id==='barista'
);

test('Barista registration',()=>{
  assert.ok(barista);
  assert.equal(barista.mapId,'cafe');
});

test('Barista safe position',()=>{
  assert.equal(
    checkCafeCollision(barista.x,barista.y),
    false
  );
});

test('Barista schedule throughout day',()=>{
  for(let hour=0;hour<24;hour++) {
    const schedule=getNPCSchedule('barista',hour);

    assert.equal(schedule.mapId,'cafe');

    assert.equal(
      schedule.activity,
      hour>=8&&hour<22
        ?'barista-service'
        :'cafe-closed'
    );
  }
});

test('All room NPCs have schedules',()=>{
  for(const npc of ROOM_NPC_DEFINITIONS) {
    assert.ok(getNPCSchedule(npc.id,9),npc.id);
  }
});

test('Barista is present in cafe',()=>{
  const store=createRoomNPCStore();

  assert.ok(
    store.getNPCs('cafe').some(
      npc=>npc.id==='barista'
    )
  );
});

test('Barista contextual dialogue',()=>{
  const lines=createContextualDialogue({
    npc:{...barista,activity:'barista-service'},
    nickname:'Engineer'
  });

  assert.ok(lines.length>=2);
});

test('Barista dialogue choices',()=>{
  const choices=getDialogueChoices(barista);

  assert.ok(choices.some(c=>c.id==='close'));
});

test('Cafe purchase and persistent state',()=>{
  const career={money:30000};
  const economyStore=createEconomyStore();
  const conditionStore=createConditionStore();
  const cafeStore=createCafeStore();

  conditionStore.restore({
    version:1,energy:30,fatigue:70
  });

  let saved;

  const result=purchaseCafeItem({
    id:'latte',
    career,
    economyStore,
    conditionStore,
    cafeStore,
    mapId:'cafe',
    day:1,
    hour:10,
    save(){
      saved=JSON.parse(JSON.stringify({
        money:career.money,
        condition:conditionStore.serialize(),
        economy:economyStore.serialize(),
        cafe:cafeStore.serialize()
      }));

      return true;
    }
  });

  assert.equal(result.success,true);
  assert.equal(saved.money,25500);

  const restoredCafe=createCafeStore();
  const restoredEconomy=createEconomyStore();
  const restoredCondition=createConditionStore();

  assert.ok(restoredCafe.restore(saved.cafe));
  assert.ok(restoredEconomy.restore(saved.economy));
  assert.ok(restoredCondition.restore(saved.condition));

  assert.equal(
    restoredCafe.getRemaining('americano',610),
    20
  );

  assert.equal(
    restoredEconomy.getSummary().totalExpense,
    4500
  );

  assert.equal(
    restoredCondition.getState().energy,
    45
  );
});

test('Office integration anchors',()=>{
  const source=fs.readFileSync(
    new URL('../src/office.mjs',import.meta.url),
    'utf8'
  );

  for(const token of [
    'const cafeStore = createCafeStore()',
    'cafe: cafeStore.serialize()',
    'cafeStore.restore(saved.cafe',
    'cafeStore.reset()',
    'function showCafeMenu(',
    'function buyCafeMenuItem(',
    'purchaseCafeItem({',
    "npc.id === 'barista'"
  ]) {
    assert.ok(source.includes(token),token);
  }
});

test('Menu contains six products',()=>{
  assert.equal(CAFE_MENU.length,6);
});