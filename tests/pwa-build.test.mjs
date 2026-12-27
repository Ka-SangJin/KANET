import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync
} from 'node:fs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

import {
  collectOfflineFiles,
  createOfflineManifest,
  buildOfflineSupport
} from '../tools/pwa-build.mjs';

const worker = readFileSync(
  new URL('../tools/sw-template.js', import.meta.url),
  'utf8'
);

function fixture(t) {
  const directory = mkdtempSync(
    join(tmpdir(), 'kanet-pwa-')
  );

  t.after(() => rmSync(directory, {
    recursive: true,
    force: true
  }));

  mkdirSync(join(directory, 'src'));

  writeFileSync(
    join(directory, 'index.html'), 'game'
  );

  writeFileSync(
    join(directory, 'lab.html'), 'lab'
  );

  writeFileSync(
    join(directory, 'src', 'office.mjs'), 'office'
  );

  return directory;
}

test('Collects nested deployment assets', t => {
  const directory = fixture(t);

  assert.deepEqual(collectOfflineFiles(directory), [
    'index.html',
    'lab.html',
    'src/office.mjs'
  ]);
});

test('Hidden files and generated metadata are excluded', t => {
  const directory = fixture(t);

  for (const name of [
    '.env.local',
    'sw.js',
    'offline-assets.json'
  ]) {
    writeFileSync(join(directory, name), 'excluded');
  }

  mkdirSync(join(directory, '.git'));

  writeFileSync(
    join(directory, '.git', 'config'), 'excluded'
  );

  assert.equal(
    collectOfflineFiles(directory).length, 3
  );
});

test('Identical builds have identical cache versions', t => {
  const directory = fixture(t);

  assert.deepEqual(
    createOfflineManifest(directory, worker),
    createOfflineManifest(directory, worker)
  );
});

test('Asset content change updates cache version', t => {
  const directory = fixture(t);

  const before = createOfflineManifest(directory, worker);

  writeFileSync(
    join(directory, 'src', 'office.mjs'),
    'updated office'
  );

  const after = createOfflineManifest(directory, worker);

  assert.notEqual(before.version, after.version);
});

test('New assets update cache version', t => {
  const directory = fixture(t);

  const before = createOfflineManifest(directory, worker);

  writeFileSync(
    join(directory, 'new.png'), 'image'
  );

  const after = createOfflineManifest(directory, worker);

  assert.notEqual(before.version, after.version);
  assert.ok(after.files.includes('./new.png'));
});

test('Removed assets update cache version', t => {
  const directory = fixture(t);

  const before = createOfflineManifest(directory, worker);

  rmSync(join(directory, 'lab.html'));

  const after = createOfflineManifest(directory, worker);

  assert.notEqual(before.version, after.version);
});

test('Worker changes update cache version', t => {
  const directory = fixture(t);

  assert.notEqual(
    createOfflineManifest(directory, worker).version,
    createOfflineManifest(directory, worker + '\n// update').version
  );
});

test('Asset filenames are URL encoded', t => {
  const directory = fixture(t);

  writeFileSync(
    join(directory, 'test image.png'), 'image'
  );

  const manifest = createOfflineManifest(directory, worker);

  assert.ok(
    manifest.files.includes('./test%20image.png')
  );
});

test('Generated worker and manifest are consistent', t => {
  const directory = fixture(t);

  const manifest = buildOfflineSupport(directory, worker);

  const saved = JSON.parse(readFileSync(
    join(directory, 'offline-assets.json'), 'utf8'
  ));

  const generated = readFileSync(
    join(directory, 'sw.js'), 'utf8'
  );

  assert.deepEqual(saved, manifest);
  assert.ok(generated.includes(manifest.version));

  assert.doesNotThrow(
    () => new vm.Script(generated)
  );
});

test('Repeated generation does not change version', t => {
  const directory = fixture(t);

  assert.deepEqual(
    buildOfflineSupport(directory, worker),
    buildOfflineSupport(directory, worker)
  );
});

