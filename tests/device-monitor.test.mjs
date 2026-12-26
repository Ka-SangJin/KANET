import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getDeviceReport,
  getDeviceIds,
  getDeviceStatusType,
  getMetricColor
} from '../src/device-monitor.mjs';

import {
  SERVER_DEVICES
} from '../src/server-room.mjs';

test('Device 01 - seven devices registered', () => {
  assert.equal(getDeviceIds().length, 7);
});

test('Device 02 - physical device matching', () => {
  for (const device of SERVER_DEVICES) {
    assert.ok(getDeviceReport(device.id));
  }
});

for (const device of SERVER_DEVICES) {
  test('Device information - ' + device.id, () => {
    const report = getDeviceReport(device.id);

    assert.equal(report.id, device.id);
    assert.equal(report.simulated, true);

    assert.ok(report.name);
    assert.ok(report.englishName);
    assert.ok(report.category);

    assert.equal(report.metrics.length, 3);

    assert.ok(report.information.length > 0);
    assert.ok(report.details.length > 0);
  });
}

test('Device 10 - invalid ID rejected', () => {
  assert.equal(getDeviceReport('unknown'), null);
});

test('Device 11 - null rejected', () => {
  assert.equal(getDeviceReport(null), null);
});

test('Device 12 - prototype rejected', () => {
  assert.equal(getDeviceReport('__proto__'), null);
  assert.equal(getDeviceReport('constructor'), null);
});

test('Device 13 - independent report copies', () => {
  const first = getDeviceReport('RACK-01');

  first.name = 'modified';
  first.metrics[0][1] = 999;

  const second = getDeviceReport('RACK-01');

  assert.equal(second.name, '코어 라우터');
  assert.equal(second.metrics[0][1], 24);
});

test('Device 14 - switch has 24 ports', () => {
  assert.equal(
    getDeviceReport('RACK-02').details.length,
    24
  );
});

test('Device 15 - switch has 18 active ports', () => {
  const report = getDeviceReport('RACK-02');

  assert.equal(
    report.details.filter(row => row[1] === 'UP').length,
    18
  );
});

test('Device 16 - NOC lists seven devices', () => {
  assert.equal(
    getDeviceReport('NOC-01').details.length,
    7
  );
});

test('Device 17 - metrics within range', () => {
  for (const id of getDeviceIds()) {
    for (const [, value] of getDeviceReport(id).metrics) {
      assert.ok(value >= 0 && value <= 100);
    }
  }
});

test('Device 18 - online status', () => {
  assert.equal(getDeviceStatusType('ONLINE'), 'success');
});

test('Device 19 - offline status', () => {
  assert.equal(getDeviceStatusType('OFFLINE'), 'danger');
});

test('Device 20 - up status', () => {
  assert.equal(getDeviceStatusType('UP'), 'success');
});

test('Device 21 - down status', () => {
  assert.equal(getDeviceStatusType('DOWN'), 'danger');
});

test('Device 22 - unused port', () => {
  assert.equal(getDeviceStatusType('미사용'), 'inactive');
});

test('Device 23 - warning status', () => {
  assert.equal(getDeviceStatusType('경고'), 'warning');
});

test('Device 24 - normal CPU color', () => {
  assert.equal(getMetricColor('CPU 사용률', 30), 'normal');
});

test('Device 25 - high CPU warning', () => {
  assert.equal(getMetricColor('CPU 사용률', 80), 'warning');
});

test('Device 26 - critical CPU warning', () => {
  assert.equal(getMetricColor('CPU 사용률', 95), 'danger');
});

test('Device 27 - full battery healthy', () => {
  assert.equal(
    getMetricColor('배터리 충전량', 100),
    'success'
  );
});

test('Device 28 - low battery danger', () => {
  assert.equal(
    getMetricColor('배터리 충전량', 10),
    'danger'
  );
});

test('Device 29 - invalid metric rejected', () => {
  assert.equal(getMetricColor('CPU', NaN), 'inactive');
  assert.equal(getMetricColor('CPU', 101), 'inactive');
});

test('Device 30 - unique device IDs', () => {
  const ids = getDeviceIds();

  assert.equal(new Set(ids).size, ids.length);
});