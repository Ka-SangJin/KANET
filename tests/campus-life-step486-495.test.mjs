import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_STAFF,HQ_CAMPUS_SCHEDULES
} from '../src/hq-staff.mjs';

import {
  getNPCSchedule,getNextNPCSchedule,getScheduledNPCs
} from '../src/npc-schedule.mjs';

import {
  findMapRoute,getTravelLeg,
  findDoorApproach,getNPCNavigationBounds
} from '../src/npc-travel.mjs';

import {
  HQ_MAP_IDS,checkHQCollision
} from '../src/hq-campus.mjs';

import {
  RESEARCH_GUIDES,RESEARCH_INFO_KIOSKS,
  RESEARCH_MAP_ID,checkResearchCollision
} from '../src/research-district.mjs';

import {
  createRoomNPCStore,getRoomNPCDialogue
} from '../src/room-npcs.mjs';

for(const staff of HQ_STAFF){
  test(staff.id+': daily campus schedule',()=>{
    const entries=HQ_CAMPUS_SCHEDULES[staff.id];

    assert.ok(entries.length>=10);

    for(let i=1;i<entries.length;i++){
      assert.ok(entries[i].hour>entries[i-1].hour);
    }

    assert.equal(getNPCSchedule(staff.id,7.5,true).mapId,'lobby');
    assert.equal(getNPCSchedule(staff.id,9,true).mapId,staff.mapId);
    assert.equal(getNPCSchedule(staff.id,12.3,true).mapId,'cafeteria');
    assert.equal(getNPCSchedule(staff.id,14,true).mapId,staff.mapId);
    assert.equal(getNPCSchedule(staff.id,17,true).mapId,staff.mapId);
    assert.equal(getNPCSchedule(staff.id,19,true).mapId,'lobby');
  });

  test(staff.id+': every scheduled transfer has a route',()=>{
    const entries=HQ_CAMPUS_SCHEDULES[staff.id];

    for(let i=1;i<entries.length;i++){
      assert.ok(findMapRoute(
        entries[i-1].mapId,
        entries[i].mapId,
        true
      ).length>0);
    }
  });

  test(staff.id+': legacy schedule remains available',()=>{
    assert.equal(getNPCSchedule(staff.id,12).mapId,staff.mapId);
  });

  test(staff.id+': next schedule lookup',()=>{
    const next=getNextNPCSchedule(staff.id,9,true);

    assert.equal(next.mapId,'cafeteria');
    assert.equal(next.activity,'lunch');
  });
}

test('Four department NPCs have staggered arrival times',()=>{
  const arrivals=HQ_STAFF.map(staff=>
    HQ_CAMPUS_SCHEDULES[staff.id].find(e=>
      e.mapId===staff.mapId
    ).hour
  );

  assert.equal(new Set(arrivals).size,4);
});

test('Expanded floor routes use elevator',()=>{
  assert.deepEqual(
    findMapRoute('hq-cloud','hq-data',true),
    ['hq-cloud','hq-elevator','hq-data']
  );
});

test('Ground floor transfer uses elevator and lobby',()=>{
  const route=findMapRoute('hq-security','cafeteria',true);

  assert.ok(route.includes('hq-elevator'));
  assert.ok(route.includes('lobby'));
  assert.equal(route.at(-1),'cafeteria');
});

test('Legacy route restrictions preserved',()=>{
  assert.deepEqual(findMapRoute('hq-cloud','lobby'),[]);
  assert.deepEqual(findMapRoute('office','hq-cloud',true),[]);
});

for(const id of HQ_MAP_IDS){
  test(id+': navigation bounds support actual floor',()=>{
    const bounds=getNPCNavigationBounds(id);

    assert.ok(bounds.maxX>bounds.minX);
    assert.ok(bounds.maxY>bounds.minY);

    if(id!=='hq-elevator'){
      assert.ok(bounds.maxX>1000);
      assert.ok(bounds.maxY>600);
    }
  });
}

for(const staff of HQ_STAFF){
  test(staff.id+': safe elevator approach',()=>{
    const leg=getTravelLeg(staff.mapId,'lobby',true);

    assert.equal(leg.nextMap,'hq-elevator');

    const point=findDoorApproach(
      leg.exit,
      (x,y)=>checkHQCollision(staff.mapId,x,y),
      ()=>false,
      ()=>true,
      getNPCNavigationBounds(staff.mapId)
    );

    assert.ok(point);
    assert.equal(checkHQCollision(staff.mapId,point.x,point.y),false);
  });
}

