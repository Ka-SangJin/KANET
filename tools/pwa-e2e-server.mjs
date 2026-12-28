import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { resolve, relative, isAbsolute, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const manifest = JSON.parse(readFileSync(resolve(root,'offline-assets.json'),'utf8'));
if (!Array.isArray(manifest.files) || !manifest.files.length) {
  throw new Error('Invalid offline manifest; run build:deploy first.');
}

const files = new Map();
function add(name) {
  const file = resolve(root,name);
  const rel = relative(root,file);
  if (!rel || rel === '..' || rel.startsWith('..'+sep) ||
      isAbsolute(rel) || !statSync(file).isFile()) {
    throw new Error('Invalid deployment asset: '+name);
  }
  files.set('/'+name,file);
}
for (const asset of manifest.files) {
  if (typeof asset !== 'string' || !asset.startsWith('./')) {
    throw new Error('Invalid manifest path');
  }
  add(decodeURIComponent(asset.slice(2)));
}
add('sw.js');
add('offline-assets.json');
if (!files.has('/index.html')) throw new Error('Missing index.html');
files.set('/',files.get('/index.html'));

const mime = {
  '.html':'text/html; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.webmanifest':'application/manifest+json; charset=utf-8',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.svg':'image/svg+xml', '.ico':'image/x-icon', '.webp':'image/webp',
  '.woff':'font/woff', '.woff2':'font/woff2'
};

http.createServer((req,res)=>{
  if (!['GET','HEAD'].includes(req.method)) {
    res.writeHead(405,{Allow:'GET, HEAD'});
    return res.end();
  }
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file=files.get(pathname);
    if (!file) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const data=readFileSync(file);
    res.writeHead(200,{
      'Content-Type':mime[extname(file)]||'application/octet-stream',
      'Cache-Control':'no-store',
      'Content-Length':data.length
    });
    res.end(req.method==='HEAD'?undefined:data);
  } catch {
    res.writeHead(400);
    res.end('Invalid request');
  }
}).listen(5175,'127.0.0.1',()=>{
  console.log('PWA E2E: http://127.0.0.1:5175 (dist only)');
});