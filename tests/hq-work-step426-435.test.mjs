import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_WORK_LABS,HQ_WORK_STATIONS,
  findNearbyHQWork,makeHQWorkLab,
  executeHQWork,gradeHQWork,
  createHQWorkProgress,HQ_WORK_STORAGE_KEY
} from '../src/hq-work-system.mjs';

import {checkHQCollision} from '../src/hq-campus.mjs';

const solutions={
  'linux-service':[
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ],
  'linux-permission':[
    'chown app:app /srv/app/config.env',
    'chmod 640 /srv/app/config.env',
    'sudo -u app test -r /srv/app/config.env'
  ],
  'cloud-firewall':[
    'cloud sg allow tcp 443',
    'cloud sg revoke tcp 22',
    'cloud probe 443',
    'cloud probe 22'
  ],
  'cloud-backup':[
    'cloud backup create',
    'cloud backup retention 7',
    'cloud backup restore-test',
    'cloud backup verify'
  ]
};

function solve(id){
  const lab=makeHQWorkLab(id);
  for(const cmd of solutions[id])executeHQWork(lab,cmd);
  return lab;
}

function memory(){
  const values=new Map();

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v))
  };
}

test('Four original IT labs preserved',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_WORK_STATIONS.length,28);
  assert.equal(
    HQ_WORK_STATIONS.filter(s=>s.mapId==='hq-cloud').length,7
  );

  for(const id of Object.keys(solutions)){
    assert.ok(HQ_WORK_LABS.some(lab=>lab.id===id));
  }
});

test('Unknown lab rejected',()=>{
  assert.throws(()=>makeHQWorkLab('unknown'));
});

for(const definition of HQ_WORK_LABS.filter(d=>Object.hasOwn(solutions,d.id))){
  const id=definition.id;

  test(id+': initial failure',()=>{
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': actual state solution accepted',()=>{
    assert.equal(gradeHQWork(solve(id)).success,true);
  });

  test(id+': invalid commands do not alter state',()=>{
    const lab=makeHQWorkLab(id);
    const before=structuredClone(lab.state);

    assert.match(executeHQWork(lab,'invalid command'),/^%/);
    assert.deepEqual(lab.state,before);
  });

  test(id+': unverified configuration rejected',()=>{
    const lab=makeHQWorkLab(id);

    for(const cmd of solutions[id].slice(0,-1)){
      executeHQWork(lab,cmd);
    }

    assert.equal(gradeHQWork(lab).success,false);
  });

  test(id+': independent state',()=>{
    assert.equal(gradeHQWork(solve(id)).success,true);
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': work station reachable',()=>{
    const s=HQ_WORK_STATIONS.find(s=>s.id===id);
    const player={
      x:s.interactionX-16,
      y:s.interactionY-44
    };

    assert.equal(checkHQCollision(s.mapId,player.x,player.y),false);
    assert.equal(findNearbyHQWork(s.mapId,player)?.id,id);
    assert.equal(findNearbyHQWork('office',player),null);
  });
}

test('Stopping Linux service invalidates completion',()=>{
  const lab=solve('linux-service');

  executeHQWork(lab,'systemctl stop nginx');

  assert.equal(gradeHQWork(lab).success,false);
  assert.match(executeHQWork(lab,'curl http://localhost'),/refused/i);
});

test('Linux permission accepts octal modes only',()=>{
  const lab=makeHQWorkLab('linux-permission');

  assert.match(
    executeHQWork(lab,'chmod 999 /srv/app/config.env'),/^%/
  );

  assert.equal(lab.state.mode,'600');
});

test('World-readable file cannot satisfy exact permission requirement',()=>{
  const lab=solve('linux-permission');

  executeHQWork(lab,'chmod 777 /srv/app/config.env');
  executeHQWork(lab,'sudo -u app test -r /srv/app/config.env');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Cloud firewall change invalidates previous probes',()=>{
  const lab=solve('cloud-firewall');

  executeHQWork(lab,'cloud sg allow tcp 22');

  assert.equal(gradeHQWork(lab).success,false);
  assert.match(executeHQWork(lab,'cloud probe 22'),/REACHABLE/);
});

test('Backup restore requires snapshot',()=>{
  const lab=makeHQWorkLab('cloud-backup');

  assert.match(executeHQWork(lab,'cloud backup restore-test'),/^%/);
});

test('Backup does not share mutable source data',()=>{
  const lab=solve('cloud-backup');

  assert.notEqual(lab.state.snapshot,lab.state.source);
  assert.notEqual(lab.state.restored,lab.state.snapshot);
});

test('Incomplete data integrity rejected',()=>{
  const lab=solve('cloud-backup');

  lab.state.restored.pop();

  assert.match(executeHQWork(lab,'cloud backup verify'),/FAIL/);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Incomplete task cannot receive completion',()=>{
  const store=createHQWorkProgress(memory(),'Tester');

  assert.equal(store.complete(makeHQWorkLab('linux-service')),false);
  assert.deepEqual(store.getCompleted(),[]);
});

test('Progress persists without duplicate completions',()=>{
  const storage=memory();
  const store=createHQWorkProgress(storage,'Tester');

  assert.ok(store.complete(solve('linux-service')));
  assert.ok(store.complete(solve('linux-service')));

  assert.deepEqual(
    createHQWorkProgress(storage,'Tester').getCompleted(),
    ['linux-service']
  );
});

test('Progress separated by nickname',()=>{
  const storage=memory();

  createHQWorkProgress(storage,'Player A')
    .complete(solve('cloud-backup'));

  assert.deepEqual(
    createHQWorkProgress(storage,'Player B').getCompleted(),[]
  );
});

test('Corrupt progress storage handled safely',()=>{
  const storage=memory();

  storage.setItem(HQ_WORK_STORAGE_KEY,'invalid JSON');

  assert.deepEqual(
    createHQWorkProgress(storage,'Tester').getCompleted(),[]
  );
});

test('Storage failure is reported',()=>{
  const store=createHQWorkProgress({
    getItem:()=>null,
    setItem:()=>{throw Error('quota')}
  },'Tester');

  assert.equal(store.complete(solve('cloud-backup')),false);
});