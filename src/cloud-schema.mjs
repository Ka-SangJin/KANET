import {isValidCertificationState} from './certification-system.mjs';
import {HQ_WORK_STORAGE_KEY,isValidHQWorkProgress} from './hq-work-system.mjs';
// Cloud archive schema, shared by client and server. No browser storage data is read here.
export const CLOUD_SCHEMA_VERSION=2;
export const CLOUD_ENVELOPE_VERSION=1;
export const MAX_CLOUD_PLAINTEXT_BYTES=1536*1024;
export const MAX_LOCAL_PLAINTEXT_BYTES=8*1024*1024;
export const MAX_CLOUD_BODY_BYTES=Math.ceil((MAX_CLOUD_PLAINTEXT_BYTES+16)*4/3)+4096;
export const MAX_LOCAL_FILE_BYTES=Math.ceil((MAX_LOCAL_PLAINTEXT_BYTES+16)*4/3)+4096;
export const CLOUD_STORAGE_KEYS=Object.freeze([
  'router-academy-profile','router-academy-office-v1','router-academy-v1',
  'router-academy-quests-v1','router-academy-dynamic-missions-v1',
  'router-academy-reviews-v1','router-academy-practice-v1','kanet-academy-v1',
  'kanet-practical-history-v1',
  'kanet-certification-v1',
  HQ_WORK_STORAGE_KEY
]);
export const SNAPSHOT_MIGRATIONS=Object.freeze([
  Object.freeze({from:1,to:2,description:'Rename storage to entries and keep missing keys untouched.'})
]);
export function fail(code,message=code){const e=new Error(message);e.name='KanetCloudError';e.code=code;return e;}
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const utf8Length=value=>new TextEncoder().encode(value).length;

