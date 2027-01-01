import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_WORK_LABS,HQ_WORK_STATIONS,HQ_DEPARTMENTS,
  makeHQWorkLab,executeHQWork,gradeHQWork,
  createHQWorkProgress,grantHQWorkXP,
  getHQWorkRewardPolicy,getHQWorkOverview,
  getHQWorkRewarded,filterHQWorkTickets
} from '../src/hq-work-system.mjs';

import {EXPANDED_WORK_LABS} from '../src/hq-expanded-labs.mjs';
import {HQ_STAFF} from '../src/hq-staff.mjs';
import {getHQFurniture,checkHQCollision} from '../src/hq-campus.mjs';
import {initialProgress} from '../src/engine.mjs';
import {captureSnapshot,restoreSnapshot} from '../src/cloud-schema.mjs';

const solutions={
  'linux-process':[
    'process stop 77'
  ],
  'linux-disk':[
    'disk rotate app.log','disk clean cache.tmp'
  ],
  'linux-service-chain':[
    'service start db','service start app',
    'probe db','probe app'
  ],
  'algorithm-search':[
    'algo choose binary','algo test'
  ],
  'software-debug':[
    'code comparison gte','test run'
  ],
  'software-regression':[
    'test add normal','test add boundary',
    'test add invalid','test add empty',
    'test run','test patch','test run'
  ],
  'data-clean':[
    'clean dedup','clean missing'
  ],
  'data-validation':[
    'validate required id','validate range 0 100','validate run'
  ],
  'data-pipeline':[
    'pipeline extract','pipeline transform total',
    'pipeline load','pipeline reconcile'
  ],
  'cloud-segmentation':[
    'subnet set app public','subnet set db private',
    'route allow public app','route allow app db',
    'route revoke public db',
    'probe public app','probe app db','probe public db'
  ],
  'cloud-ha':[
    'lb add b','lb health on',
    'node stop a','lb probe',
    'node start a','lb probe'
  ],
  'cloud-incident':[
    'incident inspect','policy revoke admin',
    'service restart api',
    'probe api','probe admin','report incident'
  ]
};

function solve(id,verify=true){
  const lab=makeHQWorkLab(id);

  for(const command of solutions[id]){
    const output=executeHQWork(lab,command);

    assert.doesNotMatch(output,/^%/,id+': '+command);
  }

  if(verify)executeHQWork(lab,'verify');

  return lab;
}

function memory(){
  const values=new Map([
    ['router-academy-profile',JSON.stringify({nickname:'Tester'})],
    ['router-academy-v1',JSON.stringify(initialProgress())]
  ]);

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v)),
    removeItem:k=>values.delete(k)
  };
}

test('Twenty-eight total labs and twelve new scenarios',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_WORK_STATIONS.length,28);
  assert.equal(EXPANDED_WORK_LABS.length,12);

  assert.equal(new Set(HQ_WORK_LABS.map(l=>l.id)).size,28);
});

test('Original sixteen lab IDs preserved',()=>{
  const ids=HQ_WORK_LABS.map(l=>l.id);

  for(const id of [
    'linux-service','linux-permission','cloud-firewall','cloud-backup',
    'git-branch','git-merge','ci-repair','deployment-recovery',
    'sql-index','sql-transaction','ai-data-split','ai-model-release',
    'security-rbac','security-audit','security-config','security-integrity'
  ]){
    assert.ok(ids.includes(id),id);
  }
});

for(const department of HQ_DEPARTMENTS){
  test(department.id+': seven distinct lab workstations',()=>{
    const stations=HQ_WORK_STATIONS.filter(s=>s.mapId===department.id);

    assert.equal(stations.length,7);

    assert.equal(
      new Set(stations.map(s=>s.interactionX+':'+s.interactionY)).size,
      7
    );
  });
}

