import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';

export const METRIC_PREFIX='[KANET METRIC] ';
const operations={gemini:new Set(['mission','hint','review']),cloud:new Set(['head','read','write','delete'])};
const knownCodes=new Set([
  'OK','METHOD_NOT_ALLOWED','INVALID_JSON','INVALID_REQUEST','UNAUTHORIZED','ORIGIN_REJECTED','UNSUPPORTED_MEDIA_TYPE',
  'SAVE_TOO_LARGE','NOT_FOUND','REVISION_CONFLICT','RATE_LIMIT','CAPACITY_LIMIT','CLOUD_UNAVAILABLE','CLOUD_CORRUPT',
  'INVALID_ENVELOPE','INTERNAL_ERROR','LAN_PREVIEW','UPSTREAM_ERROR','TIMEOUT','SERVICE_UNAVAILABLE',
  'AI_RATE_LIMIT','AI_DAILY_LIMIT','AI_MINUTE_LIMIT','AI_UPSTREAM_RATE_LIMIT','AI_LIMITER_UNAVAILABLE'
]);
const reasonCodes={
  'daily-limit':'AI_DAILY_LIMIT','minute-limit':'AI_MINUTE_LIMIT','gemini-rate-limit':'AI_UPSTREAM_RATE_LIMIT',
  'limiter-unavailable':'AI_LIMITER_UNAVAILABLE','timeout':'TIMEOUT','lan-preview':'LAN_PREVIEW'
};
export function getAPIErrorCode(status,body={}){
  if(status>=200&&status<300)return 'OK';
  if(knownCodes.has(body?.code)&&body.code!=='OK')return body.code;
  if(Object.hasOwn(reasonCodes,body?.reason))return reasonCodes[body.reason];
  return ({400:'INVALID_REQUEST',401:'UNAUTHORIZED',403:'ORIGIN_REJECTED',404:'NOT_FOUND',405:'METHOD_NOT_ALLOWED',
    409:'REVISION_CONFLICT',413:'SAVE_TOO_LARGE',415:'UNSUPPORTED_MEDIA_TYPE',429:'RATE_LIMIT',
    502:'UPSTREAM_ERROR',503:'SERVICE_UNAVAILABLE',504:'TIMEOUT'})[status]||'INTERNAL_ERROR';
}
function operationFor(endpoint,req){
  const name=endpoint==='gemini'?req?.body?.type:req?.body?.action;
  return operations[endpoint]?.has(name)?name:'unknown';
}
export function withAPIMetrics(endpoint,handler,{clock=()=>performance.now(),id=()=>randomUUID(),log=console.log}={}){
  if(!operations[endpoint])throw new Error('Unknown metric endpoint');
  return async function measured(req,res){
    const started=clock(),requestId=id();
    let status=200,emitted=false,target=res;
    const finish=(body,headers=true)=>{
      if(emitted)return;
      emitted=true;
      const elapsed=Math.max(0,Math.round((clock()-started)*10)/10);
      const code=getAPIErrorCode(status,body);
      if(headers){
        try{res.setHeader('X-KANET-Request-Id',requestId);res.setHeader('X-KANET-Error-Code',code);res.setHeader('Server-Timing','kanet;dur='+elapsed);}
        catch{/* Response might already have been sent. */}
      }
      const event={version:1,at:new Date().toISOString(),endpoint,operation:operationFor(endpoint,req),status,code,durationMs:elapsed,requestId};
      // Never write raw bodies, headers, IP addresses, recovery codes or API tokens.
      try{log(METRIC_PREFIX+JSON.stringify(event));}catch{/* Logging must not break responses. */}
    };
    const wrapper={
      setHeader(name,value){res.setHeader(name,value);return wrapper;},
      status(code){status=code;target=res.status(code)||res;return wrapper;},
      json(body){finish(body);return target.json(body);}
    };
    try{return await handler(req,wrapper);}
    catch(error){status=500;finish({code:'INTERNAL_ERROR'},false);throw error;}
    finally{if(!emitted){status=500;finish({code:'INTERNAL_ERROR'},false);}}
  };
}