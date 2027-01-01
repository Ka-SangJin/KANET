import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COMMUNITY_MAPS,COMMUNITY_SPAWN,
  COMMUNITY_STATIONS,COMMUNITY_OUTSIDE_DOORS,
  checkCommunityCollision,getCommunityReturnSpawn,
  getCommunityStation,getCommunityState,
  normalizeCommunity,getCommunityAchievements,
  getSeminar,performCommunityAction,drawCommunity
} from '../src/community.mjs';

import {
  getAllMaps,createMapManager
} from '../src/map-manager.mjs';

import {getDoors,isValidDoor,isNearDoor} from '../src/door-system.mjs';
import {checkOutsideCollision} from '../src/outside.mjs';
import {createLifeStore,getLifeStation} from '../src/life-system.mjs';
import {createConditionStore} from '../src/condition-system.mjs';
import {captureSnapshot} from '../src/cloud-schema.mjs';

function player(x,y){
  return {x,y,width:32,height:48};
}

function memory(){
  const data=new Map();

  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),
    removeItem:k=>data.delete(k)
  };
}

function setup(){
  const lifeStore=createLifeStore();
  const conditionStore=createConditionStore();
  const storage=memory();
  const career={xp:0,money:100000};

  return {
    lifeStore,conditionStore,storage,career,
    time:{day:1,hour:13,minute:0},
    save:()=>true
  };
}

function seminar(env,extra={}){
  return performCommunityAction({
    ...env,
    action:'communitySeminar',
    id:getSeminar(env.time.day).answer,
    mapId:'plaza',
    player:player(304,86),
    ...extra
  });
}

test('23 registered maps',()=>{
  assert.equal(getAllMaps().length,32);
});

for(const id of COMMUNITY_MAPS){

  test(id+' map round trip',()=>{
    const manager=createMapManager({
      initialMap:'outside',
      availableMaps:['outside',...COMMUNITY_MAPS]
    });

    assert.ok(manager.travel(id));
    assert.ok(manager.travel('outside'));
  });

  test(id+' valid doors',()=>{
    assert.ok(getDoors(id).every(isValidDoor));

    const door=COMMUNITY_OUTSIDE_DOORS.find(
      d=>d.destination===id
    );

    assert.ok(isValidDoor(door));

    assert.ok(getDoors('outside').some(
      d=>d.id===door.id
    ));
  });

  test(id+' safe spawn',()=>{
    assert.equal(checkCommunityCollision(
      id,COMMUNITY_SPAWN.x,COMMUNITY_SPAWN.y
    ),false);
  });

  test(id+' safe outdoor return',()=>{
    const p=getCommunityReturnSpawn(
      id,checkOutsideCollision
    );

    assert.ok(p);
    assert.equal(checkOutsideCollision(p.x,p.y),false);

    assert.ok(isNearDoor(
      p,COMMUNITY_OUTSIDE_DOORS.find(
        d=>d.destination===id
      )
    ));
  });

  test(id+' save restore',()=>{
    const options={
      initialMap:id,
      availableMaps:COMMUNITY_MAPS
    };

    const a=createMapManager(options);
    const b=createMapManager(options);

    assert.ok(b.restore(a.serialize()));
    assert.equal(b.getCurrentMapId(),id);
  });

  for(const station of COMMUNITY_STATIONS[id]){

    test(station.id+' accessible',()=>{
      const p=player(station.x-16,station.y-44);

      assert.equal(
        getCommunityStation(id,p),
        station.id
      );

      assert.equal(
        getLifeStation(id,p),
        station.id
      );
    });
  }
}

test('Weekly seminar rotation',()=>{
  assert.equal(getSeminar(1).title,getSeminar(7).title);

  assert.notEqual(
    getSeminar(1).title,getSeminar(8).title
  );
});

test('Seminar rewards XP',()=>{
  const env=setup();

  const result=seminar(env);

  assert.ok(result.success);
  assert.equal(env.career.xp,60);

  assert.equal(JSON.parse(
    env.storage.getItem('router-academy-v1')
  ).xp,60);

  assert.equal(
    getCommunityState(env.lifeStore.serialize()).seminars,1
  );
});

test('Incorrect answer does not award XP',()=>{
  const env=setup();

  assert.equal(seminar(env,{id:2}).success,false);
  assert.equal(env.career.xp,0);
});

test('Cannot repeat weekly seminar reward',()=>{
  const env=setup();

  assert.ok(seminar(env).success);
  assert.equal(seminar(env).success,false);
  assert.equal(env.career.xp,60);
});

test('Next week unlocks another seminar',()=>{
  const env=setup();

  assert.ok(seminar(env).success);

  env.time.day=8;

  assert.ok(seminar(env).success);
  assert.equal(env.career.xp,130);
});

