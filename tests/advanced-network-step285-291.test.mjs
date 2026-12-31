import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ADVANCED_LABS,
  ADVANCED_STORAGE_KEY,
  makeAdvancedLab,
  executeAdvanced,
  traceAdvanced,
  advancedNeighbors,
  evaluateAdvancedLab,
  evaluateAdvancedACL,
  parseAdvancedACL,
  createAdvancedProgress
} from '../src/advanced-network-system.mjs';

function run(lab,id,list){
  for(const cmd of list){
    const result=executeAdvanced(lab,id,cmd);

    assert.ok(
      !result.startsWith('%'),
      id+' '+cmd+' => '+result
    );
  }
}

function config(lab,id,list){
  run(lab,id,['en','conf t',...list,'end','wr']);
}

const standard=[
  'access-list 10 deny host 10.10.10.10',
  'access-list 10 permit any',
  'int g0/0',
  'ip access-group 10 in'
];

const extended=[
  'access-list 101 deny tcp host 10.10.10.10 host 198.51.100.10 eq 80',
  'access-list 101 permit ip any any',
  'int g0/0',
  'ip access-group 101 in'
];

const roles=[
  'int g0/0','ip nat inside','exit',
  'int g0/2','ip nat outside','exit'
];

const acl=[
  'access-list 1 permit 10.10.10.0 0.0.0.255'
];

const staticNAT=[
  ...roles,
  'ip nat inside source static 10.10.10.10 203.0.113.10'
];

const dynamicNAT=[
  ...roles,...acl,
  'ip nat pool PUBLIC 203.0.113.10 203.0.113.11 netmask 255.255.255.0',
  'ip nat inside source list 1 pool PUBLIC'
];

const pat=[
  ...roles,...acl,
  'ip nat pool PUBLIC 203.0.113.10 203.0.113.10 netmask 255.255.255.0',
  'ip nat inside source list 1 pool PUBLIC overload'
];

const ospf={
  R1:[
    'router ospf 1',
    'network 10.10.10.0 0.0.0.255 area 0',
    'network 10.20.20.0 0.0.0.255 area 0',
    'network 192.0.2.0 0.0.0.3 area 0',
    'exit'
  ],
  R2:[
    'router ospf 20',
    'network 192.0.2.0 0.0.0.3 area 0',
    'network 192.0.2.4 0.0.0.3 area 0',
    'exit'
  ],
  R3:[
    'router ospf 3',
    'network 192.0.2.4 0.0.0.3 area 0',
    'network 198.51.100.0 0.0.0.255 area 0',
    'exit'
  ]
};

function solve(id){
  const lab=makeAdvancedLab(id);

  if(id==='standard-acl')config(lab,'R1',standard);
  if(id==='extended-acl')config(lab,'R1',extended);
  if(id==='static-nat')config(lab,'R1',staticNAT);
  if(id==='dynamic-nat')config(lab,'R1',dynamicNAT);
  if(id==='pat')config(lab,'R1',pat);

  if(id==='ospf'){
    for(const router of Object.keys(ospf)){
      config(lab,router,ospf[router]);
    }
  }

  if(id==='integrated'){
    config(lab,'R1',[
      ...ospf.R1,...pat,...extended
    ]);
    config(lab,'R2',ospf.R2);
    config(lab,'R3',ospf.R3);
  }

  return lab;
}

test('Seven independent advanced labs',()=>{
  assert.equal(ADVANCED_LABS.length,7);
  assert.equal(new Set(ADVANCED_LABS.map(x=>x.id)).size,7);
});

test('Unknown lab rejected',()=>{
  assert.throws(()=>makeAdvancedLab('unknown'));
});

for(const task of ADVANCED_LABS){
  test(task.id+': incomplete lab rejected',()=>{
    assert.equal(
      evaluateAdvancedLab(makeAdvancedLab(task.id)).success,
      false
    );
  });

  test(task.id+': complete solution accepted',()=>{
    const result=evaluateAdvancedLab(solve(task.id));

    assert.equal(
      result.success,
      true,
      JSON.stringify(result.checks)
    );
  });
}

