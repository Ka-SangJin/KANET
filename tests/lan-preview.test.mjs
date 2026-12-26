import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isPrivateIPv4,
  getLanPreviewOptions
} from '../tools/lan-preview.mjs';

const interfaces = {
  'Wi-Fi': [{
    address: '192.168.1.20',
    internal: false
  }]
};

test('Default server remains local only', () => {
  assert.deepEqual(
    getLanPreviewOptions([], interfaces),
    {
      lan: false,
      host: '127.0.0.1'
    }
  );
});

for (const address of [
  '10.0.0.5',
  '172.16.0.5',
  '172.31.0.5',
  '192.168.1.20'
]) {
  test(`Private IPv4 accepted: ${address}`, () => {
    assert.equal(
      isPrivateIPv4(address),
      true
    );
  });
}

for (const address of [
  '8.8.8.8',
  '0.0.0.0',
  '127.0.0.1',
  '172.32.0.1',
  '192.168.1.999',
  'invalid'
]) {
  test(`Invalid LAN host rejected: ${address}`, () => {
    assert.equal(
      isPrivateIPv4(address),
      false
    );
  });
}

test('Assigned private LAN host accepted', () => {
  assert.deepEqual(
    getLanPreviewOptions(
      ['--lan-preview', '--host=192.168.1.20'],
      interfaces
    ),
    {
      lan: true,
      host: '192.168.1.20'
    }
  );
});

test('LAN preview requires host', () => {
  assert.throws(() =>
    getLanPreviewOptions(
      ['--lan-preview'],
      interfaces
    )
  );
});

test('Unassigned LAN host rejected', () => {
  assert.throws(() =>
    getLanPreviewOptions(
      ['--lan-preview', '--host=192.168.1.99'],
      interfaces
    )
  );
});

test('Public host rejected', () => {
  assert.throws(() =>
    getLanPreviewOptions(
      ['--lan-preview', '--host=8.8.8.8'],
      interfaces
    )
  );
});