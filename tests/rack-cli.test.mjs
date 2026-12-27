import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

function extract(name) {
  const pattern = new RegExp(
    '^function ' + name + '\\([^\\n]*\\) \\{[\\s\\S]*?^\\}',
    'm'
  );

  const result = source.match(pattern);

  assert.ok(result, 'Missing function: ' + name);

  return result[0];
}

function createEnvironment(options = {}) {
  const config = {
    outside: true,
    transitioning: false,
    computerOpen: false,
    nearbyComputer: false,
    deviceId: 'RACK-01',
    missionStatus: 'active',
    mobile: false,
    quest: {
      dynamic: true,
      missionId: 'dynamic-test'
    },
    ...options
  };

  const calls = {
    frame: '',
    checked: 0,
    invalidated: 0,
    focused: 0
  };

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    console: {
      log() {},
      error() {}
    },

    activeQuest: config.quest,

    dynamicMissionStore: {
      get() {
        return {
          status: config.missionStatus
        };
      }
    },

    officeTransition: {
      isActive() {
        return config.transitioning;
      }
    },

    isOutsideOfficeMap() {
      return config.outside;
    },

    isComputerOpen: config.computerOpen,

    nearbyComputer: config.nearbyComputer,

    findNearbyServerDevice() {
      return config.deviceId
        ? { id: config.deviceId }
        : null;
    },

    player: {
      x: 120,
      y: 210,
      moving: true,
      walkFrame: 2
    },

    keys: new Set(['KeyW']),

    interactionUI: { hidden: false },
    computerInteraction: { hidden: false },
    computerOverlay: { hidden: true },

    computerFrame: {
      setAttribute(name, value) {
        if (name === 'src') {
          calls.frame = value;
        }
      }
    },

    document: {
      documentElement: {
        classList: {
          contains() {
            return config.mobile;
          }
        }
      }
    },

    serverSignalCache: {
      invalidate() {
        calls.invalidated++;
      }
    },

    checkMissionResult() {
      calls.checked++;
    },

    window: {
      focus() {
        calls.focused++;
      }
    }
  });

  vm.runInContext(
    [
      extract('canOpenRackCLI'),
      extract('openComputer'),
      extract('closeComputer')
    ].join('\n'),
    context
  );

  return {
    context,
    calls,
    report: {
      id: 'RACK-01',
      liveAvailable: true
    }
  };
}

test('Rack 01 - active mission permits CLI', () => {
  const { context, report } = createEnvironment();

  assert.equal(
    context.canOpenRackCLI(report),
    true
  );
});

test('Rack 02 - no mission blocks CLI', () => {
  const { context, report } = createEnvironment({
    quest: null
  });

  assert.equal(
    context.canOpenRackCLI(report),
    false
  );
});

test('Rack 03 - other device blocks CLI', () => {
  const { context } = createEnvironment();

  assert.equal(
    context.canOpenRackCLI({
      id: 'RACK-02',
      liveAvailable: true
    }),
    false
  );
});

test('Rack 04 - unavailable live data blocks CLI', () => {
  const { context, report } = createEnvironment();

  assert.equal(
    context.canOpenRackCLI({
      ...report,
      liveAvailable: false
    }),
    false
  );
});

test('Rack 05 - completed mission blocks CLI', () => {
  const { context, report } = createEnvironment({
    missionStatus: 'completed'
  });

  assert.equal(
    context.canOpenRackCLI(report),
    false
  );
});

test('Rack 06 - transition blocks CLI', () => {
  const { context, report } = createEnvironment({
    transitioning: true
  });

  assert.equal(
    context.canOpenRackCLI(report),
    false
  );
});

test('Rack 07 - duplicate connection blocked', () => {
  const { context, report } = createEnvironment({
    computerOpen: true
  });

  assert.equal(
    context.canOpenRackCLI(report),
    false
  );
});

test('Rack 08 - direct CLI opens mission', () => {
  const { context, calls } = createEnvironment();

  assert.equal(context.openComputer('rack'), true);
  assert.equal(context.isComputerOpen, true);
  assert.equal(context.computerOverlay.hidden, false);

  assert.equal(
    calls.frame,
    './lab.html?mission=dynamic-test'
  );
});

test('Rack 09 - distant rack blocks connection', () => {
  const { context } = createEnvironment({
    deviceId: null
  });

  assert.equal(
    context.openComputer('rack'),
    false
  );
});

test('Rack 10 - office computer still works', () => {
  const { context, calls } = createEnvironment({
    outside: false,
    nearbyComputer: true
  });

  assert.equal(context.openComputer(), true);

  assert.equal(
    calls.frame,
    './lab.html?mission=dynamic-test'
  );
});

test('Rack 11 - same mission URL for office and rack', () => {
  const rack = createEnvironment();

  const office = createEnvironment({
    outside: false,
    nearbyComputer: true
  });

  rack.context.openComputer('rack');
  office.context.openComputer();

  assert.equal(
    rack.calls.frame,
    office.calls.frame
  );
});

test('Rack 12 - mobile preview preserved', () => {
  const { context, calls } = createEnvironment({
    mobile: true
  });

  context.openComputer('rack');

  assert.equal(
    calls.frame,
    './lab.html?mission=dynamic-test&mobilePreview=1'
  );
});

test('Rack 13 - player movement stops', () => {
  const { context } = createEnvironment();

  context.openComputer('rack');

  assert.equal(context.player.moving, false);
  assert.equal(context.player.walkFrame, 0);
  assert.equal(context.keys.size, 0);
});

test('Rack 14 - close preserves player position', () => {
  const { context } = createEnvironment();

  context.openComputer('rack');
  context.closeComputer();

  assert.equal(context.player.x, 120);
  assert.equal(context.player.y, 210);
  assert.equal(context.isComputerOpen, false);
  assert.equal(context.computerOverlay.hidden, true);
});

test('Rack 15 - close refreshes device signal', () => {
  const { context, calls } = createEnvironment();

  context.openComputer('rack');
  context.closeComputer();

  assert.equal(calls.invalidated, 1);
});

test('Rack 16 - close checks mission result', () => {
  const { context, calls } = createEnvironment();

  context.openComputer('rack');
  context.closeComputer();

  assert.equal(calls.checked, 1);
  assert.equal(calls.frame, 'about:blank');
});

test('Rack 17 - legacy mission cannot use rack', () => {
  const { context } = createEnvironment({
    quest: {
      dynamic: false,
      missionId: 'legacy-test'
    }
  });

  assert.equal(
    context.openComputer('rack'),
    false
  );
});

test('Rack 18 - inactive mission cannot open CLI', () => {
  const { context } = createEnvironment({
    missionStatus: 'completed'
  });

  context.openComputer('rack');

  assert.equal(context.isComputerOpen, false);
  assert.equal(context.computerOverlay.hidden, true);
});