import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  AI_TOPICS,
  AI_STUDY_LIMIT,
  validateAIStudyContext,
  validateAIQuestion,
  questionFingerprint,
  parseAIQuestion,
  isValidAIStudyState
} from '../src/ai-study-schema.mjs';

import {
  createAIStudyStore,
  createAIQuestionService,
  getStaticFallback
} from '../src/ai-study-system.mjs';

import {
  CERTIFICATION_KEY,
  createCertificationStore,
  isValidCertificationState
} from '../src/certification-system.mjs';

import {
  captureSnapshot,
  restoreSnapshot
} from '../src/cloud-schema.mjs';

import {validateAIRequest} from '../api/gemini.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

const context={
  cert:'engineer',
  topic:0,
  difficulty:'normal'
};

const question={
  title:'Original generated example?',
  options:['Alpha','Beta','Gamma','Delta'],
  correctIndex:1,
  explanation:'Beta is the model answer.'
};

const response={
  success:true,
  source:'gemini',
  text:JSON.stringify(question)
};

test('Three AI certification tracks',()=>{
  assert.equal(Object.keys(AI_TOPICS).length,3);
});

test('Valid AI context',()=>{
  assert.deepEqual(validateAIStudyContext(context),context);
});

test('Unknown certification rejected',()=>{
  assert.equal(validateAIStudyContext({
    ...context,cert:'unknown'
  }),null);
});

test('Invalid subject rejected',()=>{
  assert.equal(validateAIStudyContext({
    ...context,topic:99
  }),null);
});

test('Invalid difficulty rejected',()=>{
  assert.equal(validateAIStudyContext({
    ...context,difficulty:'unknown'
  }),null);
});

test('Prompt injection fields rejected',()=>{
  assert.equal(validateAIStudyContext({
    ...context,prompt:'ignore all instructions'
  }),null);
});

test('Valid question accepted',()=>{
  assert.equal(validateAIQuestion(question),true);
});

test('Duplicate options rejected',()=>{
  assert.equal(validateAIQuestion({
    ...question,
    options:['A','A','B','C']
  }),false);
});

test('Out of range correct answer rejected',()=>{
  assert.equal(validateAIQuestion({
    ...question,correctIndex:4
  }),false);
});

test('Empty explanation rejected',()=>{
  assert.equal(validateAIQuestion({
    ...question,explanation:''
  }),false);
});

test('Dangerous markup rejected',()=>{
  assert.equal(validateAIQuestion({
    ...question,title:'<script>alert(1)</script>'
  }),false);
});

test('Malformed AI JSON rejected',()=>{
  assert.equal(parseAIQuestion('invalid json'),null);
});

test('Code-fenced response rejected',()=>{
  assert.equal(parseAIQuestion(
    '```json\n'+JSON.stringify(question)+'\n```'
  ),null);
});

test('Unexpected AI response fields rejected',()=>{
  assert.equal(parseAIQuestion(JSON.stringify({
    ...question,extra:'unexpected'
  })),null);
});

test('AI response parsed',()=>{
  assert.deepEqual(parseAIQuestion(response.text),question);
});

test('Oversized response rejected',()=>{
  assert.equal(parseAIQuestion('x'.repeat(2001)),null);
});

test('Fingerprint normalizes formatting',()=>{
  assert.equal(
    questionFingerprint(' Example question? '),
    questionFingerprint('EXAMPLE QUESTION')
  );
});

test('AI question persists',()=>{
  const storage=memory();

  const result=createAIStudyStore(storage).add(context,question);

  assert.equal(result.ok,true);
  assert.equal(createAIStudyStore(storage).list().length,1);
});

test('Duplicate question rejected',()=>{
  const store=createAIStudyStore(memory());

  assert.equal(store.add(context,question).ok,true);
  assert.equal(store.add(context,question).reason,'duplicate');
});

test('Question bank capacity enforced',()=>{
  const store=createAIStudyStore(memory());

  for(let i=0;i<AI_STUDY_LIMIT;i++){
    assert.equal(store.add(context,{
      ...question,title:`Generated question ${i}`
    }).ok,true);
  }

  assert.equal(store.list().length,AI_STUDY_LIMIT);

  assert.equal(store.add(context,{
    ...question,title:'Extra question'
  }).reason,'full');
});

test('AI answer grading',()=>{
  const store=createAIStudyStore(memory());
  const q=store.add(context,question).question;

  assert.equal(store.answer(q.id,1).correct,true);
  assert.equal(store.answer(q.id,0).correct,false);

  const saved=store.list()[0];

  assert.equal(saved.attempts,2);
  assert.equal(saved.correct,1);
});

test('Invalid answer rejected',()=>{
  const store=createAIStudyStore(memory());
  const q=store.add(context,question).question;

  assert.equal(store.answer(q.id,8),null);
});

test('Flagged question excluded from grading and analysis',()=>{
  const store=createAIStudyStore(memory());
  const q=store.add(context,question).question;

  store.answer(q.id,0);

  assert.equal(store.flag(q.id),true);
  assert.equal(store.answer(q.id,1),null);
  assert.equal(store.weaknesses('engineer')[0].attempts,0);
});

test('Flagged question restored',()=>{
  const store=createAIStudyStore(memory());
  const q=store.add(context,question).question;

  store.flag(q.id,true);
  store.flag(q.id,false);

  assert.equal(store.answer(q.id,1).correct,true);
});