test('Campus NPC count and research visitors',()=>{
  const store=createRoomNPCStore({
    includeHQ:true,
    campusLife:true
  });

  assert.ok(store.syncSchedule(9));

  for(const staff of HQ_STAFF){
    assert.equal(store.getNPC(staff.id).mapId,staff.mapId);
  }

  assert.equal(store.getNPCs(RESEARCH_MAP_ID).length,4);
});

test('Default store does not add campus NPCs',()=>{
  const store=createRoomNPCStore();

  assert.equal(store.getNPCs(RESEARCH_MAP_ID).length,0);
  assert.equal(store.getNPC('hq-cloud-engineer'),null);
});

test('Campus lunch placements remain valid',()=>{
  const store=createRoomNPCStore({
    includeHQ:true,campusLife:true
  });

  assert.ok(store.syncSchedule(12.3));

  for(const staff of HQ_STAFF){
    assert.equal(store.getNPC(staff.id).mapId,'cafeteria');
  }

  const npcs=store.getNPCs('cafeteria');

  for(let i=0;i<npcs.length;i++){
    for(let j=i+1;j<npcs.length;j++){
      assert.ok(Math.hypot(
        npcs[i].x-npcs[j].x,
        npcs[i].y-npcs[j].y
      )>=48);
    }
  }
});

test('Developer physically travels through elevator to work',()=>{
  const store=createRoomNPCStore({
    includeHQ:true,campusLife:true
  });

  assert.ok(store.syncLiveSchedule(8.24,null,null));

  const npc=store.getNPC('hq-developer');

  assert.equal(npc.mapId,'lobby');

  assert.ok(store.syncLiveSchedule(8.26,null,null));
  assert.ok(store.isTraveling(npc.id));

  let elevatorVisited=false;

  for(let i=0;i<1200;i++){
    store.updateTravel(0.1,null,null);

    if(npc.mapId==='hq-elevator'){
      elevatorVisited=true;
    }

    if(!store.isTraveling(npc.id))break;
  }

  assert.ok(elevatorVisited,'NPC must use elevator');
  assert.equal(npc.mapId,'hq-development');
  assert.equal(store.isTraveling(npc.id),false);
  assert.equal(checkHQCollision(npc.mapId,npc.x,npc.y),false);
});

test('Four original research information stations',()=>{
  assert.equal(RESEARCH_INFO_KIOSKS.length,4);
  assert.equal(RESEARCH_GUIDES.length,4);

  assert.equal(
    new Set(RESEARCH_GUIDES.map(n=>n.id)).size,
    4
  );
});

for(const guide of RESEARCH_GUIDES){
  test(guide.id+': valid outdoor position',()=>{
    assert.equal(guide.mapId,RESEARCH_MAP_ID);

    assert.equal(
      checkResearchCollision(guide.x,guide.y),
      false
    );
  });

  test(guide.id+': information dialogue',()=>{
    const lines=getRoomNPCDialogue(guide.id,'Tester');

    assert.ok(lines.length>=3);
    assert.ok(lines.every(line=>typeof line==='string'));
  });

  test(guide.id+': visitor interaction',()=>{
    const store=createRoomNPCStore({
      includeHQ:true,campusLife:true
    });

    store.syncSchedule(9);

    const npc=store.getNPC(guide.id);

    assert.equal(
      store.getNearbyNPC(RESEARCH_MAP_ID,{
        x:npc.x+14,y:npc.y
      })?.id,
      guide.id
    );
  });
}

test('Research kiosks have solid bases',()=>{
  for(const kiosk of RESEARCH_INFO_KIOSKS){
    assert.equal(
      checkResearchCollision(kiosk.x+20,kiosk.y-18),
      true
    );
  }
});

test('Scheduled research guides visible',()=>{
  assert.equal(
    getScheduledNPCs(RESEARCH_MAP_ID,14,true,true).length,
    4
  );
});

test('Reset restores NPC home department',()=>{
  const store=createRoomNPCStore({
    includeHQ:true,campusLife:true
  });

  store.syncSchedule(19);
  store.reset();

  for(const staff of HQ_STAFF){
    assert.equal(store.getNPC(staff.id).mapId,staff.mapId);
  }
});