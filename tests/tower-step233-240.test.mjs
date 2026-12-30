import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TOWER_MAP_IDS,TOWER_SPAWN,TOWER_RETURN,
  TOWER_OUTSIDE_DOOR,TOWER_DOORS,
  checkTowerCollision,getTowerTravelSpawn,
  getTowerStation,canUseTowerTerminal,
  canReportTowerQuest,drawTower
} from '../src/tower.mjs';

import {
  createMapManager,getAllMaps,areMapsConnected
} from '../src/map-manager.mjs';

import {
  getDoors,isValidDoor,isNearDoor
} from '../src/door-system.mjs';

import {checkOutsideCollision} from '../src/outside.mjs';
import {generateClientMission} from '../src/mission-generator.mjs';
import {createMissionStore} from '../src/mission-store.mjs';
import {createMissionDispatcher} from '../src/mission-dispatcher.mjs';
import {execute,evaluate} from '../src/engine.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

const player=(x,y)=>({x,y,width:32,height:48});

test('23 registered maps',()=>{
  assert.equal(getAllMaps().length,23);
});

test('Tower map connections',()=>{
  for(const [a,b] of [
    ['outside','tower-lobby'],
    ['tower-lobby','tower-office'],
    ['tower-office','tower-server']
  ]){
    assert.ok(areMapsConnected(a,b));
    assert.ok(areMapsConnected(b,a));
  }
});

test('Tower doors registered',()=>{
  assert.ok(isValidDoor(TOWER_OUTSIDE_DOOR));

  assert.ok(getDoors('outside').some(
    d=>d.id==='outside-tower'
  ));

  for(const map of TOWER_MAP_IDS){
    for(const door of TOWER_DOORS[map]){
      assert.ok(isValidDoor(door));
    }
  }
});

test('Tower round trip',()=>{
  const map=createMapManager({
    initialMap:'outside',
    availableMaps:['outside',...TOWER_MAP_IDS]
  });

  for(const destination of [
    ...TOWER_MAP_IDS,
    'tower-office','tower-lobby','outside'
  ]){
    assert.ok(map.travel(destination));
  }
});

for(const map of TOWER_MAP_IDS){
  test(map+' safe spawn',()=>{
    assert.equal(checkTowerCollision(
      map,TOWER_SPAWN.x,TOWER_SPAWN.y
    ),false);
  });

  test(map+' save and restore',()=>{
    const options={
      initialMap:map,
      availableMaps:TOWER_MAP_IDS
    };

    const a=createMapManager(options);
    const b=createMapManager(options);

    assert.ok(b.restore(a.serialize()));
    assert.equal(b.getCurrentMapId(),map);
  });

  test(map+' boundaries',()=>{
    assert.equal(checkTowerCollision(map,-5,90),true);
    assert.equal(checkTowerCollision(map,240,350),true);
  });
}

test('Safe outdoor return',()=>{
  const p=getTowerTravelSpawn(
    'outside','tower-lobby',checkOutsideCollision
  );

  assert.ok(p);
  assert.equal(checkOutsideCollision(p.x,p.y),false);
  assert.ok(isNearDoor(p,TOWER_OUTSIDE_DOOR));
});

test('Safe office and lobby return',()=>{
  for(const map of ['tower-office','tower-lobby']){
    assert.equal(checkTowerCollision(
      map,TOWER_RETURN.x,TOWER_RETURN.y
    ),false);
  }
});

test('Reception accessible',()=>{
  assert.equal(
    getTowerStation('tower-lobby',player(132,130))?.id,
    'reception'
  );
});

test('Client accessible',()=>{
  assert.equal(
    getTowerStation('tower-office',player(258,126))?.id,
    'client'
  );
});

test('Terminal accessible',()=>{
  assert.equal(
    getTowerStation('tower-server',player(304,186))?.id,
    'terminal'
  );
});

test('Distant stations rejected',()=>{
  assert.equal(getTowerStation(
    'tower-office',player(350,245)
  ),null);
});

test('Terminal requires active client work',()=>{
  const p=player(304,186);

  assert.equal(canUseTowerTerminal(
    'tower-server',p,null
  ),false);

  assert.equal(canUseTowerTerminal(
    'tower-server',p,{status:'active',stage:0}
  ),false);

  assert.equal(canUseTowerTerminal(
    'tower-server',p,{
      clientId:'sky-tower',status:'active',stage:0
    }
  ),true);
});

test('Wrong site cannot report client work',()=>{
  const quest={
    clientId:'sky-tower',status:'active',stage:1
  };

  assert.equal(canReportTowerQuest(
    'office',player(258,126),quest
  ),false);

  assert.equal(canReportTowerQuest(
    'tower-office',player(258,126),quest
  ),true);
});