test('Seminar closed at night',()=>{
  const env=setup();

  env.time.hour=23;

  assert.equal(seminar(env).reason,'closed');
});

test('Remote seminar rejected',()=>{
  const env=setup();

  assert.equal(seminar(env,{
    player:player(304,236)
  }).success,false);
});

test('Seminar rollback restores progress and records',()=>{
  const env=setup();

  const before=env.lifeStore.serialize();

  const result=seminar(env,{save:()=>false});

  assert.equal(result.success,false);
  assert.equal(env.career.xp,0);
  assert.equal(env.storage.getItem('router-academy-v1'),null);

  assert.deepEqual(env.lifeStore.serialize(),before);
});

test('Exhibition cannot record duplicate weekly visit',()=>{
  const env=setup();

  const visit=()=>performCommunityAction({
    ...env,
    action:'communityExpo',
    mapId:'plaza',
    player:player(492,102)
  });

  assert.ok(visit().success);
  assert.equal(visit().success,false);
});

test('Community rest once per day',()=>{
  const env=setup();

  env.conditionStore.apply('work',3);

  const old=env.conditionStore.serialize();

  const rest=()=>performCommunityAction({
    ...env,
    action:'communityRest',
    mapId:'plaza',
    player:player(108,242)
  });

  assert.ok(rest().success);

  const next=env.conditionStore.serialize();

  assert.ok(next.energy>old.energy);
  assert.ok(next.fatigue<old.fatigue);

  assert.equal(rest().success,false);
});

test('Gallery records art and visits',()=>{
  const env=setup();

  const visit=()=>performCommunityAction({
    ...env,
    action:'communityView',
    id:'city',
    mapId:'gallery',
    player:player(106,110)
  });

  assert.ok(visit().success);
  assert.equal(visit().success,false);

  const data=getCommunityState(env.lifeStore.serialize());

  assert.equal(data.galleryVisits,1);
  assert.deepEqual(data.viewed,['city']);
});

test('Gallery recovery cannot repeat on same day',()=>{
  const env=setup();

  env.conditionStore.apply('work',5);

  const visit=(id,x)=>performCommunityAction({
    ...env,
    action:'communityView',
    id,
    mapId:'gallery',
    player:player(x,110)
  });

  assert.ok(visit('city',106).success);

  const first=env.conditionStore.serialize();

  assert.ok(visit('forest',286).success);

  assert.deepEqual(env.conditionStore.serialize(),first);
});

test('Community records survive life save restore',()=>{
  const env=setup();

  assert.ok(seminar(env).success);

  const restored=createLifeStore();

  assert.ok(restored.restore(env.lifeStore.serialize()));

  assert.equal(
    getCommunityState(restored.serialize()).seminars,1
  );
});

test('Old life saves remain compatible',()=>{
  const life=createLifeStore();
  const saved=life.serialize();

  assert.equal(saved.community,undefined);
  assert.ok(life.restore(saved));

  assert.equal(getCommunityState(life.serialize()).seminars,0);
});

test('Invalid community record rejected',()=>{
  assert.equal(normalizeCommunity(null),null);

  assert.equal(normalizeCommunity({
    version:1,
    seminars:-1
  }),null);
});

test('Career exhibition uses real game records',()=>{
  const env=setup();

  assert.ok(seminar(env).success);

  const career=getCommunityAchievements(env.storage);

  assert.equal(career.xp,60);
  assert.equal(career.certificates.length,3);

  assert.equal(career.certificates.some(c=>c.earned),false);
});

test('Community data included in cloud snapshot',()=>{
  const env=setup();

  assert.ok(seminar(env).success);

  env.storage.setItem(
    'router-academy-profile',
    JSON.stringify({nickname:'Tester'})
  );

  env.storage.setItem(
    'router-academy-office-v1',
    JSON.stringify({
      nickname:'Tester',
      player:{x:304,y:236},
      gameTime:env.time,
      life:env.lifeStore.serialize()
    })
  );

  const snapshot=captureSnapshot(env.storage);

  const office=JSON.parse(
    snapshot.entries['router-academy-office-v1']
  );

  assert.equal(office.life.community.seminars,1);
});

test('Both community renderers draw player once',()=>{
  const ctx=new Proxy({},{
    get:(o,k)=>o[k]??(()=>{}),
    set:(o,k,v)=>(o[k]=v,true)
  });

  for(const id of COMMUNITY_MAPS){
    let drawn=0;

    assert.ok(drawCommunity(
      ctx,id,COMMUNITY_SPAWN,
      ()=>drawn++,{hour:12}
    ));

    assert.equal(drawn,1);
  }
});