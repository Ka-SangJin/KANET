import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ADVANCED_LABS,
  ADVANCED_RECOVERY_LABS,
  COMPLETE_ADVANCED_LABS,
  ADVANCED_STORAGE_KEY,
  makeAdvancedLab,
  executeAdvanced,
  traceAdvanced,
  advancedNeighbors,
  evaluateAdvancedLab,
  createAdvancedProgress
} from '../src/advanced-network-system.mjs';

function run(lab,id,commands){
  for(const cmd of commands){
    const out=executeAdvanced(lab,id,cmd);
    assert.ok(!out.startsWith('%'),id+' '+cmd+' => '+out);
  }
}

function configure(lab,id,commands,save=true){
  run(lab,id,[
    'en','conf t',
    ...commands,
    'end',
    ...(save?['wr']:[])
  ]);
}

const ospf={
  R1:[
    'router ospf 1',
    'network 10.10.10.0 0.0.0.255 area 0',
    'network 10.20.20.0 0.0.0.255 area 0',
    'network 192.0.2.0 0.0.0.3 area 0',
    'passive-interface g0/0',
    'passive-interface g0/1'
  ],
  R2:[
    'router ospf 2',
    'network 192.0.2.0 0.0.0.3 area 0',
    'network 192.0.2.4 0.0.0.3 area 0'
  ],
  R3:[
    'router ospf 3',
    'network 192.0.2.4 0.0.0.3 area 0',
    'network 198.51.100.0 0.0.0.255 area 0',
    'passive-interface g0/1'
  ]
};

function solve(id,save=true){
  const lab=makeAdvancedLab(id);

  if(id==='egress-acl'){
    configure(lab,'R3',[
      'access-list 101 deny tcp 10.20.20.0 0.0.0.255 host 198.51.100.10 eq 443',
      'access-list 101 permit ip any any',
      'int g0/1',
      'ip access-group 101 out'
    ],save);
  }

  if(id==='pat-recovery'){
    configure(lab,'R1',[
      'int g0/0',
      'ip nat inside',
      'exit',
      'int g0/2',
      'ip nat outside'
    ],save);
  }

  if(id==='ospf-area-recovery'){
    configure(lab,'R2',[
      'router ospf 1',
      'no network 192.0.2.0 0.0.0.3 area 1',
      'network 192.0.2.0 0.0.0.3 area 0'
    ],save);
  }

  if(id==='ospf-passive'){
    for(const [r,commands] of Object.entries(ospf)){
      configure(lab,r,commands,save);
    }
  }

  return lab;
}

test('Seven legacy labs plus four new labs',()=>{
  assert.equal(ADVANCED_LABS.length,7);
  assert.equal(ADVANCED_RECOVERY_LABS.length,4);
  assert.equal(COMPLETE_ADVANCED_LABS.length,11);

  assert.equal(
    new Set(COMPLETE_ADVANCED_LABS.map(x=>x.id)).size,
    11
  );
});

for(const task of ADVANCED_RECOVERY_LABS){

  test(task.id+': incomplete rejected',()=>{
    assert.equal(
      evaluateAdvancedLab(makeAdvancedLab(task.id)).success,
      false
    );
  });

  test(task.id+': CLI repair succeeds',()=>{
    const result=evaluateAdvancedLab(solve(task.id));

    assert.equal(
      result.success,
      true,
      JSON.stringify(result.checks)
    );
  });

  test(task.id+': save required',()=>{
    const lab=solve(task.id,false);
    const result=evaluateAdvancedLab(lab);

    assert.equal(result.success,false);

    assert.ok(
      result.checks
        .filter(c=>c.label!=='Configuration saved')
        .every(c=>c.ok)
    );
  });

  test(task.id+': grading does not mutate state',()=>{
    const lab=solve(task.id);
    const before=JSON.stringify(lab);

    evaluateAdvancedLab(lab);

    assert.equal(JSON.stringify(lab),before);
  });

}

