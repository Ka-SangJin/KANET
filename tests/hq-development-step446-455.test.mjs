import test from 'node:test';
import assert from 'node:assert/strict';

import {HQ_STAFF,HQ_STAFF_SCHEDULES} from '../src/hq-staff.mjs';

import {
  createRoomNPCStore,
  ROOM_NPC_DEFINITIONS,getRoomNPCDialogue
} from '../src/room-npcs.mjs';

import {
  getNPCSchedule,getNextNPCSchedule,
  getScheduledNPCs,getScheduleChanges
} from '../src/npc-schedule.mjs';

import {
  getDialogueChoices,getTechnicalTip,
  resolveDialogueChoice,getNPCDailyTopic
} from '../src/npc-dialogue.mjs';

import {checkHQCollision,drawHQCampus} from '../src/hq-campus.mjs';

import {
  HQ_WORK_LABS,HQ_WORK_STATIONS,
  findNearbyHQWork,makeHQWorkLab,
  executeHQWork,gradeHQWork,createHQWorkProgress
} from '../src/hq-work-system.mjs';

const solutions={
  'git-branch':[
    'git switch -c fix/api-timeout',
    'git add src/api.mjs',
    'git commit -m "Fix API timeout"',
    'git log --oneline'
  ],
  'git-merge':[
    'git merge feature/retry',
    'vfs edit src/api.mjs timeout=4500 retries=3',
    'git add src/api.mjs',
    'git commit -m "Resolve retry conflict"',
    'git log --oneline'
  ],
  'ci-repair':[
    'vfs edit src/health.mjs status=200',
    'npm test',
    'npm run build',
    'ci status'
  ],
  'deployment-recovery':[
    'deploy rollback v1',
    'deploy health',
    'ci test v3',
    'deploy release v3',
    'deploy health'
  ]
};

function solve(id){
  const lab=makeHQWorkLab(id);
  for(const cmd of solutions[id])executeHQWork(lab,cmd);
  return lab;
}

test('Sixteen total IT work labs',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_WORK_STATIONS.length,28);

  assert.equal(
    HQ_WORK_STATIONS.filter(s=>s.mapId==='hq-development').length,
    7
  );
});

for(const id of Object.keys(solutions)){
  test(id+': initial incomplete',()=>{
    assert.equal(gradeHQWork(makeHQWorkLab(id)).success,false);
  });

  test(id+': completed through commands',()=>{
    assert.ok(gradeHQWork(solve(id)).success);
  });

  test(id+': final verification required',()=>{
    const lab=makeHQWorkLab(id);

    for(const command of solutions[id].slice(0,-1)){
      executeHQWork(lab,command);
    }

    assert.equal(gradeHQWork(lab).success,false);
  });

  test(id+': invalid command does not modify state',()=>{
    const lab=makeHQWorkLab(id);
    const state=structuredClone(lab.state);

    assert.match(executeHQWork(lab,'invalid xyz'),/^%/);
    assert.deepEqual(lab.state,state);
  });

  test(id+': station reachable',()=>{
    const station=HQ_WORK_STATIONS.find(s=>s.id===id);

    const player={
      x:station.interactionX-16,
      y:station.interactionY-44
    };

    assert.equal(station.mapId,'hq-development');
    assert.equal(checkHQCollision(station.mapId,player.x,player.y),false);
    assert.equal(findNearbyHQWork(station.mapId,player)?.id,id);

    assert.notEqual(findNearbyHQWork('hq-cloud',player)?.id,id);
  });
}

test('Git commit requires staged changes',()=>{
  const lab=makeHQWorkLab('git-branch');

  assert.match(
    executeHQWork(lab,'git commit -m "Invalid commit"'),
    /^%/
  );
});

test('Committing directly to main is rejected by grading',()=>{
  const lab=makeHQWorkLab('git-branch');

  executeHQWork(lab,'git add src/api.mjs');
  executeHQWork(lab,'git commit -m "Wrong branch"');
  executeHQWork(lab,'git log --oneline');

  assert.equal(gradeHQWork(lab).success,false);
  assert.notEqual(lab.state.refs.main,'base');
});

test('Unresolved merge cannot be staged',()=>{
  const lab=makeHQWorkLab('git-merge');

  executeHQWork(lab,'git merge feature/retry');

  assert.match(executeHQWork(lab,'cat src/api.mjs'),/<<<<<<< HEAD/);
  assert.match(executeHQWork(lab,'git add src/api.mjs'),/^%/);
});

test('Merge resolution must preserve both required values',()=>{
  const lab=makeHQWorkLab('git-merge');

  executeHQWork(lab,'git merge feature/retry');
  executeHQWork(lab,'vfs edit src/api.mjs timeout=5000 retries=3');
  executeHQWork(lab,'git add src/api.mjs');
  executeHQWork(lab,'git commit -m "Incorrect merge"');
  executeHQWork(lab,'git log --oneline');

  assert.equal(gradeHQWork(lab).success,false);
});

test('Merge abort restores original configuration',()=>{
  const lab=makeHQWorkLab('git-merge');

  executeHQWork(lab,'git merge feature/retry');
  executeHQWork(lab,'vfs edit src/api.mjs timeout=9000 retries=9');
  executeHQWork(lab,'git merge --abort');

  assert.equal(lab.state.phase,'ready');
  assert.equal(lab.state.timeout,4500);
  assert.equal(lab.state.retries,1);
});

