import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,randomBytes} from 'node:crypto';
import {readFileSync,mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {
 CLOUD_STORAGE_KEYS,CLOUD_SCHEMA_VERSION,MAX_CLOUD_PLAINTEXT_BYTES,MAX_CLOUD_BODY_BYTES,
 captureSnapshot,validateSnapshot,migrateSnapshot,restoreSnapshot,getLocalEntries,summarizeSnapshot,validateEnvelope
} from '../src/cloud-schema.mjs';
import {createRecoveryCode,deriveArchiveKeys,encryptSnapshot,decryptSnapshot,createCloudClient} from '../src/cloud-save.mjs';
import {createRedisArchiveStore,hashArchiveToken,getCloudScope,ARCHIVE_SCRIPT,CLOUD_LIMITS} from '../server/cloud-store.mjs';
import {createCloudHandler,validateCloudRequest} from '../api/cloud-save.mjs';
import {withAPIMetrics,METRIC_PREFIX} from '../server/api-metrics.mjs';
import {summarizeMetrics} from '../tools/ops-report.mjs';
import {buildOfflineSupport} from '../tools/pwa-build.mjs';

const profile=JSON.stringify({nickname:'테스트',day:7,money:170000,avatar:0});
const entries={
 'router-academy-profile':profile,
 'router-academy-office-v1':JSON.stringify({nickname:'테스트',player:{x:22,y:44},gameTime:{day:7,hour:10}}),
 'router-academy-v1':JSON.stringify({version:1,xp:1000,completed:['link'],labs:{link:{secret:'SIMULATED-ONLY'}}}),
 'router-academy-quests-v1':JSON.stringify({activeQuestId:null,quests:[{id:'sales_network',status:'completed',stage:1}]}),
 'router-academy-dynamic-missions-v1':JSON.stringify({version:1,missions:{'dynamic-one':{status:'completed'}}}),
 'router-academy-reviews-v1':JSON.stringify({version:1,records:[{id:'review-1'}]}),
 'router-academy-practice-v1':JSON.stringify({version:1,xp:0,completed:[],labs:{}}),
 'kanet-academy-v1':JSON.stringify({enable:{attempts:2,correct:1,lastCorrect:true}}),
 'kanet-practical-history-v1':JSON.stringify([{sessionId:'exam-test',score:90}]),
 'kanet-hq-work-progress-v1':JSON.stringify({
   version:1,
   profiles:[
     {
       nickname:'테스트',
       completed:['linux-service'],
       started:['linux-service','sql-index']
     }
   ]
 }),
 'kanet-certification-v1':JSON.stringify({
   records:{
     'ip-05':{
       attempts:1,
       correct:1,
       lastCorrect:true
     }
   },
   history:[],
   earned:{}
 })
};
function memory(initial={},fault=null){
 const data=new Map(Object.entries(initial));return {
  getItem:k=>data.has(k)?data.get(k):null,
  setItem(k,v){if(fault?.(k,v))throw Error('quota');data.set(k,String(v));},
  removeItem(k){data.delete(k);},
  dump:()=>Object.fromEntries(data)
 };
}
const snapshot=()=>captureSnapshot(memory(entries),()=>123456);
const code='00112233445566778899aabbccddeeff'.repeat(2);
const keysPromise=deriveArchiveKeys(code,webcrypto);
const otherKeysPromise=deriveArchiveKeys('aabbccdd'.repeat(8),webcrypto);
async function encrypted(){return encryptSnapshot(snapshot(),await keysPromise,{cloud:true,cryptoProvider:webcrypto});}
function request(action,extra={},headers={}){
 return {method:'POST',headers:{host:'kanet.test',origin:'https://kanet.test','content-type':'application/json',authorization:'Bearer '+'a'.repeat(64),...headers},body:{action,...extra}};
}
function fakeResponse(){return {headers:{},statusCode:0,body:null,setHeader(k,v){this.headers[k]=v;return this;},
 status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}};}
