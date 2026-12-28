import {captureSnapshot,getLocalEntries,restoreSnapshot,summarizeSnapshot,MAX_LOCAL_FILE_BYTES,fail} from './cloud-schema.mjs';
import {createRecoveryCode,deriveArchiveKeys,encryptSnapshot,decryptSnapshot,createCloudClient} from './cloud-save.mjs';

const errors={
  INVALID_CODE:'64자리 복구 코드를 확인해 주세요.',CRYPTO_UNAVAILABLE:'HTTPS 배포 주소 또는 localhost에서 사용할 수 있습니다.',
  OFFLINE:'오프라인입니다. 로컬 저장과 암호화 백업 파일은 사용할 수 있습니다.',
  NETWORK_ERROR:'서버에 연결할 수 없습니다. 로컬 데이터는 변경되지 않았습니다.',
  TIMEOUT:'서버 응답 시간이 초과되었습니다. 백업 상태를 다시 확인해 주세요.',
  BAD_RESPONSE:'서버 응답을 확인하지 못했습니다.',UNAUTHORIZED:'복구 코드 인증에 실패했습니다.',
  NOT_FOUND:'이 복구 코드의 서버 백업이 없습니다.',REVISION_CONFLICT:'다른 기기에서 서버 백업을 변경했습니다. 다시 시도해 주세요.',
  SAVE_TOO_LARGE:'백업 용량 한도를 초과했습니다. 클라우드 대신 파일 백업을 이용하세요.',
  INVALID_ENVELOPE:'백업 파일 형식이 올바르지 않습니다.',INVALID_SNAPSHOT:'저장 데이터 형식을 검증할 수 없습니다.',
  UNSUPPORTED_SCHEMA:'지원되지 않는 저장 버전입니다.',EMPTY_SAVE:'백업할 게임 기록이 없습니다.',
  DECRYPT_FAILED:'복구 코드가 다르거나 백업 파일이 손상되었습니다.',
  RATE_LIMIT:'백업 요청 횟수 제한에 도달했습니다. 잠시 후 다시 시도하세요.',
  CAPACITY_LIMIT:'서버 저장 공간이 가득 찼습니다. 파일 백업을 이용하세요.',
  CLOUD_UNAVAILABLE:'서버 저장 기능을 현재 사용할 수 없습니다. 로컬 저장은 정상적으로 사용할 수 있습니다.',
  CLOUD_CORRUPT:'서버의 백업 데이터를 검증할 수 없습니다.',
  LOCAL_CHANGED:'다른 게임 화면에서 저장 데이터가 변경되었습니다. 모든 다른 KANET 탭을 닫고 다시 시도하세요.',
  RESTORE_FAILED:'복구 실패: 변경 전 로컬 데이터를 복원했습니다.',
  ROLLBACK_FAILED:'복구 및 원상복구 중 오류가 발생했습니다. 별도 백업 파일을 보존하고 다시 시작하지 마세요.',
  INVALID_JSON:'백업 파일이 올바른 JSON 형식이 아닙니다.'
};
const css=`
#cloud-save-panel{width:min(640px,94vw);max-height:88dvh;overflow:auto;box-sizing:border-box;background:#152436;color:#e7f1f8;border:1px solid #66859c;border-radius:12px;padding:20px;font:14px system-ui,sans-serif}
#cloud-save-panel::backdrop{background:#05121dcc}
#cloud-save-panel h2,#cloud-save-panel h3,#cloud-save-panel p{margin:0}
#cloud-save-panel p{line-height:1.55;overflow-wrap:anywhere;white-space:pre-line}
#cloud-save-panel .cloud-layout{display:grid;gap:12px}
#cloud-save-panel .cloud-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}
#cloud-save-panel .cloud-section{background:#0c1b2a;display:grid;gap:8px;padding:12px;border:1px solid #37566b;border-radius:8px}
#cloud-save-panel button{border:1px solid #66859c;background:#25485e;color:#f3fbff;padding:10px;border-radius:6px;cursor:pointer}
#cloud-save-panel button:disabled{opacity:.55;cursor:not-allowed}
#cloud-save-panel input{width:100%;min-width:0;box-sizing:border-box;border:1px solid #66859c;background:#091827;color:#fff;padding:12px;font:13px monospace;border-radius:6px}
#cloud-save-panel input:focus-visible,#cloud-save-panel button:focus-visible{outline:2px solid #ffd58a;outline-offset:2px}
#cloud-save-panel .cloud-status{color:#aee9d4;min-height:22px}
#cloud-save-panel .cloud-warning{color:#f6d092}
#cloud-save-panel .cloud-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(max-width:450px){#cloud-save-panel{padding:12px}#cloud-save-panel .cloud-actions{grid-template-columns:1fr}}
`;
function time(value){return Number.isFinite(value)?new Date(value).toLocaleString():'알 수 없음';}
export function installCloudSaveUI({storage=globalThis.localStorage,client=createCloudClient(),
  reload=()=>globalThis.location.reload()}={}){
  const trigger=document.getElementById('cloud-save-open'),title=document.getElementById('title-screen');
  if(!trigger||!title)return null;
  const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
  const dialog=document.createElement('dialog');dialog.id='cloud-save-panel';document.body.appendChild(dialog);
  let busy=false,reloading=false;
  function add(tag,value,parent=dialog){
    const el=document.createElement(tag);el.textContent=value;parent.appendChild(el);return el;
  }
  function div(className,parent){const el=add('div','',parent);el.className=className;return el;}
  const controls=[];
  function button(text,fn,parent){
    const b=add('button',text,parent);b.type='button';b.onclick=fn;controls.push(b);return b;
  }
  const root=div('cloud-layout',dialog);
  const head=div('cloud-row',root);add('h2','게임 저장 관리',head);
  const close=button('닫기',()=>{if(!busy)dialog.close();},head);
  const connection=add('p','',root);connection.setAttribute('role','status');
  add('p','기존 게임은 지금처럼 로컬에 자동 저장됩니다. 다른 기기로 옮기거나 백업할 때 아래 기능을 이용하세요.',root);
  const keyBox=div('cloud-section',root);add('h3','복구 코드',keyBox);
  const label=add('label','복구 코드 (64자리 16진수)',keyBox);
  const input=add('input','',label);input.type='password';input.autocomplete='off';input.spellcheck=false;input.maxLength=90;input.placeholder='코드를 생성하거나 입력하세요';
  const keyActions=div('cloud-actions',keyBox);
  const toggle=button('코드 표시',()=>{input.type=input.type==='password'?'text':'password';toggle.textContent=input.type==='password'?'코드 표시':'코드 숨기기';},keyActions);
  button('새 복구 코드 생성',()=>{
    try{
      if(input.value.trim()&&!confirm('현재 입력한 코드를 새 코드로 교체할까요? 기존 서버 백업은 삭제되지 않습니다.'))return;
      input.value=createRecoveryCode();input.type='text';toggle.textContent='코드 숨기기';status.textContent='코드를 개인적으로 보관하세요. 코드를 잃으면 백업을 복구할 수 없습니다.';
    }catch(e){showError(e);}
  },keyActions);
  button('복구 코드 복사',async()=>{
    try{if(!input.value.trim())throw fail('INVALID_CODE');
      if(!navigator.clipboard?.writeText)throw fail('CRYPTO_UNAVAILABLE');
      await navigator.clipboard.writeText(input.value);status.textContent='복구 코드를 복사했습니다. 다른 사람과 공유하지 마세요.';
    }catch(e){showError(e);}
  },keyActions);
  const warning=add('p','복구 코드는 이 기기에 자동 보관되지 않습니다. 코드가 없으면 서버 또는 파일의 암호화를 해제할 수 없습니다.',keyBox);warning.className='cloud-warning';
  const serverBox=div('cloud-section',root);add('h3','클라우드 백업 (선택)',serverBox);
  add('p','저장 파일은 기기에서 암호화됩니다. 서버에는 암호문만 저장되며, 마지막 업로드 후 180일 동안 보관됩니다. 로컬 개발 서버와 배포 서버의 저장 공간은 분리됩니다.',serverBox);
  const actions=div('cloud-actions',serverBox);
  const cloudButtons=[];
  const fileBox=div('cloud-section',root);add('h3','백업 파일 (오프라인 가능)',fileBox);
  add('p','클라우드 없이도 암호화 백업 파일을 저장하고 불러올 수 있습니다.',fileBox);
  const fileActions=div('cloud-actions',fileBox);
  const file=add('input','',fileBox);file.type='file';file.accept='.json,application/json';file.hidden=true;
  const status=add('p','',root);status.className='cloud-status';status.setAttribute('aria-live','polite');
  function showError(e){status.textContent=errors[e?.code]||'작업에 실패했습니다. 복구 코드를 확인하고 다시 시도해 주세요.';if(e?.code==='RATE_LIMIT'&&e.retryAfter)status.textContent+=' (약 '+e.retryAfter+'초)';}
  function update(){
    const offline=navigator.onLine===false;
    connection.textContent=offline?'오프라인 · 파일 백업 이용 가능':'온라인 · 서버 연결은 작업 시 확인';
    for(const control of controls)control.disabled=busy;
    for(const control of cloudButtons)control.disabled=busy||offline;
    input.disabled=busy;file.disabled=busy;
  }
  async function work(fn){
    if(busy||title.hidden)return;
    busy=true;status.textContent='처리 중…';update();
    try{await fn();}
    catch(e){showError(e);}
    finally{if(!reloading){busy=false;update();}}
  }
  async function getKeys(){return deriveArchiveKeys(input.value);}
  async function headInfo(keys){
    try{return await client.request(keys.token,'head');}
    catch(e){if(e.code==='NOT_FOUND')return null;throw e;}
  }
  function ensureTitle(){if(title.hidden)throw fail('LOCAL_CHANGED');}
  function restoreHere(snapshot,expected){
    const s=summarizeSnapshot(snapshot);
    const details='백업 시점: '+time(s.createdAt)+'\n닉네임: '+(s.nickname??'없음')+'\n일차: '+(s.day??'-')+' / XP: '+(s.xp??'-')+
      '\n동적 업무 '+s.missions+'개 / 평가 '+s.reviews+'개 / 교육 '+s.academy+'개 / 실기 기록 '+s.examHistory+'개';
    ensureTitle();
    if(!confirm(details+'\n\n이 백업에 포함된 로컬 저장 데이터를 교체합니다. 다른 KANET 게임·실습 탭을 모두 닫았는지 확인하세요. 기존 데이터의 별도 파일 백업을 권장합니다. 복구할까요?')){
      status.textContent='복구를 취소했습니다.';return;
    }
    ensureTitle();restoreSnapshot(storage,snapshot,{expected});
    reloading=true;status.textContent='복구 완료. 게임을 다시 불러옵니다.';reload();
  }
  cloudButtons.push(button('클라우드에 저장',()=>work(async()=>{
    const keys=await getKeys(),existing=await headInfo(keys);
    if(existing&&!confirm('서버 백업('+time(existing.updatedAt)+')을 현재 로컬 저장으로 교체할까요? 다른 기기에서 만든 진행 기록은 자동 병합되지 않습니다.')){
      status.textContent='서버 저장을 취소했습니다.';return;
    }
    ensureTitle();
    const snapshot=captureSnapshot(storage),envelope=await encryptSnapshot(snapshot,keys,{cloud:true});
    const result=await client.request(keys.token,'write',{expectedRevision:existing?.revision??null,envelope});
    status.textContent='서버 백업 완료 · 보관 기한 '+time(result.expiresAt)+'. 복구 코드를 별도로 보관하세요.';
  }),actions));
  cloudButtons.push(button('서버 백업 불러오기',()=>work(async()=>{
    const expected=getLocalEntries(storage),keys=await getKeys(),result=await client.request(keys.token,'read');
    const snapshot=await decryptSnapshot(result.envelope,keys,{cloud:true});restoreHere(snapshot,expected);
  }),actions));
  cloudButtons.push(button('서버 백업 상태',()=>work(async()=>{
    const keys=await getKeys(),existing=await headInfo(keys);
    status.textContent=existing?'마지막 업로드: '+time(existing.updatedAt)+'\n보관 기한: '+time(existing.expiresAt):'이 복구 코드에 저장된 서버 백업이 없습니다.';
  }),actions));
  cloudButtons.push(button('서버 백업 삭제',()=>work(async()=>{
    const keys=await getKeys(),existing=await headInfo(keys);
    if(!existing){status.textContent='삭제할 서버 백업이 없습니다.';return;}
    if(!confirm('이 복구 코드의 서버 백업을 삭제할까요? 현재 기기의 로컬 기록과 백업 파일은 삭제되지 않습니다.')){
      status.textContent='삭제를 취소했습니다.';return;
    }
    await client.request(keys.token,'delete',{expectedRevision:existing.revision});status.textContent='서버 백업을 삭제했습니다. 로컬 기록은 유지됩니다.';
  }),actions));
  button('암호화 파일 저장',()=>work(async()=>{
    const keys=await getKeys(),snapshot=captureSnapshot(storage),envelope=await encryptSnapshot(snapshot,keys);
    const blob=new Blob([JSON.stringify(envelope)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='KANET-backup-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='암호화 백업 파일 다운로드를 시작했습니다. 복구 코드와 파일을 안전하게 보관하세요.';
  }),fileActions);
  button('백업 파일 불러오기',()=>{if(!busy){file.value='';file.click();}},fileActions);
  file.onchange=()=>work(async()=>{
    const selected=file.files?.[0];if(!selected){status.textContent='파일을 선택하지 않았습니다.';return;}
    if(selected.size>MAX_LOCAL_FILE_BYTES)throw fail('SAVE_TOO_LARGE');
    const expected=getLocalEntries(storage),keys=await getKeys();
    let envelope;try{envelope=JSON.parse(await selected.text());}catch{throw fail('INVALID_JSON');}
    const snapshot=await decryptSnapshot(envelope,keys);restoreHere(snapshot,expected);
  });
  trigger.addEventListener('click',()=>{if(title.hidden||dialog.open)return;input.value='';input.type='password';toggle.textContent='코드 표시';status.textContent='';dialog.showModal();update();});
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{input.value='';input.type='password';file.value='';status.textContent='';});
  globalThis.addEventListener?.('online',update);globalThis.addEventListener?.('offline',update);
  return {dialog,update};
}
if(typeof document!=='undefined'){
  try{installCloudSaveUI();}catch{const trigger=document.getElementById('cloud-save-open');if(trigger){trigger.disabled=true;trigger.textContent='저장 관리 사용 불가';}}
}