test('CI test fails with incorrect endpoint',()=>{
  const lab=makeHQWorkLab('ci-repair');
  assert.match(executeHQWork(lab,'npm test'),/FAIL/);
});

test('Source edit invalidates previous CI results',()=>{
  const lab=solve('ci-repair');

  executeHQWork(lab,'vfs edit src/health.mjs status=503');

  assert.equal(lab.state.testedRevision,null);
  assert.equal(lab.state.builtRevision,null);
  assert.equal(gradeHQWork(lab).success,false);
});

test('Deployment requires candidate test',()=>{
  const lab=makeHQWorkLab('deployment-recovery');

  assert.match(executeHQWork(lab,'deploy release v3'),/^%/);
  assert.equal(lab.state.version,'v2');
});

test('Deployment requires verified rollback',()=>{
  const lab=makeHQWorkLab('deployment-recovery');

  executeHQWork(lab,'ci test v3');

  assert.match(executeHQWork(lab,'deploy release v3'),/^%/);
});

test('Original and new progress share existing storage',()=>{
  const data=new Map();

  const storage={
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v))
  };

  const store=createHQWorkProgress(storage,'Tester');
  const old=makeHQWorkLab('linux-service');

  for(const cmd of [
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ])executeHQWork(old,cmd);

  assert.ok(store.complete(old));
  assert.ok(store.complete(solve('git-branch')));

  assert.deepEqual(
    createHQWorkProgress(storage,'Tester').getCompleted(),
    ['linux-service','git-branch']
  );
});

test('Original NPC store remains compatible',()=>{
  const store=createRoomNPCStore();

  assert.equal(ROOM_NPC_DEFINITIONS.length,8);
  assert.equal(store.getNPC(HQ_STAFF[0].id),null);
});

test('Four new department employees registered',()=>{
  const store=createRoomNPCStore({includeHQ:true});

  assert.equal(HQ_STAFF.length,4);

  for(const staff of HQ_STAFF){
    assert.ok(store.getNPC(staff.id));
  }
});

for(const staff of HQ_STAFF){
  test(staff.id+': complete 24-hour schedule',()=>{
    assert.ok(HQ_STAFF_SCHEDULES[staff.id]);

    for(let hour=0;hour<24;hour+=0.5){
      const schedule=getNPCSchedule(staff.id,hour);

      assert.ok(schedule);
      assert.equal(schedule.mapId,staff.mapId);
      assert.ok(schedule.label);
      assert.ok(getNextNPCSchedule(staff.id,hour));
    }
  });

  test(staff.id+': available in assigned department',()=>{
    const store=createRoomNPCStore({includeHQ:true});

    assert.ok(store.syncSchedule(9));
    const npc=store.getNPC(staff.id);

    assert.equal(npc.mapId,staff.mapId);
    assert.equal(checkHQCollision(npc.mapId,npc.x,npc.y),false);
    assert.equal(store.getNearbyNPC(npc.mapId,npc)?.id,npc.id);

    assert.ok(
      store.collides(npc.mapId,npc.x,npc.y)
    );
  });

  test(staff.id+': professional and casual dialogue',()=>{
    const schedule=getNPCSchedule(staff.id,9);
    const npc={...staff,...schedule};

    assert.ok(getRoomNPCDialogue(staff.id,'Tester').length>1);
    assert.ok(getTechnicalTip(staff.id,1,9));
    assert.ok(getNPCDailyTopic(staff.id,1));

    const choices=getDialogueChoices(npc);

    assert.ok(choices.some(c=>c.id==='work'));
    assert.ok(choices.some(c=>c.id==='advice'));

    const result=resolveDialogueChoice({
      npc,choice:'advice',hour:9,day:1
    });

    assert.ok(result.lines.length>0);
  });

  test(staff.id+': safe movement inside expanded floor',()=>{
    const store=createRoomNPCStore({includeHQ:true});

    store.syncSchedule(9);

    const npc=store.getNPC(staff.id);
    const origin={x:npc.x,y:npc.y};

    for(let i=0;i<150;i++){
      store.updateMovement(0.1,staff.mapId,null,()=>0.85);

      assert.equal(
        checkHQCollision(staff.mapId,npc.x,npc.y),false
      );
    }

    assert.ok(Math.hypot(npc.x-origin.x,npc.y-origin.y)>1);
  });

  test(staff.id+': expanded schedule enumeration',()=>{
    assert.ok(getScheduledNPCs(staff.mapId,9,true)
      .some(s=>s.id===staff.id));

    assert.ok(getScheduleChanges(8,9,true)
      .some(s=>s.id===staff.id));
  });
}

test('NPC and player depth layers drawn independently',()=>{
  const drawn=[];

  const ctx={
    save(){},
    restore(){},
    fillRect(){},
    fillText(){}
  };

  drawHQCampus(
    ctx,'hq-cloud',{x:624,y:300},
    ()=>assert.fail('Legacy callback should not be used'),
    2,
    ()=>[
      {depth:450,draw:()=>drawn.push('NPC')},
      {depth:200,draw:()=>drawn.push('Player')}
    ]
  );

  assert.deepEqual(drawn,['Player','NPC']);
});