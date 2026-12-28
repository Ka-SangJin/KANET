import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COURSES,QUESTION_IDS,
  createQuestion,createPractice,
  createAcademyStore,createMockExam
} from '../src/academy-system.mjs';

test('Ten academy courses',()=>{
  assert.equal(COURSES.length,10);
});

test('Fifty-two question templates',()=>{
  assert.equal(QUESTION_IDS.length,52);
  assert.equal(new Set(QUESTION_IDS).size,52);
});

for(const id of QUESTION_IDS){
  test(`Question solution: ${id}`,()=>{
    const p=createPractice(id,77);

    assert.equal(p.grade(),false);

    if(p.question.commands){
      for(const cmd of p.question.commands){
        p.run(cmd);
      }
    }else{
      p.run(p.question.answer);
    }

    assert.equal(p.grade(),true);
  });
}

test('Unknown question rejected',()=>{
  assert.equal(createPractice('unknown'),null);
});

test('Random IP variants',()=>{
  const a=createQuestion('address',30);
  const b=createQuestion('address',50);

  assert.notEqual(a.task,b.task);
  assert.notDeepEqual(a.commands,b.commands);
});

test('Abbreviated CLI commands accepted',()=>{
  const p=createPractice('link');

  for(const cmd of [
    'en','conf t','int g0/0','no shut',
    'end','copy running-config startup-config'
  ]){
    p.run(cmd);
  }

  assert.equal(p.grade(),true);
});

test('Unsaved configuration rejected',()=>{
  const p=createPractice('link');

  for(const cmd of [
    'enable','configure terminal',
    'interface g0/0','no shutdown'
  ]){
    p.run(cmd);
  }

  assert.equal(p.grade(),false);
});

test('Wrong IP address rejected',()=>{
  const p=createPractice('address',50);

  for(const cmd of [
    'enable','configure terminal',
    'interface g0/0',
    'ip address 192.168.99.1 255.255.255.0',
    'no shutdown','end',
    'copy running-config startup-config'
  ]){
    p.run(cmd);
  }

  assert.equal(p.grade(),false);
});

test('Practice labs are isolated',()=>{
  const a=createPractice('link');
  const b=createPractice('link');

  for(const cmd of a.question.commands){
    a.run(cmd);
  }

  assert.equal(a.grade(),true);
  assert.equal(b.grade(),false);
});

function storage(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v)
  };
}

test('Learning record persists',()=>{
  const mem=storage();
  const store=createAcademyStore(mem);

  store.record('link',true);

  const restored=createAcademyStore(mem);

  assert.equal(restored.get('link').correct,1);
  assert.equal(restored.summary().completed,1);
});

test('Wrong answer notebook',()=>{
  const store=createAcademyStore(storage());

  store.record('link',false);

  assert.deepEqual(store.wrong(),['link']);

  store.record('link',true);

  assert.deepEqual(store.wrong(),[]);
});

test('Learning statistics',()=>{
  const store=createAcademyStore(storage());

  store.record('link',false);
  store.record('link',true);
  store.record('address',true);

  assert.deepEqual(store.summary(),{
    completed:2,total:52,attempts:3,correct:2
  });
});

test('Unknown learning record rejected',()=>{
  const store=createAcademyStore(storage());

  assert.equal(store.record('unknown',true),false);
});

test('Mock exam unique questions',()=>{
  for(let i=0;i<100;i++){
    const exam=createMockExam(10);

    assert.equal(exam.length,10);
    assert.equal(new Set(exam).size,10);
  }
});

test('Mock exam length bounded',()=>{
  assert.equal(createMockExam(100).length,52);
  assert.equal(createMockExam(0).length,1);
});

test('Question source correctly identified',()=>{
  for(const id of QUESTION_IDS){
    assert.ok(createQuestion(id).source.includes('자체 제작'));
  }
});