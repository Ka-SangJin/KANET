import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_WORK_LABS,HQ_WORK_STATIONS,
  makeHQWorkLab,executeHQWork,gradeHQWork,
  findNearbyHQWork,getHQWorkstationAt,
  createHQWorkProgress
} from '../src/hq-work-system.mjs';

import {
  checkHQCollision,getHQFurniture
} from '../src/hq-campus.mjs';

const solutions={
  'sql-index':[
    'CREATE INDEX idx_tickets_status ON tickets(status);',
    "EXPLAIN SELECT * FROM tickets WHERE status='open';"
  ],

  'sql-transaction':[
    'BEGIN;',
    'UPDATE inventory SET available=available-3 WHERE id=1;',
    'UPDATE inventory SET reserved=reserved+3 WHERE id=1;',
    'COMMIT;',
    'SELECT available,reserved FROM inventory WHERE id=1;'
  ],

  'ai-data-split':[
    'ml split --seed 42',
    'ml check leakage'
  ],

  'ai-model-release':[
    'ml evaluate model-b',
    'ml select model-b',
    'ml release',
    'ml smoke-test'
  ],

  'security-rbac':[
    'iam revoke analyst write',
    'iam revoke analyst admin',
    'iam test analyst read',
    'iam test analyst write',
    'iam test analyst admin'
  ],

  'security-audit':[
    'audit inspect temp-07',
    'iam disable temp-07',
    'session revoke temp-07',
    'audit verify'
  ],

  'security-config':[
    'config set tls-min 1.2',
    'config set remote-admin disabled',
    'config set log-retention 30',
    'config verify'
  ],

  'security-integrity':[
    'integrity scan',
    'integrity restore app.conf',
    'integrity scan',
    'integrity report'
  ]
};

function solve(id){
  const lab=makeHQWorkLab(id);
  for(const command of solutions[id])executeHQWork(lab,command);
  return lab;
}

test('Sixteen work labs across four departments',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_WORK_STATIONS.length,28);

  for(const id of [
    'hq-cloud','hq-development','hq-data','hq-security'
  ]){
    assert.equal(
      HQ_WORK_STATIONS.filter(s=>s.mapId===id).length,7
    );
  }
});

for(const id of Object.keys(solutions)){
  test(id+': initial state rejected',()=>{
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': correct solution accepted',()=>{
    assert.ok(gradeHQWork(solve(id)).success);
  });

  test(id+': verification required',()=>{
    const lab=makeHQWorkLab(id);

    for(const command of solutions[id].slice(0,-1)){
      executeHQWork(lab,command);
    }

    assert.equal(gradeHQWork(lab).success,false);
  });

  test(id+': unsupported command does not modify state',()=>{
    const lab=makeHQWorkLab(id);
    const before=structuredClone(lab.state);

    assert.match(executeHQWork(lab,'invalid command'),/^%/);
    assert.deepEqual(lab.state,before);
  });

  test(id+': independent states',()=>{
    assert.ok(gradeHQWork(solve(id)).success);
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });
}

for(const station of HQ_WORK_STATIONS){
  test(station.id+': real workstation exists',()=>{
    const desk=getHQFurniture(station.mapId).find(o=>
      o.type==='desk'&&o.x===station.desk.x&&o.y===station.desk.y
    );

    assert.ok(desk);

    assert.equal(getHQWorkstationAt(
      station.mapId,desk.x+20,desk.y+10
    )?.id,station.id);
  });

  test(station.id+': nearby interaction',()=>{
    const player={
      x:station.interactionX-16,
      y:station.interactionY-44
    };

    assert.equal(checkHQCollision(station.mapId,player.x,player.y),false);
    assert.equal(findNearbyHQWork(station.mapId,player)?.id,station.id);
    assert.equal(findNearbyHQWork(station.mapId,{x:624,y:600}),null);
  });
}

test('Index removal invalidates previous query plan',()=>{
  const lab=solve('sql-index');

  executeHQWork(lab,'DROP INDEX idx_tickets_status;');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Transaction rollback preserves committed inventory',()=>{
  const lab=makeHQWorkLab('sql-transaction');

  executeHQWork(lab,'BEGIN;');

  executeHQWork(lab,
    'UPDATE inventory SET available=available-3 WHERE id=1;'
  );

  executeHQWork(lab,'ROLLBACK;');

  assert.deepEqual(lab.state.committed,{
    available:20,reserved:0
  });

  assert.equal(gradeHQWork(lab).success,false);
});

test('Incomplete transaction cannot commit',()=>{
  const lab=makeHQWorkLab('sql-transaction');

  executeHQWork(lab,'BEGIN;');

  executeHQWork(lab,
    'UPDATE inventory SET available=available-3 WHERE id=1;'
  );

  assert.match(executeHQWork(lab,'COMMIT;'),/^%/);
  assert.equal(lab.state.committed.available,20);
});

test('Initial AI dataset leakage detected',()=>{
  const lab=makeHQWorkLab('ai-data-split');

  assert.match(executeHQWork(lab,'ml check leakage'),/FAIL/);
});

test('High-latency model cannot be released',()=>{
  const lab=makeHQWorkLab('ai-model-release');

  executeHQWork(lab,'ml evaluate model-a');
  executeHQWork(lab,'ml select model-a');

  assert.match(executeHQWork(lab,'ml release'),/^%/);
});

test('Unevaluated model cannot be selected',()=>{
  const lab=makeHQWorkLab('ai-model-release');

  assert.match(executeHQWork(lab,'ml select model-b'),/^%/);
});

test('Excessive permission invalidates completion',()=>{
  const lab=solve('security-rbac');

  executeHQWork(lab,'iam allow analyst admin');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Normal user access must remain available',()=>{
  const lab=solve('security-audit');

  executeHQWork(lab,'iam disable employee-01');
  executeHQWork(lab,'audit verify');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Insecure configuration rejected',()=>{
  const lab=solve('security-config');

  executeHQWork(lab,'config set remote-admin enabled');

  assert.match(executeHQWork(lab,'config verify'),/FAIL/);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Integrity restoration requires previous scan',()=>{
  const lab=makeHQWorkLab('security-integrity');

  assert.match(
    executeHQWork(lab,'integrity restore app.conf'),/^%/
  );
});

test('New lab progress persists',()=>{
  const data=new Map();

  const storage={
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v))
  };

  const store=createHQWorkProgress(storage,'Tester');

  for(const id of Object.keys(solutions)){
    assert.ok(store.complete(solve(id)));
  }

  assert.equal(
    createHQWorkProgress(storage,'Tester').getCompleted().length,
    8
  );
});