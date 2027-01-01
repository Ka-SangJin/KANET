import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  RESEARCH_MAP_ID,
  RESEARCH_WIDTH,
  RESEARCH_HEIGHT,
  RESEARCH_SPAWN,
  RESEARCH_CITY_RETURN,
  RESEARCH_CITY_DOOR,
  RESEARCH_RETURN_DOOR,
  RESEARCH_BUILDINGS,
  RESEARCH_OBSTACLES,
  checkResearchCollision,
  getResearchTravelSpawn,
  drawResearchDistrict
} from '../src/research-district.mjs';

import {
  getAllMaps,
  areMapsConnected,
  createMapManager
} from '../src/map-manager.mjs';

import {
  getDoors,
  isValidDoor,
  findNearestDoor
} from '../src/door-system.mjs';

import {checkOutsideCollision} from '../src/outside.mjs';

import {
  createWarpStore,
  findWarpSpawn
} from '../src/warp-system.mjs';

function manager(initialMap='office'){
  return createMapManager({
    initialMap,
    availableMaps:getAllMaps().map(m=>m.id)
  });
}

test('29 maps registered',()=>{
  assert.equal(getAllMaps().length,32);
  assert.equal(RESEARCH_WIDTH,1920);
  assert.equal(RESEARCH_HEIGHT,1080);
});

test('Bidirectional city connection',()=>{
  assert.ok(areMapsConnected('outside',RESEARCH_MAP_ID));
  assert.ok(areMapsConnected(RESEARCH_MAP_ID,'outside'));
  assert.equal(areMapsConnected('office',RESEARCH_MAP_ID),false);
});

test('Both district gateways registered',()=>{
  assert.ok(getDoors('outside').some(
    d=>d.id===RESEARCH_CITY_DOOR.id
  ));
  assert.ok(getDoors(RESEARCH_MAP_ID).some(
    d=>d.id===RESEARCH_RETURN_DOOR.id
  ));
  assert.ok(isValidDoor(RESEARCH_CITY_DOOR));
  assert.ok(isValidDoor(RESEARCH_RETURN_DOOR));
});

test('Gateway interaction and safe approach',()=>{
  for(const door of [RESEARCH_CITY_DOOR,RESEARCH_RETURN_DOOR]){
    const player={
      x:door.interactionX-16,
      y:door.interactionY-44
    };

    const blocked=door.mapId==='outside'
      ?checkOutsideCollision:checkResearchCollision;

    assert.equal(blocked(player.x,player.y),false);
    assert.equal(
      findNearestDoor(player,door.mapId)?.id,
      door.id
    );
  }
});

test('Safe district entry',()=>{
  assert.equal(
    checkResearchCollision(RESEARCH_SPAWN.x,RESEARCH_SPAWN.y),
    false
  );
});

test('Safe city return',()=>{
  assert.equal(
    checkOutsideCollision(
      RESEARCH_CITY_RETURN.x,RESEARCH_CITY_RETURN.y
    ),false
  );
});

test('Travel spawns are directional',()=>{
  assert.deepEqual(
    getResearchTravelSpawn(RESEARCH_MAP_ID,'outside'),
    RESEARCH_SPAWN
  );
  assert.deepEqual(
    getResearchTravelSpawn('outside',RESEARCH_MAP_ID),
    RESEARCH_CITY_RETURN
  );
  assert.equal(
    getResearchTravelSpawn('office','outside'),null
  );
});

test('Travel spawn copies are independent',()=>{
  const spawn=getResearchTravelSpawn(RESEARCH_MAP_ID,'outside');
  spawn.x=0;
  assert.equal(RESEARCH_SPAWN.x,96);
});

test('Invalid coordinates rejected',()=>{
  for(const [x,y] of [
    [-1,0],[0,-1],[1920,20],[20,1080],
    [NaN,0],[0,Infinity]
  ]){
    assert.ok(checkResearchCollision(x,y));
  }
});

