import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_PROJECTS,getHQProject,
  isValidProjectRecords,makeProjectRecord,
  getHQProjectOverview,evaluateProjectSubmission
} from '../src/hq-project-system.mjs';

import {
  HQ_WORK_STORAGE_KEY,HQ_WORK_LABS,
  getHQWorkLab,HQ_DEPARTMENTS,
  createHQWorkProgress,isValidHQWorkProgress,
  makeHQWorkLab,executeHQWork
} from '../src/hq-work-system.mjs';

import {HQ_STAFF} from '../src/hq-staff.mjs';
import {initialProgress} from '../src/engine.mjs';

import {
  captureSnapshot,restoreSnapshot,validateSnapshot
} from '../src/cloud-schema.mjs';

const CAREER='router-academy-v1';
const allIds=HQ_WORK_LABS.map(l=>l.id);

function memory({reported=allIds,completed=allIds}={}){
  const values=new Map([
    ['router-academy-profile',JSON.stringify({nickname:'Tester'})],
    [CAREER,JSON.stringify({
      ...initialProgress(),hqWorkRewards:reported
    })],
    [HQ_WORK_STORAGE_KEY,JSON.stringify({
      version:1,
      profiles:[{
        nickname:'Tester',
        completed,
        started:[...completed]
      }]
    })]
  ]);

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v)),
    removeItem:k=>values.delete(k)
  };
}

function submit(store,project,index,choice){
  const stage=project.stages[index];

  return store.submitProject(project.id,{
    choice:choice??stage.correct,
    mapId:stage.mapId,
    npcId:HQ_STAFF.find(n=>n.mapId===stage.mapId)?.id
  });
}

test('Four projects and twenty workflow stages',()=>{
  assert.equal(HQ_PROJECTS.length,4);
  assert.equal(
    HQ_PROJECTS.reduce((n,p)=>n+p.stages.length,0),
    20
  );

  assert.equal(
    new Set(HQ_PROJECTS.map(p=>p.id)).size,4
  );
});

test('Existing twenty-eight labs preserved',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
});

for(const project of HQ_PROJECTS){
  test(project.id+': cross department catalogue',()=>{
    const departments=new Set(
      project.stages.map(s=>s.mapId)
    );

    assert.ok(departments.size>=3);
    assert.equal(project.stages.length,5);

    for(const stage of project.stages){
      assert.ok(HQ_DEPARTMENTS.some(
        d=>d.id===stage.mapId
      ));

      assert.ok(stage.labs.length);

      for(const id of stage.labs){
        assert.ok(getHQWorkLab(id),id);
      }

      assert.equal(stage.options.length,3);
      assert.ok(stage.correct>=0&&stage.correct<3);
      assert.ok(HQ_STAFF.some(n=>n.mapId===stage.mapId));
    }
  });

  test(project.id+': starts at zero progress',()=>{
    const storage=memory();
    const store=createHQWorkProgress(storage,'Tester');

    assert.ok(store.startProject(project.id).success);

    const overview=store.getProjects()
      .find(p=>p.id===project.id);

    assert.equal(overview.percent,0);
    assert.equal(overview.current.index,0);
    assert.equal(overview.status,'active');
  });

  test(project.id+': sequential workflow and final approval',()=>{
    const storage=memory();
    const store=createHQWorkProgress(storage,'Tester');

    assert.ok(store.startProject(project.id).success);

    for(let i=0;i<project.stages.length;i++){
      const result=submit(store,project,i);

      assert.equal(result.success,true,project.id+' stage '+i);

      const restored=createHQWorkProgress(storage,'Tester');

      const overview=restored.getProjects()
        .find(p=>p.id===project.id);

      assert.equal(overview.finished,i+1);
      assert.equal(overview.percent,(i+1)*20);
    }

    const overview=store.getProjects()
      .find(p=>p.id===project.id);

    assert.equal(overview.status,'completed');
    assert.equal(overview.quality,100);
    assert.equal(overview.attempts,5);
  });

  test(project.id+': missing evidence rejected',()=>{
    const store=createHQWorkProgress(
      memory({reported:[],completed:[]}),
      'Tester'
    );

    assert.ok(store.startProject(project.id).success);

    assert.equal(
      submit(store,project,0).reason,
      'evidence-required'
    );
  });

  test(project.id+': unreported work rejected',()=>{
    const store=createHQWorkProgress(
      memory({reported:[]}),
      'Tester'
    );

    store.startProject(project.id);

    assert.equal(
      submit(store,project,0).reason,
      'evidence-required'
    );
  });

  test(project.id+': wrong answer must be corrected',()=>{
    const store=createHQWorkProgress(memory(),'Tester');

    store.startProject(project.id);

    const wrong=(project.stages[0].correct+1)%3;

    assert.equal(
      submit(store,project,0,wrong).reason,
      'incorrect'
    );

    let state=store.getProjects().find(p=>p.id===project.id);

    assert.equal(state.finished,0);
    assert.equal(state.attempts,1);

    assert.ok(submit(store,project,0).success);

    state=store.getProjects().find(p=>p.id===project.id);

    assert.equal(state.finished,1);
    assert.equal(state.quality,0);
    assert.equal(state.attempts,2);

    for(let i=1;i<5;i++){
      assert.ok(submit(store,project,i).success);
    }

    state=store.getProjects().find(p=>p.id===project.id);

    assert.equal(state.quality,80);
    assert.equal(state.attempts,6);
  });

  test(project.id+': final submission requires supervisor',()=>{
    const store=createHQWorkProgress(memory(),'Tester');

    store.startProject(project.id);

    for(let i=0;i<4;i++){
      assert.ok(submit(store,project,i).success);
    }

    const stage=project.stages[4];

    const result=store.submitProject(project.id,{
      choice:stage.correct,
      mapId:stage.mapId
    });

    assert.equal(result.reason,'supervisor-required');
    assert.ok(submit(store,project,4).success);
  });

  test(project.id+': no duplicate XP or completion',()=>{
    const storage=memory();
    const initial=storage.getItem(CAREER);
    const store=createHQWorkProgress(storage,'Tester');

    store.startProject(project.id);

    for(let i=0;i<5;i++){
      assert.ok(submit(store,project,i).success);
    }

    assert.equal(
      submit(store,project,4).reason,
      'already-completed'
    );

    assert.equal(
      store.startProject(project.id).reason,
      'already-started'
    );

    assert.equal(storage.getItem(CAREER),initial);
  });
}

