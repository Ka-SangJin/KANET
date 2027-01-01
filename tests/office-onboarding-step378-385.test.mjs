import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  getOfficeGuide,
  initializeCompactHUD
} from '../src/office-compact-hud.mjs';

const training={
  id:'sales_network',
  title:'영업부 연결 복구',
  requester:'김민수 대리'
};

test('New employee receives specific assignment guidance',()=>{
  const result=getOfficeGuide({nextTraining:training});

  assert.match(result.title,/영업부 연결 복구/);
  assert.match(result.detail,/김민수 대리/);
  assert.match(result.detail,/수락/);
});

test('Returning from city receives office directions',()=>{
  const result=getOfficeGuide({
    mapId:'outside',
    nextTraining:training
  });

  assert.match(result.detail,/사무실로 이동/);
});

test('Keyboard and mobile instructions available',()=>{
  const result=getOfficeGuide({nextTraining:training});

  assert.match(result.detail,/WASD/);
  assert.match(result.detail,/가상 조이스틱/);
  assert.match(result.detail,/모바일 상호작용/);
});

test('Active quest gives workstation guidance',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:0,requester:'Tester'}
  });

  assert.match(result.detail,/업무용 컴퓨터/);
  assert.match(result.detail,/설정 저장/);
});

test('Active quest outside office gives directions',()=>{
  const result=getOfficeGuide({
    mapId:'home',
    activeQuest:{stage:0}
  });

  assert.match(result.detail,/사무실/);
});

test('Stage one gives reporting guidance',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:1,requester:'김민수 대리'}
  });

  assert.match(result.detail,/김민수 대리/);
  assert.match(result.detail,/보고/);
});

test('Completed quest gives completion guidance',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:2}
  });

  assert.match(result.title,/업무 완료/);
});

test('Tower assignment uses client console',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:0,clientId:'sky-tower'}
  });

  assert.match(result.detail,/스카이타워/);
  assert.match(result.detail,/콘솔/);
});

test('Tower reporting uses client contact',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:1,clientId:'sky-tower'}
  });

  assert.match(result.detail,/고객사/);
  assert.match(result.detail,/보고/);
});

test('Experienced player receives free-work guidance',()=>{
  const result=getOfficeGuide({
    trainingCompleted:true
  });

  assert.match(result.title,/자유 업무/);
  assert.match(result.detail,/교육센터/);
});

test('No assignment has a useful fallback',()=>{
  const result=getOfficeGuide();

  assert.ok(result.title.length>0);
  assert.ok(result.detail.length>0);
});

test('Active quest takes precedence over training suggestions',()=>{
  const result=getOfficeGuide({
    activeQuest:{stage:1},
    nextTraining:training,
    trainingCompleted:true
  });

  assert.equal(result.title,'업무 완료 보고');
});

test('Guide does not modify supplied quest records',()=>{
  const quest=Object.freeze({
    stage:0,requester:'Tester'
  });

  const next=Object.freeze({...training});

  getOfficeGuide({activeQuest:quest});
  getOfficeGuide({nextTraining:next});

  assert.equal(quest.stage,0);
  assert.deepEqual(next,training);
});

test('Compact HUD is available as an independent module',()=>{
  assert.equal(typeof initializeCompactHUD,'function');

  const office=readFileSync('src/office.mjs','utf8');

  assert.match(office,/office-compact-hud\.mjs/);

  assert.doesNotMatch(
    office,
    /function initializeCompactHUD\s*\(/
  );

  assert.match(office,/initializeCompactHUD\(\{/);
});

test('Training guide reads existing quest state',()=>{
  const source=readFileSync('src/quest.mjs','utf8');

  const start=source.indexOf(
    'export function getNextTrainingQuest()'
  );

  const end=source.indexOf(
    'function isQuestUnlocked',start
  );

  assert.ok(start>=0&&end>start);

  const body=source.slice(start,end);

  assert.match(body,/Object.values\(quests\)/);
  assert.match(body,/isQuestUnlocked/);
  assert.doesNotMatch(body,/dispatch|saveQuests|setItem/);
});

test('Guide markup and deployment registration exist',()=>{
  const html=readFileSync('index.html','utf8');
  const build=readFileSync('tools/build.mjs','utf8');

  for(const id of [
    'office-guide-panel',
    'office-guide-title',
    'office-guide-text',
    'office-guide-close',
    'quest-guide-hint'
  ]){
    assert.ok(html.includes('id="'+id+'"'));
  }

  assert.match(build,/office-compact-hud\.mjs/);
});

test('Guide uses textContent rather than HTML injection',()=>{
  const source=readFileSync(
    'src/office-compact-hud.mjs','utf8'
  );

  assert.match(source,/element\.textContent = value/);
  assert.doesNotMatch(source,/innerHTML/);
});