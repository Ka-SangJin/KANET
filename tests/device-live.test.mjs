import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getRoomReport
} from '../src/device-live.mjs';

import {
  getDeviceStatusType,
  getMetricColor
} from '../src/device-monitor.mjs';

function setup() {
  const quest = {
    id: 'dynamic-test',
    missionId: 'dynamic-test',
    dynamic: true
  };

  const record = {
    id: 'dynamic-test',
    title: '사내 네트워크 장애',
    status: 'active',

    working: {
      id: 'dynamic-test',

      routers: [
        {
          id: 'R1',

          ports: [
            {
              name: 'g0/0',
              ip: '192.168.10.1',
              mask: '255.255.255.0',
              up: false
            },
            {
              name: 'g0/1',
              ip: '192.168.20.1',
              mask: '255.255.255.0',
              up: true
            }
          ],

          saved: false,
          routes: [],

          enablePassword: 'PRIVATE_VALUE'
        }
      ]
    }
  };

  const store = {
    get(id) {
      return id === record.id ? record : null;
    }
  };

  function report(id = 'RACK-01') {
    return getRoomReport(id, quest, store);
  }

  return {
    quest,
    record,
    store,
    report,
    router: record.working.routers[0]
  };
}

test('Live 01 - dynamic data enabled', () => {
  assert.equal(setup().report().simulated, false);
});

test('Live 02 - mission linked', () => {
  assert.equal(setup().report().liveAvailable, true);
});

test('Live 03 - correct mission ID', () => {
  assert.equal(setup().report().missionId, 'dynamic-test');
});

test('Live 04 - router count', () => {
  assert.equal(setup().report().statistics.routerCount, 1);
});

test('Live 05 - total ports', () => {
  assert.equal(setup().report().statistics.totalPorts, 2);
});

test('Live 06 - active ports', () => {
  assert.equal(setup().report().statistics.activePorts, 1);
});

test('Live 07 - inactive ports', () => {
  assert.equal(setup().report().statistics.inactivePorts, 1);
});

test('Live 08 - down status', () => {
  assert.equal(setup().report().status, 'DOWN 포트 있음');
});

test('Live 09 - active percentage', () => {
  assert.equal(setup().report().metrics[0][1], 50);
});

test('Live 10 - save percentage', () => {
  assert.equal(setup().report().metrics[1][1], 0);
});

test('Live 11 - restore interface', () => {
  const { router, report } = setup();

  router.ports[0].up = true;

  assert.equal(report().statistics.inactivePorts, 0);
  assert.equal(report().metrics[0][1], 100);
});

test('Live 12 - unsaved state', () => {
  const { router, report } = setup();

  router.ports[0].up = true;

  assert.equal(report().status, '미저장');
});

test('Live 13 - saved state', () => {
  const { router, report } = setup();

  router.ports[0].up = true;
  router.saved = true;

  assert.equal(report().status, '포트 활성');
  assert.equal(report().metrics[1][1], 100);
});

test('Live 14 - IP address displayed', () => {
  assert.ok(
    JSON.stringify(setup().report()).includes('192.168.10.1')
  );
});

test('Live 15 - subnet mask displayed', () => {
  assert.ok(
    JSON.stringify(setup().report()).includes('255.255.255.0')
  );
});

test('Live 16 - changed IP reflected', () => {
  const { router, report } = setup();

  router.ports[0].ip = '192.168.100.1';

  assert.ok(
    JSON.stringify(report()).includes('192.168.100.1')
  );
});

test('Live 17 - missing IP', () => {
  const { router, report } = setup();

  router.ports[0].ip = null;

  assert.ok(JSON.stringify(report()).includes('미설정'));
});

test('Live 18 - route count', () => {
  const { router, report } = setup();

  router.routes.push({});

  assert.equal(report().statistics.totalRoutes, 1);
});

test('Live 19 - multiple routers', () => {
  const { record, router, report } = setup();

  const second = structuredClone(router);

  second.id = 'R2';
  second.saved = true;

  record.working.routers.push(second);

  assert.equal(report().statistics.routerCount, 2);
  assert.equal(report().statistics.totalPorts, 4);
  assert.equal(report().metrics[1][1], 50);
});

test('Live 20 - NOC data linked', () => {
  const data = setup().report('NOC-01');

  assert.equal(data.liveAvailable, true);
  assert.equal(data.detailName, '라우터별 현황');
});

test('Live 21 - unrelated device simulation', () => {
  assert.equal(
    setup().report('UPS-01').simulated,
    true
  );
});

test('Live 22 - no active quest', () => {
  assert.equal(
    getRoomReport('RACK-01', null, null).simulated,
    true
  );
});

test('Live 23 - training mission fallback', () => {
  assert.equal(
    getRoomReport(
      'RACK-01',
      { dynamic: false },
      null
    ).simulated,
    true
  );
});

test('Live 24 - completed mission rejected', () => {
  const { record, report } = setup();

  record.status = 'completed';

  assert.equal(report().liveAvailable, false);
});

test('Live 25 - mismatched mission rejected', () => {
  const { record, report } = setup();

  record.working.id = 'other';

  assert.equal(report().liveAvailable, false);
});

test('Live 26 - corrupted router rejected', () => {
  const { router, report } = setup();

  router.ports = null;

  assert.equal(report().liveAvailable, false);
});

test('Live 27 - missing storage handled', () => {
  const { quest } = setup();

  const result = getRoomReport(
    'RACK-01',
    quest,
    null
  );

  assert.equal(result.liveAvailable, false);
});

test('Live 28 - password excluded', () => {
  const data = JSON.stringify(setup().report());

  assert.equal(data.includes('PRIVATE_VALUE'), false);
  assert.equal(data.includes('enablePassword'), false);
});

test('Live 29 - original data unchanged', () => {
  const { record, report } = setup();

  const original = JSON.stringify(record);

  report();
  report('NOC-01');

  assert.equal(JSON.stringify(record), original);
});

test('Live 30 - monitoring colors', () => {
  assert.equal(getMetricColor('포트 활성률', 100), 'success');
  assert.equal(getMetricColor('설정 저장률', 0), 'danger');
  assert.equal(getDeviceStatusType('미저장'), 'warning');
  assert.equal(getDeviceStatusType('DOWN 포트 있음'), 'danger');
});