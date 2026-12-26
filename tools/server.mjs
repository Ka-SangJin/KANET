
import http from 'node:http';

import {
  readFileSync,
  existsSync,
  statSync
} from 'node:fs';

import {
  resolve,
  extname,
  sep
} from 'node:path';

import { fileURLToPath } from 'node:url';

import geminiHandler from '../api/gemini.mjs';

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

import {
  getLanPreviewOptions
} from './lan-preview.mjs';

const PORT = Number(process.env.KANET_PORT ?? 5173);

if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) {
  throw new Error('Invalid KANET_PORT');
}

const preview = getLanPreviewOptions(
  process.argv.slice(2)
);

const HOST = preview.host;

const MAX_BODY_SIZE = 64 * 1024;

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

// =============================
// JSON 응답
// =============================

function sendJSON(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });

  res.end(JSON.stringify(data));
}

// =============================
// 요청 데이터 읽기
// =============================

async function readBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > MAX_BODY_SIZE) {
      const error = new Error(
        'Request body too large'
      );

      error.statusCode = 413;
      throw error;
    }

    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks)
    .toString('utf8');

  return raw ? JSON.parse(raw) : {};
}

// =============================
// Vercel API 호환 응답 객체
// =============================

function createAPIResponse(res) {
  return {
    setHeader(name, value) {
      res.setHeader(name, value);
      return this;
    },

    status(code) {
      res.statusCode = code;
      return this;
    },

    json(data) {
      res.setHeader(
        'Content-Type',
        'application/json; charset=utf-8'
      );

      res.end(JSON.stringify(data));

      return this;
    }
  };
}

// =============================
// Gemini API
// =============================

async function handleGemini(req, res) {
  try {
    if (req.method === 'POST') {
      req.body = await readBody(req);
    }

    await geminiHandler(
      req,
      createAPIResponse(res)
    );

  } catch (error) {
    console.error('API error:', error.message);

    if (!res.headersSent) {
      sendJSON(
        res,
        error.statusCode ??
          (error instanceof SyntaxError ? 400 : 500),
        {
          success: false,
          error: 'API 요청을 처리하지 못했습니다.'
        }
      );
    }
  }
}

// =============================
// 정적 파일 제공
// =============================

function serveStatic(req, res, pathname) {
  const requestedPath =
    pathname === '/' ? '/index.html' : pathname;

  const decodedPath =
    decodeURIComponent(requestedPath);

  const filePath = resolve(
    root,
    '.' + decodedPath
  );

  const relativePath = filePath
    .slice(resolve(root).length + 1);

  const parts = relativePath.split(/[\\/]/);

  const allowed =
    relativePath === 'index.html' ||
    relativePath === 'lab.html' ||
    parts[0] === 'src' ||
    parts[0] === 'assets';

  if (
    !filePath.startsWith(resolve(root) + sep) ||
    !allowed ||
    parts.some(part => part.startsWith('.'))
  ) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (
    !existsSync(filePath) ||
    !statSync(filePath).isFile()
  ) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const contentType =
    mime[extname(filePath)] ||
    'application/octet-stream';

  const data = readFileSync(filePath);

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store'
  });

  res.end(req.method === 'HEAD' ? undefined : data);
}

// =============================
// HTTP 서버
// =============================

const server = http.createServer(
  async (req, res) => {
    try {
      const url = new URL(
        req.url,
        'http://localhost'
      );

      if (url.pathname === '/api/gemini') {
        if (preview.lan) {
          sendJSON(res, 503, {
            success: false,
            reason: 'lan-preview',
            error: 'LAN preview: AI disabled'
          });

          return;
        }

        await handleGemini(req, res);
        return;
      }

      if (url.pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (
        req.method !== 'GET' &&
        req.method !== 'HEAD'
      ) {
        res.writeHead(405, {
          Allow: 'GET, HEAD'
        });

        res.end('Method not allowed');
        return;
      }

      serveStatic(
        req,
        res,
        url.pathname
      );

    } catch (error) {
      console.error(
        'Server error:',
        error.message
      );

      if (!res.headersSent) {
        res.writeHead(500);
        res.end('Internal server error');
      }
    }
  }
);

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('====================================');
  console.log(' KANET v0.5.0 Alpha');
  console.log('====================================');
  console.log(` Game: http://${HOST}:${PORT}`);
  console.log(` Lab:  http://${HOST}:${PORT}/lab.html`);
  console.log(` API:  http://${HOST}:${PORT}/api/gemini`);
  console.log(
    ' AI:   ' +
    (
      preview.lan
        ? 'Disabled (LAN preview)'
        : process.env.GEMINI_API_KEY &&
          process.env.GEMINI_MODEL
          ? 'Configured'
          : 'Not configured'
    )
  );
  console.log('====================================');
  console.log('');
});
