import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  INCIDENT_TYPES,
  getIncidentAccess,
  generateDepartmentIncident,
  generateMission,
  getIncidentDiagnostics
} from '../src/mission-generator.mjs';

import {
  evaluate,
  execute,
  makeLab,
  MISSIONS
} from '../src/engine.mjs';

import {createMissionStore} from '../src/mission-store.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

function solve(lab,save=true){
  const req=lab.requirements;

  for(const router of lab.routers){
    const id=router.id;

    execute(lab,id,'enable');
    execute(lab,id,'configure terminal');

    for(const item of req.interfaces??[]){
      if(item.routerId!==id)continue;

      execute(lab,id,'interface '+item.port);

      if(item.ip&&item.mask){
        execute(lab,id,
          'ip address '+item.ip+' '+item.mask
        );
      }

      if(item.up)execute(lab,id,'no shutdown');

      execute(lab,id,'exit');
    }

    for(const item of req.absentRoutes??[]){
      if(item.routerId!==id)continue;

      const routes=[...router.routes].filter(r=>
        r.network===item.network&&
        r.mask===item.mask&&
        (item.via===undefined||r.via===item.via)
      );

      for(const r of routes){
        execute(lab,id,
          'no ip route '+r.network+' '+r.mask+' '+r.via
        );
      }
    }

    for(const item of req.routes??[]){
      if(item.routerId!==id)continue;

      execute(lab,id,
        'ip route '+item.network+' '+item.mask+' '+item.via
      );
    }

    execute(lab,id,'end');

    if(save)execute(lab,id,'write memory');
  }

  return evaluate(lab);
}

test('Seven distinct advanced incidents',()=>{
  assert.equal(INCIDENT_TYPES.length,7);
  assert.equal(
    new Set(INCIDENT_TYPES.map(t=>t.id)).size,
    7
  );
});

test('Intern career access preserved',()=>{
  assert.equal(getIncidentAccess(0).length,0);

  assert.ok(
    ['link','address'].includes(
      generateDepartmentIncident(0).templateId
    )
  );
});

test('Junior unlocks four incidents',()=>{
  assert.equal(getIncidentAccess(400).length,4);
});

test('Network engineer unlocks six incidents',()=>{
  assert.equal(getIncidentAccess(800).length,6);
});

test('Senior unlocks all seven incidents',()=>{
  assert.equal(getIncidentAccess(1900).length,7);
});

test('Locked incident rejected',()=>{
  assert.throws(()=>generateDepartmentIncident(0,'core-address'));
});

test('Unknown incident rejected',()=>{
  assert.throws(()=>generateDepartmentIncident(8000,'invalid'));
});

for(const type of INCIDENT_TYPES){

  test(type.id+': twenty generated faults repaired via CLI',()=>{
    for(let i=0;i<20;i++){
      const lab=generateDepartmentIncident(8000,type.id);

      assert.equal(lab.incident.id,type.id);
      assert.equal(lab.dynamic,true);
      assert.equal(lab.difficulty,type.difficulty);
      assert.equal(lab.xp,type.xp);

      assert.equal(evaluate(lab).connected,false);
      assert.equal(evaluate(lab).success,false);

      const result=solve(lab);

      assert.equal(result.connected,true,type.id);
      assert.equal(result.configOK,true,type.id);
      assert.equal(result.saved,true,type.id);
      assert.equal(result.success,true,type.id);
    }
  });

  test(type.id+': unsaved repairs rejected',()=>{
    const lab=generateDepartmentIncident(8000,type.id);

    const result=solve(lab,false);

    assert.equal(result.connected,true);
    assert.equal(result.saved,false);
    assert.equal(result.success,false);
  });

  test(type.id+': diagnostics update after repair',()=>{
    const lab=generateDepartmentIncident(8000,type.id);

    const before=getIncidentDiagnostics(lab);

    assert.equal(before.connected,false);
    assert.equal(before.success,false);

    solve(lab);

    const after=getIncidentDiagnostics(lab);

    assert.equal(after.forward.ok,true);
    assert.equal(after.reverse.ok,true);
    assert.equal(after.success,true);
  });
}

test('Return path fault is directional',()=>{
  const lab=generateDepartmentIncident(8000,'reverse-path');

  const status=getIncidentDiagnostics(lab);

  assert.equal(status.forward.ok,true);
  assert.equal(status.reverse.ok,false);
  assert.equal(status.connected,false);
});

test('Shadow route must be removed',()=>{
  const lab=generateDepartmentIncident(8000,'shadow-route');

  const r=lab.routers[0];

  const target=lab.requirements.absentRoutes[0];

  for(const route of r.routes){
    if(route.network===target.network&&route.mask===target.mask){
      route.via=r.routes.find(t=>t.mask==='255.255.255.0').via;
    }
  }

  for(const router of lab.routers){
    execute(lab,router.id,'enable');
    execute(lab,router.id,'write memory');
  }

  assert.equal(evaluate(lab).connected,true);
  assert.equal(evaluate(lab).configOK,false);
  assert.equal(evaluate(lab).success,false);
});

test('Department incident persists in mission store',()=>{
  const storage=memory();

  const store=createMissionStore(storage);
  const record=store.create(8000,true);

  assert.ok(record.original.incident);

  const restored=createMissionStore(storage).get(record.id);

  assert.deepEqual(
    restored.original.incident,
    record.original.incident
  );

  assert.equal(restored.status,'available');
});

test('Original mission generator remains available',()=>{
  const lab=generateMission(8000);

  assert.ok([
    'link','address','routing',
    'complex','multi-3','multi-4'
  ].includes(lab.templateId));

  assert.equal(lab.incident,undefined);
});

test('Original fixed missions remain registered',()=>{
  assert.equal(MISSIONS.length,6);

  assert.ok(makeLab('link'));
  assert.ok(makeLab('address'));
  assert.ok(makeLab('routing'));
  assert.ok(makeLab('default-route'));
  assert.ok(makeLab('wrong-route'));
  assert.ok(makeLab('inventory'));
});

test('Live diagnosis panel connected to existing render',()=>{
  const source=readFileSync('src/ui.mjs','utf8');

  assert.ok(source.includes('function renderIncidentDiagnostics()'));
  assert.ok(source.includes('renderIncidentDiagnostics();'));
  assert.ok(source.includes('getIncidentDiagnostics(lab)'));
});

test('Previous education dashboard preserved',()=>{
  const source=readFileSync(
    'src/certification-ui.mjs','utf8'
  );

  assert.ok(source.includes('function dashboard(cert)'));
});