test('Outbound ACL exposes exact packet drop location',()=>{
  const lab=solve('egress-acl');

  const result=traceAdvanced(lab,'PC-G',{
    protocol:'tcp',
    port:443
  });

  assert.equal(result.reason,'ACL');

  assert.deepEqual(result.failureAt,{
    device:'R3',
    port:'g0/1',
    direction:'out'
  });

  assert.match(
    executeAdvanced(lab,'PC-G','tcp 198.51.100.10 443'),
    /Drop: R3 g0\/1 out/
  );

  assert.equal(
    traceAdvanced(lab,'PC-G',{
      protocol:'tcp',
      port:80
    }).success,true
  );

  assert.equal(
    traceAdvanced(lab,'PC-A',{
      protocol:'tcp',
      port:443
    }).success,true
  );
});

test('Return ACL exposes inbound drop location',()=>{
  const lab=makeAdvancedLab('standard-acl');

  configure(lab,'R3',[
    'access-list 101 deny ip any host 10.10.10.10',
    'access-list 101 permit ip any any',
    'int g0/1',
    'ip access-group 101 in'
  ]);

  const result=traceAdvanced(lab,'PC-A');

  assert.equal(result.reason,'RETURN_ACL');

  assert.deepEqual(result.failureAt,{
    device:'R3',
    port:'g0/1',
    direction:'in'
  });
});

test('PAT recovery restores three unique sessions',()=>{
  const lab=solve('pat-recovery');

  const results=['PC-A','PC-B','PC-C'].map(h=>
    traceAdvanced(lab,h,{
      protocol:'tcp',
      port:443,
      sourcePort:40000
    })
  );

  assert.ok(
    results.every(r=>
      r.success&&r.translation.publicIP==='192.0.2.1'
    )
  );

  assert.equal(
    new Set(results.map(r=>r.translation.publicPort)).size,
    3
  );
});

test('OSPF area mismatch is repaired using CLI',()=>{
  const initial=makeAdvancedLab('ospf-area-recovery');

  assert.deepEqual(advancedNeighbors(initial,'R1'),[]);

  assert.equal(
    traceAdvanced(initial,'PC-A').reason,
    'NO_ROUTE'
  );

  const lab=solve('ospf-area-recovery');

  assert.deepEqual(
    advancedNeighbors(lab,'R2'),
    ['R1','R3']
  );

  assert.equal(traceAdvanced(lab,'PC-A').success,true);
});

test('Passive LAN is advertised while passive transit blocks adjacency',()=>{
  const lab=solve('ospf-passive');

  assert.equal(traceAdvanced(lab,'PC-G').success,true);

  assert.match(
    executeAdvanced(lab,'R1','show ip ospf interface'),
    /g0\/0 Area 0 PASSIVE/
  );

  run(lab,'R2',[
    'conf t',
    'router ospf 2',
    'passive-interface g0/0',
    'end'
  ]);

  assert.deepEqual(advancedNeighbors(lab,'R1'),[]);

  assert.equal(
    traceAdvanced(lab,'PC-A').reason,
    'NO_ROUTE'
  );

  run(lab,'R2',[
    'conf t',
    'router ospf 2',
    'no passive-interface g0/0',
    'end',
    'wr'
  ]);

  assert.equal(evaluateAdvancedLab(lab).success,true);
});

test('Passive interface requires interface to exist',()=>{
  const lab=makeAdvancedLab('ospf-passive');

  run(lab,'R1',[
    'en',
    'conf t',
    'router ospf 1'
  ]);

  assert.match(
    executeAdvanced(lab,'R1','passive-interface g9/9'),
    /^%/
  );
});

test('Existing and new progress persist under original key',()=>{
  const data=new Map([
    [ADVANCED_STORAGE_KEY,JSON.stringify({pat:true})]
  ]);

  const storage={
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v)
  };

  const store=createAdvancedProgress(storage);

  for(const task of ADVANCED_RECOVERY_LABS){
    assert.equal(
      store.complete(makeAdvancedLab(task.id)),
      false
    );

    assert.equal(store.complete(solve(task.id)),true);
  }

  const progress=createAdvancedProgress(storage).snapshot();

  assert.equal(progress.pat,true);
  assert.equal(Object.keys(progress).length,5);
});

test('Unknown lab cannot receive a completion result',()=>{
  assert.equal(
    evaluateAdvancedLab({id:'unknown'}).success,
    false
  );
});