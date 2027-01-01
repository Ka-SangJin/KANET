import {
  getDesktopApp,desktopMenuEntries,getNeutralDesktopFields,DESKTOP_PRACTICAL_IDS
} from './practical-desktop-system.mjs';
import {
  renderPracticalDesktop,installPracticalDesktopStyle
} from './practical-desktop-ui.mjs';
import {
  COMPLETE_PRACTICAL_IDS,ADVANCED_PRACTICAL_IDS,
  expectedPracticalApp,makeDesktopExamPlan,makeAdvancedExamPlan,createPracticalTask,
  getPracticalPageFields,validatePracticalFields,practicalCheckLabels
} from './practical-system.mjs';
import {
  PRACTICAL_TOOLS,PRACTICAL_IDS,NEW_PRACTICAL_IDS,WINDOWS_PAGES,EXAM_QUOTAS,EXAM_MINUTES,
  getPracticalQuestion,makeExamPlan,createPracticalHistory,createPracticalSession
} from './practical-system.mjs';
import {WIRE_COLORS} from './academy-system.mjs';

const css=`
#academy-panel .pr-panel{display:grid;gap:12px;color:#e0eaf3;font:14px system-ui,sans-serif}
#academy-panel .pr-panel h2,#academy-panel .pr-panel h3,#academy-panel .pr-panel p{margin:0}
#academy-panel .pr-panel p{line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
#academy-panel .pr-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}
#academy-panel .pr-box{background:#0d1c2a;border:1px solid #3c576c;border-radius:8px;padding:12px;min-width:0;display:grid;gap:8px}
#academy-panel .pr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
#academy-panel .pr-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#academy-panel .pr-tool{text-align:left;display:grid;gap:6px;min-width:0;padding:16px;margin:0;background:#20394d;color:#f5f9fb}
#academy-panel .pr-tool strong{font-size:15px}
#academy-panel .pr-tool small{color:#c0d0dc;line-height:1.4}
#academy-panel .pr-panel button:focus-visible,#academy-panel .pr-panel input:focus-visible,#academy-panel .pr-panel select:focus-visible{outline:2px solid #f8c76b;outline-offset:2px}
#academy-panel .pr-panel button[aria-pressed=true]{border-color:#8ad7cb;background:#284f53}
#academy-panel .pr-panel button:disabled{cursor:not-allowed}
#academy-panel .pr-panel input,#academy-panel .pr-panel select{box-sizing:border-box;width:100%;min-width:0;max-width:100%;color:#edf6ff;background:#12283a;border:1px solid #58738b;border-radius:5px;padding:9px;font:14px system-ui,sans-serif}
#academy-panel .pr-field{display:grid;gap:5px;min-width:0;color:#cfdfec}
#academy-panel .pr-panel pre{margin:0;background:#07131c;max-height:250px}
#academy-panel .pr-nav{display:flex;flex-wrap:wrap;gap:4px}
#academy-panel .pr-nav button{font-size:12px;min-width:36px;margin:1px;padding:8px}
#academy-panel .pr-menu{display:grid;grid-template-columns:minmax(140px,1fr) minmax(0,2fr);gap:10px;align-items:start}
#academy-panel .pr-menu div{min-width:0}
#academy-panel .pr-menu button{display:block;width:100%;text-align:left;margin:3px 0}
#academy-panel .pr-status{color:#a9e6d2;min-height:1.2em}
#academy-panel .pr-warning{color:#f8ca7c}
#academy-panel .pr-wires{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#academy-panel .pr-wireline{display:grid;grid-template-columns:20px 16px minmax(0,1fr);gap:5px;align-items:center}
#academy-panel .pr-swatch{height:25px;border:1px solid #7c97ad;border-radius:3px}
#academy-panel .pr-connector{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px;max-width:250px;margin:0 auto;width:100%;border:2px solid #839db0;border-radius:5px;padding:7px;background:#1b3243;box-sizing:border-box}
#academy-panel .pr-pin{height:38px;border-radius:3px 3px 0 0;border:1px solid #a4b0bd;display:flex;justify-content:center;align-items:flex-start;color:#101820;font-weight:bold;font-size:11px;box-shadow:inset 0 5px #d5a44a}
#academy-panel .pr-topology{display:flex;align-items:center;justify-content:center;gap:3px;flex-wrap:wrap}
#academy-panel .pr-node{background:#1d4054;border:1px solid #6596b0;border-radius:6px;padding:8px;text-align:center;min-width:65px}
#academy-panel .pr-score{font-size:28px;font-weight:700;color:#a9e6d2}
@media(max-width:580px){
  #academy-panel .pr-menu,#academy-panel .pr-wires{grid-template-columns:1fr}
  #academy-panel .pr-tool{padding:10px}
  #academy-panel .pr-nav button{min-width:32px}
  #academy-panel .pr-topology{font-size:12px}
}
`;
const labelFor=id=>PRACTICAL_TOOLS.find(t=>t.id===id)?.label||'미선택';
const variant=()=>10+Math.floor(Math.random()*191);
const paint=color=>{
  const wire=WIRE_COLORS.find(w=>w[0]===color);
  return wire?(wire[2]?'repeating-linear-gradient(135deg,#fff 0 7px,'+wire[1]+' 7px 13px)':wire[1]):'#68788a';
};

