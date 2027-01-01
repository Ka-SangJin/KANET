import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_WORK_LABS,HQ_WORK_STATIONS,HQ_DEPARTMENTS,
  getHQWorkRewardPolicy,getHQWorkRewarded,
  getHQSupervisor,grantHQWorkXP,
  createHQWorkProgress,makeHQWorkLab,
  executeHQWork,HQ_WORK_STORAGE_KEY
} from '../src/hq-work-system.mjs';

import {HQ_STAFF} from '../src/hq-staff.mjs';
import {initialProgress} from '../src/engine.mjs';
import {getRank,getDailySalary} from '../src/career.mjs';
import {captureSnapshot,restoreSnapshot} from '../src/cloud-schema.mjs';

const KEY='router-academy-v1';

function memory(xp=0){
  const data=new Map([
    ['router-academy-profile',JSON.stringify({nickname:'Tester'})],
    [KEY,JSON.stringify({...initialProgress(),xp})]
  ]);

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

function solve(storage){
  const lab=makeHQWorkLab('linux-service');

  for(const cmd of [
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ]){
    executeHQWork(lab,cmd);
  }

  assert.ok(
    createHQWorkProgress(storage,'Tester').complete(lab)
  );
}

function report(storage,extra={}){
  return grantHQWorkXP(storage,{
    nickname:'Tester',
    npcId:'hq-cloud-engineer',
    mapId:'hq-cloud',
    id:'linux-service',
    ...extra
  });
}

test('Existing sixteen labs preserved',()=>{
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_WORK_STATIONS.length,28);
});

for(const definition of HQ_WORK_LABS){
  test(definition.id+': valid reward and difficulty',()=>{
    const policy=getHQWorkRewardPolicy(definition.id);

    assert.ok(policy);
    assert.ok(policy.xp>=25&&policy.xp<=50);
    assert.ok(policy.difficulty>=1&&policy.difficulty<=3);
    assert.ok(policy.priority);
  });
}

for(const department of HQ_DEPARTMENTS){
  test(department.id+': supervisor assigned',()=>{
    const staff=HQ_STAFF.find(n=>n.mapId===department.id);

    assert.ok(staff);
    assert.equal(
      getHQSupervisor(staff.id,department.id),
      staff
    );

    assert.equal(getHQSupervisor(staff.id,'office'),null);
  });

  test(department.id+': ticket rewards visible',()=>{
    const store=createHQWorkProgress(memory(),'Tester');
    const {tickets}=store.getOverview(department.id);

    assert.equal(tickets.length,7);

    assert.ok(tickets.every(ticket=>
      ticket.xp>0&&ticket.difficulty>0&&ticket.priority
    ));
  });
}

test('Unknown reward rejected',()=>{
  assert.equal(getHQWorkRewardPolicy('unknown'),null);
});

test('Accepting work alone does not grant XP',()=>{
  const storage=memory();

  createHQWorkProgress(storage,'Tester').start('linux-service');

  assert.equal(report(storage).success,false);
  assert.equal(JSON.parse(storage.getItem(KEY)).xp,0);
});

test('Correct work report grants XP',()=>{
  const storage=memory();

  solve(storage);

  const reward=report(storage);

  assert.equal(reward.success,true);
  assert.equal(reward.granted,true);
  assert.equal(reward.xp,50);
  assert.equal(reward.totalXP,50);
  assert.deepEqual(
    getHQWorkRewarded(storage,'Tester'),
    ['linux-service']
  );
});

test('Duplicate reports never grant XP twice',()=>{
  const storage=memory();

  solve(storage);

  assert.ok(report(storage).granted);

  for(let i=0;i<20;i++){
    const reward=report(storage);

    assert.equal(reward.granted,false);
    assert.equal(reward.xp,0);
  }

  assert.equal(JSON.parse(storage.getItem(KEY)).xp,50);
});

test('Different supervisor cannot approve work',()=>{
  const storage=memory();
  solve(storage);

  assert.equal(report(storage,{
    npcId:'hq-developer'
  }).success,false);
});

test('Wrong department cannot approve work',()=>{
  const storage=memory();
  solve(storage);

  assert.equal(report(storage,{
    npcId:'hq-developer',
    mapId:'hq-development'
  }).success,false);
});

test('Unknown ticket cannot be reported',()=>{
  assert.equal(report(memory(),{id:'unknown'}).success,false);
});

test('Different character cannot claim reward',()=>{
  const storage=memory();

  solve(storage);

  assert.equal(report(storage,{
    nickname:'Other'
  }).success,false);

  assert.equal(JSON.parse(storage.getItem(KEY)).xp,0);
});

test('Report preserves prior mission and meeting data',()=>{
  const storage=memory(100);

  const initial={
    ...JSON.parse(storage.getItem(KEY)),
    completed:['link'],
    labs:{link:{saved:true}},
    meetingRewards:['1:morning'],
    selected:'link'
  };

  storage.setItem(KEY,JSON.stringify(initial));

  solve(storage);
  report(storage);

  const saved=JSON.parse(storage.getItem(KEY));

  assert.equal(saved.xp,150);
  assert.deepEqual(saved.completed,initial.completed);
  assert.deepEqual(saved.labs,initial.labs);
  assert.deepEqual(saved.meetingRewards,initial.meetingRewards);
  assert.equal(saved.selected,'link');
});

test('Report can increase career rank and salary',()=>{
  const storage=memory(120);

  const previous=getRank(120);

  solve(storage);

  const result=report(storage);

  assert.equal(result.totalXP,170);

  assert.notEqual(getRank(result.totalXP).id,previous.id);
  assert.ok(getDailySalary(result.totalXP)>getDailySalary(120));
});

test('Invalid reward history blocks payment',()=>{
  const storage=memory();

  solve(storage);

  storage.setItem(KEY,JSON.stringify({
    ...initialProgress(),
    hqWorkRewards:'broken'
  }));

  assert.equal(report(storage).success,false);
  assert.equal(JSON.parse(storage.getItem(KEY)).xp,0);
});

test('Storage failure does not consume reward',()=>{
  const storage=memory();

  solve(storage);

  const broken={
    ...storage,
    setItem(){throw Error('quota');}
  };

  assert.equal(report(broken).success,false);
  assert.ok(report(storage).granted);
});

test('Legacy completed work remains reportable',()=>{
  const storage=memory();

  storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify({
    version:1,
    profiles:[
      {nickname:'Tester',completed:['linux-service']}
    ]
  }));

  assert.ok(report(storage).granted);
});

test('Reward survives cloud snapshot restoration',()=>{
  const original=memory();
  solve(original);

  assert.ok(report(original).granted);

  const archive=captureSnapshot(original,()=>123456);
  const restored=memory();

  restoreSnapshot(restored,archive);

  assert.equal(report(restored).granted,false);
  assert.equal(JSON.parse(restored.getItem(KEY)).xp,50);
});