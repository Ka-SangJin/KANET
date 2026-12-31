import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DESKTOP_APPLICATIONS,
  DESKTOP_PRACTICAL_IDS,
  DESKTOP_PAGE_BY_ID,
  getDesktopApp,
  getDesktopQuestion,
  desktopMenuEntries
} from '../src/practical-desktop-system.mjs';

import {
  PRACTICAL_IDS,
  ALL_PRACTICAL_IDS,
  NEW_PRACTICAL_IDS,
  WINDOWS_PAGES,
  EXAM_QUOTAS,
  createPracticalTask,
  getPracticalQuestion,
  expectedPracticalApp,
  makeExamPlan,
  makeDesktopExamPlan,
  createPracticalSession,
  createPracticalHistory
} from '../src/practical-system.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

function solveServer(task){
  const q=task.question;
  const id=expectedPracticalApp(q.id);
  const page=DESKTOP_PAGE_BY_ID[q.id];

  assert.equal(task.selectApplication(id),true);
  assert.equal(task.openPage(page),true);

  for(const f of q.fields){
    assert.equal(task.setField(f.key,f.value),true);
  }

  assert.equal(task.applyWindows().ok,true);
}

test('Ten virtual applications',()=>{
  assert.equal(DESKTOP_APPLICATIONS.length,10);

  assert.equal(
    new Set(DESKTOP_APPLICATIONS.map(a=>a.id)).size,10
  );
});

test('Unknown application rejected',()=>{
  assert.equal(getDesktopApp('unknown'),null);
});

test('Original practical question bank preserved',()=>{
  assert.equal(NEW_PRACTICAL_IDS.length,12);

  assert.equal(
    ALL_PRACTICAL_IDS.length,PRACTICAL_IDS.length+6
  );

  assert.ok(PRACTICAL_IDS.every(id=>ALL_PRACTICAL_IDS.includes(id)));
});

test('New question identifiers unique',()=>{
  assert.equal(DESKTOP_PRACTICAL_IDS.length,6);

  assert.equal(
    new Set(ALL_PRACTICAL_IDS).size,
    ALL_PRACTICAL_IDS.length
  );
});

for(const id of ALL_PRACTICAL_IDS){
  test(id+': expected application exists',()=>{
    assert.ok(getDesktopApp(expectedPracticalApp(id)));
  });
}

for(const id of DESKTOP_PRACTICAL_IDS){

  test(id+': question definition',()=>{
    const q=getDesktopQuestion(id,20);

    assert.equal(q.tool,'server');
    assert.ok(q.fields.length>0);
    assert.equal(q.variant,20);

    assert.ok(
      WINDOWS_PAGES.some(p=>p[2]===DESKTOP_PAGE_BY_ID[id])
    );
  });

  test(id+': correct settings accepted',()=>{
    const task=createPracticalTask(id,20);

    solveServer(task);

    assert.equal(task.grade(),true);
    assert.equal(task.result().applicationCorrect,true);
    assert.equal(task.result().menuCorrect,true);
  });

  test(id+': unfinished settings rejected',()=>{
    const task=createPracticalTask(id,20);

    task.selectApplication(expectedPracticalApp(id));
    task.openPage(DESKTOP_PAGE_BY_ID[id]);

    assert.equal(task.grade(),false);
    assert.equal(task.applyWindows().ok,false);
  });

  test(id+': wrong settings rejected',()=>{
    const task=createPracticalTask(id,20);

    solveServer(task);

    const f=task.question.fields[0];

    assert.equal(task.setField(f.key,''),true);
    assert.equal(task.grade(),false);
  });
}

test('Incorrect application can be corrected',()=>{
  const task=createPracticalTask('pr-ftp-site',30);

  assert.equal(task.selectApplication('dns'),true);
  assert.equal(task.state.menuGroup,'dns');
  assert.equal(task.grade(),false);

  assert.equal(task.leaveTool(),true);

  solveServer(task);

  assert.equal(task.grade(),true);
  assert.equal(task.result().firstApp,'dns');
  assert.equal(task.result().applicationCorrect,false);
});

test('Incorrect app cannot open another app menu',()=>{
  const task=createPracticalTask('pr-ftp-site',30);

  task.selectApplication('dns');

  assert.equal(task.openMenu('ftp'),false);
  assert.equal(task.openPage('ftp-site'),false);
  assert.equal(task.setField('name','FTP30'),false);
  assert.equal(task.applyWindows().ok,false);
});

test('Wrong page cannot change answer state',()=>{
  const task=createPracticalTask('pr-ftp-site',30);

  task.selectApplication('ftp');
  task.openPage('ftp-access');

  assert.equal(task.setField('name','Invalid'),false);
  assert.deepEqual(task.state.draft,{});
});

