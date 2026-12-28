import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACADEMY_DESKS,
  findAcademyDesk,
  isOfficeBlocked
} from '../src/office-expansion.mjs';

import {
  QUESTION_IDS,
  createQuestion,
  createPractice,
  createAcademyStore,
  createMockExam,
  getAcademyLesson,
  explainAcademyCommand
} from '../src/academy-system.mjs';

test('Six physical academy desks',()=>{
  assert.equal(ACADEMY_DESKS.length,6);
});

for(const [i,desk] of ACADEMY_DESKS.entries()){
  test(`Academy desk ${i+1}: accessible`,()=>{
    const player={
      x:desk.x+56,
      y:desk.y+12
    };

    assert.equal(
      isOfficeBlocked(player.x,player.y),
      false
    );

    assert.equal(
      findAcademyDesk('office',player),
      desk
    );
  });
}

test('Distant player cannot use academy desk',()=>{
  assert.equal(
    findAcademyDesk('office',{x:304,y:82}),
    null
  );
});

test('Wrong map rejected',()=>{
  assert.equal(
    findAcademyDesk('hallway',{x:776,y:466}),
    null
  );
});

test('Invalid player rejected',()=>{
  assert.equal(findAcademyDesk('office',null),null);
});

test('Question bank expanded to 52',()=>{
  assert.equal(QUESTION_IDS.length,52);
  assert.equal(new Set(QUESTION_IDS).size,52);
});

for(const id of QUESTION_IDS){
  test(`Learning guide: ${id}`,()=>{
    const q=createQuestion(id,77);
    const guide=getAcademyLesson(q);

    assert.ok(guide.length>0);

    for(const item of guide){
      assert.ok(item.explanation.length>0);
    }

    if(q.commands){
      assert.equal(guide.length,q.commands.length);
    }
  });
}

const advanced=QUESTION_IDS.slice(12);

for(const id of advanced){
  for(const variant of [10,20,77,200]){
    test(`Advanced solution: ${id}/${variant}`,()=>{
      const p=createPractice(id,variant);

      assert.equal(p.grade(),false);

      if(p.question.commands){
        for(const command of p.question.commands){
          p.run(command);
        }
      }else{
        p.run(p.question.answer);
      }

      assert.equal(p.grade(),true);
    });
  }
}

test('Partial branch configuration rejected',()=>{
  const p=createPractice('branch-deployment',77);

  for(const cmd of [
    'enable',
    'configure terminal',
    'hostname BRANCH-R1',
    'end',
    'copy running-config startup-config'
  ]){
    p.run(cmd);
  }

  assert.equal(p.grade(),false);
});

test('Unsaved advanced configuration rejected',()=>{
  const p=createPractice('office-deployment',77);

  for(const cmd of p.question.commands.slice(0,-1)){
    p.run(cmd);
  }

  assert.equal(p.grade(),false);
});

test('Legacy learning records preserved',()=>{
  const memory=new Map();

  memory.set(
    'kanet-academy-v1',
    JSON.stringify({
      link:{
        attempts:3,
        correct:2,
        lastCorrect:true
      }
    })
  );

  const store=createAcademyStore({
    getItem:k=>memory.get(k)??null,
    setItem:(k,v)=>memory.set(k,v)
  });

  assert.equal(store.get('link').correct,2);
  assert.equal(store.summary().total,52);
  assert.equal(store.record('dual-static',true),true);
  assert.equal(store.summary().completed,2);
});

test('Expanded mock exam supports all questions',()=>{
  const exam=createMockExam(52);

  assert.equal(exam.length,52);
  assert.equal(new Set(exam).size,52);
});

test('Command explanations available',()=>{
  assert.ok(explainAcademyCommand('enable'));
  assert.ok(explainAcademyCommand('no shutdown'));
  assert.ok(explainAcademyCommand('ip route 0.0.0.0 0.0.0.0 192.168.20.10'));
});

test('Advanced questions identify original source',()=>{
  for(const id of advanced){
    assert.ok(createQuestion(id).source.includes('자체 제작'));
  }
});