import assert from 'node:assert/strict';

import {
  createMissionStore
} from '../src/mission-store.mjs';

import {
  createMissionDispatcher
} from '../src/mission-dispatcher.mjs';

import {
  execute,
  evaluate
} from '../src/engine.mjs';

const memory = new Map();

const storage = {
  getItem(key) {
    return memory.get(key) ?? null;
  },

  setItem(key, value) {
    memory.set(key, String(value));
  },

  removeItem(key) {
    memory.delete(key);
  }
};

// 사무실과 CLI가 별도로 실행되는 상황
const office = createMissionDispatcher(storage);
const cli = createMissionStore(storage);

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

const TEST_COUNT = 100;

let passed = 0;
let failed = 0;

console.log('====================================');
console.log('Router Academy Integration Test');
console.log('====================================');

for (let i = 0; i < TEST_COUNT; i++) {
  try {
    const xp = [0, 400, 800, 1900][i % 4];

    // 사무실에서 업무 배정
    const quest = office.dispatch(xp);

    assert.equal(quest.status, 'available');

    // 업무 수락
    assert.equal(
      office.acceptQuest(quest.id),
      true
    );

    // CLI에서 최신 미션 불러오기
    const lab = cli.getLab(quest.id);

    assert.ok(lab);

    assert.equal(
      cli.get(quest.id).status,
      'active'
    );

    // 해결 전 완료 방지
    assert.equal(
      office.completeQuest(quest.id),
      false
    );

    assert.equal(
      evaluate(lab).success,
      false
    );

    // 네트워크 장애 해결
    solveMission(lab);

    assert.equal(
      evaluate(lab).connected,
      true
    );

    assert.equal(
      cli.saveLab(quest.id, lab),
      true
    );

    // 설정 저장 전 완료 방지
    assert.equal(
      office.completeQuest(quest.id),
      false
    );

    // 라우터 설정 저장
    saveConfiguration(lab);

    assert.equal(
      cli.saveLab(quest.id, lab),
      true
    );

    // 사무실에서 해결 상태 확인
    assert.equal(
      office.isQuestSolved(quest.id),
      true
    );

    assert.equal(
      office.getActiveQuest().stage,
      1
    );

    // NPC 완료 보고
    assert.equal(
      office.completeQuest(quest.id),
      true
    );

    assert.equal(
      cli.get(quest.id).status,
      'completed'
    );

    // 중복 완료 방지
    assert.equal(
      office.completeQuest(quest.id),
      false
    );

    assert.equal(
      office.getActiveQuest(),
      null
    );

    passed++;
  } catch (error) {
    failed++;

    console.error(
      `FAIL ${i + 1}:`,
      error.message
    );

    break;
  }
}

console.log('');
console.log('Total:', TEST_COUNT);
console.log('Passed:', passed);
console.log('Failed:', failed);

console.log(
  'Success Rate:',
  `${(passed / TEST_COUNT * 100).toFixed(2)}%`
);

console.log('');
console.log('Mission Store Statistics');
console.table(cli.getStats());

if (failed > 0) {
  process.exitCode = 1;
}