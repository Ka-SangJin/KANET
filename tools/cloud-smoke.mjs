// Explicit opt-in integration test. Uses a random, short-lived Redis key in the smoke namespace.
import {randomBytes,webcrypto} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {createRedisArchiveStore,hashArchiveToken} from '../server/cloud-store.mjs';
import {createRecoveryCode,deriveArchiveKeys,encryptSnapshot,decryptSnapshot} from '../src/cloud-save.mjs';
import assert from 'node:assert/strict';

if(!process.env.UPSTASH_REDIS_REST_URL||!process.env.UPSTASH_REDIS_REST_TOKEN){
  console.error('Cloud smoke test requires configured Redis environment variables.');process.exitCode=1;
}else{
  const {Redis}=await import('@upstash/redis');
  const redis=new Redis({url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN,retry:false,signal:()=>AbortSignal.timeout(5000)});
  const store=createRedisArchiveStore({redis,scope:'smoke',ttl:90});
  const keys=await deriveArchiveKeys(createRecoveryCode(webcrypto),webcrypto);
  const hash=hashArchiveToken(keys.token),otherHash=hashArchiveToken(randomBytes(32).toString('hex'));
  const initial={schemaVersion:2,createdAt:Date.now(),entries:{'router-academy-profile':JSON.stringify({nickname:'SmokeTest',day:1,money:0,avatar:0})}};
  const envelope=await encryptSnapshot(initial,keys,{cloud:true,cryptoProvider:webcrypto});
  let revision=null;
  const steps=[];
  async function call(action,extra={},tokenHash=hash){
    const start=performance.now(),r=await store.run({action,tokenHash,...extra});
    steps.push({action,code:r.code,durationMs:Math.round((performance.now()-start)*10)/10});
    return r;
  }
  try{
    assert.equal((await call('head')).code,'NOT_FOUND');
    const created=await call('write',{expectedRevision:null,envelope});assert.equal(created.code,'OK');revision=created.revision;
    const read=await call('read');assert.equal(read.code,'OK');assert.deepEqual(await decryptSnapshot(read.envelope,keys,{cloud:true,cryptoProvider:webcrypto}),initial);
    assert.equal((await call('read',{},otherHash)).code,'NOT_FOUND');
    assert.equal((await call('write',{expectedRevision:null,envelope})).code,'REVISION_CONFLICT');
    assert.equal((await call('delete',{expectedRevision:revision})).code,'OK');revision=null;
    assert.equal((await call('head')).code,'NOT_FOUND');
    console.log(JSON.stringify({status:'PASS',testedAt:new Date().toISOString(),scope:'smoke',steps},null,2));
  }catch(e){console.error('Cloud smoke test failed:',e.code||e.name);process.exitCode=1;}
  finally{
    if(revision){try{await store.run({action:'delete',tokenHash:hash,expectedRevision:revision});}catch{/* TTL expires the isolated fixture. */}}
  }
}