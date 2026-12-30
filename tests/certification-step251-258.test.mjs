import test from 'node:test';
import assert from 'node:assert/strict';

import {
  QUESTIONS,
  CERTIFICATIONS,
  CERTIFICATION_KEY,
  EXAM_COUNT,
  EXAM_MINUTES,
  PASS_SCORE,
  getQuestion,
  getQuestions,
  gradeAnswer,
  makeCertificationExam,
  createCertificationStore,
  isValidCertificationState
} from '../src/certification-system.mjs';

import {
  captureSnapshot,
  restoreSnapshot
} from '../src/cloud-schema.mjs';

function memory(initial={}){
  const data=new Map(Object.entries(initial));

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

test('Three certifications preserved',()=>{
  assert.deepEqual(
    CERTIFICATIONS.map(c=>c.id),
    ['network','engineer','sqld']
  );
});

test('All 105 questions registered',()=>{
  assert.equal(QUESTIONS.length,105);
  assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,105);
});

test('Engineer bank expanded to 55',()=>{
  assert.equal(getQuestions('engineer').length,55);
});

test('SQLD bank expanded to 50',()=>{
  assert.equal(getQuestions('sqld').length,50);
});

test('Original 45 question IDs preserved',()=>{
  for(let i=1;i<=25;i++){
    assert.ok(getQuestion('ip-'+String(i).padStart(2,'0')));
  }

  for(let i=1;i<=20;i++){
    assert.ok(getQuestion('sql-'+String(i).padStart(2,'0')));
  }
});

test('All engineer topics have eleven questions',()=>{
  for(let i=0;i<5;i++){
    assert.equal(getQuestions('engineer',i).length,11);
  }
});

test('All SQLD topics have ten questions',()=>{
  for(let i=0;i<5;i++){
    assert.equal(getQuestions('sqld',i).length,10);
  }
});

for(const q of QUESTIONS){
  test('Question valid: '+q.id,()=>{
    assert.ok(q.title.length>0);
    assert.ok(q.explanation.length>0);
    assert.ok(q.source.length>0);
    assert.ok(q.answers.length>0);

    for(const answer of q.answers){
      assert.equal(gradeAnswer(q.id,answer),true);
    }

    assert.equal(gradeAnswer(q.id,' '),false);

    if(q.type==='choice'){
      assert.equal(q.options.length,4);
      assert.equal(new Set(q.options).size,4);
      assert.ok(q.options.includes(q.answers[0]));

      for(const option of q.options){
        if(!q.answers.includes(option)){
          assert.equal(gradeAnswer(q.id,option),false);
        }
      }
    }
  });
}

test('C integer division',()=>{
  assert.equal(gradeAnswer('ip-44','3'),true);
  assert.equal(gradeAnswer('ip-44','3.5'),false);
});

test('Python range and sum',()=>{
  assert.equal(gradeAnswer('ip-45','10'),true);
});

test('Java postfix increment',()=>{
  assert.equal(gradeAnswer('ip-46','3'),true);
  assert.equal(gradeAnswer('ip-46','4'),false);
});

test('C bitwise operation',()=>{
  assert.equal(gradeAnswer('ip-47','1'),true);
});

test('Python slicing',()=>{
  assert.equal(gradeAnswer('ip-48','[20,30]'),true);
  assert.equal(gradeAnswer('ip-48','[20, 30]'),true);
});

test('Java loop calculation',()=>{
  assert.equal(gradeAnswer('ip-49','30'),true);
});

test('SQL cross join result',()=>{
  assert.equal(gradeAnswer('sql-33','12'),true);
});

test('SQL inner and left join results',()=>{
  assert.equal(gradeAnswer('sql-36','2'),true);
  assert.equal(gradeAnswer('sql-37','3'),true);
});

test('SQL null and aggregation results',()=>{
  assert.equal(gradeAnswer('sql-39','80'),true);
  assert.equal(gradeAnswer('sql-40','3'),true);
  assert.equal(gradeAnswer('sql-41','3'),true);
});

test('SQL dense rank result',()=>{
  assert.equal(gradeAnswer('sql-43','3'),true);
});

test('Original exam rules preserved',()=>{
  assert.equal(EXAM_COUNT,10);
  assert.equal(EXAM_MINUTES,20);
  assert.equal(PASS_SCORE,70);
});

for(const cert of ['engineer','sqld']){
  test(cert+' balanced mock exams',()=>{
    for(let i=0;i<200;i++){
      const ids=makeCertificationExam(cert);

      assert.equal(ids.length,10);
      assert.equal(new Set(ids).size,10);

      for(const id of ids){
        assert.equal(getQuestion(id).cert,cert);
      }

      for(let topic=0;topic<5;topic++){
        assert.equal(
          ids.filter(id=>getQuestion(id).topic===topic).length,
          2
        );
      }
    }
  });
}

test('Unsupported exam rejected',()=>{
  assert.deepEqual(makeCertificationExam('invalid'),[]);
  assert.deepEqual(makeCertificationExam('network'),[]);
});

test('Legacy progress remains valid',()=>{
  const old={
    records:{
      'ip-01':{
        attempts:3,correct:2,lastCorrect:true
      }
    },
    history:[],
    earned:{network:1000}
  };

  const storage=memory({
    [CERTIFICATION_KEY]:JSON.stringify(old)
  });

  const store=createCertificationStore(storage);

  assert.deepEqual(store.snapshot(),old);
  assert.equal(store.summary('engineer').completed,1);
  assert.equal(store.summary('engineer').total,55);
});

test('New question progress persists',()=>{
  const storage=memory();

  createCertificationStore(storage)
    .record('sql-50','ROLLBACK');

  const summary=createCertificationStore(storage)
    .summary('sqld');

  assert.equal(summary.completed,1);
  assert.equal(summary.correct,1);
  assert.equal(summary.attempts,1);
});

test('New wrong answer notebook',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-44','4');

  assert.ok(store.wrong('engineer')
    .some(q=>q.id==='ip-44'));

  store.record('ip-44','3');

  assert.ok(!store.wrong('engineer')
    .some(q=>q.id==='ip-44'));
});

test('Mixed mock exam grades correctly',()=>{
  const store=createCertificationStore(memory());
  const ids=makeCertificationExam('sqld');

  const answers=ids.map((id,i)=>
    i<7?getQuestion(id).answers[0]:''
  );

  const result=store.finishExam('sqld',ids,answers,1000);

  assert.equal(result.score,70);
  assert.equal(result.passed,true);
  assert.equal(result.saved,true);
  assert.equal(store.snapshot().earned.sqld,1000);
});

test('New records accepted by save validator',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-44','3');
  store.record('sql-50','ROLLBACK');

  assert.equal(
    isValidCertificationState(store.snapshot()),
    true
  );
});

test('Cloud save and restore preserve new records',()=>{
  const storage=memory();

  const store=createCertificationStore(storage);

  store.record('ip-55','RTO');
  store.record('sql-43','3');

  const snapshot=captureSnapshot(storage,()=>1000);

  const restored=memory();

  restoreSnapshot(restored,snapshot);

  assert.deepEqual(
    createCertificationStore(restored).snapshot(),
    store.snapshot()
  );
});