for(const definition of EXPANDED_WORK_LABS){
  const id=definition.id;

  test(id+': initial state incomplete',()=>{
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': state-based solution accepted',()=>{
    assert.ok(gradeHQWork(solve(id)).success);
  });

  test(id+': final verification required',()=>{
    assert.equal(gradeHQWork(solve(id,false)).success,false);
  });

  test(id+': invalid command leaves state unchanged',()=>{
    const lab=makeHQWorkLab(id);

    const before=structuredClone(lab.state);

    assert.match(executeHQWork(lab,'invalid command'),/^%/);
    assert.deepEqual(lab.state,before);
  });

  test(id+': independent lab state',()=>{
    assert.ok(gradeHQWork(solve(id)).success);
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': grading does not mutate state',()=>{
    const lab=solve(id);
    const before=structuredClone(lab);

    gradeHQWork(lab);

    assert.deepEqual(lab,before);
  });

  test(id+': actual furniture and collision-safe approach',()=>{
    const station=HQ_WORK_STATIONS.find(s=>s.id===id);

    assert.ok(getHQFurniture(station.mapId).some(o=>
      o.type==='desk'&&o.x===station.desk.x&&o.y===station.desk.y
    ));

    assert.equal(checkHQCollision(
      station.mapId,
      station.interactionX-16,
      station.interactionY-44
    ),false);
  });
}

test('Stopping a required service fails process mission',()=>{
  const lab=solve('linux-process');

  executeHQWork(lab,'process stop 42');
  executeHQWork(lab,'verify');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Deleting archive cannot satisfy disk recovery',()=>{
  const lab=solve('linux-disk');

  executeHQWork(lab,'disk remove archive.zip');
  executeHQWork(lab,'verify');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Application cannot start without database',()=>{
  const lab=makeHQWorkLab('linux-service-chain');

  assert.match(executeHQWork(lab,'service start app'),/^%/);
  assert.equal(lab.state.app,false);
});

test('Dependency shutdown invalidates previous result',()=>{
  const lab=solve('linux-service-chain');

  executeHQWork(lab,'service stop db');

  assert.equal(lab.state.app,false);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Linear search correct but fails comparison budget',()=>{
  const lab=makeHQWorkLab('algorithm-search');

  executeHQWork(lab,'algo choose linear');
  executeHQWork(lab,'algo test');
  executeHQWork(lab,'verify');

  assert.equal(lab.state.results[0].index,63);
  assert.equal(lab.state.results[0].comparisons,64);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Binary search actual comparison count reduced',()=>{
  const lab=solve('algorithm-search');

  assert.ok(lab.state.results.every(r=>r.comparisons<=7));
});

test('Old discount bug fails boundary test',()=>{
  const lab=makeHQWorkLab('software-debug');

  executeHQWork(lab,'test run');
  executeHQWork(lab,'verify');

  assert.equal(lab.state.results[1],10000);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Regression fix requires defect reproduction',()=>{
  const lab=makeHQWorkLab('software-regression');

  assert.match(executeHQWork(lab,'test patch'),/^%/);
});

test('Duplicate test registration does not inflate coverage',()=>{
  const lab=makeHQWorkLab('software-regression');

  executeHQWork(lab,'test add normal');
  executeHQWork(lab,'test add normal');

  assert.deepEqual(lab.state.cases,['normal']);
});

test('Incorrect data range fails quality checks',()=>{
  const lab=makeHQWorkLab('data-validation');

  executeHQWork(lab,'validate required id');
  executeHQWork(lab,'validate range 0 200');
  executeHQWork(lab,'validate run');
  executeHQWork(lab,'verify');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Pipeline stages cannot be skipped',()=>{
  const lab=makeHQWorkLab('data-pipeline');

  assert.match(executeHQWork(lab,'pipeline load'),/^%/);
  assert.match(executeHQWork(lab,'pipeline transform total'),/^%/);
});

test('Extracting again invalidates downstream data',()=>{
  const lab=solve('data-pipeline');

  executeHQWork(lab,'pipeline extract');

  assert.equal(lab.state.target,null);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Opening direct DB access invalidates secure architecture',()=>{
  const lab=solve('cloud-segmentation');

  executeHQWork(lab,'subnet set db public');
  executeHQWork(lab,'route allow public db');
  executeHQWork(lab,'probe public db');
  executeHQWork(lab,'verify');

  assert.equal(lab.state.probes['public db'],true);
  assert.equal(gradeHQWork(lab).success,false);
});

test('High availability requires observed failover',()=>{
  const lab=makeHQWorkLab('cloud-ha');

  executeHQWork(lab,'lb add b');
  executeHQWork(lab,'lb health on');
  executeHQWork(lab,'lb probe');
  executeHQWork(lab,'verify');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Incident cannot be reported before investigation',()=>{
  const lab=makeHQWorkLab('cloud-incident');

  assert.match(executeHQWork(lab,'report incident'),/^%/);
});

test('Filter separates pending reports and reported tickets',()=>{
  const data=getHQWorkOverview('hq-cloud',{
    completed:['linux-service','linux-process'],
    started:['linux-disk']
  });

  const rewarded=['linux-service'];

  assert.deepEqual(
    filterHQWorkTickets(data.tickets,'report-pending',rewarded)
      .map(t=>t.id),
    ['linux-process']
  );

  assert.deepEqual(
    filterHQWorkTickets(data.tickets,'reported',rewarded)
      .map(t=>t.id),
    ['linux-service']
  );

  assert.deepEqual(
    filterHQWorkTickets(data.tickets,'in-progress',rewarded)
      .map(t=>t.id),
    ['linux-disk']
  );

  assert.equal(filterHQWorkTickets(data.tickets,'available').length,4);
  assert.equal(filterHQWorkTickets(data.tickets,'all').length,7);
});

test('All twelve new labs support persistent reporting and rewards',()=>{
  const storage=memory();
  const store=createHQWorkProgress(storage,'Tester');

  let expectedXP=0;

  for(const definition of EXPANDED_WORK_LABS){
    const id=definition.id;

    assert.ok(store.start(id));
    assert.ok(store.complete(solve(id)));

    const npc=HQ_STAFF.find(s=>s.mapId===definition.mapId);

    const params={
      nickname:'Tester',npcId:npc.id,
      mapId:definition.mapId,id
    };

    const result=grantHQWorkXP(storage,params);

    assert.ok(result.success);
    assert.ok(result.granted);

    expectedXP+=getHQWorkRewardPolicy(id).xp;

    assert.equal(grantHQWorkXP(storage,params).granted,false);
  }

  assert.equal(store.getCompleted().length,12);
  assert.equal(getHQWorkRewarded(storage,'Tester').length,12);

  assert.equal(
    JSON.parse(storage.getItem('router-academy-v1')).xp,
    expectedXP
  );

  const target=memory();

  restoreSnapshot(target,captureSnapshot(storage,()=>123456));

  assert.deepEqual(
    createHQWorkProgress(target,'Tester').getCompleted(),
    store.getCompleted()
  );

  assert.deepEqual(
    getHQWorkRewarded(target,'Tester'),
    getHQWorkRewarded(storage,'Tester')
  );
});