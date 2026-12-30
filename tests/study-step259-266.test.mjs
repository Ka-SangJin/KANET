import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  CERTIFICATION_KEY,
  createCertificationStore,
  isValidCertificationState,
  isValidStudyState,
  getStudyActivity,
  getQuestion,
  makeCertificationExam,
  CERTIFICATION_XP,
  certificationRewardStatus,
  claimCertificationXP
} from '../src/certification-system.mjs';

import {initialProgress} from '../src/engine.mjs';
import {normalizeCareerProgress} from '../src/meeting-system.mjs';

import {
  captureSnapshot,
  restoreSnapshot
} from '../src/cloud-schema.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

const now=new Date(2026,11,30,12).getTime();
const tomorrow=new Date(2026,11,31,12).getTime();
const nextYear=new Date(2027,0,1,12).getTime();

test('Legacy certification state remains valid',()=>{
  assert.equal(isValidCertificationState({
    records:{},history:[],earned:{}
  }),true);
});

test('Default daily target',()=>{
  assert.equal(
    createCertificationStore(memory()).activity(now).goal,
    5
  );
});

test('Daily goal persists',()=>{
  const storage=memory();

  assert.equal(
    createCertificationStore(storage).setDailyGoal(10),
    true
  );

  assert.equal(
    createCertificationStore(storage).activity(now).goal,
    10
  );
});

test('Invalid daily targets rejected',()=>{
  const store=createCertificationStore(memory());

  for(const value of [0,-1,31,2.5,NaN]){
    assert.equal(store.setDailyGoal(value),false);
  }
});

test('Repeated question counted once per day',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','wrong',now);
  store.record('ip-01','wrong',now);

  assert.equal(store.activity(now).today,1);

  assert.equal(store.summary('engineer').attempts,2);
});

test('Different certifications tracked separately',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','wrong',now);
  store.record('sql-01','wrong',now);
  store.recordNetworkStudy('enable',now);

  assert.deepEqual(store.activity(now).byCert,{
    engineer:1,sqld:1,network:1
  });
});

test('Blank answers do not advance daily goal',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','',now);

  assert.equal(store.activity(now).today,0);
});

test('Daily goal reached',()=>{
  const store=createCertificationStore(memory());

  store.setDailyGoal(2);
  store.record('ip-01','wrong',now);
  store.record('sql-01','wrong',now);

  assert.equal(store.activity(now).achieved,true);
  assert.equal(store.activity(now).percent,100);
});

test('Daily counter resets next day',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','wrong',now);

  assert.equal(store.activity(tomorrow).today,0);
});

test('Consecutive study days across year boundary',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','wrong',now);
  store.record('ip-01','wrong',tomorrow);
  store.record('ip-01','wrong',nextYear);

  assert.equal(store.activity(nextYear).streak,3);
});

test('Unstudied area is not classified as zero accuracy',()=>{
  const report=createCertificationStore(memory())
    .report('engineer');

  assert.equal(report.areas[0].accuracy,null);
  assert.equal(report.weakest,null);
});

test('Wrong answers prioritized in review',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-25','wrong',now);

  const report=store.report('engineer');

  assert.equal(report.recommended[0].id,'ip-25');
  assert.equal(report.weakest.topic,4);
});

test('Correct then wrong answers reflected in statistics',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01',getQuestion('ip-01').answers[0],now);
  store.record('ip-01','wrong',now);

  assert.equal(store.report('engineer').areas[0].accuracy,50);
});

test('Mock exam detailed topic scores persist',()=>{
  const storage=memory();
  const store=createCertificationStore(storage);
  const ids=makeCertificationExam('engineer');

  const result=store.finishExam(
    'engineer',
    ids,
    ids.map(id=>getQuestion(id).answers[0]),
    now
  );

  assert.equal(result.saved,true);

  const latest=createCertificationStore(storage)
    .report('engineer').history[0];

  assert.equal(latest.topicScores.length,5);

  assert.ok(latest.topicScores.every(t=>
    t.correct===2&&t.total===2
  ));
});

test('Exam score improvement calculated',()=>{
  const store=createCertificationStore(memory());
  const ids=makeCertificationExam('sqld');

  store.finishExam(
    'sqld',ids,ids.map((id,i)=>
      i<5?getQuestion(id).answers[0]:''
    ),now
  );

  store.finishExam(
    'sqld',ids,ids.map(id=>getQuestion(id).answers[0]),
    tomorrow
  );

  const report=store.report('sqld');

  assert.equal(report.latest,100);
  assert.equal(report.change,50);
  assert.equal(report.best,100);
  assert.equal(report.average,75);
});

