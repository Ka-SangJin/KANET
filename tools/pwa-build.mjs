import {
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs';

import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function collectOfflineFiles(directory) {
  const files = [];

  function walk(current, prefix = '') {
    const entries = readdirSync(current, {
      withFileTypes: true
    });

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;

      const relative = prefix + entry.name;

      if (entry.isDirectory()) {
        walk(
          join(current, entry.name),
          relative + '/'
        );
      } else if (
        entry.isFile() &&
        !['sw.js', 'offline-assets.json'].includes(relative)
      ) {
        files.push(relative);
      }
    }
  }

  walk(directory);

  return files.sort();
}

export function createOfflineManifest(directory, workerSource) {
  const files = collectOfflineFiles(directory);
  const hash = createHash('sha256');

  hash.update(workerSource);

  for (const file of files) {
    const content = readFileSync(join(directory, file));

    hash.update(JSON.stringify([
      file,
      content.length
    ]));

    hash.update(content);
  }

  return {
    version: hash.digest('hex').slice(0, 20),
    files: files.map(file =>
      './' + file.split('/').map(encodeURIComponent).join('/')
    )
  };
}

export function buildOfflineSupport(directory, workerSource) {
  const manifest = createOfflineManifest(
    directory, workerSource
  );

  const header = [
    `const CACHE_VERSION = ${JSON.stringify(manifest.version)};`,
    `const PRECACHE_FILES = ${JSON.stringify(manifest.files)};`
  ].join('\n');

  writeFileSync(
    join(directory, 'sw.js'),
    header + '\n\n' + workerSource,
    'utf8'
  );

  writeFileSync(
    join(directory, 'offline-assets.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  return manifest;
}