test('ACL first-match evaluation',()=>{
  const p={
    src:'10.10.10.10',
    dst:'198.51.100.10',
    protocol:'tcp',
    dport:80
  };

  const deny=parseAdvancedACL(
    'access-list 101 deny tcp any any eq 80'
  ).rule;

  const permit=parseAdvancedACL(
    'access-list 101 permit ip any any'
  ).rule;

  assert.equal(evaluateAdvancedACL([deny,permit],p),false);
  assert.equal(evaluateAdvancedACL([permit,deny],p),true);
});

test('ACL implicit deny',()=>{
  assert.equal(evaluateAdvancedACL([],{
    src:'10.10.10.10',
    protocol:'icmp'
  }),false);
});

test('Invalid ACL syntax rejected',()=>{
  for(const cmd of [
    'access-list 10 permit 999.1.1.1 0.0.0.0',
    'access-list 101 permit tcp any any eq 99999',
    'access-list 101 permit icmp any any eq 80',
    'access-list 10 allow any',
    'access-list 101 permit ip any any eq 80'
  ]){
    assert.equal(parseAdvancedACL(cmd),null);
  }
});

test('Standard ACL blocks selected source',()=>{
  const lab=solve('standard-acl');

  assert.equal(traceAdvanced(lab,'PC-A').reason,'ACL');
  assert.equal(traceAdvanced(lab,'PC-B').success,true);
  assert.equal(traceAdvanced(lab,'PC-G').success,true);
});

test('Extended ACL allows HTTPS without allowing HTTP',()=>{
  const lab=solve('extended-acl');

  assert.equal(traceAdvanced(lab,'PC-A',{
    protocol:'tcp',port:80
  }).reason,'ACL');

  assert.equal(traceAdvanced(lab,'PC-A',{
    protocol:'tcp',port:443
  }).success,true);
});

test('Static address translated in both directions',()=>{
  const result=traceAdvanced(solve('static-nat'),'PC-A');

  assert.equal(result.success,true);
  assert.equal(result.translation.publicIP,'203.0.113.10');

  assert.deepEqual(result.returnPath,['R3','R2','R1']);
});

test('Unreachable public IP rejected',()=>{
  const lab=makeAdvancedLab('static-nat');

  config(lab,'R1',[
    ...roles,
    'ip nat inside source static 10.10.10.10 8.8.8.8'
  ]);

  assert.equal(
    traceAdvanced(lab,'PC-A').reason,
    'NO_PUBLIC_RETURN_ROUTE'
  );
});

test('Dynamic NAT pool exhaustion and release',()=>{
  const lab=solve('dynamic-nat');

  assert.equal(traceAdvanced(lab,'PC-A').success,true);
  assert.equal(traceAdvanced(lab,'PC-B').success,true);

  assert.equal(
    traceAdvanced(lab,'PC-C').reason,
    'NAT_POOL_EXHAUSTED'
  );

  run(lab,'R1',['clear ip nat translation *']);

  assert.equal(lab.sessions.length,0);
  assert.equal(traceAdvanced(lab,'PC-C').success,true);
});

test('Dynamic NAT reuses address for the same client',()=>{
  const lab=solve('dynamic-nat');

  const a=traceAdvanced(lab,'PC-A',{
    protocol:'tcp',port:80
  });

  const b=traceAdvanced(lab,'PC-A',{
    protocol:'tcp',port:443
  });

  assert.equal(a.translation.publicIP,b.translation.publicIP);
});

test('PAT prevents port collisions',()=>{
  const lab=solve('pat');

  const results=['PC-A','PC-B','PC-C'].map(source=>
    traceAdvanced(lab,source,{
      protocol:'tcp',
      port:443,
      sourcePort:40000
    })
  );

  assert.ok(results.every(r=>r.success));

  assert.equal(
    new Set(results.map(r=>r.translation.publicIP)).size,1
  );

  assert.equal(
    new Set(results.map(r=>r.translation.publicPort)).size,3
  );
});

test('Interface overload supported',()=>{
  const lab=makeAdvancedLab('pat');

  config(lab,'R1',[
    ...roles,...acl,
    'ip nat inside source list 1 interface g0/2 overload'
  ]);

  assert.equal(evaluateAdvancedLab(lab).success,true);
});