test('Old exam history without topic scores accepted',()=>{
  assert.equal(isValidCertificationState({
    records:{},
    earned:{},
    history:[{
      cert:'sqld',
      at:now,
      correct:7,
      total:10,
      score:70,
      passed:true
    }]
  }),true);
});

test('Reward amounts are fixed',()=>{
  assert.equal(CERTIFICATION_XP.network,300);
  assert.equal(CERTIFICATION_XP.engineer,500);
  assert.equal(CERTIFICATION_XP.sqld,250);
});

test('Unearned certificate reward rejected',()=>{
  const storage=memory();

  assert.equal(
    claimCertificationXP(storage,'engineer').success,
    false
  );

  assert.equal(storage.getItem('router-academy-v1'),null);
});

test('Earned reward grants XP exactly once',()=>{
  const storage=memory();

  createCertificationStore(storage)
    .completeNetwork({total:52,completed:52},now);

  assert.equal(
    certificationRewardStatus(storage,'network'),
    'available'
  );

  const result=claimCertificationXP(storage,'network');

  assert.equal(result.success,true);
  assert.equal(result.totalXP,300);

  assert.equal(
    claimCertificationXP(storage,'network').success,
    false
  );

  assert.equal(
    certificationRewardStatus(storage,'network'),
    'claimed'
  );

  assert.equal(JSON.parse(
    storage.getItem('router-academy-v1')
  ).xp,300);
});

test('Existing career progress and missions preserved',()=>{
  const storage=memory();

  const progress=initialProgress();

  progress.xp=1200;
  progress.completed=['existing-mission'];

  storage.setItem(
    'router-academy-v1',JSON.stringify(progress)
  );

  createCertificationStore(storage)
    .completeNetwork({total:52,completed:52},now);

  claimCertificationXP(storage,'network');

  const saved=JSON.parse(
    storage.getItem('router-academy-v1')
  );

  assert.equal(saved.xp,1500);
  assert.deepEqual(saved.completed,['existing-mission']);
});

test('Career normalization preserves certificate reward marker',()=>{
  const storage=memory();

  createCertificationStore(storage)
    .completeNetwork({total:52,completed:52},now);

  claimCertificationXP(storage,'network');

  const parsed=JSON.parse(
    storage.getItem('router-academy-v1')
  );

  const normalized=normalizeCareerProgress(parsed);

  assert.equal(normalized.certificationRewards.network,true);
});

test('Failed XP save leaves original progress unchanged',()=>{
  const storage=memory();

  createCertificationStore(storage)
    .completeNetwork({total:52,completed:52},now);

  const old=JSON.stringify(initialProgress());

  storage.setItem('router-academy-v1',old);

  const faulty={
    ...storage,
    setItem(){throw Error('quota');}
  };

  assert.equal(
    claimCertificationXP(faulty,'network').success,
    false
  );

  assert.equal(storage.getItem('router-academy-v1'),old);
});

test('Cloud save restores goals, history and claimed rewards',()=>{
  const storage=memory();
  const store=createCertificationStore(storage);

  store.setDailyGoal(12);
  store.record('ip-01','wrong',now);
  store.completeNetwork({total:52,completed:52},now);

  claimCertificationXP(storage,'network');

  const snapshot=captureSnapshot(storage);
  const target=memory();

  restoreSnapshot(target,snapshot);

  assert.equal(
    createCertificationStore(target).activity(now).goal,
    12
  );

  assert.equal(
    createCertificationStore(target).activity(now).today,
    1
  );

  assert.equal(
    certificationRewardStatus(target,'network'),
    'claimed'
  );

  assert.equal(
    claimCertificationXP(target,'network').success,
    false
  );
});

test('Dashboard remains connected to existing education UI',()=>{
  const ui=readFileSync('src/certification-ui.mjs','utf8');

  assert.ok(ui.includes('function dashboard(cert)'));
  assert.ok(ui.includes('function activityPanel()'));
  assert.ok(ui.includes('claimCertificationXP'));
  assert.ok(ui.includes('aiUI.open()'));
  assert.ok(ui.includes('getMissionPlan()'));
});

test('Career reward refreshes existing HUD',()=>{
  const office=readFileSync('src/office.mjs','utf8');

  assert.match(
    office,
    /onCareerReward:\(\)=>\{\s*loadCareer\(\);\s*drawHUD\(\);/
  );
});

test('Network academy study bridge connected',()=>{
  const source=readFileSync('src/academy-ui.mjs','utf8');

  assert.ok(source.includes('certUI.recordNetworkStudy(id)'));
  assert.ok(source.includes('getMissionStudyPlan(getMission())'));
  assert.ok(source.includes('createPracticalUI'));
});