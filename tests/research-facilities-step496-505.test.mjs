import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RESEARCH_MAP_ID,RESEARCH_BUILDINGS,
  RESEARCH_FACILITY_MAP_IDS,RESEARCH_FACILITY_ENTRANCES,
  RESEARCH_FACILITY_STATIONS,RESEARCH_FACILITY_GUIDES,
  RESEARCH_FACILITY_SPAWN,RESEARCH_FACILITY_FIXTURES,
  isResearchFacility,getResearchTravelSpawn,
  checkResearchFacilityCollision,checkResearchCollision,
  getResearchStudyStation,drawResearchFacility
} from '../src/research-district.mjs';

import {
  getAllMaps,MAP_IDS,areMapsConnected,createMapManager
} from '../src/map-manager.mjs';

import {
  getDoors,isValidDoor,isNearDoor,getExteriorWarpSpawn
} from '../src/door-system.mjs';

import {
  createWarpStore,getQuickTravelTarget,
  isExteriorWarpDestination
} from '../src/warp-system.mjs';

import {
  createRoomNPCStore,getRoomNPCDialogue
} from '../src/room-npcs.mjs';

function manager(initialMap='office'){
  return createMapManager({
    initialMap,
    availableMaps:Object.values(MAP_IDS)
  });
}

test('Thirty-two registered maps',()=>{
  assert.equal(getAllMaps().length,32);
  assert.equal(RESEARCH_FACILITY_MAP_IDS.length,3);
  assert.equal(Object.values(MAP_IDS).length,32);
});

test('Existing research district exterior maintained',()=>{
  assert.equal(RESEARCH_BUILDINGS.length,3);

  const doors=getDoors(RESEARCH_MAP_ID);

  assert.equal(doors.length,4);
  assert.ok(doors.some(d=>d.destination==='outside'));
});

