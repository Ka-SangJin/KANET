import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SWITCHING_LABS,
  makeSwitchingLab,
  executeSwitching,
  switchingPing,
  evaluateSwitchingLab
} from '../src/switching-system.mjs';

import {
  createCertificationStore
} from '../src/certification-system.mjs';

import {
  captureSnapshot,
  restoreSnapshot
} from '../src/cloud-schema.mjs';

function commands(lab,id,list){
  for(const cmd of list){
    const result=executeSwitching(lab,id,cmd);

    assert.ok(
      !result.startsWith('%'),
      id+' '+cmd+': '+result
    );
  }
}

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

const solutions={
  'vlan-create':[
    'S2',['en','conf t','vlan 10','name STAFF','end','wr']
  ],

  access:[
    'S1',[
      'en','conf t','int fa0/1',
      'switchport mode access',
      'switchport access vlan 10',
      'end','wr'
    ]
  ],

  trunk:[
    'S2',[
      'en','conf t','int gi0/1',
      'switchport mode trunk',
      'switchport trunk allowed vlan 10,20',
      'end','wr'
    ]
  ],

  isolation:[
    'S1',[
      'en','conf t','int fa0/2',
      'switchport mode access',
      'switchport access vlan 20',
      'end','wr'
    ]
  ],

  'inter-vlan':[
    'R1',[
      'en','conf t',
      'int g0/0','no shut','exit',
      'int g0/0.10',
      'encapsulation dot1q 10',
      'ip address 10.10.10.1 255.255.255.0',
      'exit',
      'int g0/0.20',
      'encapsulation dot1q 20',
      'ip address 10.20.20.1 255.255.255.0',
      'end','wr'
    ]
  ],

  dhcp:[
    'R1',[
      'en','conf t',
      'ip dhcp pool SERVER',
      'network 10.20.20.0 255.255.255.0',
      'default-router 10.20.20.1',
      'end','wr'
    ]
  ]
};

function solve(lab){
  const [id,cmds]=solutions[lab.id];

  commands(lab,id,cmds);

  if(lab.id==='dhcp'){
    assert.match(
      executeSwitching(lab,'PC-D','ipconfig /renew'),
      /DHCP assigned/
    );
  }

  return evaluateSwitchingLab(lab);
}

test('Six switching labs registered',()=>{
  assert.equal(SWITCHING_LABS.length,6);
});

for(const lab of SWITCHING_LABS){

  test(lab.id+' initially incomplete',()=>{
    assert.equal(
      evaluateSwitchingLab(makeSwitchingLab(lab.id)).success,
      false
    );
  });

  test(lab.id+' solved using actual CLI commands',()=>{
    const state=makeSwitchingLab(lab.id);

    assert.equal(solve(state).success,true);
  });
}

test('Missing VLAN blocks communication',()=>{
  const lab=makeSwitchingLab('vlan-create');

  assert.equal(switchingPing(lab,'PC-A','PC-C'),false);

  solve(lab);

  assert.equal(switchingPing(lab,'PC-A','PC-C'),true);
});

test('Trunk allow list enforced',()=>{
  const lab=makeSwitchingLab('trunk');

  assert.equal(switchingPing(lab,'PC-A','PC-C'),false);
  assert.equal(switchingPing(lab,'PC-B','PC-D'),true);

  solve(lab);

  assert.equal(switchingPing(lab,'PC-A','PC-C'),true);
});

test('Different VLANs isolated without routing',()=>{
  const lab=makeSwitchingLab('isolation');

  solve(lab);

  assert.equal(switchingPing(lab,'PC-A','PC-B'),false);
});

test('Router-on-a-stick enables inter-VLAN traffic',()=>{
  const lab=makeSwitchingLab('inter-vlan');

  assert.equal(switchingPing(lab,'PC-A','PC-B'),false);

  solve(lab);

  assert.equal(switchingPing(lab,'PC-A','PC-B'),true);
  assert.equal(switchingPing(lab,'PC-C','PC-D'),true);
});

test('DHCP fails without pool',()=>{
  const lab=makeSwitchingLab('dhcp');

  assert.equal(
    executeSwitching(lab,'PC-D','ipconfig /renew'),
    'DHCP request failed'
  );
});

test('DHCP assigns a valid address and gateway',()=>{
  const lab=makeSwitchingLab('dhcp');

  solve(lab);

  assert.equal(lab.hosts['PC-D'].ip,'10.20.20.100');
  assert.equal(lab.hosts['PC-D'].gateway,'10.20.20.1');

  assert.equal(switchingPing(lab,'PC-D','PC-A'),true);
});

test('DHCP excluded addresses are respected',()=>{
  const lab=makeSwitchingLab('dhcp');

  commands(lab,'R1',[
    'en','conf t',
    'ip dhcp excluded-address 10.20.20.100 10.20.20.110',
    'end'
  ]);

  executeSwitching(lab,'R1','exit');

  solve(lab);

  assert.equal(lab.hosts['PC-D'].ip,'10.20.20.111');
});

test('Unsaved configuration rejected',()=>{
  const lab=makeSwitchingLab('access');

  commands(lab,'S1',solutions.access[1].slice(0,-1));

  const result=evaluateSwitchingLab(lab);

  assert.equal(result.vlanOK,true);
  assert.equal(result.saved,false);
  assert.equal(result.success,false);
});

test('Switch configuration commands require enable mode',()=>{
  const lab=makeSwitchingLab('access');

  assert.match(
    executeSwitching(lab,'S1','int fa0/1'),
    /Invalid/
  );
});

test('Unsolved lab completion rejected',()=>{
  const store=createCertificationStore(memory());

  assert.equal(
    store.completeSwitchingLab(makeSwitchingLab('access')),
    false
  );
});

test('Completed exercise persists',()=>{
  const storage=memory();
  const lab=makeSwitchingLab('trunk');

  solve(lab);

  assert.equal(
    createCertificationStore(storage)
      .completeSwitchingLab(lab,1000),
    true
  );

  assert.equal(
    createCertificationStore(storage)
      .snapshot().switching.completed.trunk,
    1000
  );
});

test('Existing certifications and switching records coexist',()=>{
  const store=createCertificationStore(memory());

  store.record('ip-01','wrong');

  const lab=makeSwitchingLab('access');

  solve(lab);
  store.completeSwitchingLab(lab);

  assert.equal(store.summary('engineer').attempts,1);

  assert.ok(Object.hasOwn(
    store.snapshot().switching.completed,'access'
  ));
});

test('Switching record included in cloud snapshot',()=>{
  const storage=memory();
  const lab=makeSwitchingLab('dhcp');

  solve(lab);

  createCertificationStore(storage)
    .completeSwitchingLab(lab,1000);

  const target=memory();

  restoreSnapshot(target,captureSnapshot(storage));

  assert.equal(
    createCertificationStore(target)
      .snapshot().switching.completed.dhcp,
    1000
  );
});