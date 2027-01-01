import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DESKTOP_APPLICATIONS,
  DESKTOP_PRACTICAL_IDS,
  ADVANCED_DESKTOP_IDS,
  ADVANCED_DESKTOP_PAGE_BY_ID
} from '../src/practical-desktop-system.mjs';

import {
  PRACTICAL_IDS,
  ALL_PRACTICAL_IDS,
  COMPLETE_PRACTICAL_IDS,
  ADVANCED_PRACTICAL_IDS,
  ADVANCED_ROUTER_IDS,
  PRACTICAL_HISTORY_KEY,
  EXAM_QUOTAS,
  WINDOWS_PAGES,
  getPracticalQuestion,
  expectedPracticalApp,
  getPracticalPageFields,
  validatePracticalFields,
  createPracticalTask,
  createPracticalSession,
  createPracticalHistory,
  makeExamPlan,
  makeDesktopExamPlan,
  makeAdvancedExamPlan
} from '../src/practical-system.mjs';

function memory(){
  const map=new Map();

  return {
    getItem:k=>map.get(k)??null,
    setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k)
  };
}

function solveServer(task){
  const q=task.question;

  assert.equal(
    task.selectApplication(expectedPracticalApp(q.id)),
    true
  );

  assert.equal(
    task.openPage(ADVANCED_DESKTOP_PAGE_BY_ID[q.id]),
    true
  );

  for(const f of q.fields){
    assert.equal(task.setField(f.key,f.value),true);
  }

  assert.equal(task.applyWindows().ok,true);
}

function solveRouter(task,save=true){
  assert.equal(task.selectApplication('router'),true);

  for(const block of task.question.solution.split('\n\n')){
    const [router,...commands]=block.split('\n');

    assert.equal(task.selectRouter(router),true);

    for(const command of commands){
      if(!save&&command==='write memory')continue;

      const result=task.runCLI(command);

      assert.notEqual(result,false);
    }
  }
}

function checkQuotas(plan){
  assert.equal(plan.length,18);

  assert.equal(
    new Set(plan.map(p=>p.id)).size,
    18
  );

  for(const [tool,count] of Object.entries(EXAM_QUOTAS)){
    assert.equal(
      plan.filter(p=>
        getPracticalQuestion(p.id).tool===tool
      ).length,
      count
    );
  }
}

test('Legacy application and question catalogs preserved',()=>{
  assert.equal(DESKTOP_APPLICATIONS.length,10);
  assert.equal(DESKTOP_PRACTICAL_IDS.length,6);

  assert.equal(
    ALL_PRACTICAL_IDS.length,
    PRACTICAL_IDS.length+6
  );

  assert.ok(
    ALL_PRACTICAL_IDS.every(id=>
      COMPLETE_PRACTICAL_IDS.includes(id)
    )
  );
});

test('Seven new unique advanced problems',()=>{
  assert.equal(ADVANCED_ROUTER_IDS.length,3);
  assert.equal(ADVANCED_DESKTOP_IDS.length,4);
  assert.equal(ADVANCED_PRACTICAL_IDS.length,7);

  assert.equal(
    COMPLETE_PRACTICAL_IDS.length,
    ALL_PRACTICAL_IDS.length+7
  );

  assert.equal(
    new Set(COMPLETE_PRACTICAL_IDS).size,
    COMPLETE_PRACTICAL_IDS.length
  );
});

