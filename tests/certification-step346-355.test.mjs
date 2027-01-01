import test from 'node:test';
import assert from 'node:assert/strict';

import {
  QUESTIONS,
  ADVANCED_QUESTIONS,
  COMPLETE_QUESTIONS,
  CERTIFICATION_KEY,
  getQuestion,
  getQuestions,
  getAdvancedQuestions,
  getCompleteQuestions,
  isAdvancedQuestion,
  gradeAnswer,
  makeCertificationExam,
  makeExpandedCertificationExam,
  createCertificationStore,
  isValidCertificationState
} from '../src/certification-system.mjs';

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

test('Legacy bank remains unchanged',()=>{
  assert.equal(QUESTIONS.length,105);
  assert.equal(getQuestions('engineer').length,55);
  assert.equal(getQuestions('sqld').length,50);
});

test('Expanded bank contains 145 unique questions',()=>{
  assert.equal(ADVANCED_QUESTIONS.length,40);
  assert.equal(COMPLETE_QUESTIONS.length,145);

  assert.equal(
    new Set(COMPLETE_QUESTIONS.map(q=>q.id)).size,
    145
  );

  assert.equal(getCompleteQuestions('engineer').length,75);
  assert.equal(getCompleteQuestions('sqld').length,70);
});

for(const cert of ['engineer','sqld']){

  test(cert+' has four new questions per topic',()=>{
    for(let topic=0;topic<5;topic++){
      assert.equal(
        getAdvancedQuestions(cert,topic).length,
        4
      );
    }
  });

  test(cert+' expanded exams remain balanced',()=>{
    for(let i=0;i<100;i++){
      const ids=makeExpandedCertificationExam(cert);

      assert.equal(ids.length,10);
      assert.equal(new Set(ids).size,10);

      assert.equal(
        ids.filter(isAdvancedQuestion).length,
        5
      );

      for(let topic=0;topic<5;topic++){
        const group=ids.filter(
          id=>getQuestion(id).topic===topic
        );

        assert.equal(group.length,2);
        assert.equal(
          group.filter(isAdvancedQuestion).length,
          1
        );
      }
    }
  });

  test(cert+' legacy exams preserve base questions',()=>{
    const ids=makeCertificationExam(cert);

    assert.equal(ids.length,10);
    assert.equal(ids.some(isAdvancedQuestion),false);
  });

  test(cert+' expanded exam can score 100',()=>{
    const storage=memory();
    const store=createCertificationStore(storage);

    const ids=makeExpandedCertificationExam(cert);

    const result=store.finishExam(
      cert,
      ids,
      ids.map(id=>getQuestion(id).answers[0]),
      1000
    );

    assert.equal(result.score,100);
    assert.equal(result.saved,true);
    assert.equal(result.passed,true);

    const restored=createCertificationStore(storage);
    const state=restored.snapshot();

    assert.equal(state.history[0].advancedCount,5);

    assert.ok(
      state.history[0].topicScores.every(
        r=>r.total===2&&r.correct===2
      )
    );

    assert.equal(restored.summary(cert,null,true).completed,10);
    assert.equal(restored.summary(cert).completed,5);
    assert.equal(isValidCertificationState(state),true);
  });

}

for(const q of ADVANCED_QUESTIONS){

  test(q.id+' question and answers valid',()=>{
    assert.equal(isAdvancedQuestion(q.id),true);
    assert.equal(getQuestion(q.id),q);

    assert.ok(q.title.length);
    assert.ok(q.source.length);
    assert.ok(q.explanation.length);

    for(const a of q.answers){
      assert.equal(gradeAnswer(q.id,a),true);
    }

    assert.equal(gradeAnswer(q.id,''),false);

    if(q.type==='choice'){
      assert.equal(q.options.length,4);
      assert.equal(new Set(q.options).size,4);

      for(const option of q.options){
        assert.equal(
          gradeAnswer(q.id,option),
          q.answers.includes(option)
        );
      }
    }
  });

}

test('Unsupported expanded exam rejected',()=>{
  assert.deepEqual(
    makeExpandedCertificationExam('network'),
    []
  );

  assert.deepEqual(
    makeExpandedCertificationExam('unknown'),
    []
  );
});

test('New question appears in expanded wrong answers',()=>{
  const store=createCertificationStore(memory());

  store.record('sql-55','incorrect',1000);

  assert.equal(store.wrong('sqld',true).length,1);
  assert.equal(store.wrong('sqld').length,0);

  store.record('sql-55','0',1000);

  assert.equal(store.wrong('sqld',true).length,0);
  assert.equal(store.summary('sqld',null,true).completed,1);

  assert.equal(
    store.report('sqld',true).completed,
    1
  );
});

test('Expanded report counts all questions',()=>{
  const store=createCertificationStore(memory());

  assert.equal(store.report('engineer').total,55);
  assert.equal(store.report('engineer',true).total,75);

  assert.equal(store.report('sqld').total,50);
  assert.equal(store.report('sqld',true).total,70);
});

test('New problem participates in daily study goal',()=>{
  const store=createCertificationStore(memory());
  const now=Date.now();

  store.record('ip-68','12',now);
  store.record('ip-68','12',now);

  assert.equal(store.activity(now).today,1);

  store.record('sql-55','0',now);

  assert.equal(store.activity(now).today,2);
});

test('Old records survive expanded bank update',()=>{
  const storage=memory();

  const old={
    records:{
      'ip-05':{
        attempts:2,
        correct:1,
        lastCorrect:true
      }
    },
    history:[],
    earned:{network:1000}
  };

  storage.setItem(CERTIFICATION_KEY,JSON.stringify(old));

  const store=createCertificationStore(storage);

  assert.deepEqual(store.snapshot(),old);
  assert.equal(store.summary('engineer',null,true).completed,1);
});

test('Expanded records survive cloud snapshot round trip',()=>{
  const storage=memory();
  const store=createCertificationStore(storage);

  store.record('ip-68','12');
  store.record('sql-65','30');

  const ids=makeExpandedCertificationExam('sqld');

  store.finishExam(
    'sqld',
    ids,
    ids.map(id=>getQuestion(id).answers[0])
  );

  const snapshot=captureSnapshot(storage);
  const restored=memory();

  restoreSnapshot(restored,snapshot);

  assert.deepEqual(
    createCertificationStore(restored).snapshot(),
    store.snapshot()
  );
});

test('Invalid advanced count rejected',()=>{
  const store=createCertificationStore(memory());
  const ids=makeExpandedCertificationExam('sqld');

  store.finishExam(
    'sqld',
    ids,
    ids.map(id=>getQuestion(id).answers[0])
  );

  const state=store.snapshot();

  state.history[0].advancedCount=11;

  assert.equal(isValidCertificationState(state),false);
});