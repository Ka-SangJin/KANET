import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync,
  existsSync
} from 'node:fs';

import {
  getOfflineStatusText,
  queryOfflineStatus
} from '../src/pwa-client.mjs';

const read = path => readFileSync(
  new URL('../' + path, import.meta.url),
  'utf8'
);

const manifest = JSON.parse(
  read('manifest.webmanifest')
);

test('PWA manifest identifies KANET', () => {
  assert.equal(manifest.short_name, 'KANET');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
});

test('Required application icons exist', () => {
  assert.equal(manifest.icons.length, 2);

  for (const icon of manifest.icons) {
    assert.ok(existsSync(
      new URL('../' + icon.src, import.meta.url)
    ));
  }
});

test('PNG icon dimensions match manifest', () => {
  for (const icon of manifest.icons) {
    const image = readFileSync(
      new URL('../' + icon.src, import.meta.url)
    );

    const size = Number(icon.sizes.split('x')[0]);

    assert.equal(image.readUInt32BE(16), size);
    assert.equal(image.readUInt32BE(20), size);
  }
});

test('Initial offline status is pending', () => {
  assert.equal(
    getOfflineStatusText(null),
    '오프라인 준비 중'
  );
});

test('Complete cache reports ready', () => {
  assert.equal(
    getOfflineStatusText({
      ready: true,
      cached: 80,
      total: 80
    }),
    '오프라인 플레이 준비 완료'
  );
});

test('Incomplete cache cannot report ready', () => {
  assert.notEqual(
    getOfflineStatusText({
      ready: true,
      cached: 79,
      total: 80
    }),
    '오프라인 플레이 준비 완료'
  );
});

test('Empty cache cannot report ready', () => {
  assert.notEqual(
    getOfflineStatusText({
      ready: true,
      cached: 0,
      total: 0
    }),
    '오프라인 플레이 준비 완료'
  );
});

test('Missing worker rejects status request', async () => {
  await assert.rejects(
    queryOfflineStatus(null)
  );
});

test('Worker returns cache status', async () => {
  const result = await queryOfflineStatus({
    postMessage(message, ports) {
      assert.equal(
        message.type,
        'KANET_OFFLINE_STATUS'
      );

      ports[0].postMessage({
        type: 'KANET_OFFLINE_STATUS',
        ready: true,
        cached: 80,
        total: 80
      });

      ports[0].close();
    }
  });

  assert.equal(result.ready, true);
  assert.equal(result.cached, 80);
});

test('Unresponsive worker times out', async () => {
  await assert.rejects(
    queryOfflineStatus({
      postMessage(message, ports) {
        ports[0].close();
      }
    }, 20)
  );
});

test('Invalid worker response rejected', async () => {
  await assert.rejects(
    queryOfflineStatus({
      postMessage(message, ports) {
        ports[0].postMessage({
          type: 'INVALID'
        });

        ports[0].close();
      }
    })
  );
});

test('HTML includes PWA resources', () => {
  const html = read('index.html');

  for (const resource of [
    './manifest.webmanifest',
    './src/pwa-client.mjs',
    './src/pwa.css',
    './icons/kanet-192.png'
  ]) {
    assert.ok(html.includes(resource));
  }
});

test('Service worker uses explicit update policy', () => {
  const source = read('src/pwa-client.mjs');

  assert.ok(source.includes("updateViaCache: 'none'"));
  assert.ok(source.includes('registration?.waiting'));
  assert.ok(!source.includes('skipWaiting'));
});

test('Vercel worker cache headers configured', () => {
  const config = JSON.parse(read('vercel.json'));

  const route = config.headers.find(
    item => item.source === '/sw.js'
  );

  assert.ok(route);

  assert.ok(route.headers.some(item =>
    item.key === 'Cache-Control' &&
    item.value.includes('no-cache')
  ));
});

test('PWA resources are included in build', () => {
  const source = read('tools/build.mjs');

  for (const resource of [
    'pwa-client.mjs',
    'pwa.css',
    'manifest.webmanifest',
    'dist/icons/'
  ]) {
    assert.ok(source.includes(resource));
  }
});

test('PWA interface preserves game save storage', () => {
  const source = read('src/pwa-client.mjs');

  assert.ok(!source.includes('localStorage.clear'));
  assert.ok(!source.includes('localStorage.removeItem'));
  assert.ok(!source.includes('indexedDB.deleteDatabase'));
});

test('PWA interface uses safe text rendering', () => {
  const source = read('src/pwa-client.mjs');

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});