test('Settings preserved when leaving correct app',()=>{
  const task=createPracticalTask('pr-ftp-site',30);

  solveServer(task);

  task.leaveTool();
  task.selectApplication('dns');
  task.openPage('dns-a');

  assert.equal(task.grade(),true);

  task.leaveTool();
  task.selectApplication('ftp');
  task.openPage('ftp-site');

  assert.equal(task.state.windowsApplied,true);
  assert.equal(task.grade(),true);
});

test('DNS menu hierarchy',()=>{
  const root=desktopMenuEntries(WINDOWS_PAGES,'dns');

  assert.ok(root.some(p=>p.kind==='folder'&&
    p.label==='정방향 영역'));

  const child=desktopMenuEntries(
    WINDOWS_PAGES,'dns',['정방향 영역']
  );

  assert.ok(child.some(p=>p.id==='dns-a'));
  assert.ok(child.some(p=>p.id==='dns-cname'));
  assert.ok(child.some(p=>p.id==='dns-mx'));
});

test('DHCP nested menu hierarchy',()=>{
  const root=desktopMenuEntries(WINDOWS_PAGES,'dhcp');

  assert.ok(root.some(p=>p.label==='IPv4'));

  const second=desktopMenuEntries(
    WINDOWS_PAGES,'dhcp',['IPv4']
  );

  assert.ok(second.some(p=>p.label==='주소 풀'));

  const third=desktopMenuEntries(
    WINDOWS_PAGES,'dhcp',['IPv4','주소 풀']
  );

  assert.ok(third.some(p=>p.id==='dhcp-exclusion'));
});

test('Legacy tool selection still works',()=>{
  const task=createPracticalTask('win-ip',20);

  assert.equal(task.selectTool('server'),true);
  assert.equal(task.openMenu('network'),true);
  assert.equal(task.openPage('ipv4'),true);

  assert.equal(task.menuMatches(),true);

  assert.equal(task.state.firstApp,null);
});

test('Original exam quota preserved',()=>{
  const plan=makeExamPlan(()=>0.5);

  assert.equal(plan.length,18);
  assert.ok(plan.every(p=>PRACTICAL_IDS.includes(p.id)));

  for(const [tool,count] of Object.entries(EXAM_QUOTAS)){
    assert.equal(
      plan.filter(p=>getPracticalQuestion(p.id).tool===tool).length,
      count
    );
  }
});

test('Expanded exam quota and unique questions preserved',()=>{
  const plan=makeDesktopExamPlan(()=>0.5);

  assert.equal(plan.length,18);
  assert.equal(new Set(plan.map(p=>p.id)).size,18);

  assert.equal(
    plan.filter(p=>DESKTOP_PRACTICAL_IDS.includes(p.id)).length,3
  );

  for(const [tool,count] of Object.entries(EXAM_QUOTAS)){
    assert.equal(
      plan.filter(p=>getPracticalQuestion(p.id).tool===tool).length,
      count
    );
  }
});

test('Expanded exam session accepted',()=>{
  const plan=makeDesktopExamPlan(()=>0.5);
  const session=createPracticalSession({plan,mode:'exam'});

  assert.equal(session.tasks.length,18);
  assert.equal(session.active(),true);
});

test('First application selection survives history',()=>{
  const storage=memory();

  const history=createPracticalHistory(storage);

  const session=createPracticalSession({
    plan:[{id:'pr-ftp-site',variant:20}],
    mode:'practice',
    history
  });

  const task=session.tasks[0];

  task.selectApplication('dns');
  task.leaveTool();

  solveServer(task);

  const result=session.finish();

  assert.equal(result.score,100);
  assert.equal(result.historySaved,true);

  const restored=createPracticalHistory(storage).list();

  assert.equal(restored.length,1);
  assert.equal(restored[0].results[0].firstApp,'dns');

  assert.equal(
    restored[0].results[0].applicationCorrect,false
  );
});

test('Correct application alone is not a correct answer',()=>{
  const task=createPracticalTask('pr-user-create');

  task.selectApplication('users');

  assert.equal(task.result().applicationCorrect,true);
  assert.equal(task.result().correct,false);
});

test('Application locked after submission',()=>{
  const session=createPracticalSession({
    plan:[{id:'pr-ftp-site',variant:20}],
    mode:'practice'
  });

  const task=session.tasks[0];

  session.finish();

  assert.equal(task.selectApplication('ftp'),false);
  assert.equal(task.openPage('ftp-site'),false);
});

test('Unknown menu path returns no entries',()=>{
  assert.deepEqual(
    desktopMenuEntries(WINDOWS_PAGES,'dns',['unknown']),
    []
  );
});

test('Independent application state',()=>{
  const a=createPracticalTask('pr-ftp-site');
  const b=createPracticalTask('pr-ftp-site');

  solveServer(a);

  assert.equal(b.state.activeTool,null);
  assert.equal(b.grade(),false);
});

test('Invalid option rejected on applying new settings',()=>{
  const task=createPracticalTask('pr-service-startup');

  solveServer(task);

  task.setField('startup','unknown');

  assert.equal(task.applyWindows().ok,false);
  assert.equal(task.grade(),false);
});
