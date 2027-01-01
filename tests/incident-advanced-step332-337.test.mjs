import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  INCIDENT_TYPES,
  ADVANCED_INCIDENT_TYPES,
  getIncidentAccess,
  getAdvancedIncidentAccess,
  getDepartmentIncidentAccess,
  generateDepartmentIncident,
  generateDepartmentWork,
  getIncidentDiagnostics,
  getIncidentRecoveryReport
} from '../src/mission-generator.mjs';

import {
  execute,
  evaluate
} from '../src/engine.mjs';

import {createMissionStore} from '../src/mission-store.mjs';

const clone=value=>JSON.parse(JSON.stringify(value));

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
        execute(
          lab,id,
          'ip address '+item.ip+' '+item.mask
        );
      }

      if(item.up){
        execute(lab,id,'no shutdown');
      }

      execute(lab,id,'exit');
    }

    for(const item of req.absentRoutes??[]){
      if(item.routerId!==id)continue;

      const routes=[...router.routes].filter(r=>
        r.network===item.network&&
        r.mask===item.mask&&
        (item.via===undefined||r.via===item.via)
      );

      for(const route of routes){
        execute(
          lab,id,
          'no ip route '+route.network+
          ' '+route.mask+' '+route.via
        );
      }
    }

    for(const item of req.routes??[]){
      if(item.routerId!==id)continue;

      execute(
        lab,id,
        'ip route '+item.network+
        ' '+item.mask+' '+item.via
      );
    }

    execute(lab,id,'end');

    if(save){
      execute(lab,id,'write memory');
    }
  }

  return evaluate(lab);
}

test('Legacy seven incidents remain available',()=>{
  assert.equal(INCIDENT_TYPES.length,7);
  assert.equal(getIncidentAccess(400).length,4);
  assert.equal(getIncidentAccess(800).length,6);
  assert.equal(getIncidentAccess(1900).length,7);
});

test('Four unique advanced incidents',()=>{
  assert.equal(ADVANCED_INCIDENT_TYPES.length,4);

  const ids=[
    ...INCIDENT_TYPES,
    ...ADVANCED_INCIDENT_TYPES
  ].map(t=>t.id);

  assert.equal(ids.length,11);
  assert.equal(new Set(ids).size,11);
});

test('Advanced rank access',()=>{
  assert.equal(getAdvancedIncidentAccess(0).length,0);
  assert.equal(getAdvancedIncidentAccess(400).length,1);
  assert.equal(getAdvancedIncidentAccess(800).length,3);
  assert.equal(getAdvancedIncidentAccess(1900).length,4);

  assert.equal(getDepartmentIncidentAccess(400).length,5);
  assert.equal(getDepartmentIncidentAccess(800).length,9);
  assert.equal(getDepartmentIncidentAccess(1900).length,11);
});

test('Intern fallback preserved',()=>{
  const lab=generateDepartmentWork(0);

  assert.ok(
    ['link','address'].includes(lab.templateId)
  );

  assert.equal(lab.incident,undefined);
});

test('Locked and unknown incidents rejected',()=>{
  assert.throws(()=>
    generateDepartmentWork(0,'lan-gateway-mismatch')
  );

  assert.throws(()=>
    generateDepartmentWork(400,'core-link-split')
  );

  assert.throws(()=>
    generateDepartmentWork(8000,'unknown')
  );
});

test('Legacy generator does not change its catalog',()=>{
  for(let i=0;i<20;i++){
    const lab=generateDepartmentIncident(8000);

    assert.ok(
      INCIDENT_TYPES.some(t=>t.id===lab.incident.id)
    );
  }
});