for(const id of RESEARCH_FACILITY_MAP_IDS){

  test(id+': bidirectional map connection',()=>{
    assert.ok(isResearchFacility(id));
    assert.ok(areMapsConnected(RESEARCH_MAP_ID,id));
    assert.ok(areMapsConnected(id,RESEARCH_MAP_ID));

    assert.equal(areMapsConnected('outside',id),false);
  });

  test(id+': facade entrance alignment',()=>{
    const b=RESEARCH_BUILDINGS.find(b=>b.id===id);

    const door=RESEARCH_FACILITY_ENTRANCES.find(
      d=>d.destination===id
    );

    assert.ok(isValidDoor(door));
    assert.equal(door.interactionX,b.x+b.width/2);
    assert.equal(door.interactionY,b.y+b.height);
    assert.equal(door.y+door.height,b.y+b.height);
  });

  test(id+': safe interior spawn',()=>{
    const spawn=getResearchTravelSpawn(id,RESEARCH_MAP_ID);

    assert.deepEqual(spawn,RESEARCH_FACILITY_SPAWN);

    assert.equal(
      checkResearchFacilityCollision(id,spawn.x,spawn.y),
      false
    );
  });

  test(id+': safe exterior return',()=>{
    const spawn=getResearchTravelSpawn(RESEARCH_MAP_ID,id);

    const door=RESEARCH_FACILITY_ENTRANCES.find(
      d=>d.destination===id
    );

    assert.ok(spawn);
    assert.equal(checkResearchCollision(spawn.x,spawn.y),false);
    assert.ok(isNearDoor(spawn,door));
  });

  test(id+': usable indoor exit',()=>{
    const doors=getDoors(id);

    assert.equal(doors.length,1);
    assert.ok(isValidDoor(doors[0]));
    assert.equal(doors[0].destination,RESEARCH_MAP_ID);

    const player={
      x:doors[0].interactionX-16,
      y:doors[0].interactionY-44
    };

    assert.equal(
      checkResearchFacilityCollision(id,player.x,player.y),
      false
    );

    assert.ok(isNearDoor(player,doors[0]));
  });

  test(id+': actual map round trip',()=>{
    const map=manager(RESEARCH_MAP_ID);

    assert.ok(map.travel(id));
    assert.equal(map.getCurrentMapId(),id);

    assert.ok(map.travel(RESEARCH_MAP_ID));
    assert.equal(map.getCurrentMapId(),RESEARCH_MAP_ID);
  });

  test(id+': save and restore',()=>{
    const map=manager(RESEARCH_MAP_ID);
    map.travel(id);

    const restored=manager();

    assert.ok(restored.restore(map.serialize()));
    assert.equal(restored.getCurrentMapId(),id);
  });

  test(id+': six solid furniture fixtures',()=>{
    const fixtures=RESEARCH_FACILITY_FIXTURES[id];

    assert.equal(fixtures.length,6);

    for(const o of fixtures){
      assert.ok(
        checkResearchFacilityCollision(
          id,o.x+o.width/2-16,o.y+4-44
        )
      );
    }
  });

  test(id+': two distinct study stations',()=>{
    const stations=RESEARCH_FACILITY_STATIONS[id];

    assert.equal(stations.length,2);

    for(const station of stations){
      const player={
        x:station.interactionX-16,
        y:station.interactionY-44
      };

      assert.equal(
        checkResearchFacilityCollision(id,player.x,player.y),
        false
      );

      assert.equal(
        getResearchStudyStation(id,player)?.id,
        station.id
      );
    }
  });

  test(id+': remote study interaction rejected',()=>{
    assert.equal(
      getResearchStudyStation(id,{x:304,y:236}),
      null
    );
  });

  test(id+': outside-only quick travel',()=>{
    assert.ok(isExteriorWarpDestination(id));
    assert.equal(getQuickTravelTarget(id),RESEARCH_MAP_ID);

    const map=manager();
    const store=createWarpStore();

    assert.equal(store.canWarp(map,id),false);

    store.visit(id);

    assert.equal(store.canWarp(map,id),true);
  });

  test(id+': research district same-map quick travel',()=>{
    const map=manager(RESEARCH_MAP_ID);
    const store=createWarpStore();

    store.visit(id);

    assert.ok(store.canWarp(map,id));
  });

  test(id+': quick travel arrival precisely near entrance',()=>{
    const spawn=getExteriorWarpSpawn(id,checkResearchCollision);

    const door=RESEARCH_FACILITY_ENTRANCES.find(
      d=>d.destination===id
    );

    assert.ok(spawn);
    assert.ok(isNearDoor(spawn,door));
    assert.equal(checkResearchCollision(spawn.x,spawn.y),false);
  });

  test(id+': blocked exterior prevents quick travel',()=>{
    assert.equal(getExteriorWarpSpawn(id,()=>true),null);
  });

  test(id+': two indoor instructors',()=>{
    const store=createRoomNPCStore({
      includeHQ:true,campusLife:true
    });

    assert.ok(store.syncSchedule(9));

    const npcs=store.getNPCs(id);

    assert.equal(npcs.length,2);

    for(const npc of npcs){
      assert.equal(
        checkResearchFacilityCollision(id,npc.x,npc.y),
        false
      );

      assert.ok(getRoomNPCDialogue(npc.id,'Tester').length>=4);
    }
  });

  test(id+': pixel renderer works',()=>{
    const ctx={
      save(){},
      restore(){},
      fillRect(){},
      fillText(){}
    };

    let count=0;

    assert.ok(drawResearchFacility(
      ctx,id,RESEARCH_FACILITY_SPAWN,
      ()=>count++
    ));

    assert.equal(count,1);
  });

  test(id+': character depth layers included',()=>{
    const ctx={
      save(){},
      restore(){},
      fillRect(){},
      fillText(){}
    };

    let count=0;

    drawResearchFacility(
      ctx,id,RESEARCH_FACILITY_SPAWN,
      ()=>{throw Error('Unexpected fallback');},
      ()=>[
        {depth:120,draw:()=>count++},
        {depth:280,draw:()=>count++}
      ]
    );

    assert.equal(count,2);
  });
}

test('Six new educational NPCs',()=>{
  assert.equal(RESEARCH_FACILITY_GUIDES.length,6);

  assert.equal(
    new Set(RESEARCH_FACILITY_GUIDES.map(n=>n.id)).size,
    6
  );
});

test('Unknown facility rejected',()=>{
  assert.equal(isResearchFacility('invalid'),false);
  assert.equal(getResearchStudyStation('invalid',{x:1,y:1}),null);
  assert.ok(checkResearchFacilityCollision('invalid',100,100));
});

test('Original city destinations still resolve outside',()=>{
  for(const id of ['home','cafe','restaurant','finance','hotel']){
    assert.equal(getQuickTravelTarget(id),'outside');
  }
});

test('Research warp destination requires district availability',()=>{
  const map=createMapManager({
    availableMaps:['research-center']
  });

  const store=createWarpStore();

  store.visit('research-center');

  assert.equal(store.canWarp(map,'research-center'),false);
});