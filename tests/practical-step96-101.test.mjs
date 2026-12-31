import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUESTION_IDS,createAcademyStore,createPractice,CABLE_STANDARDS} from '../src/academy-system.mjs';
import {PRACTICAL_IDS,NEW_PRACTICAL_IDS,PRACTICAL_TOOLS,EXAM_QUOTAS,EXAM_MINUTES,WINDOWS_PAGES,
  getPracticalQuestion,makeExamPlan,createPracticalTask,createPracticalSession,createPracticalHistory,PRACTICAL_HISTORY_KEY} from '../src/practical-system.mjs';
import {createPracticalUI} from '../src/practical-ui.mjs';

function memory(){
  const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
function selectPage(t){
  for(const [group,,page] of WINDOWS_PAGES){
    t.openMenu(group);t.openPage(page);if(t.menuMatches())return;
  }
  throw Error('No matching server page');
}
function solve(t){
  const q=t.question;
  t.selectTool(q.tool);
  if(q.tool==='router'){
    if(q.commands)q.commands.forEach(c=>t.runCLI(c));
    else for(const block of q.solution.split('\n\n')){
      const [r,...commands]=block.split('\n');
      assert.equal(t.selectRouter(r),true);commands.forEach(c=>t.runCLI(c));
    }
  }else if(q.tool==='server'){
    selectPage(t);q.fields.forEach(f=>t.setField(f.key,f.value));assert.equal(t.applyWindows().ok,true);
  }else if(q.tool==='written'){
    if(q.fields)q.fields.forEach(f=>t.setField(f.key,f.value));else t.setAnswer(q.answer);
  }else{
    for(const side of ['a','b']){
      t.strip(side);q.fields.filter(f=>f.key[0]===side).forEach(f=>t.wire(side,Number(f.key[1]),f.value));assert.equal(t.crimp(side),true);
    }
    assert.ok(t.testCable().complete);
  }
}

test('Original 52 questions and new 12 types are distinct',()=>{
  assert.equal(QUESTION_IDS.length,52);
  assert.equal(NEW_PRACTICAL_IDS.length,12);
  assert.equal(PRACTICAL_IDS.length,64);
  assert.equal(new Set(PRACTICAL_IDS).size,64);
  assert.ok(QUESTION_IDS.every(id=>PRACTICAL_IDS.includes(id)));
  assert.equal(createPracticalTask('not-a-question'),null);
});
for(const id of PRACTICAL_IDS)test('Tool and state grading: '+id,()=>{
  for(const variant of [10,20,200]){
    const t=createPracticalTask(id,variant);
    assert.equal(t.grade(),false,id);solve(t);assert.equal(t.grade(),true,id);
    assert.equal(t.result().toolCorrect,true);
    assert.match(t.question.source,/자체 제작/);
  }
});
test('Incorrect tool cannot execute CLI or save target answers',()=>{
  const t=createPracticalTask('link');t.selectTool('written');
  assert.equal(t.runCLI('en'),false);assert.equal(t.setAnswer('anything'),false);
  t.selectTool('router');solve(t);
  assert.equal(t.grade(),true);assert.equal(t.result().firstTool,'written');assert.equal(t.result().toolCorrect,false);
});
test('Router sessions isolated between equipment and office lab',()=>{
  const original=createPractice('link',10),t=createPracticalTask('pr-router-dual',20);
  t.selectTool('router');t.runCLI('en');assert.match(t.getPrompt(),/#$/);
  t.selectRouter('R2');assert.equal(t.getPrompt(),'R2>');assert.equal(t.selectRouter('R9'),false);
  assert.equal(original.getPrompt(),'R1>');
});
test('Two-router answers require saving both devices and connectivity',()=>{
  const t=createPracticalTask('pr-router-dual',20);solve(t);
  assert.equal(t.lab.routers.every(r=>r.saved),true);assert.equal(t.testNetwork().ok,true);
  t.selectRouter('R2');t.runCLI('conf t');t.runCLI('int g0/0');t.runCLI('shut');
  assert.equal(t.testNetwork().ok,false);assert.equal(t.grade(),false);
  t.runCLI('no shut');t.runCLI('end');assert.equal(t.testNetwork().ok,true);assert.equal(t.grade(),false);
  t.runCLI('wr');assert.equal(t.grade(),true);
});
test('No address collision across randomized router labs',()=>{
  for(let n=10;n<=200;n++){
    const t=createPracticalTask('pr-router-dual',n);
    const ips=t.lab.routers.flatMap(r=>r.ports.map(p=>p.ip)).concat(t.lab.hosts.map(h=>h.ip));
    assert.equal(new Set(ips).size,ips.length);
  }
});
test('Server menu navigation must select correct branch and page',()=>{
  const t=createPracticalTask('win-ip');t.selectTool('server');
  assert.equal(t.openPage('ipv4'),false);t.openMenu('dns');
  assert.equal(t.openPage('ipv4'),false);t.openPage('dns-a');
  assert.equal(t.setField('address','192.168.10.10'),false);assert.equal(t.applyWindows().ok,false);
  t.openMenu('network');t.openPage('ipv4');
  for(const f of t.question.fields)t.setField(f.key,f.value);
  assert.equal(t.grade(),false);assert.equal(t.applyWindows().ok,true);assert.equal(t.grade(),true);
  assert.equal(t.result().menuCorrect,false);
  t.setField('address','999.0.0.1');assert.equal(t.applyWindows().ok,false);assert.equal(t.grade(),false);
});
test('Formatting valid but incorrect DHCP range does not pass',()=>{
  const t=createPracticalTask('pr-dhcp-exclusion');t.selectTool('server');selectPage(t);
  t.setField('scope','OFFICE');t.setField('start','192.168.10.120');t.setField('end','192.168.10.110');
  assert.equal(t.applyWindows().ok,false);assert.equal(t.grade(),false);
  t.setField('end','192.168.10.130');assert.equal(t.applyWindows().ok,true);assert.equal(t.grade(),false);
});
test('Server draft survives changing menus without committing',()=>{
  const t=createPracticalTask('win-dns-a');
  t.selectTool('server');selectPage(t);t.setField('zone','kanet.test');
  t.leaveTool();t.selectTool('router');t.selectTool('server');
  assert.equal(t.state.draft.zone,'kanet.test');assert.equal(t.state.windowsApplied,false);
});
test('Structured written answer accepts aliases but rejects incomplete rubrics',()=>{
  const t=createPracticalTask('pr-written-tcp');t.selectTool('written');
  t.setField('setup',' 3 WAY HANDSHAKE ');assert.equal(t.grade(),false);
  t.setField('loss','데이터재전송');assert.equal(t.grade(),true);
  t.setField('loss','암호화');assert.equal(t.grade(),false);
});
test('Cable workflow requires strip, unique colors, crimp and test',()=>{
  const t=createPracticalTask('cable-straight-b');t.selectTool('cable');
  assert.equal(t.wire('a',1,CABLE_STANDARDS.B[0]),false);assert.equal(t.crimp('a'),false);
  t.strip('a');for(let i=1;i<=8;i++)t.wire('a',i,CABLE_STANDARDS.B[0]);
  assert.equal(t.crimp('a'),false);assert.equal(t.testCable(),null);
  for(const side of ['a','b']){
    t.strip(side);CABLE_STANDARDS.B.forEach((c,i)=>t.wire(side,i+1,c));t.crimp(side);
  }
  assert.equal(t.grade(),false);assert.equal(t.wire('a',1,CABLE_STANDARDS.A[0]),false);
  assert.deepEqual(t.testCable().map,[1,2,3,4,5,6,7,8]);assert.equal(t.grade(),true);
  t.redo('b');assert.equal(t.state.tester,null);assert.equal(t.grade(),false);
});
test('Valid continuity cannot replace required pin order',()=>{
  const t=createPracticalTask('cable-straight-b');t.selectTool('cable');
  for(const side of ['a','b']){
    t.strip(side);CABLE_STANDARDS.A.forEach((c,i)=>t.wire(side,i+1,c));t.crimp(side);
  }
  assert.equal(t.testCable().complete,true);assert.equal(t.grade(),false);
});
test('Crossover tester maps physical wires',()=>{
  const t=createPracticalTask('cable-crossover');solve(t);
  assert.deepEqual(t.state.tester.map,[3,6,1,4,5,2,7,8]);
});
test('Integrated 18-question plan always matches custom quotas',()=>{
  for(let i=0;i<100;i++){
    const plan=makeExamPlan();assert.equal(plan.length,18);
    assert.equal(new Set(plan.map(p=>p.id)).size,18);
    const counts={router:0,server:0,written:0,cable:0};
    for(const p of plan){assert.ok(p.variant>=10&&p.variant<=200);counts[getPracticalQuestion(p.id).tool]++;}
    assert.deepEqual(counts,EXAM_QUOTAS);
    assert.ok(plan.filter(p=>p.id.startsWith('pr-router')).length>=2);
  }
});
test('Deadline blocks edits and unanswered questions score zero',()=>{
  const storage=memory(),legacyStore=createAcademyStore(storage),history=createPracticalHistory(storage);
  let current=1000;
  const session=createPracticalSession({plan:[{id:'short-dns',variant:20},{id:'short-arp',variant:20}],
    mode:'exam',now:()=>current,history,legacyStore,sessionId:'expiry'});
  assert.equal(session.remaining(),EXAM_MINUTES*60);
  solve(session.tasks[0]);current+=EXAM_MINUTES*60000;
  assert.equal(session.tasks[1].selectTool('written'),false);
  const r=session.finish();assert.equal(r.reason,'timeout');assert.equal(r.score,50);
  assert.equal(r.results[1].answered,false);assert.equal(history.list().length,1);
  assert.equal(legacyStore.get('short-dns').attempts,1);
  session.finish();assert.equal(legacyStore.get('short-dns').attempts,1);
});
test('Full exam can score 100, progress and results persist together',()=>{
  const storage=memory(),legacyStore=createAcademyStore(storage),history=createPracticalHistory(storage);
  legacyStore.record('enable',true);
  const plan=makeExamPlan(()=>.23);
  const session=createPracticalSession({plan,mode:'exam',legacyStore,history});
  for(const t of session.tasks)solve(t);
  const result=session.finish();assert.equal(result.score,100);assert.equal(session.active(),false);
  const restored=createPracticalHistory(storage);
  assert.equal(restored.list()[0].score,100);assert.deepEqual(restored.wrong(),[]);
  assert.equal(createAcademyStore(storage).get('enable').correct>=1,true);
  assert.equal(QUESTION_IDS.length,52);
});
test('New practical results use separate compatible storage',()=>{
  const storage=memory(),legacyStore=createAcademyStore(storage);
  legacyStore.record('link',true);
  const prior=storage.getItem('kanet-academy-v1'),history=createPracticalHistory(storage);
  const plan=[{id:'pr-written-arp',variant:20}];
  createPracticalSession({plan,legacyStore,history,sessionId:'wrong'}).finish();
  assert.equal(storage.getItem('kanet-academy-v1'),prior);assert.equal(history.wrong()[0].id,'pr-written-arp');
  const retry=createPracticalSession({plan,legacyStore,history,sessionId:'right'});
  solve(retry.tasks[0]);retry.finish();
  assert.equal(createPracticalHistory(storage).wrong().length,0);
});
test('Malformed storage is rejected without breaking old records',()=>{
  const storage=memory();storage.setItem(PRACTICAL_HISTORY_KEY,JSON.stringify([null,{results:[{}]},{sessionId:'bad',mode:'exam',finishedAt:5,results:[{id:'not-real'}]}]));
  assert.deepEqual(createPracticalHistory(storage).list(),[]);
});
test('Storage failure reports status without throwing',()=>{
  const storage={getItem:()=>null,setItem(){throw Error('quota');}};
  const s=createPracticalSession({plan:[{id:'link'}],legacyStore:createAcademyStore(storage),history:createPracticalHistory(storage)});
  solve(s.tasks[0]);const r=s.finish();assert.equal(r.score,100);assert.equal(r.legacySaved,false);assert.equal(r.historySaved,false);
});
test('Question plan rejects invalid ids and duplicate questions',()=>{
  assert.throws(()=>createPracticalSession({plan:[{id:'unknown'}]}));
  assert.throws(()=>createPracticalSession({plan:[{id:'link'},{id:'link'}],mode:'exam'}));
});
test('Integration preserves original quick test and adds practical offline modules',()=>{
  const ui=readFileSync(new URL('../src/academy-ui.mjs',import.meta.url),'utf8');
  const build=readFileSync(new URL('../tools/build.mjs',import.meta.url),'utf8');
  assert.match(ui,/createTypedMockExam\(examMode.value\)/);
  assert.match(ui,/practicalUI\.open\(\)/);assert.match(ui,/practicalUI\.close\(\)/);
  assert.match(build,/'practical-system\.mjs'/);assert.match(build,/'practical-ui\.mjs'/);
});

// Tiny DOM harness: validates actual event wiring and rendering without external dependencies.
class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attrs={};this.dataset={};this.value='';this._text='';this.ownerDocument=null;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
  setAttribute(k,v){this.attrs[k]=v;}
  appendChild(e){this.children.push(e);return e;}
  append(...elements){for(const e of elements)this.appendChild(e);}
  replaceChildren(...e){this.children=e;this._text='';}
  focus(){}
}
function candidates(root,predicate){return [root,...root.children.flatMap(c=>candidates(c,predicate))].filter(predicate);}
function click(root,text){const e=candidates(root,e=>e.tagName==='button'&&e.textContent===text)[0];assert.ok(e,'Button: '+text);assert.notEqual(e.disabled,true);e.onclick();}
function clickApp(root,id){
  const app=candidates(root,e=>
    e.tagName==='button'&&e.dataset.application===id
  )[0];

  assert.ok(app,'Application: '+id);
  assert.notEqual(app.disabled,true);
  app.onclick();
}

function inputByLabel(root,label,v){
  const row=candidates(root,e=>e.tagName==='label'&&e.children[0]?.textContent===label)[0];
  assert.ok(row,'Field: '+label);const input=row.children[1];input.value=v;input.oninput?.();input.onchange?.();
}
test('UI: wrong tool, server navigation, apply and result / retry',()=>{
  const priorDoc=globalThis.document,priorConfirm=globalThis.confirm;
  const storage=memory(),content=new Element('div');let home=0;
  const mockDoc={
    head:new Element('head'),
    createElement(tag){
      const element=new Element(tag);
      element.ownerDocument=mockDoc;
      return element;
    },
    getElementById(id){
      return candidates(mockDoc.head,e=>e.id===id)[0]??null;
    }
  };

  mockDoc.head.ownerDocument=mockDoc;
  content.ownerDocument=mockDoc;
  globalThis.document=mockDoc;
  globalThis.confirm=()=>true;
  try{
    const ui=createPracticalUI({content,storage,legacyStore:createAcademyStore(storage),onHome:()=>home++});
    ui.open();click(content,'교육센터로');assert.equal(home,1);
    click(content,'서버 IPv4 고정 설정');
    assert.match(content.textContent,/KANET Practice Desktop/);

    // Every application is independently accessible.
    const apps=candidates(content,e=>
      e.tagName==='button'&&e.dataset.application
    );

    assert.equal(apps.length,10);

    // Wrong router application opens a sandbox.
    clickApp(content,'router');
    assert.match(content.textContent,/가상 네트워크/);
    click(content,'바탕화면으로');

    // Wrong DNS application can be explored without revealing the answer.
    clickApp(content,'dns');
    click(content,'▸ 정방향 영역');
    click(content,'새 호스트 (A)');

    inputByLabel(content,'이름','temporary');
    inputByLabel(content,'IP 주소','192.168.1.50');

    click(content,'설정 적용');

    assert.match(
      content.textContent,
      /가상 작업 영역에 설정을 적용했습니다/
    );

    click(content,'바탕화면으로');

    // Correct application and settings.
    clickApp(content,'network');
    click(content,'IPv4 속성');

    const taskText=content.textContent;
    const ip=taskText.match(/IPv4 주소 (192\.168\.\d+\.10)/)[1];
    const base=ip.slice(0,ip.lastIndexOf('.')+1);
    inputByLabel(content,'IPv4 주소',ip);inputByLabel(content,'서브넷 마스크','255.255.255.0');
    inputByLabel(content,'기본 게이트웨이',base+'1');inputByLabel(content,'기본 DNS 서버',base+'53');
    click(content,'설정 적용');assert.match(content.textContent,/가상 서버에 설정을 적용/);
    click(content,'채점하기');assert.match(content.textContent,/100점/);
    assert.equal(createAcademyStore(storage).get('win-ip').correct,1);

    // Correct final settings do not hide the incorrect first choice.
    const record=createPracticalHistory(storage).list()[0];

    assert.equal(record.score,100);
    assert.equal(record.results[0].firstApp,'router');
    assert.equal(record.results[0].applicationCorrect,false);
    assert.equal(record.results[0].correct,true);

    assert.match(
      content.textContent,
      /첫 애플리케이션 선택 정확도 0 \/ 1/
    );
    click(content,'실습 목록');click(content,'통합 모의시험 시작');
    assert.match(content.textContent,/남은 시간/);assert.doesNotMatch(content.textContent,/정답 및 해설/);
    click(content,'다음');assert.match(content.textContent,/현재 문제 2/);
    globalThis.confirm=()=>false;assert.equal(ui.close(),false);
    globalThis.confirm=()=>true;assert.equal(ui.close(),true);
    ui.open();click(content,'시험 성적표');click(content,'성적표 열기');assert.match(content.textContent,/0점/);
  }finally{globalThis.document=priorDoc;globalThis.confirm=priorConfirm;}
});