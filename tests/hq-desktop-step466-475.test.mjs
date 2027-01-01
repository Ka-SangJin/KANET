import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_DEPARTMENTS,HQ_WORK_LABS,HQ_WORK_STORAGE_KEY,
  getHQWorkDepartment,getHQWorkOverview,
  makeHQWorkLab,executeHQWork,
  createHQWorkProgress,isValidHQWorkProgress
} from '../src/hq-work-system.mjs';

import {
  CLOUD_STORAGE_KEYS,
  captureSnapshot,validateSnapshot,restoreSnapshot
} from '../src/cloud-schema.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

function solve(){
  const lab=makeHQWorkLab('linux-service');

  for(const command of [
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ]){
    executeHQWork(lab,command);
  }

  return lab;
}

function snapshot(entries){
  return {
    schemaVersion:2,
    createdAt:123456,
    entries
  };
}

test('Existing sixteen labs preserved',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_DEPARTMENTS.length,4);
});

for(const department of HQ_DEPARTMENTS){
  test(department.id+': department catalogue',()=>{
    assert.equal(getHQWorkDepartment(department.id),department);

    const data=getHQWorkOverview(department.id);

    assert.equal(data.total,7);
    assert.equal(data.completed,0);
    assert.equal(data.active,0);
    assert.equal(data.available,7);
    assert.equal(data.percent,0);
  });

  test(department.id+': distinct ticket numbers',()=>{
    const data=getHQWorkOverview(department.id);

    assert.equal(new Set(data.tickets.map(t=>t.number)).size,7);
    assert.ok(data.tickets.every(t=>t.title&&t.task));
  });

  test(department.id+': mastery requires all four labs',()=>{
    const initial=getHQWorkOverview(department.id);

    const complete=getHQWorkOverview(department.id,{
      completed:initial.tickets.map(t=>t.id)
    });

    assert.equal(complete.percent,100);
    assert.equal(complete.completed,7);
    assert.equal(complete.available,0);
    assert.equal(complete.active,0);
  });
}

test('Unknown department rejected',()=>{
  assert.equal(getHQWorkOverview('office'),null);
});

test('Invalid completion IDs ignored',()=>{
  const data=getHQWorkOverview('hq-cloud',{
    completed:['unknown','linux-service','linux-service']
  });

  assert.equal(data.completed,1);
  assert.equal(data.percent,14);
});

test('Other department completion does not affect local skills',()=>{
  const data=getHQWorkOverview('hq-data',{
    completed:['linux-service']
  });

  assert.equal(data.completed,0);
});

test('Accepting a ticket does not grant completion',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  assert.equal(store.start('linux-service'),true);
  assert.deepEqual(store.getCompleted(),[]);

  const data=store.getOverview('hq-cloud');

  assert.equal(data.active,1);
  assert.equal(data.completed,0);
  assert.equal(data.available,6);
  assert.equal(data.percent,0);
});

test('Accepted tickets survive restart',()=>{
  const storage=memory();

  createHQWorkProgress(storage,'Tester').start('sql-index');

  const restored=createHQWorkProgress(storage,'Tester');

  assert.deepEqual(restored.getStarted(),['sql-index']);
  assert.equal(restored.getOverview('hq-data').active,1);
});

test('Ticket acceptance is idempotent',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  store.start('linux-service');
  store.start('linux-service');

  assert.deepEqual(store.getStarted(),['linux-service']);
});

test('Unknown ticket cannot be accepted',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  assert.equal(store.start('unknown'),false);
  assert.deepEqual(store.getStarted(),[]);
});

test('Incomplete ticket cannot be submitted',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  store.start('linux-service');

  assert.equal(store.complete(makeHQWorkLab('linux-service')),false);
  assert.equal(store.getOverview('hq-cloud').active,1);
});

test('Successful state validation changes ticket and skills',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  store.start('linux-service');

  assert.ok(store.complete(solve()));

  const data=store.getOverview('hq-cloud');

  assert.equal(data.active,0);
  assert.equal(data.completed,1);
  assert.equal(data.percent,14);
});

test('Repeated submissions cannot increase mastery',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  assert.ok(store.complete(solve()));
  assert.ok(store.complete(solve()));

  assert.equal(store.getOverview('hq-cloud').percent,14);
});

