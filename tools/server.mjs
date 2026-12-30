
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
import cloudHandler from '../api/cloud-save.mjs';
import {MAX_CLOUD_BODY_BYTES} from '../src/cloud-schema.mjs';
import {withAPIMetrics} from '../server/api-metrics.mjs';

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

async function readBody(req, maxSize = MAX_BODY_SIZE) {
  if (Number(req.headers['content-length']) > maxSize) {
    const error = new Error('Request body too large');
    error.statusCode = 413;
    req.resume();
    throw error;
  }
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > maxSize) {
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
    console.error('API error:', error.name);

    if (!res.headersSent) {
      await sendMeasuredError('gemini',req,res,error.statusCode ??
        (error instanceof SyntaxError ? 400 : 500),{
          success:false,error:'API 요청을 처리하지 못했습니다.'
        });
    }
  }
}

// =============================
// 정적 파일 제공
// =============================

async function sendMeasuredError(endpoint,req,res,status,payload){
  const measured=withAPIMetrics(endpoint,(_request,response)=>{
    response.setHeader('Cache-Control','no-store');
    return response.status(status).json(payload);
  });
  return measured(req,createAPIResponse(res));
}

async function handleCloud(req,res){
  try {
    if(req.method==='POST')req.body=await readBody(req,MAX_CLOUD_BODY_BYTES);
    await cloudHandler(req,createAPIResponse(res));
  }catch(error){
    if(!res.headersSent){
      const status=error.statusCode??(error instanceof SyntaxError?400:500);
      await sendMeasuredError('cloud',req,res,status,{
        success:false,code:status===413?'SAVE_TOO_LARGE':status===400?'INVALID_JSON':'INTERNAL_ERROR',
        error:'클라우드 요청을 처리하지 못했습니다.'
      });
    }
  }
}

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
    parts[0] === 'assets' ||
    parts[0] === 'maps' ||
    (!preview.lan &&
     parts.length === 4 &&
     parts[0] === 'private-art' &&
     parts[1] === 'limezu' &&
     parts[2] === 'exterior' &&
     /^(grass|road|pavement|tree|bench|flower|home|company|cafe|finance|plaza|tower|hotel|gallery|market|shops)\.png$/.test(parts[3])) ||
    (!preview.lan &&
     parts.length === 4 &&
     parts[0] === 'private-art' &&
     parts[1] === 'limezu' &&
     (
       parts[2] === 'shops' &&
       /^(cold|shelf|rack|rack-red|clothes|cold-drinks|cold-fresh|vertical-shelf|display-fresh|display-snacks|market-counter|market-register|interior-floors|fitting-curtain|fitting-mirror|cafe-cabinet|cafe-appliance|cafe-desserts|cafe-table|cafe-chair|cafe-plant|company-desk-left|company-desk-middle|company-desk-right|company-chair|company-locker|company-printer|company-server)\.png$/.test(parts[3])
     )) ||
    (!preview.lan &&
     parts.length === 4 &&
     parts[0] === 'private-art' &&
     parts[1] === 'limezu' &&
     parts[2] === 'home' &&
     /^(bed|bed-upgrade|wardrobe|coffee-table|sink|toilet|shower|counter|counter-drawers|fridge|stove|kitchen-sink|desk|desk-upgrade|generic|floor|walls|walls3d|chair|bookshelf)\.png$/.test(parts[3]));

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

      if (url.pathname === '/api/cloud-save') {
        if(preview.lan){
          await sendMeasuredError('cloud',req,res,503,{success:false,code:'LAN_PREVIEW',error:'LAN preview: Cloud disabled'});
          return;
        }
        await handleCloud(req,res);
        return;
      }

      if (url.pathname === '/api/gemini') {
        if (preview.lan) {
          await sendMeasuredError('gemini',req,res,503,{
            success:false,reason:'lan-preview',error:'LAN preview: AI disabled'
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