test('Six client fault types available at high rank',()=>{
  const types=new Set();

  for(let i=0;i<6;i++){
    const lab=generateClientMission(1000000,i);

    types.add(lab.templateId);

    assert.equal(lab.clientId,'sky-tower');
    assert.equal(lab.requesterId,'tower_client');
    assert.match(lab.id,/^dynamic-/);
    assert.equal(lab.money,lab.xp*250);
    assert.equal(evaluate(lab).success,false);
  }

  assert.equal(types.size,6);
});

test('Beginner difficulty restriction',()=>{
  for(let i=0;i<12;i++){
    const lab=generateClientMission(0,i);
    assert.equal(lab.difficulty,1);
  }
});

test('Client offer persists without duplication',()=>{
  const storage=memory();
  const a=createMissionDispatcher(storage);

  const first=a.dispatchClient(1000000);
  const second=a.dispatchClient(1000000);

  assert.equal(first.id,second.id);
  assert.equal(first.npcId,'tower_client');

  const b=createMissionDispatcher(storage);

  assert.equal(b.dispatchClient(1000000).id,first.id);
});

test('Internal and client offers are separate',()=>{
  const d=createMissionDispatcher(memory());

  const external=d.dispatchClient(1000000);
  const internal=d.dispatch(1000000);

  assert.notEqual(external.id,internal.id);
  assert.equal(internal.clientId,undefined);
});

test('Cannot accept two jobs',()=>{
  const d=createMissionDispatcher(memory());

  const internal=d.dispatch(1000000);
  const external=d.dispatchClient(1000000);

  assert.ok(d.acceptQuest(external.id));
  assert.equal(d.acceptQuest(internal.id),false);
  assert.equal(d.dispatchClient(1000000),null);
});

test('Unsolved client work cannot complete',()=>{
  const d=createMissionDispatcher(memory());
  const q=d.dispatchClient(1000000);

  assert.ok(d.acceptQuest(q.id));
  assert.equal(d.completeQuest(q.id),false);
});

function repair(lab){
  for(const router of lab.routers){
    execute(lab,router.id,'enable');
    execute(lab,router.id,'configure terminal');

    for(const req of lab.requirements.interfaces??[]){
      if(req.routerId!==router.id)continue;

      execute(lab,router.id,'interface '+req.port);

      if(req.ip){
        execute(lab,router.id,
          'ip address '+req.ip+' '+req.mask);
      }

      if(req.up===true){
        execute(lab,router.id,'no shutdown');
      }

      execute(lab,router.id,'exit');
    }

    for(const req of lab.requirements.routes??[]){
      if(req.routerId!==router.id)continue;

      execute(lab,router.id,
        'ip route '+req.network+' '+req.mask+' '+req.via
      );
    }

    execute(lab,router.id,'end');
    execute(lab,router.id,'write memory');
  }
}

for(let i=0;i<6;i++){
  test('CLI solves client scenario '+i,()=>{
    const lab=generateClientMission(1000000,i);

    repair(lab);

    assert.equal(
      evaluate(lab).success,true,lab.templateId
    );
  });
}

test('Client CLI work survives restart and completes once',()=>{
  const storage=memory();

  const dispatcher=createMissionDispatcher(storage);
  const store=createMissionStore(storage);

  const q=dispatcher.dispatchClient(1000000);
  assert.ok(dispatcher.acceptQuest(q.id));

  const lab=store.getLab(q.id);
  repair(lab);

  assert.ok(store.saveLab(q.id,lab));

  const restored=createMissionDispatcher(storage);

  assert.equal(restored.getActiveQuest().stage,1);
  assert.equal(restored.getActiveQuest().clientId,'sky-tower');

  assert.ok(restored.completeQuest(q.id));
  assert.equal(restored.completeQuest(q.id),false);
  assert.equal(restored.getActiveQuest(),null);

  assert.equal(store.get(q.id).status,'completed');
});

test('Old internal mission store remains compatible',()=>{
  const storage=memory();
  const original=createMissionStore(storage);

  const q=original.create(1000);

  const restored=createMissionStore(storage);

  assert.equal(restored.get(q.id).id,q.id);
  assert.equal(restored.get(q.id).original.clientId,undefined);
});

test('Tower fallback renderer',()=>{
  const ctx=new Proxy({},{
    get:(o,k)=>o[k]??(()=>{}),
    set:(o,k,v)=>(o[k]=v,true)
  });

  for(const map of TOWER_MAP_IDS){
    let drawn=0;

    assert.ok(drawTower(ctx,map,TOWER_SPAWN,()=>{
      drawn++;
    }));

    assert.equal(drawn,1);
  }
});