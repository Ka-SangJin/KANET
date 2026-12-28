import {MAX_CLOUD_BODY_BYTES,utf8Length,validateEnvelope,fail} from '../src/cloud-schema.mjs';
import {hashArchiveToken,getRedisArchiveStore} from '../server/cloud-store.mjs';
import {withAPIMetrics} from '../server/api-metrics.mjs';

const responseStatus={INVALID_REQUEST:400,INVALID_JSON:400,INVALID_ENVELOPE:400,UNAUTHORIZED:401,ORIGIN_REJECTED:403,
  NOT_FOUND:404,METHOD_NOT_ALLOWED:405,REVISION_CONFLICT:409,SAVE_TOO_LARGE:413,UNSUPPORTED_MEDIA_TYPE:415,
  RATE_LIMIT:429,CAPACITY_LIMIT:503,CLOUD_UNAVAILABLE:503,CLOUD_CORRUPT:502,INTERNAL_ERROR:500};
const messages={
  INVALID_REQUEST:'잘못된 클라우드 저장 요청입니다.',INVALID_JSON:'JSON 요청 형식이 올바르지 않습니다.',
  INVALID_ENVELOPE:'암호화된 백업 형식이 올바르지 않습니다.',UNAUTHORIZED:'복구 코드 인증이 필요합니다.',
  ORIGIN_REJECTED:'다른 사이트에서 보낸 요청은 허용되지 않습니다.',NOT_FOUND:'이 복구 코드에 해당하는 서버 백업이 없습니다.',
  METHOD_NOT_ALLOWED:'POST 요청만 허용됩니다.',REVISION_CONFLICT:'다른 기기에서 백업이 변경되었습니다. 다시 조회하세요.',
  SAVE_TOO_LARGE:'백업 용량 한도를 초과했습니다.',UNSUPPORTED_MEDIA_TYPE:'JSON 요청만 허용됩니다.',
  RATE_LIMIT:'서버 백업 요청 횟수 한도에 도달했습니다.',CAPACITY_LIMIT:'클라우드 저장 공간이 가득 찼습니다.',
  CLOUD_UNAVAILABLE:'현재 클라우드 서버를 이용할 수 없습니다. 로컬 데이터는 유지됩니다.',
  CLOUD_CORRUPT:'서버 백업을 검증할 수 없습니다.',INTERNAL_ERROR:'서버에서 요청을 처리하지 못했습니다.'
};
function header(req,name){
  const value=req.headers?.[name]??req.headers?.get?.(name);
  return typeof value==='string'?value:'';
}
export function validateCloudRequest(req){
  if(req.method!=='POST')throw fail('METHOD_NOT_ALLOWED');
  const origin=header(req,'origin'),host=header(req,'host');
  if(header(req,'sec-fetch-site')==='cross-site')throw fail('ORIGIN_REJECTED');
  if(origin){
    try{const u=new URL(origin);if(u.host.toLowerCase()!==host.toLowerCase()||!['https:','http:'].includes(u.protocol))throw Error();}
    catch{throw fail('ORIGIN_REJECTED');}
  }
  const match=/^Bearer ([a-f0-9]{64})$/.exec(header(req,'authorization'));
  if(!match)throw fail('UNAUTHORIZED');
  if(!/^application\/json(?:\s*;|$)/i.test(header(req,'content-type')))throw fail('UNSUPPORTED_MEDIA_TYPE');
  const length=header(req,'content-length');
  if(length&&Number(length)>MAX_CLOUD_BODY_BYTES)throw fail('SAVE_TOO_LARGE');
  let body;
  try{
    if(typeof req.body==='string'){
      if(utf8Length(req.body)>MAX_CLOUD_BODY_BYTES)throw fail('SAVE_TOO_LARGE');
      body=JSON.parse(req.body);
    }else body=req.body;
  }catch(e){if(e.code==='SAVE_TOO_LARGE')throw e;throw fail('INVALID_JSON');}
  if(!body||typeof body!=='object'||Array.isArray(body)||!['head','read','write','delete'].includes(body.action))throw fail('INVALID_REQUEST');
  const allowed=body.action==='write'?['action','expectedRevision','envelope']:body.action==='delete'?['action','expectedRevision']:['action'];
  if(Object.keys(body).some(k=>!allowed.includes(k)))throw fail('INVALID_REQUEST');
  const expected=body.expectedRevision;
  if(['write','delete'].includes(body.action)&&!(body.action==='write'&&expected===null)&&!(typeof expected==='string'&&/^[a-f0-9]{32}$/.test(expected)))throw fail('INVALID_REQUEST');
  const envelope=body.action==='write'?validateEnvelope(body.envelope):null;
  return {action:body.action,tokenHash:hashArchiveToken(match[1]),expectedRevision:expected??null,envelope};
}
export function createCloudHandler({storeProvider=getRedisArchiveStore,metrics}={}){
  const handler=async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    function error(code,retryAfter){
      if(!Object.hasOwn(responseStatus,code))code='CLOUD_UNAVAILABLE';
      if(retryAfter)res.setHeader('Retry-After',String(retryAfter));
      if(code==='METHOD_NOT_ALLOWED')res.setHeader('Allow','POST');
      return res.status(responseStatus[code]).json({success:false,code,error:messages[code]});
    }
    let input;
    try{input=validateCloudRequest(req);}catch(e){return error(e.code||'INVALID_REQUEST');}
    try{
      const store=await storeProvider();
      const result=await store.run(input);
      if(result.code!=='OK')return error(result.code,result.retryAfter);
      return res.status(200).json({success:true,scope:store.scope,...result});
    }catch(e){return error(['SAVE_TOO_LARGE','INVALID_ENVELOPE','CLOUD_CORRUPT'].includes(e.code)?e.code:'CLOUD_UNAVAILABLE');}
  };
  return withAPIMetrics('cloud',handler,metrics);
}
export default createCloudHandler();