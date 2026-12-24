import assert from 'node:assert/strict';

import {
  generateMission
} from '../src/mission-generator.mjs';

import {
  execute,
  evaluate,
  claim,
  initialProgress
} from '../src/engine.mjs';

const TEST_COUNT = 1000;

const stats = {
  link: 0,
  address: 0,
  routing: 0,
  complex: 0,
  'multi-3': 0,
  'multi-4': 0
};

const missionIds = new Set();

let passed = 0;
let failed = 0;

function runCommands(lab, routerId, commands) {
  for (const command of commands) {
    const output = execute(
      lab,
      routerId,
      command
    );

    const error = output.find(
      line =>
        line.startsWith('%') &&
        !line.startsWith('%LINK')
    );

    if (error) {
      throw new Error(
        `${routerId}: ${command} → ${error}`
      );
    }
  }
}

function solveMission(lab) {
  const requirements = lab.requirements;

  for (const router of lab.routers) {
    const commands = [
      'enable',
      'configure terminal'
    ];

    const interfaces =
      (requirements.interfaces ?? []).filter(
        req => req.routerId === router.id
      );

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
      (requirements.routes ?? []).filter(
        req => req.routerId === router.id
      );

    for (const req of routes) {
      commands.push(
        `ip route ${req.network} ${req.mask} ${req.via}`
      );
    }

    commands.push('end');

    runCommands(
      lab,
      router.id,
      commands
    );
  }
}

function saveMission(lab) {
  for (const routerId of lab.required) {
    runCommands(lab, routerId, [
      'copy running-config startup-config'
    ]);
  }
}

console.log('====================================');
console.log('Router Academy Mission Engine Test');
console.log('====================================');

for (let i = 0; i < TEST_COUNT; i++) {
  const xp = [0, 400, 800, 1900][i % 4];

  const lab = generateMission(xp);

  try {
    assert.equal(
      missionIds.has(lab.id),
      false,
      'Duplicate mission ID'
    );

    missionIds.add(lab.id);

    assert.ok(
      lab.requirements.interfaces?.length ||
      lab.requirements.routes?.length,
      'Missing requirements'
    );

    const maxDifficulty =
  xp >= 1900 ? 4 :
  xp >= 800 ? 3 :
  xp >= 400 ? 2 : 1;

assert.ok(
  lab.difficulty <= maxDifficulty,
  'Rank restriction failed'
);

    const before = evaluate(lab);

    assert.equal(
      before.connected,
      false,
      'Initial network must be broken'
    );

    assert.equal(
      before.success,
      false,
      'Mission already completed'
    );

    solveMission(lab);

    const repaired = evaluate(lab);

    assert.equal(
      repaired.connected,
      true,
      'Network repair failed'
    );

    assert.equal(
      repaired.configOK,
      true,
      'Configuration check failed'
    );

    assert.equal(
      repaired.success,
      false,
      'Unsaved configuration accepted'
    );

    saveMission(lab);

    const after = evaluate(lab);

    assert.equal(
      after.success,
      true,
      'Mission completion failed'
    );

    const progress = initialProgress();

    assert.equal(
      claim(progress, lab),
      true,
      'Reward claim failed'
    );

    assert.equal(
      progress.xp,
      lab.xp,
      'Incorrect XP reward'
    );

    assert.equal(
      claim(progress, lab),
      false,
      'Duplicate reward accepted'
    );

    assert.equal(
      progress.xp,
      lab.xp,
      'Duplicate XP awarded'
    );

    stats[lab.templateId]++;
    passed++;

  } catch (error) {
    failed++;

    console.error(
      `FAIL ${i + 1}:`,
      lab.title,
      error.message
    );
  }
}

console.log('');
console.log('Mission Distribution');
console.log('--------------------');
console.table(stats);

console.log('Total:', TEST_COUNT);
console.log('Passed:', passed);
console.log('Failed:', failed);

console.log(
  'Success Rate:',
  `${(passed / TEST_COUNT * 100).toFixed(2)}%`
);

if (failed > 0) {
  process.exitCode = 1;
}