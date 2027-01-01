import test from 'node:test';
import assert from 'node:assert/strict';

import {
  compareReviewHistory,
  createReviewCoaching,
  formatReviewComparison
} from '../src/review-coaching.mjs';

import {
  createReviewReportService
} from '../src/review-report.mjs';

import {
  renderRewardCoaching
} from '../src/reward-review.mjs';

function record(id,time,score=80,options={}){
  return {
    id,
    createdAt:time,
    updatedAt:time,
    missionType:options.type??'training',
    context:{
      mission:{difficulty:options.difficulty??1},
      performance:{score,maxScore:100},
      evaluation:{
        missionSolved:options.solved??true,
        connected:true,
        configurationSaved:true
      },
      statistics:{
        historyComplete:options.complete??true,
        totalCommands:12,
        diagnosticsBeforeChange:2,
        configurationChanges:3,
        verifiedAfterChange:true,
        allChangedRoutersSaved:true,
        repeatedErrors:0,
        ...options.stats
      }
    }
  };
}

test('Comparable previous assessments are averaged',()=>{
  const current=record('current',100,90);

  const result=compareReviewHistory(current,[
    record('a',10,70),
    record('b',20,80)
  ]);

  assert.equal(result.available,true);
  assert.equal(result.count,2);
  assert.equal(result.average,75);
  assert.equal(result.difference,15);
});

test('Only five most recent comparable records used',()=>{
  const current=record('current',100,90);

  const history=Array.from({length:10},(_,i)=>
    record('r'+i,i+1,60+i)
  );

  const result=compareReviewHistory(current,history);

  assert.equal(result.count,5);
  assert.equal(result.average,67);
  assert.equal(result.difference,23);
});

test('Different difficulty and mission type excluded',()=>{
  const current=record('current',100);

  const result=compareReviewHistory(current,[
    record('a',10,100,{difficulty:2}),
    record('b',20,100,{type:'dynamic'}),
    record('c',30,60)
  ]);

  assert.equal(result.count,1);
  assert.equal(result.average,60);
});

test('Current and newer records excluded',()=>{
  const current=record('current',100);

  const result=compareReviewHistory(current,[
    current,
    record('future',110),
    record('same-time',100)
  ]);

  assert.equal(result.available,false);
});

test('Duplicate evaluation identifiers counted once',()=>{
  const current=record('current',100,90);
  const previous=record('old',10,70);

  const result=compareReviewHistory(current,[
    previous,
    previous,
    {...previous,updatedAt:20}
  ]);

  assert.equal(result.count,1);
  assert.equal(result.average,70);
});

test('Incomplete history excluded from comparisons',()=>{
  const result=compareReviewHistory(
    record('current',100),
    [record('a',10,90,{complete:false})]
  );

  assert.equal(result.available,false);
});

test('Incomplete current history receives no comparison',()=>{
  const result=compareReviewHistory(
    record('current',100,90,{complete:false}),
    [record('a',10,80)]
  );

  assert.equal(result.reason,'incomplete-evidence');
  assert.equal(result.difference,null);
});

test('No recorded commands cannot support comparison',()=>{
  const result=compareReviewHistory(
    record('current',100,90,{
      stats:{totalCommands:0}
    }),
    [record('a',10)]
  );

  assert.equal(result.available,false);
});

test('Unsolved missions excluded',()=>{
  const result=compareReviewHistory(
    record('current',100),
    [record('a',10,100,{solved:false})]
  );

  assert.equal(result.available,false);

  assert.equal(
    createReviewCoaching(record('b',20,80,{solved:false})),
    null
  );
});

test('Strong performance keeps existing good practices',()=>{
  const result=createReviewCoaching(record('a',10,95));

  assert.ok(result.steps.every(
    step=>step.status==='confirmed'
  ));

  assert.equal(result.actions.length,1);
});

test('Missing diagnosis receives specific guidance',()=>{
  const result=createReviewCoaching(
    record('a',10,70,{
      stats:{diagnosticsBeforeChange:0}
    })
  );

  assert.ok(result.steps.some(
    s=>s.id==='diagnosis'&&s.status==='improve'
  ));
});

test('Post-change verification and saving recommended',()=>{
  const result=createReviewCoaching(
    record('a',10,70,{
      stats:{
        verifiedAfterChange:false,
        allChangedRoutersSaved:false
      }
    })
  );

  assert.ok(result.steps.some(
    s=>s.id==='verification'&&s.status==='improve'
  ));

  assert.ok(result.steps.some(
    s=>s.id==='change-save'&&s.status==='improve'
  ));
});

