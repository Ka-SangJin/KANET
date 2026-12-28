import {createHash,randomBytes} from 'node:crypto';
import {validateEnvelope,fail} from '../src/cloud-schema.mjs';
export const CLOUD_TTL_SECONDS=180*24*60*60;
export const CLOUD_LIMITS=Object.freeze({globalMinute:50,globalDay:400,tokenMinute:12,activeArchives:48});

// All revision checks and writes are made within a single Redis operation.
// Shared quotas keep anonymous backup creation bounded. Expired archive slots are removed lazily.
export const ARCHIVE_SCRIPT=`
local archive, index, minuteKey, dayKey, tokenKey = KEYS[1], KEYS[2], KEYS[3], KEYS[4], KEYS[5]
local action, expected, revision, envelope = ARGV[1], ARGV[2], ARGV[3], ARGV[4]
local ttl, maxCount = tonumber(ARGV[5]), tonumber(ARGV[6])
local function limited(key, limit, window)
  local count = tonumber(redis.call('GET',key) or '0')
  if count >= limit then
    local retry = redis.call('TTL',key)
    return math.max(1,retry)
  end
  if count == 0 then redis.call('SET',key,'1','EX',window)
  else redis.call('INCR',key) end
  return 0
end
local retry = limited(dayKey,tonumber(ARGV[8]),86400)
if retry > 0 then return {'RATE_LIMIT',tostring(retry)} end
retry = limited(minuteKey,tonumber(ARGV[7]),60)
if retry > 0 then return {'RATE_LIMIT',tostring(retry)} end
retry = limited(tokenKey,tonumber(ARGV[9]),60)
if retry > 0 then return {'RATE_LIMIT',tostring(retry)} end
local now = tonumber(redis.call('TIME')[1])
local raw = redis.call('GET', archive)
local record = nil
if raw then
  local ok, parsed = pcall(cjson.decode,raw)
  if not ok or type(parsed) ~= 'table' or type(parsed.revision) ~= 'string' then
    return {'CLOUD_CORRUPT',''}
  end
  record = parsed
end
local function meta(r)
  return cjson.encode({revision=r.revision,updatedAt=r.updatedAt,expiresAt=r.expiresAt})
end
if action == 'head' or action == 'read' then
  if not record then return {'NOT_FOUND',''} end
  return {'OK',action == 'read' and raw or meta(record)}
end
if action == 'delete' then
  if not record then return {'NOT_FOUND',''} end
  if expected ~= record.revision then return {'REVISION_CONFLICT',''} end
  redis.call('DEL',archive)
  redis.call('ZREM',index,archive)
  return {'OK',''}
end
if action ~= 'write' then return {'INVALID_REQUEST',''} end
if (record and expected ~= record.revision) or ((not record) and expected ~= '') then
  return {'REVISION_CONFLICT',''}
end
redis.call('ZREMRANGEBYSCORE',index,'-inf',now)
if not record and redis.call('ZCARD',index) >= maxCount then return {'CAPACITY_LIMIT',''} end
local doc={revision=revision,updatedAt=now*1000,expiresAt=(now+ttl)*1000,envelope=cjson.decode(envelope)}
redis.call('SET',archive,cjson.encode(doc),'EX',ttl)
redis.call('ZADD',index,now+ttl,archive)
return {'OK',meta(doc)}
`;

export function hashArchiveToken(token){return createHash('sha256').update(token,'utf8').digest('hex');}
export function getCloudScope(env=process.env){return env.VERCEL==='1'?'deployed':'local';}
const isRevision=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const codes=new Set(['OK','NOT_FOUND','REVISION_CONFLICT','RATE_LIMIT','CAPACITY_LIMIT','INVALID_REQUEST','CLOUD_CORRUPT']);
export function createRedisArchiveStore({redis,scope=getCloudScope(),ttl=CLOUD_TTL_SECONDS,limits=CLOUD_LIMITS,
  revision=()=>randomBytes(16).toString('hex')}={}){
  if(!redis||typeof redis.eval!=='function'||!['local','deployed','smoke'].includes(scope)||!Number.isSafeInteger(ttl)||ttl<1||ttl>CLOUD_TTL_SECONDS||
    !Object.keys(CLOUD_LIMITS).every(k=>Number.isSafeInteger(limits[k])&&limits[k]>0&&limits[k]<=CLOUD_LIMITS[k]))throw new Error('Invalid archive store configuration');
  const root=scope==='smoke'?'kanet:cloud:smoke:v1':'kanet:cloud:v1';
  return {
    scope,
    async run({action,tokenHash,expectedRevision=null,envelope=null}){
      if(!['head','read','write','delete'].includes(action)||!/^[a-f0-9]{64}$/.test(tokenHash)||expectedRevision!==null&&!isRevision(expectedRevision))throw fail('INVALID_REQUEST');
      const payload=action==='write'?JSON.stringify(validateEnvelope(envelope)):'';
      const next=action==='write'?revision():'';
      if(action==='write'&&!isRevision(next))throw new Error('Invalid revision generator');
      const key=root+':archive:'+scope+':'+tokenHash;
      const result=await redis.eval(ARCHIVE_SCRIPT,[key,root+':active',root+':rate:minute',root+':rate:day',root+':rate:token:'+tokenHash],
        [action,expectedRevision??'',next,payload,ttl,limits.activeArchives,limits.globalMinute,limits.globalDay,limits.tokenMinute]);
      if(!Array.isArray(result)||result.length!==2||!codes.has(result[0]))throw fail('CLOUD_CORRUPT');
      const [code,data]=result;
      if(code==='RATE_LIMIT')return {code,retryAfter:Math.max(1,Math.min(86400,Number(data)||60))};
      if(code!=='OK'||action==='delete')return {code};
      // Upstash may deserialize an EVAL string response. Accept either safe representation.
      let record;try{record=typeof data==='string'?JSON.parse(data):data;}catch{throw fail('CLOUD_CORRUPT');}
      if(!record||!isRevision(record.revision)||!Number.isSafeInteger(record.updatedAt)||!Number.isSafeInteger(record.expiresAt)||record.expiresAt<record.updatedAt)throw fail('CLOUD_CORRUPT');
      const out={code,revision:record.revision,updatedAt:record.updatedAt,expiresAt:record.expiresAt};
      if(action==='read'){
        try{out.envelope=validateEnvelope(record.envelope);}catch{throw fail('CLOUD_CORRUPT');}
      }
      return out;
    }
  };
}
let cachedStore=null;
export async function getRedisArchiveStore(){
  if(!process.env.UPSTASH_REDIS_REST_URL||!process.env.UPSTASH_REDIS_REST_TOKEN)throw fail('CLOUD_UNAVAILABLE');
  if(!cachedStore){
    const {Redis}=await import('@upstash/redis');
    const redis=new Redis({url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN,retry:false,signal:()=>AbortSignal.timeout(5000)});
    cachedStore=createRedisArchiveStore({redis});
  }
  return cachedStore;
}