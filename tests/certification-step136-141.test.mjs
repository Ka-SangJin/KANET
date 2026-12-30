import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  CERTIFICATIONS,
  QUESTIONS,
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
  CLOUD_STORAGE_KEYS,
  getLocalEntries,
  captureSnapshot,
  restoreSnapshot
} from '../src/cloud-schema.mjs';

function memory(){
  const values=new Map();

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v)),
    removeItem:k=>values.delete(k)
  };
}

test('Three certification tracks',()=>{
  assert.equal(CERTIFICATIONS.length,3);
});

test('Information processing question bank',()=>{
  assert.equal(getQuestions('engineer').length,55);
});

test('SQLD question bank',()=>{
  assert.equal(getQuestions('sqld').length,50);
});

test('Unique question identifiers',()=>{
  assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,105);
});

test('All questions have explanations and sources',()=>{
  for(const q of QUESTIONS){
    assert.ok(q.title);
    assert.ok(q.explanation);
    assert.ok(q.source);
    assert.ok(q.answers.length);
  }
});

test('Choice answers exist among the options',()=>{
  for(const q of QUESTIONS.filter(q=>q.type==='choice')){
    assert.ok(q.options.includes(q.answers[0]));
    assert.equal(new Set(q.options).size,q.options.length);
  }
});

test('All model answers pass',()=>{
  for(const q of QUESTIONS){
    assert.equal(gradeAnswer(q.id,q.answers[0]),true);
  }
});

test('Unknown question rejected',()=>{
  assert.equal(getQuestion('invalid'),null);
  assert.equal(gradeAnswer('invalid','answer'),false);
});

test('Blank answers rejected',()=>{
  assert.equal(gradeAnswer('ip-05',''),false);
});

test('Wrong answers rejected',()=>{
  assert.equal(gradeAnswer('ip-05','invalid'),false);
});

test('Short answer normalization',()=>{
  assert.equal(gradeAnswer('ip-05',' mvc '),true);
  assert.equal(gradeAnswer('sql-07','IS   NULL'),true);
});

test('Invalid course returns no questions',()=>{
  assert.deepEqual(getQuestions('invalid'),[]);
});

test('Information processing has five topics',()=>{
  assert.equal(new Set(
    getQuestions('engineer').map(q=>q.topic)
  ).size,5);
});

test('SQLD has five topics',()=>{
  assert.equal(new Set(
    getQuestions('sqld').map(q=>q.topic)
  ).size,5);
});

test('Exam settings',()=>{
  assert.equal(EXAM_COUNT,10);
  assert.equal(EXAM_MINUTES,20);
  assert.equal(PASS_SCORE,70);
});

for(const cert of ['engineer','sqld']){
  test(`${cert}: exam plans contain unique questions`,()=>{
    for(let i=0;i<100;i++){
      const ids=makeCertificationExam(cert);

      assert.equal(ids.length,EXAM_COUNT);
      assert.equal(new Set(ids).size,EXAM_COUNT);
      assert.ok(ids.every(id=>getQuestion(id).cert===cert));

      assert.equal(new Set(
        ids.map(id=>getQuestion(id).topic)
      ).size,5);
    }
  });

  test(`${cert}: perfect exam earns certificate`,()=>{
    const store=createCertificationStore(memory());
    const ids=makeCertificationExam(cert);

    const r=store.finishExam(
      cert,ids,ids.map(id=>getQuestion(id).answers[0])
    );

    assert.equal(r.score,100);
    assert.equal(r.passed,true);
    assert.equal(r.saved,true);
    assert.ok(store.snapshot().earned[cert]!==undefined);
  });
}

test('Exam with no correct answers fails',()=>{
  const store=createCertificationStore(memory());
  const ids=makeCertificationExam('engineer');

  const r=store.finishExam(
    'engineer',ids,ids.map(()=>'')
  );

  assert.equal(r.score,0);
  assert.equal(r.passed,false);
  assert.equal(store.snapshot().earned.engineer,undefined);
});

test('Invalid exam cannot earn certificate',()=>{
  const store=createCertificationStore(memory());

  assert.equal(
    store.finishExam('engineer',['ip-05'],['MVC']),
    null
  );
});