function silentMetrics(){return {log:()=>{}};}
// This adapter exercises the JS store/API contract without connecting to a live Redis instance.
// The explicit smoke tool verifies Lua against actual Upstash separately.
function fakeRedis({capacity=48,rate=false,rawObjects=false}={}){
 const docs=new Map();let last=null;
 return {docs,get last(){return last;},async eval(script,keys,args){
   last={script,keys,args};
   assert.equal(script,ARCHIVE_SCRIPT);
   if(rate)return ['RATE_LIMIT','31'];
   const [action,expected,revision,envelope,ttl]=args,key=keys[0],record=docs.get(key);
   const meta=r=>({revision:r.revision,updatedAt:r.updatedAt,expiresAt:r.expiresAt});
   const encode=v=>rawObjects?v:JSON.stringify(v);
   if(action==='head'||action==='read')return record?['OK',encode(action==='head'?meta(record):record)]:['NOT_FOUND',''];
   if(action==='delete'){
     if(!record)return ['NOT_FOUND',''];if(expected!==record.revision)return ['REVISION_CONFLICT',''];docs.delete(key);return ['OK',''];
   }
   if(record?expected!==record.revision:expected!=='')return ['REVISION_CONFLICT',''];
   if(!record&&docs.size>=capacity)return ['CAPACITY_LIMIT',''];
   const doc={revision,updatedAt:1000,expiresAt:1000+1000*ttl,envelope:JSON.parse(envelope)};docs.set(key,doc);
   return ['OK',encode(meta(doc))];
 }};
}
function makeStore(redis=fakeRedis(),scope='local'){
 let n=0;return createRedisArchiveStore({redis,scope,revision:()=>String(++n).padStart(32,'0')});
}
const tokenHash=hashArchiveToken('a'.repeat(64));

test('Eleven exact game keys collected; unrelated browser data never collected',()=>{
 const storage=memory({...entries,'secret-api-key':'NEVER','router-academy-unknown':'NEVER'});
 const result=captureSnapshot(storage,()=>1);
 assert.equal(result.schemaVersion,CLOUD_SCHEMA_VERSION);assert.equal(Object.keys(result.entries).length,11);
 assert.deepEqual(
   [...CLOUD_STORAGE_KEYS].sort(),
   Object.keys(entries).sort()
 );
 assert.equal(JSON.stringify(result).includes('NEVER'),false);assert.deepEqual(result.entries,entries);
 assert.deepEqual(summarizeSnapshot(result),{createdAt:1,nickname:'테스트',day:7,xp:1000,missions:1,reviews:1,academy:1,examHistory:1,entries:11});
});
test('Schema v1 migration keeps missing keys untouched and explicit null',()=>{
 const older={schemaVersion:1,savedAt:123,storage:{'router-academy-profile':profile,'router-academy-reviews-v1':null}};
 assert.deepEqual(validateSnapshot(older),{schemaVersion:2,createdAt:123,entries:older.storage});
 const storage=memory({...entries,unrelated:'keep'});
 restoreSnapshot(storage,older);
 assert.equal(storage.getItem('router-academy-reviews-v1'),null);
 assert.equal(storage.getItem('router-academy-v1'),entries['router-academy-v1']);assert.equal(storage.getItem('unrelated'),'keep');
});
test('Unknown version, unknown key, malformed JSON and unsafe property rejected',()=>{
 for(const bad of [
  {schemaVersion:99,createdAt:1,entries},
  {schemaVersion:2,createdAt:1,entries:{...entries,'apiKey':'"abc"'}},
  {schemaVersion:2,createdAt:1,entries:{'router-academy-profile':'{bad'}},
  {schemaVersion:2,createdAt:1,entries:{'router-academy-profile':'{"nickname":"a","__proto__":{"pollution":true}}'}},
  {schemaVersion:2,createdAt:1,entries:{'router-academy-v1':'{"xp":-1,"completed":[],"labs":{}}'}}
 ])assert.throws(()=>validateSnapshot(bad));
 assert.equal({}.pollution,undefined);
});
test('Snapshot with inconsistent profile and office rejected',()=>{
 assert.throws(()=>captureSnapshot(memory({...entries,'router-academy-profile':'{"nickname":"other"}'})),{code:'INVALID_SNAPSHOT'});
});
test('Empty save and byte budget rejected without modifying local data',()=>{
 const local=memory();assert.throws(()=>captureSnapshot(local),{code:'EMPTY_SAVE'});
 assert.throws(()=>validateSnapshot(snapshot(),64),{code:'SAVE_TOO_LARGE'});
 assert.deepEqual(local.dump(),{});
});
test('Restore preserves unrelated keys and explicit absence',()=>{
 const local=memory({'router-academy-profile':'{"nickname":"old"}','kanet-academy-v1':'{}',unrelated:'keep'});
 const expected=getLocalEntries(local);restoreSnapshot(local,snapshot(),{expected});
 assert.equal(local.getItem('unrelated'),'keep');
 for(const k of CLOUD_STORAGE_KEYS)assert.equal(local.getItem(k),entries[k]);
});
test('Explicitly absent HQ progress is removed during restore',()=>{
 const key='kanet-hq-work-progress-v1';
 const initial=memory({...entries,unrelated:'keep'});
 const previous=memory(entries);

 previous.removeItem(key);

 const saved=captureSnapshot(previous,()=>123456);

 assert.equal(saved.entries[key],null);

 restoreSnapshot(initial,saved);

 assert.equal(initial.getItem(key),null);
 assert.equal(initial.getItem('unrelated'),'keep');
});