test('Repeated errors use actual recorded count',()=>{
  const result=createReviewCoaching(
    record('a',10,70,{
      stats:{repeatedErrors:4}
    })
  );

  const item=result.steps.find(
    s=>s.id==='repeated-errors'
  );

  assert.equal(item.status,'improve');
  assert.match(item.text,/4회/);
});

test('No configuration change avoids false accusations',()=>{
  const result=createReviewCoaching(
    record('a',10,85,{
      stats:{
        configurationChanges:0,
        verifiedAfterChange:false,
        allChangedRoutersSaved:false
      }
    })
  );

  assert.ok(!result.steps.some(
    s=>['verification','change-save'].includes(s.id)
  ));
});

test('Incomplete history avoids unsupported criticism',()=>{
  const result=createReviewCoaching(
    record('a',10,60,{
      complete:false,
      stats:{
        diagnosticsBeforeChange:0,
        repeatedErrors:10
      }
    })
  );

  assert.equal(result.historyComplete,false);

  assert.ok(result.steps.every(
    s=>s.status==='confirmed'
  ));

  assert.equal(result.comparison.available,false);
});

test('Comparison labels local records and signed difference',()=>{
  const text=formatReviewComparison({
    available:true,count:3,average:80,difference:8
  });

  assert.match(text,/이 기기/);
  assert.match(text,/\+8점/);

  assert.match(formatReviewComparison({
    available:true,count:1,average:90,difference:-10
  }),/-10점/);
});

test('Coaching leaves original record data unchanged',()=>{
  const current=record('current',100);
  const history=[record('a',10)];

  const before=JSON.stringify([current,history]);

  createReviewCoaching(current,history);

  assert.equal(JSON.stringify([current,history]),before);
});

test('Review report service provides read-only coaching',()=>{
  const current=record('current',100,90);

  const service=createReviewReportService({
    reviewStore:{
      get:id=>id==='current'?current:null,
      list:()=>[record('old',10,70)]
    },
    sessionStore:{}
  });

  assert.equal(
    service.getCoaching('current').comparison.difference,
    20
  );

  assert.equal(service.getCoaching('missing'),null);
});

function fakeDocument(){
  const elements=new Map();

  for(const id of [
    'reward-coaching',
    'reward-coaching-comparison',
    'reward-coaching-actions'
  ]){
    elements.set(id,{
      hidden:false,
      open:true,
      textContent:'',
      children:[],
      replaceChildren(){this.children=[];},
      append(item){this.children.push(item);}
    });
  }

  return {
    elements,
    getElementById:id=>elements.get(id)??null,
    createElement:tag=>({tag,textContent:''})
  };
}

test('Reward window displays coaching without AI request',()=>{
  const doc=fakeDocument();

  const service={
    getCoaching:()=>createReviewCoaching(
      record('current',100,90),
      [record('old',10,70)]
    )
  };

  assert.equal(
    renderRewardCoaching({
      available:true,reviewId:'current'
    },service,doc),
    true
  );

  assert.equal(
    doc.elements.get('reward-coaching').hidden,
    false
  );

  assert.match(
    doc.elements.get('reward-coaching-comparison').textContent,
    /\+20점/
  );

  assert.ok(
    doc.elements.get('reward-coaching-actions').children.length
  );
});

test('Unavailable report clears previous coaching',()=>{
  const doc=fakeDocument();

  renderRewardCoaching(null,{},doc);

  assert.equal(
    doc.elements.get('reward-coaching').hidden,
    true
  );

  assert.equal(
    doc.elements.get('reward-coaching-actions').children.length,
    0
  );
});

test('Missing optional coaching service is safe',()=>{
  assert.equal(
    renderRewardCoaching(
      {available:true,reviewId:'a'},
      {},
      fakeDocument()
    ),
    false
  );
});

test('Coaching failure does not block reward presentation',()=>{
  const doc=fakeDocument();

  assert.equal(
    renderRewardCoaching(
      {available:true,reviewId:'a'},
      {getCoaching(){throw new Error('storage');}},
      doc
    ),
    false
  );

  assert.equal(doc.elements.get('reward-coaching').hidden,true);
});