test('Certification progress persists',()=>{
  const storage=memory();

  createCertificationStore(storage).record('ip-05','MVC');

  const store=createCertificationStore(storage);

  assert.equal(store.summary('engineer').completed,1);
});

test('Different certification progress is isolated',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-05','MVC');

  assert.equal(store.summary('sqld').completed,0);
});

test('Wrong answer notebook',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-05','wrong');

  assert.ok(store.wrong('engineer').some(q=>q.id==='ip-05'));
});

test('Correct revision removes wrong answer',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-05','wrong');
  store.record('ip-05','MVC');

  assert.equal(store.wrong('engineer').length,0);
});

test('Legacy academy storage is preserved',()=>{
  const storage=memory();

  storage.setItem('kanet-academy-v1','{"enable":{"attempts":1,"correct":1,"lastCorrect":true}}');

  const old=storage.getItem('kanet-academy-v1');

  createCertificationStore(storage).record('ip-05','MVC');

  assert.equal(storage.getItem('kanet-academy-v1'),old);
});

test('Incomplete network course cannot earn certificate',()=>{
  const store=createCertificationStore(memory());

  assert.equal(
    store.completeNetwork({total:52,completed:51}),
    false
  );
});

test('Completed network course earns learning certificate',()=>{
  const store=createCertificationStore(memory());

  assert.equal(
    store.completeNetwork({total:52,completed:52}),
    true
  );
});

test('Network certificate cannot be awarded repeatedly',()=>{
  const store=createCertificationStore(memory());

  store.completeNetwork({total:52,completed:52},1000);
  store.completeNetwork({total:52,completed:52},2000);

  assert.equal(store.snapshot().earned.network,1000);
});

test('Certificate remains after history limit',()=>{
  const store=createCertificationStore(memory());
  const ids=makeCertificationExam('sqld');

  for(let i=0;i<25;i++){
    store.finishExam(
      'sqld',ids,ids.map(id=>getQuestion(id).answers[0]),i+1
    );
  }

  assert.equal(store.snapshot().history.length,20);
  assert.equal(store.snapshot().earned.sqld,1);
});

test('Invalid saved data recovered',()=>{
  const storage=memory();

  storage.setItem(CERTIFICATION_KEY,'invalid json');

  const store=createCertificationStore(storage);

  assert.equal(store.summary('engineer').completed,0);
});

test('Storage failure reported',()=>{
  const store=createCertificationStore({
    getItem:()=>null,
    setItem:()=>{throw Error('quota');}
  });

  assert.equal(store.record('ip-05','MVC').saved,false);
});

test('Invalid certification state rejected',()=>{
  assert.equal(isValidCertificationState({
    records:{invalid:{attempts:1,correct:1,lastCorrect:true}},
    history:[],
    earned:{}
  }),false);
});

test('Cloud key registered',()=>{
  assert.ok(CLOUD_STORAGE_KEYS.includes(CERTIFICATION_KEY));

  const storage=memory();

  createCertificationStore(storage).record('ip-05','MVC');

  assert.ok(getLocalEntries(storage)[CERTIFICATION_KEY]);
});

test('Certification cloud snapshot round trip',()=>{
  const storage=memory();

  createCertificationStore(storage).record('ip-05','MVC');

  const snapshot=captureSnapshot(storage);
  const target=memory();

  restoreSnapshot(target,snapshot);

  assert.equal(
    createCertificationStore(target).summary('engineer').completed,
    1
  );
});

test('Existing academy UI preserved',()=>{
  const source=readFileSync('src/academy-ui.mjs','utf8');

  assert.ok(source.includes('createPracticalUI'));
  assert.ok(source.includes('createCertificationUI'));
  assert.ok(source.includes('createTypedMockExam'));
  assert.ok(source.includes('getMissionStudyPlan'));
});

test('Deployment modules registered',()=>{
  const source=readFileSync('tools/build.mjs','utf8');

  assert.ok(source.includes("'certification-system.mjs'"));
  assert.ok(source.includes("'certification-ui.mjs'"));
});