test('Wrong department does not advance project',()=>{
  const project=HQ_PROJECTS[0];
  const store=createHQWorkProgress(memory(),'Tester');

  store.startProject(project.id);

  const result=store.submitProject(project.id,{
    choice:project.stages[0].correct,
    mapId:'hq-security'
  });

  assert.equal(result.reason,'wrong-department');
});

test('Unknown project rejected',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  assert.equal(getHQProject('unknown'),null);
  assert.equal(makeProjectRecord('unknown'),null);
  assert.equal(store.startProject('unknown').success,false);
});

test('Project must be accepted first',()=>{
  const store=createHQWorkProgress(memory(),'Tester');
  assert.equal(submit(store,HQ_PROJECTS[0],0).reason,'not-started');
});

test('Invalid choice cannot be submitted',()=>{
  const project=HQ_PROJECTS[0];
  const record=makeProjectRecord(project.id);

  const result=evaluateProjectSubmission(record,{
    choice:99,
    mapId:project.stages[0].mapId,
    completed:allIds,
    rewarded:allIds
  });

  assert.equal(result.reason,'invalid-choice');
  assert.equal(record.attempts[0],0);
});

test('Evaluation is immutable',()=>{
  const project=HQ_PROJECTS[0];
  const record=makeProjectRecord(project.id);
  const before=JSON.stringify(record);

  assert.ok(evaluateProjectSubmission(record,{
    choice:project.stages[0].correct,
    mapId:project.stages[0].mapId,
    completed:allIds,
    rewarded:allIds
  }).success);

  assert.equal(JSON.stringify(record),before);
});

test('Reported ID without completed work is not evidence',()=>{
  const project=HQ_PROJECTS[0];

  const record=makeProjectRecord(project.id);

  const result=evaluateProjectSubmission(record,{
    choice:project.stages[0].correct,
    mapId:project.stages[0].mapId,
    completed:[],
    rewarded:allIds
  });

  assert.equal(result.reason,'evidence-required');
});

test('Future stages stay locked',()=>{
  const record=makeProjectRecord(HQ_PROJECTS[0].id);

  const project=getHQProjectOverview(
    [record],allIds,allIds
  )[0];

  assert.equal(project.stages[0].status,'active');

  assert.ok(project.stages.slice(1)
    .every(s=>s.status==='locked'));
});

test('Multiple active projects do not overwrite each other',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  for(const project of HQ_PROJECTS){
    assert.ok(store.startProject(project.id).success);
  }

  submit(store,HQ_PROJECTS[0],0);

  const projects=store.getProjects();

  assert.equal(projects[0].finished,1);
  assert.equal(projects[1].finished,0);
  assert.equal(projects.filter(p=>p.status==='active').length,4);
});