function workerFixture() {
  const handlers = {};
  const entries = new Map();
  const deleted = [];

  let networkCalls = 0;
  let failInstall = false;

  const cache = {
    async addAll(requests) {
      if (failInstall) throw new Error('Network error');

      for (const request of requests) {
        entries.set(
          request.url,
          new Response(request.url)
        );
      }
    },
    async match(url) {
      return entries.get(url)?.clone();
    }
  };

  const context = vm.createContext({
    URL,
    Request,
    Response,
    CACHE_VERSION: 'test',
    PRECACHE_FILES: [
      './index.html',
      './lab.html',
      './src/office.mjs'
    ],
    self: {
      registration: {
        scope: 'https://kanet.test/'
      },
      clients: {
        claim: async () => {}
      },
      addEventListener(type, handler) {
        handlers[type] = handler;
      }
    },
    caches: {
      open: async () => cache,
      keys: async () => [
        'kanet-offline-old',
        'kanet-offline-test',
        'other-app'
      ],
      async delete(name) {
        deleted.push(name);
        return true;
      }
    },
    async fetch() {
      networkCalls++;
      throw new Error('Offline');
    }
  });

  vm.runInContext(worker, context);

  async function lifecycle(type, extra = {}) {
    let pending;

    handlers[type]({
      ...extra,
      waitUntil(promise) {
        pending = promise;
      }
    });

    await pending;
  }

  function request(path, method = 'GET') {
    let response;

    handlers.fetch({
      request: new Request(
        new URL(path, 'https://kanet.test/'),
        { method }
      ),
      respondWith(promise) {
        response = promise;
      }
    });

    return response;
  }

  return {
    lifecycle,
    request,
    entries,
    deleted,
    networkCalls: () => networkCalls,
    failInstall() {
      failInstall = true;
    }
  };
}

test('Install precaches every required asset', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  assert.equal(state.entries.size, 3);
});

test('Failed installation removes incomplete cache', async () => {
  const state = workerFixture();

  state.failInstall();

  await assert.rejects(
    state.lifecycle('install')
  );

  assert.ok(
    state.deleted.includes('kanet-offline-test')
  );
});

test('Activation deletes only old KANET caches', async () => {
  const state = workerFixture();

  await state.lifecycle('activate');

  assert.deepEqual(state.deleted, [
    'kanet-offline-old'
  ]);
});

test('Root game loads without network', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  const response = await state.request('/');

  assert.equal(response.status, 200);
  assert.equal(
    await response.text(),
    'https://kanet.test/index.html'
  );

  assert.equal(state.networkCalls(), 0);
});

test('CLI mission query works offline', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  const response = await state.request(
    '/lab.html?mission=dynamic-123&mobilePreview=1'
  );

  assert.equal(
    await response.text(),
    'https://kanet.test/lab.html'
  );

  assert.equal(state.networkCalls(), 0);
});

test('JavaScript modules work offline', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  const response = await state.request('/src/office.mjs');

  assert.equal(response.status, 200);
  assert.equal(state.networkCalls(), 0);
});

test('AI POST requests are never intercepted', () => {
  const state = workerFixture();

  assert.equal(
    state.request('/api/gemini', 'POST'),
    undefined
  );
});

test('API GET requests are never intercepted', () => {
  const state = workerFixture();

  assert.equal(
    state.request('/api/gemini'),
    undefined
  );
});

test('Cross-origin requests are not intercepted', () => {
  const state = workerFixture();

  assert.equal(
    state.request('https://example.com/index.html'),
    undefined
  );
});

test('Unknown files are not intercepted', () => {
  const state = workerFixture();

  assert.equal(
    state.request('/unknown.html'),
    undefined
  );
});

test('Missing offline asset returns controlled error', async () => {
  const state = workerFixture();

  const response = await state.request('/index.html');

  assert.equal(response.status, 503);
});

test('Offline status reports complete cache', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  let status;

  await state.lifecycle('message', {
    data: { type: 'KANET_OFFLINE_STATUS' },
    ports: [{
      postMessage(value) {
        status = value;
      }
    }]
  });

  assert.equal(status.ready, true);
  assert.equal(status.cached, 3);
  assert.equal(status.total, 3);
});

test('Offline status detects missing assets', async () => {
  const state = workerFixture();

  await state.lifecycle('install');

  state.entries.delete('https://kanet.test/lab.html');

  let status;

  await state.lifecycle('message', {
    data: { type: 'KANET_OFFLINE_STATUS' },
    ports: [{
      postMessage(value) {
        status = value;
      }
    }]
  });

  assert.equal(status.ready, false);
  assert.equal(status.cached, 2);
});

test('Worker never clears game storage', () => {
  assert.ok(!worker.includes('localStorage'));
  assert.ok(!worker.includes('indexedDB.deleteDatabase'));
  assert.ok(!worker.includes('skipWaiting('));
});