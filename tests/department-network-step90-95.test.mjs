import test from 'node:test';
import assert from 'node:assert/strict';
import {DEPARTMENT_STAFF,getDepartmentRequester,createDepartmentNPCs,getWorkspace,drawWorkspaceUpgrade,getDepartmentDialogue} from '../src/department-system.mjs';
import {OFFICE_ZONES,isOfficeBlocked} from '../src/office-expansion.mjs';
import {RANKS} from '../src/career.mjs';
import {makeLab,ping,execute,MISSIONS,inspectRouter,tracePacket} from '../src/engine.mjs';
import {createMissionDispatcher} from '../src/mission-dispatcher.mjs';
import {createObjectiveTrace,traceFromCommand,drawTraceOverlay,renderNetworkDetails} from '../src/network-visual.mjs';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const command=(lab,id,lines)=>lines.forEach(c=>execute(lab,id,c));
test('Seven staff in four departments',()=>{
 assert.equal(DEPARTMENT_STAFF.length,7);
 assert.equal(new Set(DEPARTMENT_STAFF.map(s=>s.id)).size,7);
 assert.deepEqual(new Set(DEPARTMENT_STAFF.map(s=>s.zone)),new Set(OFFICE_ZONES.map(z=>z.id)));
});
test('New staff patrols are clear and independent',()=>{
 const npcs=createDepartmentNPCs();
 for(const n of npcs){
  for(let i=0;i<n.route.length;i++){
   const a=n.route[i],b=n.route[(i+1)%n.route.length];
   for(let t=0;t<=1;t+=.025)assert.equal(isOfficeBlocked(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y)),false,n.id);
  }
 }
 npcs[0].route[0].x=0;assert.notEqual(DEPARTMENT_STAFF[0].route[0].x,0);
});
test('Distinct department assignments and tutor advice',()=>{
 const ids=['link','address','routing','complex','multi-3','multi-4'].map(t=>getDepartmentRequester(t).id);
 assert.equal(new Set(ids).size,6);
 assert.equal(getDepartmentRequester('invalid'),null);
 assert.match(getDepartmentDialogue('academy_tutor','Tester').join(' '),/교육용 컴퓨터/);
});
test('Department assignments survive reload and old assignment remains',()=>{
 const storage=memory();let d=createMissionDispatcher(storage);
 const q=d.dispatch(1900,true);
 const data=JSON.parse(storage.getItem('router-academy-dynamic-missions-v1'));
 const r=data.missions[q.id];
 assert.equal(q.npcId,getDepartmentRequester(r.templateId).id);
 assert.equal(r.requesterId,q.npcId);
 assert.equal(d.getQuestByNPC(q.npcId).id,q.id);
 assert.ok(d.acceptQuest(q.id));
 d=createMissionDispatcher(storage);
 assert.equal(d.getActiveQuest().npcId,q.npcId);
 assert.equal(d.dispatch(1900,true).id,q.id);
 const old=createMissionDispatcher(memory()).dispatch(1900);
 assert.ok(['sales','developer','manager'].includes(old.npcId));
});
test('Original requesters alternate after completed department job',()=>{
 const storage=memory();let d=createMissionDispatcher(storage);
 const q=d.dispatch(1900,true),key='router-academy-dynamic-missions-v1';
 const data=JSON.parse(storage.getItem(key));data.missions[q.id].status='completed';
 storage.setItem(key,JSON.stringify(data));
 const next=d.dispatch(1900,true);
 assert.ok(['sales','developer','manager'].includes(next.npcId));
});
test('Seven workspace tiers preserve the assigned desk',()=>{
 const work=RANKS.map(r=>getWorkspace(r.xp));
 assert.deepEqual(work.map(w=>w.tier),[0,1,2,3,4,5,6]);
 assert.equal(new Set(work.map(w=>w.name)).size,7);
 assert.ok(work.every(w=>w.desk===work[0].desk));
 assert.equal(work.at(-1).monitors,3);
 let count=0;const ctx={save(){},restore(){},fillRect(){count++},fillText(){}};
 assert.equal(drawWorkspaceUpgrade(ctx,{x:0,y:0},8000),false);
 assert.equal(drawWorkspaceUpgrade(ctx,work[0].desk,8000),true);
 assert.ok(count>5);
});
for(const m of MISSIONS)test('Original ping result preserved: '+m.id,()=>{
 const lab=makeLab(m.id),target=lab.hosts[1].ip;
 const before=JSON.stringify(lab);
 const trace=tracePacket(lab,lab.hosts[0].id,target);
 assert.deepEqual(trace.result,ping(lab,lab.hosts[0].id,target));
 const expected=m.id==='inventory'?['PC-A','R1','FILE-SRV']:m.id==='link'?['PC-A']:['PC-A','R1'];
 assert.deepEqual(trace.result.path,expected);
 assert.equal(trace.result.ok,m.id==='inventory');
 assert.equal(JSON.stringify(lab),before);
});
test('Disabled interface and restored link shown accurately',()=>{
 const lab=makeLab('link');let r=inspectRouter(lab,'R1');
 assert.equal(r.ports[0].admin,'down');assert.equal(r.ports[0].protocol,'down');
 assert.equal(createObjectiveTrace(lab).result.ok,false);
 command(lab,'R1',['en','conf t','int g0/0','no shut','end','wr']);
 r=inspectRouter(lab,'R1');
 assert.equal(r.ports[0].admin,'up');assert.equal(r.ports[0].protocol,'up');assert.ok(r.saved);
 const t=createObjectiveTrace(lab);
 assert.equal(t.result.ok,true);
 assert.deepEqual(t.forward.path,['PC-A','R1','FILE-SRV']);
 assert.deepEqual(t.reply.path,['FILE-SRV','R1','PC-A']);
});
test('One-way traffic does not report successful ping',()=>{
 const lab=makeLab('routing');
 command(lab,'R1',['en','conf t','ip route 192.168.60.0 255.255.255.0 10.0.0.2','end']);
 const t=createObjectiveTrace(lab);
 assert.equal(t.forward.ok,true);assert.equal(t.reply.ok,false);assert.equal(t.result.ok,false);
 command(lab,'R2',['en','conf t','ip route 192.168.50.0 255.255.255.0 10.0.0.1','end']);
 assert.equal(createObjectiveTrace(lab).result.ok,true);
});
test('Inactive static routes separated from installed ones',()=>{
 const lab=makeLab('routing');
 command(lab,'R1',['en','conf t','ip route 192.168.60.0 255.255.255.0 172.16.0.2','end']);
 let r=inspectRouter(lab,'R1');
 assert.equal(r.inactive.length,1);
 assert.equal(r.routes.some(t=>t.network==='192.168.60.0'),false);
 command(lab,'R1',['conf t','ip route 192.168.60.0 255.255.255.0 10.0.0.2','end']);
 r=inspectRouter(lab,'R1');
 assert.equal(r.inactive.length,0);assert.ok(r.routes.some(t=>t.type==='S'&&t.prefix===24));
});
test('CLI actual ping and traceroute captured, non-network command ignored',()=>{
 const lab=makeLab('inventory'),ip=lab.hosts[1].ip;
 let result=execute(lab,'R1','ping '+ip);
 assert.equal(traceFromCommand(lab,'R1',result).result.ok,true);
 result=execute(lab,'R1','traceroute '+ip);
 assert.equal(traceFromCommand(lab,'R1',result).mode,'trace');
 assert.equal(traceFromCommand(lab,'R1',['help']),null);
});
test('Topology overlay and details render without changing state',()=>{
 const lab=makeLab('inventory'),before=JSON.stringify(lab);
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};}
  append(...x){this.children.push(...x);}
  setAttribute(k,v){this.attrs[k]=v;}
 }
 const old=globalThis.document;
 globalThis.document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t)};
 try{
  const trace=createObjectiveTrace(lab),svg=new E('svg'),container=new E('div');
  drawTraceOverlay(svg,{'PC-A':85,R1:250,'FILE-SRV':415},trace);
  assert.ok(svg.children.some(n=>n.attrs.stroke==='#eac66d'));
  assert.ok(svg.children.some(n=>n.attrs.stroke==='#7acbff'));
  renderNetworkDetails(container,lab,'R1',trace);
  assert.equal(container.children[0].id,'network-live-details');
  assert.equal(JSON.stringify(lab),before);
 }finally{globalThis.document=old;}
});
test('Game initialization installs staff once and assigns actual quest',async()=>{
 const storage=memory();
 storage.setItem('router-academy-quests-v1',JSON.stringify({
  activeQuestId:null,
  quests:['sales_network','server_network','branch_network','internet_network','routing_error','device_inventory'].map(id=>({id,status:'completed',stage:2}))
 }));
 storage.setItem('router-academy-v1',JSON.stringify({xp:1900}));
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
 try{
  const quest=await import('../src/quest.mjs');
  const npc=await import('../src/npc.mjs');
  const original=npc.npcs.length;
  npc.installDepartmentNPCs();npc.installDepartmentNPCs();
  assert.equal(npc.npcs.length,original+7);
  assert.ok(npc.npcs.every(n=>n.routeIndex===1&&Number.isFinite(n.waitTime)));
  quest.enableDepartmentAssignments();
  const q=quest.ensureDynamicQuest();
  assert.ok(DEPARTMENT_STAFF.some(s=>s.id===q.npcId));
  assert.equal(quest.getQuestByNPC(q.npcId).id,q.id);
  assert.ok(quest.acceptQuest(q.id));
  assert.equal(quest.activeQuest.npcId,q.npcId);
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before);
  else delete globalThis.localStorage;
 }
});