function inspectJSON(value){
  let nodes=0;
  function visit(v,depth){
    if(++nodes>350000||depth>64)throw fail('INVALID_SNAPSHOT','Save structure is too deep or large.');
    if(v===null||typeof v==='boolean'||typeof v==='string')return;
    if(typeof v==='number'){if(!Number.isFinite(v))throw fail('INVALID_SNAPSHOT');return;}
    if(typeof v!=='object')throw fail('INVALID_SNAPSHOT');
    if(Array.isArray(v)){for(const item of v)visit(item,depth+1);return;}
    for(const [k,item] of Object.entries(v)){
      if(['__proto__','prototype','constructor'].includes(k))throw fail('INVALID_SNAPSHOT','Unsafe key in save.');
      visit(item,depth+1);
    }
  }
  visit(value,0);
}
function parseEntry(key,raw){
  if(raw===null)return null;
  if(typeof raw!=='string')throw fail('INVALID_SNAPSHOT','Save entry must be JSON text.');
  let v;
  try{v=JSON.parse(raw);}catch{throw fail('INVALID_SNAPSHOT','Invalid saved JSON: '+key);}
  inspectJSON(v);
  const isHistory=key==='kanet-practical-history-v1';
  if(isHistory?!Array.isArray(v):!plain(v))throw fail('INVALID_SNAPSHOT','Invalid save shape: '+key);
  switch(key){
    case 'router-academy-profile':
      if(typeof v.nickname!=='string'||!v.nickname.trim()||v.nickname.length>80)throw fail('INVALID_SNAPSHOT','Invalid profile');
      break;
    case 'router-academy-office-v1':
      if(typeof v.nickname!=='string'||!plain(v.player)||!plain(v.gameTime))throw fail('INVALID_SNAPSHOT','Invalid office save');
      break;
    case 'router-academy-v1':case 'router-academy-practice-v1':
      if(!Array.isArray(v.completed)||!plain(v.labs)||!Number.isFinite(v.xp)||v.xp<0)throw fail('INVALID_SNAPSHOT','Invalid progress');
      break;
    case 'router-academy-quests-v1':
      if(!Array.isArray(v.quests)||!v.quests.every(q=>plain(q)&&typeof q.id==='string'))throw fail('INVALID_SNAPSHOT','Invalid quests');
      break;
    case 'router-academy-dynamic-missions-v1':
      if(v.version!==1||!plain(v.missions))throw fail('INVALID_SNAPSHOT','Invalid mission store');
      break;
    case 'router-academy-reviews-v1':
      if(v.version!==1||!Array.isArray(v.records))throw fail('INVALID_SNAPSHOT','Invalid review store');
      break;
    case HQ_WORK_STORAGE_KEY:
      if(!isValidHQWorkProgress(v)){
        throw fail('INVALID_SNAPSHOT','Invalid HQ work progress');
      }
      break;

    case 'kanet-certification-v1':
      if(!isValidCertificationState(v)){
        throw fail('INVALID_SNAPSHOT','Invalid certification records');
      }
      break;

    case 'kanet-academy-v1':
      if(!Object.values(v).every(r=>plain(r)&&Number.isInteger(r.attempts)&&Number.isInteger(r.correct)&&r.correct>=0&&r.attempts>=r.correct))throw fail('INVALID_SNAPSHOT','Invalid academy records');
      break;
  }
  return v;
}
export function migrateSnapshot(input){
  if(!plain(input))throw fail('INVALID_SNAPSHOT');
  if(input.schemaVersion===1){
    if(!plain(input.storage))throw fail('INVALID_SNAPSHOT');
    return {schemaVersion:2,createdAt:input.createdAt??input.savedAt,entries:input.storage};
  }
  if(input.schemaVersion!==CLOUD_SCHEMA_VERSION)throw fail('UNSUPPORTED_SCHEMA','Unsupported backup version.');
  return input;
}
export function validateSnapshot(input,maxBytes=MAX_LOCAL_PLAINTEXT_BYTES){
  const v=migrateSnapshot(input);
  if(!Number.isSafeInteger(v.createdAt)||v.createdAt<0||!plain(v.entries))throw fail('INVALID_SNAPSHOT');
  const data={};
  const keys=Object.keys(v.entries);
  if(!keys.length||keys.some(k=>!CLOUD_STORAGE_KEYS.includes(k)))throw fail('INVALID_SNAPSHOT','Unknown save key.');
  // Enforce a byte limit before walking or parsing nested JSON.
  const out={schemaVersion:CLOUD_SCHEMA_VERSION,createdAt:v.createdAt,entries:data};
  for(const key of CLOUD_STORAGE_KEYS)if(own(v.entries,key)){
    const raw=v.entries[key];if(raw!==null&&typeof raw!=='string')throw fail('INVALID_SNAPSHOT');
    data[key]=raw;
  }
  if(utf8Length(JSON.stringify(out))>maxBytes)throw fail('SAVE_TOO_LARGE','Backup exceeds size limit.');
  if(!Object.values(data).some(v=>v!==null))throw fail('EMPTY_SAVE','No game data to back up.');
  for(const [key,raw] of Object.entries(data))parseEntry(key,raw);
  const profile=data['router-academy-profile']?JSON.parse(data['router-academy-profile']):null;
  const office=data['router-academy-office-v1']?JSON.parse(data['router-academy-office-v1']):null;
  if(profile&&office&&profile.nickname!==office.nickname)throw fail('INVALID_SNAPSHOT','Profile and office saves belong to different characters.');
  return out;
}
export function getLocalEntries(storage){
  const entries={};
  for(const key of CLOUD_STORAGE_KEYS)entries[key]=storage.getItem(key);
  return entries;
}
export function captureSnapshot(storage,now=Date.now,maxBytes=MAX_LOCAL_PLAINTEXT_BYTES){
  return validateSnapshot({schemaVersion:CLOUD_SCHEMA_VERSION,createdAt:now(),entries:getLocalEntries(storage)},maxBytes);
}
export function sameEntries(a,b){
  return CLOUD_STORAGE_KEYS.every(k=>a[k]===b[k]);
}
export function summarizeSnapshot(input){
  const v=validateSnapshot(input);
  const read=k=>v.entries[k]?JSON.parse(v.entries[k]):null;
  const profile=read('router-academy-profile'),office=read('router-academy-office-v1');
  const progress=read('router-academy-v1'),missions=read('router-academy-dynamic-missions-v1');
  const review=read('router-academy-reviews-v1'),academy=read('kanet-academy-v1');
  return {createdAt:v.createdAt,nickname:profile?.nickname??office?.nickname??null,day:office?.gameTime?.day??profile?.day??null,
    xp:progress?.xp??null,missions:Object.keys(missions?.missions??{}).length,reviews:review?.records?.length??0,
    academy:Object.keys(academy??{}).length,examHistory:read('kanet-practical-history-v1')?.length??0,
    entries:Object.values(v.entries).filter(value=>value!==null).length};
}
// Restore only whitelisted keys represented by the snapshot; null explicitly deletes a key.
export function restoreSnapshot(storage,input,{expected=null}={}){
  const snapshot=validateSnapshot(input);
  const previous=getLocalEntries(storage);
  if(expected&&!sameEntries(expected,previous))throw fail('LOCAL_CHANGED','Local game data changed while preparing restore.');
  const keys=Object.keys(snapshot.entries);
  function replace(data){
    // Remove known keys first to avoid transient duplication of old and new data at the quota boundary.
    for(const k of keys)storage.removeItem(k);
    for(const k of keys)if(data[k]!==null)storage.setItem(k,data[k]);
  }
  try{replace(snapshot.entries);}
  catch{
    try{replace(previous);}catch{throw fail('ROLLBACK_FAILED','Restore and rollback failed; use a separate backup before restarting.');}
    throw fail('RESTORE_FAILED','Restore failed; original local data was restored.');
  }
  return summarizeSnapshot(snapshot);
}

export function validateEnvelope(envelope,{maxPlaintext=MAX_CLOUD_PLAINTEXT_BYTES}={}){
  if(!plain(envelope)||envelope.version!==CLOUD_ENVELOPE_VERSION||envelope.alg!=='A256GCM'||
    typeof envelope.iv!=='string'||!/^[A-Za-z0-9_-]{16}$/.test(envelope.iv)||
    typeof envelope.data!=='string'||envelope.data.length<22||
    envelope.data.length%4===1||!/^[A-Za-z0-9_-]+$/.test(envelope.data)||
    Object.keys(envelope).some(k=>!['version','alg','iv','data'].includes(k)))throw fail('INVALID_ENVELOPE');
  if(Math.floor(envelope.data.length*3/4)>maxPlaintext+16)throw fail('SAVE_TOO_LARGE');
  return {version:CLOUD_ENVELOPE_VERSION,alg:'A256GCM',iv:envelope.iv,data:envelope.data};
}