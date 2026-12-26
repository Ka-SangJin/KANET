import test from 'node:test';
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createSignal,
  classifyEvaluation,
  analyzeServerSignal,
  getServerSignal,
  createServerSignalCache,
  attachServerSignal,
  isSignalLit,
  drawRackSignal,
  drawConsoleSignal
} from '../src/server-signals.mjs';

function commands(lab, router, list) {
  for (const command of list) {
    execute(lab, router, command);
  }
}

function repairLink(lab) {
  commands(lab, 'R1', [
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end'
  ]);
}

function repairRouting(lab) {
  commands(lab, 'R1', [
    'en',
    'conf t',
    'ip route 192.168.60.0 255.255.255.0 10.0.0.2',
    'end'
  ]);

  commands(lab, 'R2', [
    'en',
    'conf t',
    'ip route 192.168.50.0 255.255.255.0 10.0.0.1',
    'end'
  ]);
}

function storage() {
  const lab = makeLab('link');

  const quest = {
    id: 'link',
    missionId: 'link',
    dynamic: true
  };

  let calls = 0;

  const store = {
    get() {
      calls++;

      return {
        id: 'link',
        status: 'active',
        working: lab
      };
    }
  };

  return {
    lab,
    quest,
    store,
    calls: () => calls
  };
}

test('Signal 01 - normal', () => {
  assert.equal(createSignal('normal').label, '정상');
});

test('Signal 02 - fault', () => {
  assert.equal(createSignal('fault').label, '통신 장애');
});

test('Signal 03 - unknown state', () => {
  assert.equal(createSignal('invalid').state, 'unknown');
});

test('Signal 04 - missing evaluation', () => {
  assert.equal(classifyEvaluation(null), 'unknown');
});

test('Signal 05 - incomplete configuration', () => {
  assert.equal(
    classifyEvaluation({
      connected: true,
      configOK: false,
      saved: true,
      success: false
    }),
    'config'
  );
});

test('Signal 06 - initial link fault', () => {
  assert.equal(
    analyzeServerSignal(makeLab('link')).state,
    'fault'
  );
});

test('Signal 07 - disabled interface', () => {
  const result = analyzeServerSignal(makeLab('link'));

  assert.equal(result.routers[0].ports[0].up, false);
});

test('Signal 08 - restored link requires save', () => {
  const lab = makeLab('link');

  repairLink(lab);

  assert.equal(analyzeServerSignal(lab).state, 'unsaved');
});

test('Signal 09 - completed link mission', () => {
  const lab = makeLab('link');

  repairLink(lab);

  execute(lab, 'R1', 'wr');

  assert.equal(analyzeServerSignal(lab).state, 'normal');
});

test('Signal 10 - routing fault with active ports', () => {
  const lab = makeLab('routing');

  const result = analyzeServerSignal(lab);

  assert.equal(result.state, 'fault');

  assert.ok(
    result.routers.every(router =>
      router.ports.every(port => port.up)
    )
  );
});

test('Signal 11 - one-way routing remains fault', () => {
  const lab = makeLab('routing');

  commands(lab, 'R1', [
    'en',
    'conf t',
    'ip route 192.168.60.0 255.255.255.0 10.0.0.2',
    'end'
  ]);

  assert.equal(analyzeServerSignal(lab).state, 'fault');
});

test('Signal 12 - repaired routing requires save', () => {
  const lab = makeLab('routing');

  repairRouting(lab);

  assert.equal(analyzeServerSignal(lab).state, 'unsaved');
});

test('Signal 13 - only one router saved', () => {
  const lab = makeLab('routing');

  repairRouting(lab);

  execute(lab, 'R1', 'wr');

  assert.equal(analyzeServerSignal(lab).state, 'unsaved');
});

test('Signal 14 - both routers saved', () => {
  const lab = makeLab('routing');

  repairRouting(lab);

  execute(lab, 'R1', 'wr');
  execute(lab, 'R2', 'wr');

  assert.equal(analyzeServerSignal(lab).state, 'normal');
});

test('Signal 15 - no mission standby', () => {
  assert.equal(getServerSignal(null, null).state, 'standby');
});

test('Signal 16 - training mission standby', () => {
  assert.equal(
    getServerSignal({ dynamic: false }, null).state,
    'standby'
  );
});

test('Signal 17 - missing storage', () => {
  const { quest } = storage();

  assert.equal(getServerSignal(quest, null).state, 'unknown');
});

test('Signal 18 - active record', () => {
  const { quest, store } = storage();

  assert.equal(getServerSignal(quest, store).state, 'fault');
});

test('Signal 19 - corrupted lab', () => {
  assert.equal(analyzeServerSignal({}).state, 'unknown');
});

test('Signal 20 - empty routers', () => {
  assert.equal(
    analyzeServerSignal({ routers: [] }).state,
    'unknown'
  );
});

test('Signal 21 - cache prevents repeated reads', () => {
  const env = storage();

  const cache = createServerSignalCache({
    now: () => 100
  });

  for (let i = 0; i < 100; i++) {
    cache.read(env.quest, env.store);
  }

  assert.equal(env.calls(), 1);
});

test('Signal 22 - cache expiration', () => {
  const env = storage();

  let time = 0;

  const cache = createServerSignalCache({
    now: () => time
  });

  cache.read(env.quest, env.store);

  time = 1001;

  cache.read(env.quest, env.store);

  assert.equal(env.calls(), 2);
});

test('Signal 23 - cache invalidation', () => {
  const env = storage();

  const cache = createServerSignalCache();

  cache.read(env.quest, env.store);
  cache.invalidate();
  cache.read(env.quest, env.store);

  assert.equal(env.calls(), 2);
});

test('Signal 24 - forced refresh', () => {
  const env = storage();

  const cache = createServerSignalCache();

  cache.read(env.quest, env.store);
  cache.read(env.quest, env.store, true);

  assert.equal(env.calls(), 2);
});

test('Signal 25 - invalid cache interval', () => {
  assert.throws(() => {
    createServerSignalCache({ interval: 0 });
  });
});

test('Signal 26 - password exclusion', () => {
  const lab = makeLab('link');

  lab.routers[0].enablePassword = 'PRIVATE_TEST';

  const result = JSON.stringify(
    analyzeServerSignal(lab)
  );

  assert.equal(result.includes('PRIVATE_TEST'), false);
});

test('Signal 27 - original network unchanged', () => {
  const lab = makeLab('routing');

  const original = JSON.stringify(lab);

  analyzeServerSignal(lab);

  assert.equal(JSON.stringify(lab), original);
});

test('Signal 28 - warning LED blinking', () => {
  const signal = createSignal('fault');

  assert.equal(isSignalLit(signal, 0), true);
  assert.equal(isSignalLit(signal, 450), false);
  assert.equal(isSignalLit(signal, 900), true);
});

test('Signal 29 - device panel integration', () => {
  const report = {
    liveAvailable: true,
    information: []
  };

  const signal = analyzeServerSignal(makeLab('routing'));

  const result = attachServerSignal(report, signal);

  assert.equal(result.status, '통신 장애');
  assert.equal(result.information[0][1], '통신 실패');
});

test('Signal 30 - signal rendering', () => {
  let rectangles = 0;

  const ctx = {
    save() {},
    restore() {},
    fillText() {},

    fillRect() {
      rectangles++;
    }
  };

  const signal = analyzeServerSignal(makeLab('routing'));

  drawRackSignal(ctx, signal, 100);
  drawConsoleSignal(ctx, signal, 100);

  assert.ok(rectangles > 10);
});