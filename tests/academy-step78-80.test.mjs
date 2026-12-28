import test from 'node:test';
import assert from 'node:assert/strict';

import {
  QUESTION_IDS,
  COURSES,
  CABLE_STANDARDS,
  WIRE_COLORS,
  createPractice,
  createQuestion,
  getAcademyExamGroup,
  createTypedMockExam,
  getMissionStudyPlan,
  createAcademyStore
} from '../src/academy-system.mjs';

const A=[
  '흰색/초록','초록',
  '흰색/주황','파랑',
  '흰색/파랑','주황',
  '흰색/갈색','갈색'
];

const B=[
  '흰색/주황','주황',
  '흰색/초록','파랑',
  '흰색/파랑','초록',
  '흰색/갈색','갈색'
];

test('T568A and T568B independent pin order',()=>{

  assert.deepEqual(CABLE_STANDARDS.A,A);
  assert.deepEqual(CABLE_STANDARDS.B,B);

  assert.equal(WIRE_COLORS.length,8);

  assert.ok(Object.isFrozen(CABLE_STANDARDS.A));
});

test('52 questions and 10 courses',()=>{

  assert.equal(QUESTION_IDS.length,52);
  assert.equal(new Set(QUESTION_IDS).size,52);
  assert.equal(COURSES.length,10);

  assert.equal(
    QUESTION_IDS.filter(
      id=>getAcademyExamGroup(id)==='cable'
    ).length,
    4
  );
});

for(const [id,a,b] of [
  ['cable-straight-a',A,A],
  ['cable-straight-b',B,B],
  ['cable-crossover',A,B],
  ['cable-repair',B,B]
]){

  test('Manual wire placement: '+id,()=>{

    const p=createPractice(id,10);

    assert.equal(p.grade(),false);
    assert.equal(p.question.fields.length,16);

    for(const [side,order] of [['a',a],['b',b]]){

      order.forEach(
        (value,i)=>p.setField(side+(i+1),value)
      );
    }

    assert.equal(p.grade(),true);

    p.setField('b1','');

    assert.equal(p.grade(),false);

    p.setField('b1',b[0]);

    p.setField('a2',a[0]);

    assert.equal(p.grade(),false);

    assert.equal(
      p.setField('a9','초록'),
      false
    );
  });
}

test('Repair starts with two incorrect wires and isolated state',()=>{

  const a=createPractice('cable-repair');
  const b=createPractice('cable-repair');

  const state=a.getState();

  assert.equal(
    Object.keys(state).length,
    16
  );

  assert.equal(
    a.question.fields.filter(
      f=>state[f.key]!==f.value
    ).length,
    2
  );

  a.setField('b3',B[2]);
  a.setField('b6',B[5]);

  assert.ok(a.grade());
  assert.equal(b.grade(),false);
});

test('Balanced mock exam quotas and uniqueness',()=>{

  for(let i=0;i<100;i++){

    const ids=createTypedMockExam('balanced');

    assert.equal(ids.length,10);
    assert.equal(new Set(ids).size,10);

    const count={};

    for(const id of ids){

      const group=getAcademyExamGroup(id);

      count[group]=(count[group]||0)+1;
    }

    assert.deepEqual(count,{
      cli:3,
      windows:2,
      tcpip:2,
      short:2,
      cable:1
    });
  }
});

test('Typed exam boundaries and mixed exam',()=>{

  for(const [type,count] of [
    ['cli',10],
    ['windows',6],
    ['tcpip',10],
    ['short',10],
    ['cable',4]
  ]){

    const ids=createTypedMockExam(type);

    assert.equal(ids.length,count);

    assert.equal(
      new Set(ids).size,
      count
    );

    assert.ok(
      ids.every(id=>getAcademyExamGroup(id)===type)
    );
  }

  assert.equal(
    new Set(createTypedMockExam('mixed')).size,
    10
  );

  assert.deepEqual(
    createTypedMockExam('unknown'),
    []
  );
});

test('Study plan matches all original quests',()=>{

  const pairs={
    sales_network:'link',
    server_network:'address',
    branch_network:'static',
    internet_network:'default',
    routing_error:'static',
    device_inventory:'hostname'
  };

  for(const [id,expected] of Object.entries(pairs)){

    const quest=Object.freeze({
      id,
      title:'업무',
      stage:0
    });

    const plan=getMissionStudyPlan(quest);

    assert.equal(plan.matched,true);

    assert.ok(plan.ids.includes(expected));

    assert.ok(
      plan.ids.every(id=>createQuestion(id))
    );

    assert.equal(quest.stage,0);
  }
});

test('Dynamic mission types and safe fallback',()=>{

  assert.equal(getMissionStudyPlan(null),null);

  assert.equal(getMissionStudyPlan(undefined),null);

  assert.ok(
    getMissionStudyPlan({
      type:'routing'
    }).ids.includes('dual-static')
  );

  assert.equal(
    getMissionStudyPlan({
      id:'dynamic-example'
    }).matched,
    false
  );

  assert.ok(
    getMissionStudyPlan({
      id:'dynamic-example'
    }).ids.includes('link')
  );
});

test('Learning save compatibility and cable wrong notebook',()=>{

  const mem=new Map([
    [
      'kanet-academy-v1',
      JSON.stringify({
        'win-ip':{
          attempts:2,
          correct:1,
          lastCorrect:true
        }
      })
    ]
  ]);

  const storage={
    getItem:k=>mem.get(k),
    setItem:(k,v)=>mem.set(k,v)
  };

  let store=createAcademyStore(storage);

  store.record('cable-repair',false);

  store=createAcademyStore(storage);

  assert.equal(store.get('win-ip').correct,1);

  assert.equal(store.summary().total,52);

  assert.ok(
    store.wrong().includes('cable-repair')
  );

  store.record('cable-repair',true);

  assert.ok(
    !store.wrong().includes('cable-repair')
  );
});