for(const type of ADVANCED_INCIDENT_TYPES){

  test(type.id+': twenty randomized CLI recovery scenarios',()=>{
    for(let i=0;i<20;i++){
      const lab=generateDepartmentWork(8000,type.id);

      assert.equal(lab.incident.id,type.id);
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

  test(type.id+': recovery without save rejected',()=>{
    const lab=generateDepartmentWork(8000,type.id);

    const result=solve(lab,false);

    assert.equal(result.connected,true);
    assert.equal(result.configOK,true);
    assert.equal(result.saved,false);
    assert.equal(result.success,false);
  });

  test(type.id+': diagnostic workflow',()=>{
    const lab=generateDepartmentWork(8000,type.id);

    const initial=getIncidentDiagnostics(lab);

    assert.equal(initial.phase,'diagnose');

    assert.equal(
      initial.linkDetails.length,
      lab.links.length
    );

    for(const device of initial.devices){
      assert.equal(device.ports.length,device.interfaces);
    }

    solve(lab,false);

    assert.equal(
      getIncidentDiagnostics(lab).phase,
      'save'
    );

    for(const router of lab.routers){
      execute(lab,router.id,'write memory');
    }

    const restored=getIncidentDiagnostics(lab);

    assert.equal(restored.phase,'verified');
    assert.equal(restored.success,true);
    assert.equal(restored.forward.ok,true);
    assert.equal(restored.reverse.ok,true);
  });

  test(type.id+': recovery report preserves original evidence',()=>{
    const lab=generateDepartmentWork(8000,type.id);
    const original=clone(lab);

    solve(lab);

    const report=getIncidentRecoveryReport(original,lab);

    assert.equal(report.before.connected,false);
    assert.equal(report.after.connected,true);
    assert.equal(report.after.configOK,true);
    assert.equal(report.after.saved,true);
    assert.equal(report.verified,true);

    assert.ok(
      report.changedInterfaces+
      report.addedRoutes+
      report.removedRoutes>0
    );

    assert.equal(evaluate(original).success,false);
  });

  test(type.id+': preserved in mission store',()=>{
    const storage=memory();
    const store=createMissionStore(storage);

    const record=store.create(8000,true,type.id);

    assert.equal(record.original.incident.id,type.id);
    assert.equal(record.status,'available');

    assert.equal(store.accept(record.id),true);

    const lab=store.getLab(record.id);

    solve(lab);

    assert.equal(store.saveLab(record.id,lab),true);
    assert.equal(store.isSolved(record.id),true);

    const restored=createMissionStore(storage);

    assert.equal(restored.isSolved(record.id),true);
    assert.equal(restored.complete(record.id),true);
    assert.equal(restored.complete(record.id),false);

    const final=restored.get(record.id);

    assert.equal(final.status,'completed');

    const report=getIncidentRecoveryReport(
      final.original,final.working
    );

    assert.equal(report.before.connected,false);
    assert.equal(report.after.connected,true);
    assert.equal(report.verified,true);
  });

}

test('Return shadow route is directional',()=>{
  const lab=generateDepartmentWork(8000,'return-shadow');

  const state=getIncidentDiagnostics(lab);

  assert.equal(state.forward.ok,true);
  assert.equal(state.reverse.ok,false);
  assert.equal(state.connected,false);
});

test('Middle router starts with missing routes',()=>{
  const lab=generateDepartmentWork(8000,'middle-route-loss');

  assert.equal(lab.routers.length,3);

  const middle=lab.routers.find(r=>r.id==='R2');

  assert.equal(middle.routes.length,0);

  assert.ok(
    lab.routers.every(r=>r.ports.every(p=>p.up))
  );

  assert.equal(solve(lab).success,true);
});

test('Core incident requires four routers',()=>{
  const lab=generateDepartmentWork(8000,'core-link-split');

  assert.equal(lab.routers.length,4);

  assert.equal(lab.requirements.interfaces.length,2);

  assert.equal(solve(lab).success,true);
});

test('Different incidents cannot be combined into recovery report',()=>{
  const a=generateDepartmentWork(8000,'return-shadow');
  const b=generateDepartmentWork(8000,'return-shadow');

  assert.equal(getIncidentRecoveryReport(a,b),null);
  assert.equal(getIncidentRecoveryReport(null,b),null);
});

test('Incomplete recovery cannot verify report',()=>{
  const lab=generateDepartmentWork(8000,'middle-route-loss');
  const original=clone(lab);

  solve(lab,false);

  const report=getIncidentRecoveryReport(original,lab);

  assert.equal(report.after.connected,true);
  assert.equal(report.after.saved,false);
  assert.equal(report.verified,false);
});

test('Existing reset preserves original incident',()=>{
  const store=createMissionStore(memory());

  const record=store.create(8000,true,'core-link-split');

  store.accept(record.id);

  const lab=store.getLab(record.id);

  solve(lab);

  store.saveLab(record.id,lab);

  assert.equal(store.isSolved(record.id),true);

  assert.equal(store.resetLab(record.id),true);
  assert.equal(store.isSolved(record.id),false);

  assert.deepEqual(
    store.getLab(record.id),
    record.original
  );
});

test('Existing non-department mission generation preserved',()=>{
  const store=createMissionStore(memory());
  const record=store.create(8000,false);

  assert.equal(record.original.incident,undefined);
});

test('Diagnostic UI integration references preserved',()=>{
  const source=readFileSync('src/ui.mjs','utf8');

  assert.ok(source.includes('function renderIncidentDiagnostics()'));
  assert.ok(source.includes('getIncidentDiagnostics(lab)'));
  assert.ok(source.includes('getIncidentRecoveryReport('));
});