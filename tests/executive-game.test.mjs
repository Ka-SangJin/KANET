import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createMissionStore
} from '../src/mission-store.mjs';

import {
  createMissionDispatcher
} from '../src/mission-dispatcher.mjs';

import {
  EXECUTIVE_MISSIONS
} from '../src/mission-generator.mjs';

import {
  execute,
  evaluate
} from '../src/engine.mjs';

function memoryStorage() {
  const data = new Map();

  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

function solveMission(lab) {
  const requirements = lab.requirements;

  for (const router of lab.routers) {
    const commands = [
      'enable',
      'configure terminal'
    ];

    const interfaces =
      (requirements.interfaces ?? [])
        .filter(req => req.routerId === router.id);

    for (const req of interfaces) {
      commands.push(`interface ${req.port}`);

      if (req.ip && req.mask) {
        commands.push(
          `ip address ${req.ip} ${req.mask}`
        );
      }

      if (req.up === true) {
        commands.push('no shutdown');
      }

      commands.push('exit');
    }

    const routes =
      (requirements.routes ?? [])
        .filter(req => req.routerId === router.id);

    for (const req of routes) {
      commands.push(
        `ip route ${req.network} ${req.mask} ${req.via}`
      );
    }

    commands.push('end');

    for (const command of commands) {
      execute(lab, router.id, command);
    }
  }
}

function saveConfiguration(lab) {
  for (const id of lab.required) {
    execute(
      lab,
      id,
      'copy running-config startup-config'
    );
  }
}



for (const definition of EXECUTIVE_MISSIONS) {
  test(`${definition.id}: 200 full CLI scenarios`, () => {
    for (let i = 0; i < 200; i++) {
      const storage = memoryStorage();

      const office = createMissionDispatcher(storage);
      const cli = createMissionStore(storage);

      const quest = office.dispatchExecutive(
        definition.id, 8000, 100
      );

      assert.ok(quest);
      assert.equal(quest.npcId, 'ceo');
      assert.equal(office.acceptQuest(quest.id), true);

      const lab = cli.getLab(quest.id);

      assert.equal(
        lab.routers.length,
        definition.routers
      );

      assert.equal(evaluate(lab).success, false);
      assert.equal(office.completeQuest(quest.id), false);

      solveMission(lab);

      assert.equal(evaluate(lab).connected, true);
      assert.equal(cli.saveLab(quest.id, lab), true);
      assert.equal(office.completeQuest(quest.id), false);

      saveConfiguration(lab);

      assert.equal(cli.saveLab(quest.id, lab), true);
      assert.equal(evaluate(lab).success, true);

      const restored = createMissionDispatcher(storage);

      assert.equal(restored.getActiveQuest().stage, 1);
      assert.equal(restored.getActiveQuest().npcId, 'ceo');
      assert.equal(restored.completeQuest(quest.id), true);
      assert.equal(restored.completeQuest(quest.id), false);

      assert.equal(
        restored.dispatchExecutive(
          definition.id, 8000, 100
        ),
        null
      );

      assert.equal(restored.getActiveQuest(), null);
    }
  });
}

const storage = memoryStorage();
globalThis.localStorage = storage;

const questSystem = await import('../src/quest.mjs');

function prepareCareer(xp = 8000) {
  questSystem.resetQuests();

  storage.setItem(
    'router-academy-v1',
    JSON.stringify({ xp, completed: [] })
  );

  const ids = [
    'sales_network',
    'server_network',
    'branch_network',
    'internet_network',
    'routing_error',
    'device_inventory'
  ];

  storage.setItem(
    'router-academy-quests-v1',
    JSON.stringify({
      activeQuestId: null,
      quests: ids.map(id => ({
        id,
        status: 'completed',
        stage: 2
      }))
    })
  );

  questSystem.loadQuests();
}

test('Training required for executive offers', () => {
  questSystem.resetQuests();

  assert.ok(
    questSystem.getExecutiveOffers(100)
      .every(offer => !offer.allowed)
  );

  assert.equal(
    questSystem.requestExecutiveQuest('emergency', 100),
    null
  );
});

test('Executive offer rank restrictions', () => {
  prepareCareer(1900);

  const offers = questSystem.getExecutiveOffers(100);

  assert.equal(offers[0].allowed, true);
  assert.equal(offers[1].allowed, false);
  assert.equal(offers[2].allowed, false);
});

test('Executive offer affinity restrictions', () => {
  prepareCareer();

  const offers = questSystem.getExecutiveOffers(29);

  assert.equal(offers[0].allowed, true);
  assert.equal(offers[1].allowed, false);
  assert.equal(offers[2].allowed, false);
});

test('Acceptance revalidates affinity', () => {
  prepareCareer();

  const quest = questSystem.requestExecutiveQuest(
    'expansion', 30
  );

  assert.ok(quest);
  assert.equal(questSystem.acceptQuest(quest.id, 29), false);
  assert.equal(questSystem.acceptQuest(quest.id, 30), true);

  assert.equal(questSystem.activeQuest.npcId, 'ceo');
});

test('CEO does not automatically offer normal missions', () => {
  prepareCareer();

  assert.equal(questSystem.getQuestByNPC('ceo'), null);
});

test('Active mission blocks other executive offers', () => {
  prepareCareer();

  const quest = questSystem.requestExecutiveQuest(
    'emergency', 100
  );

  assert.equal(questSystem.acceptQuest(quest.id, 100), true);

  assert.ok(
    questSystem.getExecutiveOffers(100)
      .every(offer => !offer.allowed)
  );
});

test('Executive quest restores after reload', () => {
  prepareCareer();

  const quest = questSystem.requestExecutiveQuest(
    'enterprise', 100
  );

  assert.equal(questSystem.acceptQuest(quest.id, 100), true);

  questSystem.loadQuests();

  assert.equal(questSystem.activeQuest.id, quest.id);
  assert.equal(questSystem.activeQuest.npcId, 'ceo');
});

test('Executive quest full completion lifecycle', () => {
  prepareCareer();

  const quest = questSystem.requestExecutiveQuest(
    'enterprise', 100
  );

  assert.equal(questSystem.acceptQuest(quest.id, 100), true);

  const cli = createMissionStore(storage);
  const lab = cli.getLab(quest.id);

  solveMission(lab);
  saveConfiguration(lab);

  assert.equal(cli.saveLab(quest.id, lab), true);

  questSystem.syncActiveQuest();

  assert.equal(questSystem.activeQuest.stage, 1);
  assert.equal(questSystem.advanceQuest(), true);

  const completed = questSystem.completeQuest();

  assert.equal(completed.id, quest.id);
  assert.equal(completed.executive, true);
  assert.equal(questSystem.completeQuest(), null);

  const offer = questSystem.getExecutiveOffers(100)
    .find(item => item.id === 'enterprise');

  assert.equal(offer.allowed, false);
  assert.equal(offer.reason, 'completed');
});

test('Office connects executive dialogue and acceptance', () => {
  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  for (const marker of [
    'function showExecutiveOffers()',
    'requestExecutiveQuest(',
    'executive-advice',
    'acceptQuest(offeredQuest.id, affinity)',
    'npc?.id === activeQuest.npcId'
  ]) {
    assert.ok(source.includes(marker), marker);
  }
});