test('Reviewing completed work keeps completion status',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  store.complete(solve());
  store.start('linux-service');

  assert.equal(store.getOverview('hq-cloud').completed,1);
  assert.equal(store.getOverview('hq-cloud').active,0);
});

test('Character records remain independent',()=>{
  const storage=memory();

  const a=createHQWorkProgress(storage,'Alice');
  const b=createHQWorkProgress(storage,'Bob');

  a.complete(solve());
  b.start('sql-index');

  assert.deepEqual(a.getCompleted(),['linux-service']);
  assert.deepEqual(b.getCompleted(),[]);
  assert.deepEqual(b.getStarted(),['sql-index']);
});

test('Original v1 completion records remain compatible',()=>{
  const storage=memory();

  storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify({
    version:1,
    profiles:[
      {nickname:'Tester',completed:['linux-service']}
    ]
  }));

  const store=createHQWorkProgress(storage,'Tester');

  assert.deepEqual(store.getCompleted(),['linux-service']);
  assert.deepEqual(store.getStarted(),[]);
  assert.equal(store.getOverview('hq-cloud').percent,14);

  assert.ok(store.start('cloud-backup'));

  assert.deepEqual(store.getCompleted(),['linux-service']);
  assert.deepEqual(store.getStarted(),['cloud-backup']);
});

test('Storage quota errors are reported',()=>{
  const store=createHQWorkProgress({
    getItem:()=>null,
    setItem:()=>{throw Error('quota')}
  },'Tester');

  assert.equal(store.start('linux-service'),false);
  assert.equal(store.complete(solve()),false);
});

test('Invalid progress handled safely',()=>{
  const storage=memory();

  storage.setItem(HQ_WORK_STORAGE_KEY,'broken json');

  const store=createHQWorkProgress(storage,'Tester');

  assert.deepEqual(store.getCompleted(),[]);
  assert.deepEqual(store.getStarted(),[]);
});

test('Backup whitelist contains original HQ storage key',()=>{
  assert.ok(CLOUD_STORAGE_KEYS.includes(HQ_WORK_STORAGE_KEY));
});

test('Legacy progress shape remains valid',()=>{
  assert.ok(isValidHQWorkProgress({
    version:1,
    profiles:[
      {nickname:'Tester',completed:['linux-service']}
    ]
  }));
});

test('Invalid work IDs rejected by backup schema',()=>{
  const bad={
    version:1,
    profiles:[
      {nickname:'Tester',completed:['invalid']}
    ]
  };

  assert.equal(isValidHQWorkProgress(bad),false);

  assert.throws(()=>validateSnapshot(snapshot({
    [HQ_WORK_STORAGE_KEY]:JSON.stringify(bad)
  })));
});

test('Duplicate character profiles rejected',()=>{
  assert.equal(isValidHQWorkProgress({
    version:1,
    profiles:[
      {nickname:'Tester',completed:[]},
      {nickname:'Tester',completed:[]}
    ]
  }),false);
});

test('Unknown accepted ticket rejected by backup schema',()=>{
  assert.equal(isValidHQWorkProgress({
    version:1,
    profiles:[
      {nickname:'Tester',completed:[],started:['unknown']}
    ]
  }),false);
});

test('Work progress can be backed up and restored',()=>{
  const source=memory();
  const target=memory();

  const original=createHQWorkProgress(source,'Tester');

  original.complete(solve());
  original.start('sql-index');

  const saved=captureSnapshot(source,()=>123456);

  assert.ok(saved.entries[HQ_WORK_STORAGE_KEY]);

  restoreSnapshot(target,saved);

  const restored=createHQWorkProgress(target,'Tester');

  assert.deepEqual(restored.getCompleted(),['linux-service']);
  assert.deepEqual(restored.getStarted(),[
    'linux-service','sql-index'
  ]);
});

test('Older backups do not erase missing HQ progress',()=>{
  const storage=memory();

  createHQWorkProgress(storage,'Tester').complete(solve());

  restoreSnapshot(storage,snapshot({
    'router-academy-profile':JSON.stringify({
      nickname:'Tester'
    })
  }));

  assert.deepEqual(
    createHQWorkProgress(storage,'Tester').getCompleted(),
    ['linux-service']
  );
});