test('Three original research buildings',()=>{
  assert.equal(RESEARCH_BUILDINGS.length,3);
  assert.equal(new Set(RESEARCH_BUILDINGS.map(b=>b.id)).size,3);
});

for(const obstacle of RESEARCH_OBSTACLES){
  test('Obstacle collision at '+obstacle.x+','+obstacle.y,()=>{
    assert.ok(obstacle.x>=0);
    assert.ok(obstacle.y>=0);
    assert.ok(obstacle.x+obstacle.width<=RESEARCH_WIDTH);
    assert.ok(obstacle.y+obstacle.height<=RESEARCH_HEIGHT);

    assert.ok(checkResearchCollision(
      obstacle.x+obstacle.width/2-16,
      obstacle.y+obstacle.height/2-44
    ));
  });
}

test('Central walkway remains open',()=>{
  for(let x=32;x<=1856;x+=32){
    assert.equal(checkResearchCollision(x,480),false);
  }
});

test('District map travel and restore',()=>{
  const m=manager('outside');
  assert.ok(m.travel(RESEARCH_MAP_ID));

  const restored=manager();
  assert.ok(restored.restore(m.serialize()));
  assert.equal(restored.getCurrentMapId(),RESEARCH_MAP_ID);

  assert.ok(restored.travel('outside'));
});

test('District warp unlocks after visit',()=>{
  const m=manager('outside');
  const warp=createWarpStore();

  assert.equal(warp.canWarp(m,RESEARCH_MAP_ID),false);

  warp.visit(RESEARCH_MAP_ID);
  assert.ok(warp.canWarp(m,RESEARCH_MAP_ID));

  const restored=createWarpStore();
  assert.ok(restored.restore(warp.serialize()));
  assert.ok(restored.canWarp(m,RESEARCH_MAP_ID));
});

test('District warp uses outdoor bounds',()=>{
  const spawn={x:1200,y:480,direction:'down'};

  assert.deepEqual(
    findWarpSpawn(
      spawn,checkResearchCollision,
      RESEARCH_WIDTH,RESEARCH_HEIGHT
    ),
    spawn
  );
});

for(const hour of [0,6,12,18,21]){
  test('District renderer hour '+hour,()=>{
    let drawn=0;

    const ctx={
      save(){},
      restore(){},
      fillRect(){},
      fillText(){}
    };

    drawResearchDistrict(
      ctx,RESEARCH_SPAWN,
      ()=>drawn++,
      hour,{x:0,y:0}
    );

    assert.equal(drawn,1);
  });
}

test('Existing office integration registered',()=>{
  const source=readFileSync('src/office.mjs','utf8');

  assert.ok(source.includes('drawResearchDistrict('));
  assert.ok(source.includes('checkResearchCollision(x,y)'));
  assert.ok(source.includes('getResearchTravelSpawn('));
  assert.ok(source.includes('RESEARCH_SPAWN'));
});
import {RESEARCH_GATEWAY_SIGNS} from '../src/research-district.mjs';
import {CITY_AVENUES} from '../src/city-expansion.mjs';

test('Research gateway sign stays outside roadway',()=>{
  const sign=RESEARCH_GATEWAY_SIGNS.outside;
  const road=CITY_AVENUES.find(r=>r.id==='east');

  assert.ok(road);
  assert.ok(sign.x>=road.x+road.width);
  assert.ok(sign.x+sign.width<=1920);
});

test('Return spawn stays on pedestrian side',()=>{
  const road=CITY_AVENUES.find(r=>r.id==='east');

  assert.ok(RESEARCH_CITY_RETURN.x+8>=road.x+road.width);
  assert.equal(checkOutsideCollision(
    RESEARCH_CITY_RETURN.x,
    RESEARCH_CITY_RETURN.y
  ),false);
});

test('District sign does not obstruct central walkway',()=>{
  const sign=RESEARCH_GATEWAY_SIGNS['research-district'];
  assert.ok(sign.y+sign.height+20<=464);
});