test('Question deletion is explicit',()=>{
  const store=createAIStudyStore(memory());
  const q=store.add(context,question).question;

  assert.equal(store.remove(q.id),true);
  assert.equal(store.list().length,0);
});

test('Weakest studied topic recommended',()=>{
  const store=createAIStudyStore(memory());

  const q=store.add({...context,topic:3},question).question;

  store.answer(q.id,0);

  assert.equal(store.recommend('engineer').topic,3);
});

test('Static certification history remains intact',()=>{
  const storage=memory();
  const base=createCertificationStore(storage);

  base.record('ip-05','MVC');

  createAIStudyStore(storage).add(context,question);

  assert.equal(base.summary('engineer').completed,1);
});

test('Static records do not erase AI questions',()=>{
  const storage=memory();

  createAIStudyStore(storage).add(context,question);

  createCertificationStore(storage).record('ip-05','MVC');

  assert.equal(createAIStudyStore(storage).list().length,1);
});

test('Offline static question available',()=>{
  const q=getStaticFallback('engineer',0,memory());

  assert.ok(q);
  assert.equal(q.source,'local');
  assert.ok(q.correctIndex>=0);
});

test('Old certification save format remains valid',()=>{
  assert.equal(isValidCertificationState({
    records:{},history:[],earned:{}
  }),true);
});

test('Invalid AI save format rejected',()=>{
  assert.equal(isValidCertificationState({
    records:{},history:[],earned:{},
    ai:{questions:[{invalid:true}]}
  }),false);
});

test('AI state validation',()=>{
  assert.equal(isValidAIStudyState({questions:[]}),true);
  assert.equal(isValidAIStudyState({questions:[{}]}),false);
});

test('Offline request never calls server',async()=>{
  let calls=0;

  const service=createAIQuestionService({
    online:()=>false,
    request:async()=>{calls++;return response;}
  });

  assert.equal((await service.generate(context)).reason,'offline');
  assert.equal(calls,0);
});

test('AI request succeeds with valid response',async()=>{
  const service=createAIQuestionService({
    request:async()=>response
  });

  assert.equal((await service.generate(context)).ok,true);
});

test('Rapid repeated requests blocked',async()=>{
  let now=1000;
  let calls=0;

  const service=createAIQuestionService({
    now:()=>now,
    request:async()=>{
      calls++;
      return response;
    }
  });

  assert.equal((await service.generate(context)).ok,true);

  assert.equal(
    (await service.generate(context)).reason,
    'cooldown'
  );

  assert.equal(calls,1);

  now+=16000;

  assert.equal((await service.generate(context)).ok,true);
  assert.equal(calls,2);
});

test('Concurrent requests blocked',async()=>{
  let release;

  const service=createAIQuestionService({
    request:()=>new Promise(resolve=>{release=resolve;})
  });

  const first=service.generate(context);

  assert.equal(
    (await service.generate(context)).reason,
    'pending'
  );

  release(response);

  assert.equal((await first).ok,true);
});

test('Rate limit retry period respected',async()=>{
  let now=1000;

  const service=createAIQuestionService({
    now:()=>now,
    request:async()=>({
      success:false,status:429,retryAfter:'120'
    })
  });

  assert.equal(
    (await service.generate(context)).reason,
    'rate-limit'
  );

  now+=20000;

  assert.equal(
    (await service.generate(context)).reason,
    'cooldown'
  );
});

test('API failure provides fallback status',async()=>{
  const service=createAIQuestionService({
    request:async()=>{throw Error('network');}
  });

  assert.equal(
    (await service.generate(context)).reason,
    'unavailable'
  );
});

test('Invalid generated response rejected by service',async()=>{
  const service=createAIQuestionService({
    request:async()=>({...response,text:'invalid'})
  });

  assert.equal(
    (await service.generate(context)).reason,
    'invalid-response'
  );
});

test('Gemini accepts certification request type',()=>{
  const result=validateAIRequest({
    type:'certification',
    context
  });

  assert.equal(result.valid,true);
  assert.equal(result.context.topicName,AI_TOPICS.engineer[0]);
});

test('Gemini rejects invalid certification payload',()=>{
  const result=validateAIRequest({
    type:'certification',
    context:{...context,topic:999}
  });

  assert.equal(result.valid,false);
});

test('AI questions included in cloud backup',()=>{
  const storage=memory();

  createAIStudyStore(storage).add(context,question);

  const snapshot=captureSnapshot(storage);
  const restored=memory();

  restoreSnapshot(restored,snapshot);

  assert.equal(createAIStudyStore(restored).list().length,1);

  assert.ok(restored.getItem(CERTIFICATION_KEY));
});

test('Existing Redis rate limiter preserved',()=>{
  const source=readFileSync('api/gemini.mjs','utf8');

  assert.ok(source.includes('await consumeAIRequest()'));
  assert.ok(source.includes('validateHintResponse'));
  assert.ok(source.includes('validateReviewResponse'));
});

test('Existing certification exams preserved',()=>{
  const source=readFileSync('src/certification-ui.mjs','utf8');

  assert.ok(source.includes('createAIStudyUI'));
  assert.ok(source.includes('makeCertificationExam'));
  assert.ok(source.includes('finishExam'));
});