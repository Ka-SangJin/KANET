import http from 'node:http';
import {
  createReadStream,
  statSync
} from 'node:fs';

import {
  resolve,
  extname,
  sep
} from 'node:path';

import { fileURLToPath } from 'node:url';

const root = fileURLToPath(
  new URL('../dist/', import.meta.url)
);

const base = resolve(root);

const port = Number(
  process.env.KANET_PWA_PORT || 5175
);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  try {
    const url = new URL(
      req.url,
      'http://127.0.0.1'
    );

    if (url.pathname.startsWith('/api/')) {
      res.writeHead(503, {
        'Content-Type': 'application/json'
      });

      res.end(JSON.stringify({
        success: false,
        reason: 'test-server',
        error: 'AI unavailable in PWA test'
      }));

      return;
    }

    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405);
      res.end();
      return;
    }

    const pathname = decodeURIComponent(
      url.pathname
    );

    if (pathname.split('/').some(
      part => part.startsWith('.')
    )) {
      res.writeHead(403);
      res.end();
      return;
    }

    const file = resolve(
      base,
      '.' + (
        pathname === '/'
          ? '/index.html'
          : pathname
      )
    );

    if (!file.startsWith(base + sep)) {
      res.writeHead(403);
      res.end();
      return;
    }

    const stat = statSync(file);

    if (!stat.isFile()) {
      res.writeHead(404);
      res.end();
      return;
    }

    res.writeHead(200, {
      'Content-Type':
        types[extname(file)] ||
        'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = createReadStream(file);

    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch {
    if (!res.headersSent) {
      res.writeHead(404);
    }

    res.end();
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(
    `KANET PWA test: http://127.0.0.1:${port}`
  );
});