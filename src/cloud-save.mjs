import {CLOUD_ENVELOPE_VERSION,MAX_CLOUD_PLAINTEXT_BYTES,MAX_LOCAL_PLAINTEXT_BYTES,
  validateSnapshot,validateEnvelope,fail} from './cloud-schema.mjs';
const enc=new TextEncoder();
const aad=enc.encode('KANET-SNAPSHOT-A256GCM-V1');
const cryptoSalt=enc.encode('KANET-CLOUD-DERIVATION-V1');
const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
function provider(value=globalThis.crypto){
  if(!value?.subtle||!value?.getRandomValues)throw fail('CRYPTO_UNAVAILABLE','Use HTTPS or localhost.');
  return value;
}
function codeBytes(code){
  const normalized=String(code??'').replace(/[\s-]/g,'').toLowerCase();
  if(!/^[0-9a-f]{64}$/.test(normalized))throw fail('INVALID_CODE','Enter the 64-character recovery code.');
  return Uint8Array.from(normalized.match(/../g),c=>parseInt(c,16));
}
export function createRecoveryCode(cryptoProvider=globalThis.crypto){
  const bytes=provider(cryptoProvider).getRandomValues(new Uint8Array(32));
  return hex(bytes).match(/.{8}/g).join('-');
}
export async function deriveArchiveKeys(code,cryptoProvider=globalThis.crypto){
  const crypto=provider(cryptoProvider);
  const key=await crypto.subtle.importKey('raw',codeBytes(code),'HKDF',false,['deriveKey','deriveBits']);
  const params=info=>({name:'HKDF',hash:'SHA-256',salt:cryptoSalt,info:enc.encode(info)});
  const encryptionKey=await crypto.subtle.deriveKey(params('backup encryption'),key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const token=hex(new Uint8Array(await crypto.subtle.deriveBits(params('backup bearer capability'),key,256)));
  return {encryptionKey,token};
}
function b64url(bytes){
  let s='';
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decode64(s){
  const bytes=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0));
  if(b64url(bytes)!==s)throw fail('INVALID_ENVELOPE','Non-canonical encoding.');
  return bytes;
}
export async function encryptSnapshot(snapshot,keys,{cloud=false,cryptoProvider=globalThis.crypto}={}){
  const max=cloud?MAX_CLOUD_PLAINTEXT_BYTES:MAX_LOCAL_PLAINTEXT_BYTES;
  const data=enc.encode(JSON.stringify(validateSnapshot(snapshot,max)));
  const crypto=provider(cryptoProvider),iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},keys.encryptionKey,data);
  return {version:CLOUD_ENVELOPE_VERSION,alg:'A256GCM',iv:b64url(iv),data:b64url(new Uint8Array(encrypted))};
}
export async function decryptSnapshot(envelope,keys,{cloud=false,cryptoProvider=globalThis.crypto}={}){
  const max=cloud?MAX_CLOUD_PLAINTEXT_BYTES:MAX_LOCAL_PLAINTEXT_BYTES;
  const valid=validateEnvelope(envelope,{maxPlaintext:max});
  let bytes;
  try{
    bytes=await provider(cryptoProvider).subtle.decrypt({name:'AES-GCM',iv:decode64(valid.iv),additionalData:aad,tagLength:128},keys.encryptionKey,decode64(valid.data));
  }catch{throw fail('DECRYPT_FAILED','Wrong recovery code or damaged backup.');}
  let raw;
  try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch{throw fail('INVALID_SNAPSHOT');}
  return validateSnapshot(raw,max);
}
export function createCloudClient({fetchImpl=globalThis.fetch,online=()=>globalThis.navigator?.onLine!==false,timeoutMs=12000}={}){
  return {
    async request(token,action,extra={}){
      if(!online())throw fail('OFFLINE');
      if(!/^[a-f0-9]{64}$/.test(token))throw fail('INVALID_CODE');
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
      try{
        const response=await fetchImpl('/api/cloud-save',{
          method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
          body:JSON.stringify({action,...extra}),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal
        });
        let data;
        try{data=await response.json();}catch{throw fail('BAD_RESPONSE');}
        if(!response.ok||!data?.success){
          const error=fail(typeof data?.code==='string'?data.code:'BAD_RESPONSE');
          error.status=response.status;error.retryAfter=response.headers?.get?.('Retry-After')??null;
          throw error;
        }
        return data;
      }catch(e){
        if(e.name==='KanetCloudError')throw e;
        if(controller.signal.aborted||e.name==='AbortError'||e.name==='TimeoutError')throw fail('TIMEOUT');
        throw fail('NETWORK_ERROR');
      }finally{clearTimeout(timer);}
    }
  };
}