for(const id of ADVANCED_ROUTER_IDS){

  for(const variant of [10,20,100,200]){

    test(id+' variant '+variant+' solved using CLI',()=>{
      const task=createPracticalTask(id,variant);

      assert.equal(task.grade(),false);

      solveRouter(task);

      assert.equal(task.grade(),true);
      assert.equal(task.result().applicationCorrect,true);
      assert.equal(task.testNetwork().ok,true);
    });

  }

  test(id+' rejects missing save',()=>{
    const task=createPracticalTask(id,30);

    solveRouter(task,false);

    assert.equal(task.grade(),false);

    for(const router of task.lab.routers){
      assert.equal(task.selectRouter(router.id),true);
      assert.notEqual(task.runCLI('write memory'),false);
    }

    assert.equal(task.grade(),true);
  });

  test(id+' detailed feedback after submission',()=>{
    const session=createPracticalSession({
      plan:[{id,variant:20}]
    });

    const task=session.tasks[0];

    solveRouter(task,false);

    const row=session.finish().results[0];

    assert.equal(row.correct,false);

    const checks=Object.fromEntries(
      row.checks.map(c=>[c.key,c.ok])
    );

    assert.equal(checks.tool,true);
    assert.equal(checks.configuration,true);
    assert.equal(checks.saved,false);
    assert.equal(checks.connectivity,true);
  });

  test(id+' feedback excluded from default navigation result',()=>{
    const task=createPracticalTask(id);

    assert.equal(
      Object.hasOwn(task.result(),'checks'),
      false
    );
  });

}

for(const id of ADVANCED_DESKTOP_IDS){

  for(const variant of [10,20,100,200]){

    test(id+' variant '+variant+' correct settings',()=>{
      const task=createPracticalTask(id,variant);

      solveServer(task);

      assert.equal(task.grade(),true);
      assert.equal(task.result().applicationCorrect,true);
      assert.equal(task.result().menuCorrect,true);
    });

  }

  test(id+' proper menu exists',()=>{
    assert.ok(
      WINDOWS_PAGES.some(p=>
        p[2]===ADVANCED_DESKTOP_PAGE_BY_ID[id]
      )
    );
  });

  test(id+' wrong application rejected',()=>{
    const task=createPracticalTask(id);

    const expected=expectedPracticalApp(id);
    const wrong=expected==='dns'?'ftp':'dns';

    assert.equal(task.selectApplication(wrong),true);

    assert.equal(
      task.openPage(ADVANCED_DESKTOP_PAGE_BY_ID[id]),
      false
    );

    assert.equal(task.grade(),false);

    task.leaveTool();
    solveServer(task);

    assert.equal(task.grade(),true);
    assert.equal(task.result().applicationCorrect,false);
  });

  test(id+' empty configuration rejected',()=>{
    const task=createPracticalTask(id);

    task.selectApplication(expectedPracticalApp(id));
    task.openPage(ADVANCED_DESKTOP_PAGE_BY_ID[id]);

    assert.equal(task.applyWindows().ok,false);
    assert.equal(task.grade(),false);
  });

  test(id+' edited settings require reapplication',()=>{
    const task=createPracticalTask(id);

    solveServer(task);

    const field=task.question.fields[0];

    assert.equal(task.setField(field.key,''),true);
    assert.equal(task.grade(),false);
    assert.equal(task.applyWindows().ok,false);

    assert.equal(task.setField(field.key,field.value),true);
    assert.equal(task.applyWindows().ok,true);
    assert.equal(task.grade(),true);
  });

  test(id+' neutral page does not contain answers',()=>{
    const q=getPracticalQuestion(id,20);

    const fields=getPracticalPageFields(
      ADVANCED_DESKTOP_PAGE_BY_ID[id]
    );

    assert.deepEqual(
      fields.map(f=>f.key),
      q.fields.map(f=>f.key)
    );

    for(const f of fields){
      assert.equal(Object.hasOwn(f,'value'),false);
      assert.equal(Object.hasOwn(f,'accepted'),false);
    }

    const answers=Object.fromEntries(
      q.fields.map(f=>[f.key,f.value])
    );

    assert.equal(
      validatePracticalFields(fields,answers).ok,
      true
    );

    assert.equal(
      validatePracticalFields(fields,{}).ok,
      false
    );
  });

  test(id+' per-field feedback',()=>{
    const session=createPracticalSession({
      plan:[{id,variant:20}]
    });

    solveServer(session.tasks[0]);

    const result=session.finish();

    assert.equal(result.score,100);
    assert.ok(result.results[0].checks.length>2);

    assert.ok(
      result.results[0].checks.every(c=>c.ok)
    );
  });

}