test('Restore detects another tab save before overwriting',()=>{
 const local=memory(entries),expected=getLocalEntries(local);
 local.setItem('router-academy-profile','{"nickname":"new"}');
 assert.throws(()=>restoreSnapshot(local,snapshot(),{expected}),{code:'LOCAL_CHANGED'});
 assert.equal(local.getItem('router-academy-profile'),'{"nickname":"new"}');
});
test('Quota failure rolls all selected keys back to original values',()=>{
 let failed=false;
 const initial={'router-academy-profile':'{"nickname":"old"}',unrelated:'keep'};
 const local=memory(initial,(k,v)=>{if(k==='router-academy-v1'&&!failed){failed=true;return true;}return false;});
 assert.throws(()=>restoreSnapshot(local,snapshot()),{code:'RESTORE_FAILED'});
 assert.deepEqual(local.dump(),initial);
});
test('Rollback failure is explicitly reported rather than reporting success',()=>{
 const local=memory({'router-academy-profile':'{"nickname":"old"}'},()=>true);
 assert.throws(()=>restoreSnapshot(local,snapshot()),{code:'ROLLBACK_FAILED'});
});
test('Random 256-bit recovery code and domain-separated derived keys',async()=>{
 const a=createRecoveryCode(webcrypto),b=createRecoveryCode(webcrypto);
 assert.match(a,/^(?:[0-9a-f]{8}-){7}[0-9a-f]{8}$/);assert.notEqual(a,b);
 const one=await keysPromise,two=await deriveArchiveKeys(code.toUpperCase().match(/.{8}/g).join('-'),webcrypto);
 assert.equal(one.token,two.token);assert.equal(one.encryptionKey.extractable,false);assert.notEqual(one.token,code);
 await assert.rejects(deriveArchiveKeys('short',webcrypto),{code:'INVALID_CODE'});
});
test('AES-GCM encrypts sensitive game values, fresh IV, correct restoration',async()=>{
 const keys=await keysPromise,a=await encrypted(),b=await encrypted();
 assert.notEqual(a.iv,b.iv);assert.notEqual(a.data,b.data);
 assert.equal(JSON.stringify(a).includes('SIMULATED-ONLY'),false);assert.equal(JSON.stringify(a).includes('테스트'),false);
 assert.equal(JSON.stringify(a).includes(keys.token),false);
 assert.deepEqual(await decryptSnapshot(a,keys,{cloud:true,cryptoProvider:webcrypto}),snapshot());
});
test('Wrong key and modified cipher text cannot be restored',async()=>{
 const a=await encrypted(),keys=await keysPromise;
 await assert.rejects(decryptSnapshot(a,await otherKeysPromise,{cloud:true,cryptoProvider:webcrypto}),{code:'DECRYPT_FAILED'});
 const tampered={...a,data:(a.data[0]==='A'?'B':'A')+a.data.slice(1)};
 await assert.rejects(decryptSnapshot(tampered,keys,{cloud:true,cryptoProvider:webcrypto}),{code:'DECRYPT_FAILED'});
});
test('Offline local file supports data beyond cloud cap without truncation',async()=>{
 const big={schemaVersion:2,createdAt:1,entries:{'router-academy-profile':JSON.stringify({nickname:'safe',data:'x'.repeat(MAX_CLOUD_PLAINTEXT_BYTES)})}};
 const keys=await keysPromise;
 await assert.rejects(encryptSnapshot(big,keys,{cloud:true,cryptoProvider:webcrypto}),{code:'SAVE_TOO_LARGE'});
 const backup=await encryptSnapshot(big,keys,{cryptoProvider:webcrypto});
 assert.deepEqual(await decryptSnapshot(backup,keys,{cryptoProvider:webcrypto}),big);
});
test('Invalid or oversized envelope rejected',()=>{
 assert.throws(()=>validateEnvelope({version:1,alg:'A256GCM',iv:'x',data:'a'.repeat(40)}),{code:'INVALID_ENVELOPE'});
 assert.throws(()=>validateEnvelope({version:1,alg:'A256GCM',iv:'a'.repeat(16),data:'a'.repeat(MAX_CLOUD_BODY_BYTES)}),{code:'SAVE_TOO_LARGE'});
});
test('Client offline transition prevents fetch and does not change local data',async()=>{
 const local=memory(entries),before=local.dump();let calls=0,online=false;
 const client=createCloudClient({online:()=>online,fetchImpl:async()=>{calls++;throw Error('network');}});
 await assert.rejects(client.request('a'.repeat(64),'head'),{code:'OFFLINE'});
 assert.equal(calls,0);online=true;await assert.rejects(client.request('a'.repeat(64),'head'),{code:'NETWORK_ERROR'});
 assert.equal(calls,1);assert.deepEqual(local.dump(),before);
});
test('Client sends token only in Authorization header; handles conflict and retry',async()=>{
 const keys=await keysPromise;let calls=0;
 const client=createCloudClient({online:()=>true,fetchImpl:async(url,opts)=>{
  calls++;assert.equal(url,'/api/cloud-save');assert.equal(opts.headers.Authorization,'Bearer '+keys.token);
  assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.body.includes(keys.token),false);
  return {ok:false,status:409,json:async()=>({success:false,code:'REVISION_CONFLICT'}),headers:new Headers()};
 }});
 await assert.rejects(client.request(keys.token,'head'),{code:'REVISION_CONFLICT'});assert.equal(calls,1);
});
test('Abort and invalid API response fall back safely',async()=>{
 const client=createCloudClient({online:()=>true,timeoutMs:5,fetchImpl:async(_url,opts)=>new Promise((_,reject)=>{
  opts.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true});
 })});
 await assert.rejects(client.request('a'.repeat(64),'head'),{code:'TIMEOUT'});
 const invalid=createCloudClient({online:()=>true,fetchImpl:async()=>({ok:true,status:200,json:async()=>{throw Error('bad json');}})});
 await assert.rejects(invalid.request('a'.repeat(64),'head'),{code:'BAD_RESPONSE'});
});
test('Store atomic revision operations, independent token hashes and scope',async()=>{
 const redis=fakeRedis(),local=makeStore(redis),deployed=makeStore(redis,'deployed'),envelope=await encrypted();
 assert.equal((await local.run({action:'head',tokenHash})).code,'NOT_FOUND');
 const created=await local.run({action:'write',tokenHash,expectedRevision:null,envelope});
 assert.equal(created.code,'OK');assert.equal(created.revision.length,32);
 assert.equal((await deployed.run({action:'read',tokenHash})).code,'NOT_FOUND');
 assert.equal((await local.run({action:'read',tokenHash:hashArchiveToken('b'.repeat(64))})).code,'NOT_FOUND');
 const read=await local.run({action:'read',tokenHash});assert.deepEqual(read.envelope,envelope);
 assert.equal((await local.run({action:'write',tokenHash,expectedRevision:null,envelope})).code,'REVISION_CONFLICT');
 const newRecord=await local.run({action:'write',tokenHash,expectedRevision:created.revision,envelope});
 assert.notEqual(newRecord.revision,created.revision);
 assert.equal((await local.run({action:'delete',tokenHash,expectedRevision:created.revision})).code,'REVISION_CONFLICT');
 assert.equal((await local.run({action:'delete',tokenHash,expectedRevision:newRecord.revision})).code,'OK');
 assert.equal(redis.docs.size,0);assert.equal(redis.last.keys[0].includes('a'.repeat(64)),false);
 assert.match(ARCHIVE_SCRIPT,/ZREMRANGEBYSCORE/);assert.match(ARCHIVE_SCRIPT,/REVISION_CONFLICT/);assert.match(ARCHIVE_SCRIPT,/EX/);
});
test('Store accepts SDK object responses, validates result and rate limits',async()=>{
 const objectStore=makeStore(fakeRedis({rawObjects:true}));
 assert.equal((await objectStore.run({action:'write',tokenHash,envelope:await encrypted()})).code,'OK');
 const limited=makeStore(fakeRedis({rate:true}));assert.deepEqual(await limited.run({action:'read',tokenHash}),{code:'RATE_LIMIT',retryAfter:31});
 const broken=makeStore({eval:async()=>['OK','bad']});
 await assert.rejects(broken.run({action:'head',tokenHash}),{code:'CLOUD_CORRUPT'});
 assert.equal(getCloudScope({VERCEL:'1'}),'deployed');assert.equal(getCloudScope({}),'local');
});
test('Store capacity limit protects creation while existing record updates remain possible',async()=>{
 const store=makeStore(fakeRedis({capacity:1})),envelope=await encrypted();
 const one=await store.run({action:'write',tokenHash,envelope});
 assert.equal((await store.run({action:'write',tokenHash:'b'.repeat(64),envelope})).code,'CAPACITY_LIMIT');
 assert.equal((await store.run({action:'write',tokenHash,envelope,expectedRevision:one.revision})).code,'OK');
 assert.throws(()=>createRedisArchiveStore({redis:fakeRedis(),limits:{...CLOUD_LIMITS,activeArchives:9999}}));
});
test('API validates method, origin, authentication, content type and strict body fields before Redis',async()=>{
 let calls=0;const handler=createCloudHandler({storeProvider:async()=>{calls++;return makeStore();},metrics:silentMetrics()});
 const cases=[
  [{...request('head'),method:'GET'},405,'METHOD_NOT_ALLOWED'],
  [request('head',{}, {origin:'https://evil.test'}),403,'ORIGIN_REJECTED'],
  [request('head',{}, {authorization:''}),401,'UNAUTHORIZED'],
  [request('head',{}, {'content-type':'text/plain'}),415,'UNSUPPORTED_MEDIA_TYPE'],
  [request('head',{token:'forbidden'}),400,'INVALID_REQUEST'],
  [request('write',{expectedRevision:'invalid',envelope:await encrypted()}),400,'INVALID_REQUEST'],
  [request('head',{}, {'content-length':String(MAX_CLOUD_BODY_BYTES+1)}),413,'SAVE_TOO_LARGE'],
  [{...request('head'),body:'{'},400,'INVALID_JSON']
 ];
 for(const [req,status,code] of cases){const res=fakeResponse();await handler(req,res);assert.equal(res.statusCode,status);assert.equal(res.body.code,code);assert.equal(res.headers['Cache-Control'],'no-store');}
 assert.equal(calls,0);
});
test('API creates, reads, protects concurrent revision and deletes encrypted archive',async()=>{
 const store=makeStore(),handler=createCloudHandler({storeProvider:async()=>store,metrics:silentMetrics()});
 const envelope=await encrypted();
 let res=fakeResponse();await handler(request('write',{expectedRevision:null,envelope}),res);
 assert.equal(res.statusCode,200);const rev=res.body.revision;
 res=fakeResponse();await handler(request('head'),res);assert.equal(res.body.envelope,undefined);assert.equal(res.body.revision,rev);
 res=fakeResponse();await handler(request('read'),res);assert.deepEqual(res.body.envelope,envelope);
 res=fakeResponse();await handler(request('write',{expectedRevision:null,envelope}),res);assert.equal(res.statusCode,409);
 res=fakeResponse();await handler(request('delete',{expectedRevision:rev}),res);assert.equal(res.statusCode,200);
 res=fakeResponse();await handler(request('read'),res);assert.equal(res.statusCode,404);
});
test('API reports cloud unavailable and does not expose provider exception',async()=>{
 const handler=createCloudHandler({storeProvider:async()=>{throw Error('PRIVATE_API_TOKEN');},metrics:silentMetrics()});
 const res=fakeResponse();await handler(request('head'),res);assert.equal(res.statusCode,503);
 assert.equal(res.body.code,'CLOUD_UNAVAILABLE');assert.equal(JSON.stringify(res).includes('PRIVATE_API_TOKEN'),false);
});
test('Structured rate limit log and metrics are sanitized',async()=>{
 const lines=[],handler=createCloudHandler({storeProvider:async()=>makeStore(fakeRedis({rate:true})),metrics:{log:line=>lines.push(line),clock:(()=>{let n=0;return()=>++n;})(),id:()=> 'metric-test'}});
 const res=fakeResponse();await handler(request('read'),res);
 assert.equal(res.statusCode,429);assert.equal(res.headers['Retry-After'],'31');assert.equal(res.headers['X-KANET-Error-Code'],'RATE_LIMIT');
 const logged=JSON.parse(lines[0].slice(METRIC_PREFIX.length));assert.equal(logged.status,429);assert.equal(logged.durationMs,1);
 assert.equal(lines[0].includes('a'.repeat(64)),false);assert.equal(lines[0].includes('kanet.test'),false);
 console.log(lines[0]); // Synthetic test evidence; report explicitly labels this as mock.
 const metrics=summarizeMetrics(lines.join('\n'));assert.equal(metrics.endpoints.cloud.rateLimited,1);
});
test('Gemini metric wrapper keeps response contract unchanged',async()=>{
 const lines=[],original={success:false,reason:'daily-limit',error:'over'};
 const measured=withAPIMetrics('gemini',async(req,res)=>res.status(429).json(original),{log:s=>lines.push(s)});
 const res=fakeResponse();await measured({body:{type:'hint',context:{secret:'DO-NOT-LOG'}}},res);
 assert.deepEqual(res.body,original);assert.equal(res.headers['X-KANET-Error-Code'],'AI_DAILY_LIMIT');
 assert.equal(lines[0].includes('DO-NOT-LOG'),false);assert.equal(lines[0].includes('hint'),true);console.log(lines[0]);
});
test('Operational report summarizes p50 p95 and ignores unrelated or invalid lines',()=>{
 const lines=[1,2,100,200].map((d,i)=>METRIC_PREFIX+JSON.stringify({version:1,endpoint:'cloud',status:i===0?429:200,code:i===0?'RATE_LIMIT':'OK',durationMs:d}));
 const result=summarizeMetrics([...lines,'garbage',METRIC_PREFIX+'{bad}'].join('\n'));
 assert.equal(result.requests,4);assert.equal(result.endpoints.cloud.p50Ms,2);assert.equal(result.endpoints.cloud.p95Ms,200);assert.equal(result.endpoints.cloud.rateLimited,1);assert.equal(result.endpoints.gemini.p95Ms,null);
});
test('PWA file manifest includes cloud client files, excludes network API path',()=>{
 const dir=mkdtempSync(join(tmpdir(),'kanet-pwa-'));
 try{
  mkdirSync(join(dir,'src'));for(const name of ['cloud-schema.mjs','cloud-save.mjs','cloud-save-ui.mjs'])writeFileSync(join(dir,'src',name),'// fixture');
  writeFileSync(join(dir,'index.html'),'<html></html>');
  const sw=readFileSync(new URL('../tools/sw-template.js',import.meta.url),'utf8');
  const manifest=buildOfflineSupport(dir,sw);
  for(const name of ['cloud-schema.mjs','cloud-save.mjs','cloud-save-ui.mjs'])assert.ok(manifest.files.includes('./src/'+name));
  assert.match(sw,/relative\.startsWith\('api\/'\)/);
  assert.equal(manifest.files.some(x=>x.startsWith('./api/')),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('Actual project source integration preserves old title and Gemini route',()=>{
 const index=readOfficeHTMLForTest();
 const build=readFileSync(new URL('../tools/build.mjs',import.meta.url),'utf8');
 const server=readFileSync(new URL('../tools/server.mjs',import.meta.url),'utf8');
 const gemini=readFileSync(new URL('../api/gemini.mjs',import.meta.url),'utf8');
 assert.match(index,/id="continue-game"/);assert.match(index,/id="cloud-save-open"/);assert.match(index,/src\/cloud-save-ui\.mjs/);
 assert.match(server,/url\.pathname === '\/api\/gemini'/);assert.match(server,/url\.pathname === '\/api\/cloud-save'/);
 assert.match(server,/LAN preview: Cloud disabled/);assert.match(server,/MAX_CLOUD_BODY_BYTES/);
 assert.match(build,/'cloud-save-ui\.mjs'/);assert.match(gemini,/export default withAPIMetrics\('gemini',handler\)/);
});

test('Title cloud UI: explicit encryption, no local overwrite without confirmation',async()=>{
 const {installCloudSaveUI}=await import('../src/cloud-save-ui.mjs');
 class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.style={};this.value='';this.listeners={};this._text='';this.hidden=false;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  appendChild(e){this.children.push(e);return e;}
  addEventListener(k,fn){this.listeners[k]=fn;}
  setAttribute(){}
  showModal(){this.open=true;}
  close(){this.open=false;this.listeners.close?.();}
 }
 const oldDocument=globalThis.document,oldConfirm=globalThis.confirm;
 const navDesc=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 const body=new Element('body'),head=new Element('head'),trigger=new Element('button'),title=new Element('div');
 const local=memory(entries),before=local.dump();let saved=null,reloaded=0;
 const client={async request(token,action,extra={}){
  assert.match(token,/^[a-f0-9]{64}$/);
  if(action==='head'){const err=new Error('not found');err.code='NOT_FOUND';throw err;}
  if(action==='write'){saved=extra.envelope;return {success:true,expiresAt:Date.now()+1000};}
  if(action==='read'){return {success:true,envelope:saved};}
  throw Error('unexpected');
 }};
 globalThis.document={createElement:tag=>new Element(tag),head,body,getElementById:id=>id==='cloud-save-open'?trigger:id==='title-screen'?title:null};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
 globalThis.confirm=()=>false;
 function find(el,p){if(p(el))return el;for(const c of el.children){const found=find(c,p);if(found)return found;}}
 const click=(el,text)=>find(el,e=>e.tagName==='button'&&e.textContent===text).onclick();
 try{
  const ui=installCloudSaveUI({storage:local,client,reload:()=>{reloaded++;}});
  trigger.listeners.click();assert.ok(ui.dialog.open);
  const input=find(ui.dialog,e=>e.tagName==='input'&&e.type==='password');
  input.value=code;
  await click(ui.dialog,'클라우드에 저장');assert.ok(saved);assert.deepEqual(local.dump(),before);
  local.setItem('router-academy-profile','{"nickname":"different"}');
  await click(ui.dialog,'서버 백업 불러오기');assert.equal(local.getItem('router-academy-profile'),'{"nickname":"different"}');assert.equal(reloaded,0);
  globalThis.confirm=()=>true;
  await click(ui.dialog,'서버 백업 불러오기');assert.equal(local.getItem('router-academy-profile'),profile);assert.equal(reloaded,1);
 }finally{
  globalThis.document=oldDocument;globalThis.confirm=oldConfirm;
  if(navDesc)Object.defineProperty(globalThis,'navigator',navDesc);else delete globalThis.navigator;
 }
});

test('Older cloud snapshot preserves certification progress',()=>{
  const local=memory(entries);

  const older={
    schemaVersion:2,
    createdAt:123,
    entries:{
      'router-academy-profile':profile
    }
  };

  restoreSnapshot(local,older);

  assert.equal(
    local.getItem('kanet-certification-v1'),
    entries['kanet-certification-v1']
  );
});

test('Explicit null removes certification progress',()=>{
  const local=memory(entries);

  restoreSnapshot(local,{
    schemaVersion:2,
    createdAt:123,
    entries:{
      'router-academy-profile':profile,
      'kanet-certification-v1':null
    }
  });

  assert.equal(local.getItem('kanet-certification-v1'),null);
  assert.equal(local.getItem('kanet-academy-v1'),entries['kanet-academy-v1']);
});

test('Cloud rejects invalid certification records',()=>{
  assert.throws(()=>validateSnapshot({
    schemaVersion:2,
    createdAt:123,
    entries:{
      'router-academy-profile':profile,
      'kanet-certification-v1':JSON.stringify({
        records:{
          'invalid-question':{
            attempts:1,
            correct:5,
            lastCorrect:true
          }
        },
        history:[],
        earned:{}
      })
    }
  }));
});