import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COURSES,
  QUESTION_IDS,
  createQuestion,
  createPractice,
  createAcademyStore,
  createMockExam,
  getAcademyLesson
} from '../src/academy-system.mjs';

const legacy=[
  'enable','config','link','shutdown',
  'address','static','default','hostname',
  'description','subnet','broadcast','hosts',
  'dual-interface','dual-address',
  'address-description','hostname-description',
  'static-default','dual-static',
  'secure-unused-port','office-deployment',
  'branch-deployment','subnet-mask',
  'subnet-first-host','subnet-last-host'
];

const extra=QUESTION_IDS.slice(24);

test('Legacy IDs and new course sizes',()=>{

  assert.deepEqual(
    QUESTION_IDS.slice(0,24),
    legacy
  );

  assert.equal(QUESTION_IDS.length,52);
  assert.equal(new Set(QUESTION_IDS).size,52);
  assert.equal(COURSES.length,10);

  for(const [category,count] of [
    ['windows',6],
    ['tcpip',8],
    ['short',10]
  ]){
    assert.equal(
      extra.filter(id=>
        createQuestion(id).category===category
      ).length,
      count
    );
  }

  assert.equal(createQuestion('constructor'),null);
});

for(const id of extra){

  test('New question: '+id,()=>{

    for(const variant of [10,20,77,200]){

      const p=createPractice(id,variant);

      assert.equal(p.grade(),false);

      assert.ok(
        p.question.source.includes('자체 제작')
      );

      assert.ok(
        getAcademyLesson(p.question).length
      );

      p.run(p.question.answer);

      assert.equal(
        p.grade(),true,id+'/'+variant
      );

      if(p.question.fields){

        for(const f of p.question.fields){

          p.setField(f.key,'incorrect');

          assert.equal(
            p.grade(),false,f.key
          );

          p.setField(f.key,f.value);

          assert.equal(
            p.grade(),true,f.key
          );
        }

      }else{

        p.run('incorrect');

        assert.equal(p.grade(),false);
      }
    }
  });
}

test('Virtual settings isolated and incomplete rejected',()=>{

  const a=createPractice('win-ip',20);
  const b=createPractice('win-ip',20);

  assert.equal(
    a.setField('unknown','value'),
    false
  );

  a.setField(
    'address',
    a.question.fields[0].value
  );

  assert.equal(a.grade(),false);
  assert.equal(b.grade(),false);
  assert.deepEqual(b.getState(),{});

  a.run('address=1.2.3.4; unknown=x');

  assert.equal(
    a.getState().address,
    a.question.fields[0].value
  );

  a.run(a.question.answer);

  assert.equal(a.grade(),true);
  assert.equal(b.grade(),false);
});

test('DHCP activation and MAC formatting',()=>{

  const p=createPractice('win-dhcp-scope',77);

  p.run(p.question.answer);

  p.setField('active','no');

  assert.equal(p.grade(),false);

  const a=createPractice(
    'win-dhcp-reservation',77
  );

  a.run(a.question.answer);

  a.setField('mac','02:00:00:00:00:25');

  assert.ok(a.grade());

  a.setField('mac','invalid');

  assert.equal(a.grade(),false);
});

test('Subnet answers independently verified',()=>{

  assert.equal(
    createQuestion('tcp-network20',77).answer,
    '172.16.64.0'
  );

  assert.equal(
    createQuestion('tcp-broadcast20',77).answer,
    '172.16.79.255'
  );

  assert.equal(
    createQuestion('tcp-min-prefix',10).answer,
    '/25'
  );

  assert.equal(
    createQuestion('tcp-same-net',20).answer,
    'yes'
  );

  assert.equal(
    createQuestion('tcp-same-net',21).answer,
    'no'
  );
});

test('Answer variants and incorrect answers',()=>{

  const p=createPractice('short-dns');

  p.run('  Domain Name System ');

  assert.equal(p.grade(),true);

  p.run('not DNS');

  assert.equal(p.grade(),false);
});

test('Variant 20 duplicate IP fixed',()=>{

  const q=createQuestion('dual-address',20);

  assert.ok(
    q.commands.includes(
      'ip address 192.168.201.1 255.255.255.0'
    )
  );

  assert.ok(
    q.commands.includes(
      'ip address 192.168.20.1 255.255.255.0'
    )
  );

  assert.ok(
    createQuestion('address',77).commands.includes(
      'ip address 192.168.77.1 255.255.255.0'
    )
  );
});

test('Legacy records, new records, wrong notebook and exam pool',()=>{

  const mem=new Map([
    [
      'kanet-academy-v1',
      JSON.stringify({
        link:{
          attempts:3,
          correct:2,
          lastCorrect:true
        },
        'dual-static':{
          attempts:1,
          correct:0,
          lastCorrect:false
        }
      })
    ]
  ]);

  const storage={
    getItem:k=>mem.get(k),
    setItem:(k,v)=>mem.set(k,v)
  };

  let store=createAcademyStore(storage);

  assert.equal(store.get('link').correct,2);

  store.record('win-ip',true);
  store.record('short-arp',false);

  store=createAcademyStore(storage);

  assert.equal(store.summary().total,52);
  assert.equal(store.get('win-ip').correct,1);

  assert.deepEqual(
    store.wrong(),
    ['dual-static','short-arp']
  );

  assert.equal(
    new Set(createMockExam(52)).size,52
  );

  assert.equal(
    new Set(createMockExam(10)).size,10
  );
});