export function createPracticalUI({content,legacyStore,storage,onHome}){
  const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
  installPracticalDesktopStyle();

  const navigation=new WeakMap();
  const neutral=new WeakMap();
  const neutralStatus=new WeakMap();
  const sandboxes=new WeakMap();

  const history=createPracticalHistory(storage);
  let session=null,index=0,timer=null,visible=false,root=null;
  let filter='all',search='';
  function add(tag,text='',parent=root){
    const node=document.createElement(tag);node.textContent=text;parent.appendChild(node);return node;
  }
  function box(className='pr-box',parent=root){const el=add('div','',parent);el.className=className;return el;}
  function button(text,fn,parent=root,disabled=false){
    const b=add('button',text,parent);b.type='button';b.disabled=disabled;b.onclick=fn;return b;
  }
  function selectField(parent,label,value,options,onchange,disabled=false){
    const row=add('label','',parent);row.className='pr-field';add('span',label,row);
    const el=add('select','',row);for(const [key,name] of options){const option=add('option',name,el);option.value=key;}
    el.value=value;el.disabled=disabled;el.onchange=()=>onchange(el.value);return el;
  }
  function textField(parent,f,value,onchange){
    const row=add('label','',parent);row.className='pr-field';add('span',f.label,row);
    const el=add('input','',row);el.type='text';el.value=value||'';el.autocomplete='off';el.spellcheck=false;el.maxLength=200;
    if(f.type==='ip')el.inputMode='decimal';if(f.type==='number')el.inputMode='numeric';
    el.oninput=()=>onchange(el.value);return el;
  }
  function stop(){if(timer!==null)clearInterval(timer);timer=null;}
  function reset(){stop();session=null;index=0;visible=false;root=null;}
  function shell(){visible=true;content.replaceChildren();root=box('pr-panel',content);}
  function list(){
    stop();session=null;index=0;shell();
    const head=box('pr-bar');add('h2','KANET 실기 실습실',head);button('교육센터로',onHome,head);
    add('p','문제를 먼저 읽고 필요한 도구와 관리 메뉴를 선택하세요. 실습은 모두 가상 환경에서 이루어지며 실제 PC나 서버 설정을 변경하지 않습니다.');
    const exam=box();add('h3','통합 모의시험',exam);
    add('p','18문제 · '+EXAM_MINUTES+'분 · 라우터 3 / 서버 설정 8 / 단답·계산·서술 6 / 케이블 1. KANET 자체 구성으로 공식 시험 배점이나 출제 비율을 재현하지 않습니다.',exam);
    add('p','문제 이동 및 수정 가능 · 최종 제출 전 정답 비공개 · 시간 종료 시 자동 제출. 새로고침하면 진행 중인 시험이 사라집니다.',exam);
    button('통합 모의시험 시작',()=>begin(makeExamPlan(),'exam'),exam);
    button('확장 모의시험 시작',()=>begin(makeDesktopExamPlan(),'exam'),exam);
    button('심화 모의시험 시작',()=>begin(makeAdvancedExamPlan(),'exam'),exam);
    add('p','심화 시험은 라우팅 장애 복구와 추가 서버 설정 유형을 포함합니다.',exam);

    add('p','확장 시험에는 신규 관리 도구 실습 문제가 포함됩니다.',exam);

    button('랜덤 도구 선택 훈련',()=>{
      const ids=COMPLETE_PRACTICAL_IDS;
      const id=ids[Math.floor(Math.random()*ids.length)];

      begin([{id,variant:variant()}],'practice');
    },exam);
    const bar=box('pr-bar');button('오답 복습',showWrong,bar);button('시험 성적표',showHistory,bar);
    button('앱 선택 오답 복습',showApplicationReview,bar);
    add('h3','도구 선택형 연습 · '+COMPLETE_PRACTICAL_IDS.length+'개 유형');
    const filters=box('pr-bar');
    selectField(filters,'연습 분류',filter,[['all','전체'],['new','추가 문제 12개'],['desktop','신규 관리자 실습'],['advanced','심화 문제 7개'],...PRACTICAL_TOOLS.map(t=>[t.id,t.label])],v=>{filter=v;renderList();});
    const searchInput=textField(filters,{label:'문제 검색'},search,v=>{search=v;renderList();});
    const items=box('pr-grid');
    function renderList(){
      items.replaceChildren();
      let count=0;
      for(const id of COMPLETE_PRACTICAL_IDS){
        const q=getPracticalQuestion(id);
        if(filter==='new'&&!NEW_PRACTICAL_IDS.includes(id))continue;
        if(filter==='desktop'&&!DESKTOP_PRACTICAL_IDS.includes(id))continue;
        if(filter==='advanced'&&!ADVANCED_PRACTICAL_IDS.includes(id))continue;
        if(!['all','new','desktop','advanced'].includes(filter)&&filter!==q.tool)continue;
        if(search.trim()&&!((q.title+' '+q.task).toLowerCase().includes(search.trim().toLowerCase())))continue;
        const b=button(q.title,()=>begin([{id,variant:variant()}],'practice'),items);b.style.textAlign='left';count++;
      }
      if(!count)add('p','일치하는 문제가 없습니다.',items);
    }
    renderList();
  }
  function begin(plan,mode){
    stop();session=createPracticalSession({plan,mode,legacyStore,history});index=0;renderTask();
  }
  function finish(reason='submitted'){
    if(!session)return;
    const result=session.finish(reason);stop();session=null;renderResult(result);
  }
  function renderTask(){
    stop();
    if(!session)return list();
    if(!session.active())return finish('timeout');
    shell();
    const task=session.tasks[index],q=task.question,s=task.state,isExam=session.mode==='exam';
    const head=box('pr-bar');add('h2',isExam?'통합 모의시험':'도구 선택형 연습',head);
    if(!isExam)button('실습 목록',list,head);
    if(isExam){
      const clock=add('strong','',head);
      clock.setAttribute('role','timer');
      function tick(){
        if(!session)return;
        const left=session.remaining();
        clock.textContent='남은 시간 '+Math.floor(left/60)+'분 '+String(left%60).padStart(2,'0')+'초';
        if(left===0)finish('timeout');
      }
      timer=setInterval(tick,250);tick();
      if(!session)return;
      const nav=box('pr-nav');
      session.tasks.forEach((t,i)=>{
        const row=t.result();
        const b=button((i+1)+(row.answered?' ●':row.firstTool?' ·':''),()=>{index=i;renderTask();},nav);
        b.setAttribute('aria-label',(i+1)+'번 문제'+(row.answered?', 답안 입력됨':''));
        b.setAttribute('aria-pressed',String(i===index));
      });
      add('p','● 답안 작업됨 · 현재 문제 '+(index+1)+' / '+session.tasks.length);
    }
    const question=box();
    add('h3','실기 문제',question);add('p',q.task,question);add('small',q.source,question);
    const app=getDesktopApp(s.activeApp);
    const toolHeader=box('pd-window-title');

    add('strong',app?.label??'가상 실기시험 바탕화면',toolHeader);

    if(s.activeTool){
      button('바탕화면으로',()=>{
        task.leaveTool();
        renderTask();
      },toolHeader);
    }

    if(!s.activeTool){
      renderPracticalDesktop(root,id=>{
        if(task.selectApplication(id)){
          navigation.set(task,[]);
          renderTask();
        }
      });
    }
    else if(s.activeTool==='server'){
      renderServer(task,q,s);
    }
    else if(s.activeTool==='router'){
      renderRouter(s.activeTool===q.tool?task:sandbox(task,'router'));
    }
    else if(s.activeTool==='written'){
      if(q.tool==='written'){
        renderWritten(task,q,s);
      }
      else{
        const draft=neutralDraft(task,'written');
        const section=box();

        add('h3','답안 작성',section);

        textField(section,{label:'답안'},draft.answer??'',
          value=>draft.answer=value);
      }
    }
    else if(s.activeTool==='cable'){
      const active=q.tool==='cable'?task:sandbox(task,'cable');
      renderCable(active,active.state);
    }
    if(!isExam){
      const hint=box();const msg=add('p','',hint);msg.className='pr-status';msg.setAttribute('role','status');
      button('도움말',()=>{msg.textContent='사용할 도구: '+labelFor(q.tool)+'\n'+q.explanation;},hint);
    }
    const foot=box('pr-bar');
    if(isExam){
      button('이전',()=>{index--;renderTask();},foot,index===0);
      button('다음',()=>{index++;renderTask();},foot,index===session.tasks.length-1);
      button('최종 제출',()=>{if(confirm('시험을 제출하시겠습니까? 답안이 없는 문제는 오답 처리됩니다.'))finish();},foot);
    }else button('채점하기',()=>finish(),foot);
  }

  function renderRouter(task){
    const lab=task.lab,s=task.state,section=box();
    add('h3','가상 네트워크',section);
    const topology=box('pr-topology',section);
    const nodes=[lab.hosts[0],...lab.routers,lab.hosts[1]];
    nodes.forEach((node,i)=>{
      if(i){const link=add('span','↔',topology);link.setAttribute('aria-hidden','true');}
      const nodeBox=box('pr-node',topology);add('strong',node.id,nodeBox);
      if(node.ip)add('small',node.ip,nodeBox);
      if(node.ports)add('small',node.ports.map(p=>p.name+' '+(p.ip||'미할당')+' '+(p.up?'UP':'DOWN')).join('\n'),nodeBox).style.whiteSpace='pre-line';
    });
    const tabs=box('pr-nav',section);
    lab.routers.forEach(r=>{const b=button(r.id+' · '+r.hostname,()=>{task.selectRouter(r.id);renderTask();},tabs);
      b.setAttribute('aria-pressed',String(s.selectedRouter===r.id));});
    add('p','선택한 장비에만 명령이 입력됩니다.',section);
    const out=add('pre',task.getLog(),section);out.setAttribute('aria-label','라우터 콘솔 출력');out.scrollTop=out.scrollHeight;
    const form=add('form','',section);
    const prompt=add('span',task.getPrompt(),form);
    const input=add('input','',form);input.autocomplete='off';input.spellcheck=false;
    input.maxLength=200;input.setAttribute('aria-label','라우터 명령어');
    input.type=task.getPrompt()==='Password:'?'password':'text';
    const send=add('button','실행',form);send.type='submit';
    const routerInfo=add('p','',section);
    function updateInfo(){
      const r=task.inspect();
      routerInfo.textContent='설정 저장: '+(r.saved?'완료':'미저장')+' · '+r.ports.map(p=>p.name+' '+p.admin+'/'+p.protocol).join(' · ');
    }
    form.onsubmit=e=>{
      e.preventDefault();const lines=task.runCLI(input.value);if(lines===false)return;
      out.textContent=task.getLog();out.scrollTop=out.scrollHeight;
      prompt.textContent=task.getPrompt();input.type=prompt.textContent==='Password:'?'password':'text';
      input.value='';updateInfo();input.focus();
    };
    updateInfo();
    const status=add('p','',section);status.className='pr-status';status.setAttribute('role','status');
    button('PC 간 연결 검사',()=>{const r=task.testNetwork();status.textContent=r.ok?'통신 성공: '+r.path.join(' → '):'통신 실패: '+(r.reason||'')+' · '+r.path.join(' → ');},section);
  }
  function neutralDraft(task,page){
    if(!neutral.has(task))neutral.set(task,new Map());

    const pages=neutral.get(task);

    if(!pages.has(page))pages.set(page,Object.create(null));

    return pages.get(page);
  }

  function neutralSettings(task,page){
    if(!neutralStatus.has(task)){
      neutralStatus.set(task,new Map());
    }

    const pages=neutralStatus.get(task);

    if(!pages.has(page)){
      pages.set(page,{applied:false,dirty:false});
    }

    return pages.get(page);
  }

  function sandbox(task,tool){
    if(!sandboxes.has(task))sandboxes.set(task,new Map());

    const tools=sandboxes.get(task);

    if(!tools.has(tool)){
      const id=COMPLETE_PRACTICAL_IDS.find(id=>
        getPracticalQuestion(id).tool===tool
      );

      const owner=session;

      const dummy=createPracticalTask(
        id,task.question.variant,
        ()=>session===owner&&owner.active()
      );

      dummy.selectTool(tool);
      tools.set(tool,dummy);
    }

    return tools.get(tool);
  }

  function renderServer(task,q,s){
    const app=getDesktopApp(s.activeApp);
    const group=app?.group??s.menuGroup;

    const section=box();

    add('h3',app?.label??'서버 관리',section);

    const path=navigation.get(task)??[];
    const nav=box('pd-breadcrumb',section);

    add('span',[app?.label??group,...path].join(' / '),nav);

    if(path.length){
      button('상위 메뉴',()=>{
        navigation.set(task,path.slice(0,-1));
        task.openMenu(group);
        renderTask();
      },nav);
    }

    const menu=box('pr-grid',section);

    for(const entry of desktopMenuEntries(WINDOWS_PAGES,group,path)){
      const b=button(
        (entry.kind==='folder'?'▸ ':'')+entry.label,
        ()=>{
          if(entry.kind==='folder'){
            navigation.set(task,entry.path);
            task.openMenu(group);
          }
          else{
            task.openPage(entry.id);
          }

          renderTask();
        },
        menu
      );

      if(entry.kind==='page'){
        b.setAttribute('aria-pressed',String(s.menuPage===entry.id));
      }
    }

    if(!s.menuPage)return;

    const actual=task.menuMatches();

    const legacyFields=
      !actual&&!ADVANCED_PRACTICAL_IDS.includes(q.id)?
      getNeutralDesktopFields(s.menuPage):[];

    const legacyNeutral=legacyFields.length>0;

    const fields=actual?q.fields:
      legacyNeutral?legacyFields:
      getPracticalPageFields(s.menuPage);
    const draft=actual?s.draft:neutralDraft(task,s.menuPage);
    const shadow=actual?null:neutralSettings(task,s.menuPage);

    const applied=actual?
      s.windowsApplied&&!s.windowsDirty:
      !legacyNeutral&&shadow.applied&&!shadow.dirty;

    const page=box('pr-box',section);

    add('h3',WINDOWS_PAGES.find(p=>p[2]===s.menuPage)?.[3]??'설정',page);

    const grid=box('pr-grid',page);
    const status=add('p',
      applied?
        '설정 적용 완료':'설정 항목을 입력하세요.',
      page
    );

    status.className='pr-status';
    status.setAttribute('role','status');

    function edit(f,value){
      if(actual)task.setField(f.key,value);
      else{
        if(String(draft[f.key]??'').trim()!==String(value??'').trim()){
          shadow.dirty=true;
        }
        draft[f.key]=value;
      }

      status.textContent='변경 사항 미적용';
    }

    for(const f of fields){
      if(f.options){
        selectField(grid,f.label,draft[f.key]??'',
          [['','선택'],...f.options],v=>edit(f,v));
      }
      else if(f.key==='active'&&(actual||!legacyNeutral)){
        selectField(grid,f.label,draft[f.key]??'',
          [['','선택'],['yes','활성화'],['no','비활성화']],
          v=>edit(f,v));
      }
      else if(f.key==='protocol'&&(actual||!legacyNeutral)){
        selectField(grid,f.label,draft[f.key]??'',
          [['','선택'],['http','HTTP'],['https','HTTPS']],
          v=>edit(f,v));
      }
      else{
        textField(grid,f,draft[f.key],v=>edit(f,v));
      }
    }

    button('설정 적용',()=>{
      if(actual){
        status.textContent=task.applyWindows().message;
      }
      else if(legacyNeutral){
        if(fields.every(f=>String(draft[f.key]??'').trim())){
          status.textContent='가상 작업 영역에 설정을 적용했습니다.';
        }
        else{
          status.textContent='비어 있는 설정 항목이 있습니다.';
        }
      }
      else{
        const validation=validatePracticalFields(fields,draft);
        status.textContent=validation.message;

        if(validation.ok){
          shadow.applied=true;
          shadow.dirty=false;
        }
      }
    },page);
  }

  function renderWritten(task,q,s){
    const section=box();add('h3','답안 입력',section);
    if(q.fields){
      add('p','항목별 핵심 용어 또는 계산 결과를 입력하세요. 표기 차이는 사전에 정의된 허용 답안을 기준으로 처리합니다.',section);
      for(const f of q.fields)textField(section,f,s.draft[f.key],v=>task.setField(f.key,v));
    }else textField(section,{label:'정답'},s.answer,v=>task.setAnswer(v));
  }
  function renderCable(task,s){
    const section=box();add('h3','RJ45 가상 작업대',section);
    add('p','단자 핀 번호 1→8 기준으로 피복 제거, 색상 배열, 압착, 테스터 검사를 진행하세요. 실제 압착기의 물리적 동작은 시뮬레이션하지 않습니다.',section);
    const sides=box('pr-wires',section);
    const status=add('p','',section);status.className='pr-status';status.setAttribute('role','status');
    for(const side of ['a','b']){
      const panel=box('pr-box',sides);add('h3',side.toUpperCase()+' 단자',panel);
      const preview=box('pr-connector',panel);const pins=[];
      for(let i=0;i<8;i++){
        const pin=add('span',String(i+1),preview);pin.className='pr-pin';pin.style.background=paint(s.wires[side][i]);pins.push(pin);
      }
      add('p',s.crimped[side]?'압착 완료':s.stripped[side]?'배선 작업 가능':'피복 제거 필요',panel);
      button('피복 제거',()=>{task.strip(side);renderTask();},panel,s.stripped[side]||s.crimped[side]);
      for(let i=0;i<8;i++){
        const row=box('pr-wireline',panel);add('span',String(i+1),row);
        const sw=add('span','',row);sw.className='pr-swatch';sw.style.background=paint(s.wires[side][i]);
        const control=add('select','',row);control.setAttribute('aria-label',side.toUpperCase()+' 단자 핀 '+(i+1));
        for(const [key,name] of [['','색상 선택'],...WIRE_COLORS.map(w=>[w[0],w[0]])]){const option=add('option',name,control);option.value=key;}
        control.value=s.wires[side][i];control.disabled=!s.stripped[side]||s.crimped[side];
        control.onchange=()=>{if(task.wire(side,i+1,control.value)){sw.style.background=paint(control.value);pins[i].style.background=paint(control.value);status.textContent='';}};
      }
      button('압착하기',()=>{
        if(task.crimp(side))renderTask();else status.textContent='8개 핀을 서로 다른 색상으로 모두 채워야 압착할 수 있습니다.';
      },panel,!s.stripped[side]||s.crimped[side]);
      button('단자 재작업',()=>{task.redo(side);renderTask();},panel,!s.crimped[side]&&!s.stripped[side]);
    }
    button('케이블 테스터 연결',()=>{if(task.testCable())renderTask();else status.textContent='양쪽 커넥터 압착 후 검사할 수 있습니다.';},section);
    if(s.tester){
      add('h3','테스터 핀 매핑 A → B',section);
      add('pre',s.tester.map.map((n,i)=>(i+1)+' → '+(n||'단선')).join('   '),section);
      add('p',s.tester.complete?'8개 도체 연결 감지 · 핀 매핑을 확인하세요.':'도통에 문제가 있습니다.',section);
    }
  }
  function renderResult(result,fromHistory=false){
    stop();shell();const head=box('pr-bar');add('h2',result.mode==='exam'?'실기 모의시험 성적표':'실기 연습 결과',head);button('실습 목록',list,head);
    const summary=box();const score=add('p',result.score+'점',summary);score.className='pr-score';
    add('p','정답 '+result.results.filter(r=>r.correct).length+' / '+result.results.length+' · 첫 도구 선택 정확도 '+result.results.filter(r=>r.toolCorrect).length+' / '+result.results.length,summary);
    if(!fromHistory||result.results.some(r=>r.firstApp)){
      add('p','첫 애플리케이션 선택 정확도 '+
        result.results.filter(r=>r.applicationCorrect===true).length+
        ' / '+result.results.length,summary);
    }

    if(result.reason==='timeout')add('p','제한 시간이 종료되어 자동 제출되었습니다.',summary);
    if(result.mode==='exam')add('p','KANET 연습용 균등 배점입니다. 실제 자격시험의 점수나 합격 여부를 보장하지 않습니다.',summary);
    if(!fromHistory&&(!result.historySaved||!result.legacySaved))add('p','일부 학습 기록 저장에 실패했습니다.',summary);
    const groups=box('pr-grid');
    for(const tool of PRACTICAL_TOOLS){const g=result.counts[tool.id];if(!g?.total)continue;
      const card=box('pr-box',groups);add('strong',tool.label,card);add('p','정답 '+g.correct+'/'+g.total+' · 첫 도구 '+g.firstTool+'/'+g.total,card);}
    for(const row of result.results){
      const q=getPracticalQuestion(row.id,row.variant);if(!q)continue;
      const item=box();add('strong',(row.correct?'정답':'오답')+' · '+q.title,item);
      add('p','도구: '+labelFor(row.firstTool)+' → 필요 도구: '+labelFor(q.tool)+(q.tool==='server'?' · 첫 메뉴 '+(row.menuCorrect?'일치':'불일치/미선택'):'')+(row.answered?'':' · 답안 작업 없음'),item);
      if(row.firstApp||!fromHistory){
        add('p','선택 앱: '+(getDesktopApp(row.firstApp)?.label??'미선택')+
          ' / 필요 앱: '+(getDesktopApp(expectedPracticalApp(row.id))?.label??'미정'),item);
      }

      if(row.checks?.length){
        const details=box('pr-box',item);
        const labels=practicalCheckLabels(q);

        add('strong','상세 채점 결과',details);

        for(const check of row.checks){
          if(!Object.hasOwn(labels,check.key))continue;

          const line=add('p',
            (check.ok?'충족 · ':'미충족 · ')+labels[check.key],
            details
          );

          line.className=check.ok?'pr-status':'pr-warning';
        }
      }

      if(row.firstApp&&row.applicationCorrect===false&&row.correct){
        button('앱 선택 다시 연습',()=>begin([{id:row.id,variant:row.variant}],'practice'),item);
      }

      if(!row.correct){add('p',q.task,item);add('pre',q.solution,item);add('p',q.explanation,item);button('같은 문제 복습',()=>begin([{id:row.id,variant:row.variant}],'practice'),item);}
    }
  }
  function showWrong(){
    stop();session=null;shell();const head=box('pr-bar');add('h2','실기 오답 복습',head);button('실습 목록',list,head);
    const wrong=history.wrong();if(!wrong.length)add('p','아직 실기 실습 오답이 없습니다.');
    for(const row of wrong){const q=getPracticalQuestion(row.id,row.variant);if(q)button(q.title+' · '+labelFor(q.tool),()=>begin([{id:row.id,variant:row.variant}],'practice'));}
  }
  function showApplicationReview(){
    stop();
    session=null;
    shell();

    const head=box('pr-bar');

    add('h2','애플리케이션 선택 복습',head);
    button('실습 목록',list,head);

    let count=0;

    for(const row of history.applicationWrong()){
        count++;

        const q=getPracticalQuestion(row.id,row.variant);
        if(!q)continue;

        const card=box();

        add('strong',q.title,card);

        add('p','선택한 앱: '+getDesktopApp(row.firstApp)?.label,card);

        button('다시 연습',()=>begin([
          {id:row.id,variant:row.variant}
        ],'practice'),card);
    }

    if(!count)add('p','저장된 애플리케이션 선택 오답이 없습니다.');
  }

  function showHistory(){
    stop();session=null;shell();const head=box('pr-bar');add('h2','시험 성적표',head);button('실습 목록',list,head);
    const records=history.list().filter(e=>e.mode==='exam');
    if(!records.length)add('p','저장된 통합 모의시험 기록이 없습니다.');
    for(const r of records){const card=box();add('strong',new Date(r.finishedAt).toLocaleString()+' · '+r.score+'점',card);button('성적표 열기',()=>renderResult(r,true),card);}
  }
  return {open:list,reset,
    close(){
      if(visible&&session?.mode==='exam'){
        if(!confirm('시험을 종료하고 현재까지의 답안을 채점·저장하시겠습니까?'))return false;
        session.finish('closed');
      }
      reset();return true;
    }};
}