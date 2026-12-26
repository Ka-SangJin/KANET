import http from 'node:http';
import { readFileSync } from 'node:fs';

const files = new Map([
  ['/', '../map-preview.html'],
  ['/map-preview.html', '../map-preview.html'],
  ['/src/hallway.mjs', '../src/hallway.mjs'],
  ['/src/door-system.mjs', '../src/door-system.mjs'],
  ['/src/map-manager.mjs', '../src/map-manager.mjs']
]);

const server = http.createServer((req, res) => {
  const path = new URL(
    req.url,
    'http://127.0.0.1'
  ).pathname;

  const file = files.get(path);

  if (!file) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  try {
    const data = readFileSync(
      new URL(file, import.meta.url)
    );

    res.writeHead(200, {
      'Content-Type': file.endsWith('.html')
        ? 'text/html; charset=utf-8'
        : 'text/javascript; charset=utf-8',

      'Cache-Control': 'no-store'
    });

    res.end(data);
  } catch {
    res.writeHead(500);
    res.end('Preview file unavailable');
  }
});

server.listen(5174, '127.0.0.1', () => {
  console.log('KANET Map Preview');
  console.log('http://127.0.0.1:5174');
});