test('Old progress without projects remains compatible',()=>{
  const storage=memory();
  const old=JSON.parse(storage.getItem(HQ_WORK_STORAGE_KEY));

  assert.ok(isValidHQWorkProgress(old));

  const store=createHQWorkProgress(storage,'Tester');

  assert.equal(store.getCompleted().length,28);
  assert.ok(store.getProjects().every(
    p=>p.status==='available'
  ));
});

test('Normal lab updates preserve project records',()=>{
  const storage=memory({reported:[],completed:[]});
  const store=createHQWorkProgress(storage,'Tester');

  store.startProject(HQ_PROJECTS[0].id);

  assert.ok(store.start('linux-service'));

  const lab=makeHQWorkLab('linux-service');

  for(const command of [
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ]){
    executeHQWork(lab,command);
  }

  assert.ok(store.complete(lab));
  assert.equal(store.getProjects()[0].status,'active');
  assert.ok(store.getCompleted().includes('linux-service'));
});

test('Character profile mismatch rejected',()=>{
  const store=createHQWorkProgress(memory(),'Other');

  assert.equal(
    store.startProject(HQ_PROJECTS[0].id).success,
    false
  );
});

test('Other profile records are preserved',()=>{
  const storage=memory();

  const data=JSON.parse(storage.getItem(HQ_WORK_STORAGE_KEY));

  const other={
    nickname:'Other',completed:[],started:[],
    projects:[makeProjectRecord(HQ_PROJECTS[1].id)]
  };

  data.profiles.push(other);

  storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify(data));

  const store=createHQWorkProgress(storage,'Tester');

  assert.ok(store.startProject(HQ_PROJECTS[0].id).success);

  const saved=JSON.parse(storage.getItem(HQ_WORK_STORAGE_KEY));

  assert.deepEqual(saved.profiles.find(p=>p.nickname==='Other'),other);
});

test('Invalid project records rejected',()=>{
  const record=makeProjectRecord(HQ_PROJECTS[0].id);

  assert.ok(isValidProjectRecords([record]));

  for(const invalid of [
    [{...record,id:'unknown'}],
    [record,record],
    [{...record,stage:6}],
    [{...record,stage:2}],
    [{...record,attempts:[0,1,0,0,0]}],
    [{...record,attempts:[-1,0,0,0,0]}],
    [{...record,attempts:[1001,0,0,0,0]}]
  ]){
    assert.equal(isValidProjectRecords(invalid),false);
  }
});

test('Storage error cannot consume project attempt',()=>{
  const storage=memory();
  const store=createHQWorkProgress(storage,'Tester');

  store.startProject(HQ_PROJECTS[0].id);

  const before=storage.getItem(HQ_WORK_STORAGE_KEY);

  storage.setItem=()=>{throw Error('quota');};

  assert.equal(
    submit(store,HQ_PROJECTS[0],0).reason,
    'storage'
  );

  assert.equal(storage.getItem(HQ_WORK_STORAGE_KEY),before);
});

test('Corrupt project history is not overwritten',()=>{
  const storage=memory();

  const data=JSON.parse(storage.getItem(HQ_WORK_STORAGE_KEY));

  data.profiles[0].projects=[{id:'invalid'}];

  const raw=JSON.stringify(data);

  storage.setItem(HQ_WORK_STORAGE_KEY,raw);

  const store=createHQWorkProgress(storage,'Tester');

  assert.equal(store.startProject(HQ_PROJECTS[0].id).success,false);
  assert.equal(storage.getItem(HQ_WORK_STORAGE_KEY),raw);
});

test('Project state survives cloud backup and restore',()=>{
  const storage=memory();
  const store=createHQWorkProgress(storage,'Tester');

  store.startProject(HQ_PROJECTS[0].id);
  assert.ok(submit(store,HQ_PROJECTS[0],0).success);

  const snapshot=captureSnapshot(storage);

  const restored=memory();

  restoreSnapshot(restored,snapshot);

  assert.deepEqual(
    createHQWorkProgress(restored,'Tester').getProjects(),
    store.getProjects()
  );
});

test('Invalid project state rejected by cloud schema',()=>{
  const storage=memory();
  const snapshot=captureSnapshot(storage);

  const data=JSON.parse(snapshot.entries[HQ_WORK_STORAGE_KEY]);

  data.profiles[0].projects=[{
    id:HQ_PROJECTS[0].id,
    stage:5,
    attempts:[0,0,0,0,0]
  }];

  snapshot.entries[HQ_WORK_STORAGE_KEY]=JSON.stringify(data);

  assert.throws(()=>validateSnapshot(snapshot));
});