test('Wrong NAT direction rejected',()=>{
  const lab=solve('static-nat');

  run(lab,'R1',[
    'conf t','int g0/0','ip nat outside','end','wr'
  ]);

  assert.equal(evaluateAdvancedLab(lab).success,false);
});

test('Invalid NAT pool rejected',()=>{
  const lab=makeAdvancedLab('dynamic-nat');

  run(lab,'R1',['en','conf t']);

  assert.match(executeAdvanced(lab,'R1',
    'ip nat pool BAD 203.0.113.20 203.0.113.10 netmask 255.255.255.0'
  ),/^%/);
});

test('OSPF local process IDs need not match',()=>{
  const lab=solve('ospf');

  assert.deepEqual(advancedNeighbors(lab,'R2'),['R1','R3']);
  assert.equal(traceAdvanced(lab,'PC-A').success,true);
});

test('OSPF area mismatch breaks adjacency',()=>{
  const lab=solve('ospf');

  run(lab,'R2',[
    'conf t','router ospf 20',
    'no network 192.0.2.0 0.0.0.3 area 0',
    'network 192.0.2.0 0.0.0.3 area 1',
    'end','wr'
  ]);

  assert.deepEqual(advancedNeighbors(lab,'R1'),[]);
  assert.equal(traceAdvanced(lab,'PC-A').reason,'NO_ROUTE');
});

test('Shutdown breaks OSPF path',()=>{
  const lab=solve('ospf');

  run(lab,'R2',[
    'conf t','int g0/1','shutdown','end','wr'
  ]);

  assert.equal(traceAdvanced(lab,'PC-A').reason,'NO_ROUTE');
});

test('OSPF learned route shown',()=>{
  const lab=solve('ospf');

  assert.match(
    executeAdvanced(lab,'R1','show ip route'),
    /O 198\.51\.100\.0/
  );
});

test('Configuration changes require saving again',()=>{
  const lab=solve('standard-acl');

  run(lab,'R1',[
    'conf t','access-list 20 permit any','end'
  ]);

  assert.equal(evaluateAdvancedLab(lab).success,false);

  run(lab,'R1',['wr']);

  assert.equal(evaluateAdvancedLab(lab).success,true);
});

test('Grading never mutates lab state',()=>{
  const lab=solve('integrated');
  const before=JSON.stringify(lab);

  evaluateAdvancedLab(lab);

  assert.equal(JSON.stringify(lab),before);
});

test('Independent lab instances',()=>{
  const a=solve('pat');
  const b=makeAdvancedLab('pat');

  traceAdvanced(a,'PC-A');

  assert.equal(b.sessions.length,0);
  assert.equal(b.routers.R1.rule,null);
});

test('Progress only saved for completed labs',()=>{
  const data=new Map();

  const storage={
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v)
  };

  const store=createAdvancedProgress(storage);

  assert.equal(store.complete(makeAdvancedLab('pat')),false);
  assert.equal(store.complete(solve('pat')),true);
  assert.equal(store.complete(solve('pat')),true);

  assert.deepEqual(
    JSON.parse(data.get(ADVANCED_STORAGE_KEY)),
    {pat:true}
  );

  assert.deepEqual(
    createAdvancedProgress(storage).snapshot(),
    {pat:true}
  );
});

test('Corrupt progress handled safely',()=>{
  const store=createAdvancedProgress({
    getItem:()=>'{invalid',
    setItem:()=>{}
  });

  assert.deepEqual(store.snapshot(),{});
});

test('Storage failure reported',()=>{
  const store=createAdvancedProgress({
    getItem:()=>null,
    setItem:()=>{throw new Error('quota');}
  });

  assert.equal(store.complete(solve('pat')),false);
});

test('PC command executes packet simulation',()=>{
  const lab=solve('pat');

  assert.match(
    executeAdvanced(lab,'PC-A','tcp 198.51.100.10 443'),
    /SUCCESS/
  );

  assert.equal(lab.sessions.length,1);
});

test('Invalid command and mode rejected',()=>{
  const lab=makeAdvancedLab('pat');

  assert.match(
    executeAdvanced(lab,'R1','ip nat inside'),
    /^%/
  );

  assert.match(
    executeAdvanced(lab,'PC-A','tcp 198.51.100.10 99999'),
    /^%/
  );
});