test('Original exam structure preserved',()=>{
  const original=makeExamPlan(()=>0.5);
  const expanded=makeDesktopExamPlan(()=>0.5);

  checkQuotas(original);
  checkQuotas(expanded);

  assert.equal(
    original.filter(p=>
      ADVANCED_PRACTICAL_IDS.includes(p.id)
    ).length,
    0
  );

  assert.equal(
    expanded.filter(p=>
      DESKTOP_PRACTICAL_IDS.includes(p.id)
    ).length,
    3
  );
});

for(const value of [0,0.1,0.5,0.9,0.9999]){

  test('Advanced exam quotas random '+value,()=>{
    const plan=makeAdvancedExamPlan(()=>value);

    checkQuotas(plan);

    assert.equal(
      plan.filter(p=>
        ADVANCED_ROUTER_IDS.includes(p.id)
      ).length,
      1
    );

    assert.equal(
      plan.filter(p=>
        ADVANCED_DESKTOP_IDS.includes(p.id)
      ).length,
      2
    );

    assert.equal(
      plan.filter(p=>
        DESKTOP_PRACTICAL_IDS.includes(p.id)
      ).length,
      3
    );

    const session=createPracticalSession({
      plan,
      mode:'exam'
    });

    assert.equal(session.tasks.length,18);
    assert.equal(session.active(),true);
  });

}

test('Advanced exam timeout locks task edits',()=>{
  let clock=1000;

  const session=createPracticalSession({
    plan:makeAdvancedExamPlan(()=>0.5),
    mode:'exam',
    now:()=>clock
  });

  clock+=60*60*1000;

  assert.equal(session.active(),false);
  assert.equal(session.remaining(),0);

  assert.equal(
    session.tasks[0].selectApplication('router'),
    false
  );

  assert.equal(session.finish().reason,'timeout');
});

test('Advanced results survive history reload',()=>{
  const storage=memory();
  const history=createPracticalHistory(storage);

  const session=createPracticalSession({
    plan:[{id:'pr-dhcp-options',variant:20}],
    history
  });

  solveServer(session.tasks[0]);

  assert.equal(session.finish().historySaved,true);

  const restored=createPracticalHistory(storage).list();

  assert.equal(restored.length,1);
  assert.equal(restored[0].score,100);

  assert.ok(
    restored[0].results[0].checks.every(c=>c.ok)
  );
});

test('Latest correct application removes previous review error',()=>{
  const storage=memory();
  const history=createPracticalHistory(storage);

  function session(sessionId){
    return createPracticalSession({
      plan:[{id:'pr-dhcp-options',variant:20}],
      history,
      sessionId
    });
  }

  const first=session('first');

  first.tasks[0].selectApplication('dns');
  first.tasks[0].leaveTool();

  solveServer(first.tasks[0]);
  first.finish();

  assert.equal(history.applicationWrong().length,1);

  const second=session('second');

  solveServer(second.tasks[0]);
  second.finish();

  assert.equal(history.applicationWrong().length,0);

  assert.equal(
    createPracticalHistory(storage).applicationWrong().length,
    0
  );
});

test('Legacy history without detailed checks remains readable',()=>{
  const storage=memory();

  storage.setItem(
    PRACTICAL_HISTORY_KEY,
    JSON.stringify([{
      sessionId:'legacy-test',
      mode:'practice',
      finishedAt:1,
      reason:'submitted',
      results:[{
        id:'pr-ftp-site',
        variant:20,
        correct:true,
        answered:true,
        firstTool:'server',
        firstApp:'ftp',
        firstPage:'ftp-site'
      }]
    }])
  );

  const records=createPracticalHistory(storage).list();

  assert.equal(records.length,1);
  assert.equal(records[0].score,100);

  assert.equal(
    Object.hasOwn(records[0].results[0],'checks'),
    false
  );
});

test('Unknown history check keys are discarded',()=>{
  const storage=memory();
  const history=createPracticalHistory(storage);

  const session=createPracticalSession({
    plan:[{id:'pr-dhcp-options',variant:20}]
  });

  solveServer(session.tasks[0]);

  const result=session.finish();

  result.results[0].checks.push({
    key:'unknown',
    ok:true
  });

  assert.equal(history.save(result),true);

  const checks=history.list()[0].results[0].checks;

  assert.ok(checks.every(c=>c.key!=='unknown'));
});