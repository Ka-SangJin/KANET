import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createExecutiveAwardStore,
  settleExecutiveAward,
  getExecutiveRankDialogue
} from '../src/executive-awards.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

function fixture() {
  const awardStore = createExecutiveAwardStore();
  const economyStore = createEconomyStore();

  const state = {
    executiveAwardStore: awardStore,
    economyStore,
    career: { xp: 8000, money: 100000 },
    executiveAwardDataValid: true,
    isTalking: true,
    dialogueChoiceOpen: true,
    currentNPC: {
      id: 'ceo',
      activity: 'executive'
    },
    gameTime: { day: 20 },
    npcAffinityStore: {
      get: () => ({ score: 100 })
    },
    getExecutiveAwardProgress: () => ({
      trainingCompleted: true,
      completedMissions: 3
    }),
    settleExecutiveAward,
    saveOffice: () => true,
    drawHUD() {},
    messages: [],
    showExecutiveAwards(message) {
      state.messages.push(message);
    }
  };

  const context = vm.createContext(state);

  for (const name of [
    'getExecutiveAwardContext',
    'claimExecutiveAward'
  ]) {
    const pattern = new RegExp(
      `^function ${name}\\([^)]*\\) \\{[\\s\\S]*?^\\}`,
      'm'
    );

    const match = source.match(pattern);

    assert.ok(match, name);
    vm.runInContext(match[0], context);
  }

  return state;
}

test('CEO awards are paid through office integration', () => {
  const state = fixture();

  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 300000);
  assert.equal(
    state.executiveAwardStore.getRecords().length, 1
  );

  assert.equal(
    state.economyStore.getHistory()[0].category,
    'bonus'
  );
});

test('All three awards can be received once', () => {
  const state = fixture();

  for (const id of [
    'excellent-employee',
    'technical-merit',
    'best-engineer'
  ]) {
    state.claimExecutiveAward(id);
    state.claimExecutiveAward(id);
  }

  assert.equal(state.career.money, 1800000);
  assert.equal(
    state.executiveAwardStore.getRecords().length, 3
  );
});

test('Other NPC cannot grant executive award', () => {
  const state = fixture();

  state.currentNPC.id = 'sales';
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
});

test('Award cannot be claimed outside dialogue', () => {
  const state = fixture();

  state.isTalking = false;
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
});

test('Traveling or meeting CEO cannot grant award', () => {
  const state = fixture();

  for (const activity of ['travel', 'meeting']) {
    state.currentNPC.activity = activity;
    state.claimExecutiveAward('excellent-employee');
  }

  assert.equal(state.career.money, 100000);
});

test('Corrupted award data blocks payment', () => {
  const state = fixture();

  state.executiveAwardDataValid = false;
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
});

test('Office uses current career XP', () => {
  const state = fixture();

  state.career.xp = 0;
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
});

test('Office uses current CEO affinity', () => {
  const state = fixture();

  state.npcAffinityStore.get = () => ({ score: 79 });

  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
});

test('Office checks completed executive missions', () => {
  const state = fixture();

  state.getExecutiveAwardProgress = () => ({
    trainingCompleted: true,
    completedMissions: 1
  });

  state.claimExecutiveAward('technical-merit');

  assert.equal(state.career.money, 100000);
});

test('Office checks training completion', () => {
  const state = fixture();

  state.getExecutiveAwardProgress = () => ({
    trainingCompleted: false,
    completedMissions: 3
  });

  state.claimExecutiveAward('best-engineer');

  assert.equal(state.career.money, 100000);
});

test('Failed save restores balance and records', () => {
  const state = fixture();

  let calls = 0;
  state.saveOffice = () => ++calls > 1;

  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 100000);
  assert.equal(
    state.executiveAwardStore.getRecords().length, 0
  );
  assert.equal(
    state.economyStore.getHistory().length, 0
  );
});

test('Persistent storage failure blocks further claims', () => {
  const state = fixture();

  state.saveOffice = () => false;
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.executiveAwardDataValid, false);

  state.saveOffice = () => true;
  state.claimExecutiveAward('best-engineer');

  assert.equal(state.career.money, 100000);
});

test('Award history prevents payment after restoration', () => {
  const state = fixture();

  state.claimExecutiveAward('excellent-employee');

  const saved = state.executiveAwardStore.serialize();
  const restored = createExecutiveAwardStore();

  assert.equal(restored.restore(saved), true);

  state.executiveAwardStore = restored;
  state.claimExecutiveAward('excellent-employee');

  assert.equal(state.career.money, 300000);
});

test('Office persistence contains award records', () => {
  assert.ok(source.includes(
    'executiveAwards: executiveAwardStore.serialize()'
  ));

  assert.ok(source.includes(
    'saved.executiveAwards ?? null'
  ));

  assert.ok(source.includes(
    'executiveAwardStore.reset();'
  ));
});

test('Rank dialogue is connected to current career', () => {
  assert.ok(source.includes(
    'getExecutiveRankDialogue(career.xp)'
  ));

  assert.notEqual(
    getExecutiveRankDialogue(0),
    getExecutiveRankDialogue(8000)
  );
});

test('Award menu uses disabled buttons for locked awards', () => {
  assert.ok(source.includes(
    '!offer.allowed || !executiveAwardDataValid'
  ));

  assert.ok(source.includes(
    'executive-claim:'
  ));
});