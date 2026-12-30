
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_MAPS,SHOP_SPAWN,SHOP_FIXTURES,SHOP_DOORS,
  checkShopCollision,getShopStation,getShopReturnSpawn,drawShop
} from '../src/shop-world.mjs';

import {
  createMapManager,areMapsConnected,MAP_IDS
} from '../src/map-manager.mjs';

import {
  getDoors,isValidDoor,findNearestDoor
} from '../src/door-system.mjs';

import {checkOutsideCollision} from '../src/outside.mjs';
import {CITY_BUILDINGS} from '../src/city-world.mjs';
import {getLifeStation,isShopOpen} from '../src/life-system.mjs';

for(const id of SHOP_MAPS){
  test(id+': bidirectional map connection',()=>{
    assert.ok(areMapsConnected(id,'outside'));
    assert.ok(areMapsConnected('outside',id));
  });

  test(id+': safe spawn',()=>{
    assert.equal(checkShopCollision(id,SHOP_SPAWN.x,SHOP_SPAWN.y),false);
    assert.equal(getShopStation(id,SHOP_SPAWN),null);
  });

  test(id+': exit is reachable',()=>{
    const p={x:304,y:282};

    assert.equal(checkShopCollision(id,p.x,p.y),false);
    assert.equal(findNearestDoor(p,id)?.destination,'outside');
  });

  test(id+': safe outdoor return',()=>{
    const p=getShopReturnSpawn(id,checkOutsideCollision);
    assert.ok(p);
    assert.equal(checkOutsideCollision(p.x,p.y),false);

    assert.equal(getLifeStation('outside',p,{allowOutdoor:false}),null);

    const door=getDoors('outside').find(d=>d.destination===id);
    assert.ok(isValidDoor(door));
    assert.ok(Math.hypot(
      p.x+16-door.interactionX,p.y+44-door.interactionY
    )<=door.range);
  });

  test(id+': fixture collision and accessible stations',()=>{
    for(const o of SHOP_FIXTURES[id]){
      assert.equal(checkShopCollision(
        id,o.x+o.width/2-16,o.y+o.height/2-44
      ),true,o.id);

      if(o.station){
        const p={x:o.x+o.width/2-16,y:o.y+o.height+12-44};

        assert.equal(checkShopCollision(id,p.x,p.y),false,o.id);
        assert.equal(getLifeStation(id,p),o.station,o.id);
      }
    }
  });

  test(id+': invalid position rejected',()=>{
    assert.equal(checkShopCollision(id,NaN,100),true);
    assert.equal(checkShopCollision(id,0,100),true);
    assert.equal(checkShopCollision(id,100,500),true);
    assert.equal(getShopStation(id,null),null);
  });

  test(id+': save and restore',()=>{
    const m=createMapManager({
      initialMap:'outside',availableMaps:Object.values(MAP_IDS)
    });

    assert.ok(m.travel(id));

    const restored=createMapManager({
      availableMaps:Object.values(MAP_IDS)
    });

    assert.ok(restored.restore(m.serialize()));
    assert.equal(restored.getCurrentMapId(),id);
    assert.ok(restored.travel('outside'));
  });

  test(id+': fallback rendering',()=>{
    const ctx={
      save(){},restore(){},fillRect(){},fillText(){}
    };

    let drawn=false;
    assert.ok(drawShop(ctx,id,SHOP_SPAWN,()=>{drawn=true;}));
    assert.ok(drawn);
  });

  test(id+': all stations reachable from spawn',()=>{
    const queue=[SHOP_SPAWN];
    const visited=new Set();
    const reached=new Set();

    while(queue.length){
      const p=queue.pop();
      const key=p.x+','+p.y;

      if(visited.has(key)||checkShopCollision(id,p.x,p.y))
        continue;

      visited.add(key);

      const station=getShopStation(id,p);
      if(station)reached.add(station);

      for(const [dx,dy] of [[4,0],[-4,0],[0,4],[0,-4]]){
        queue.push({x:p.x+dx,y:p.y+dy});
      }
    }

    for(const station of new Set(SHOP_FIXTURES[id]
      .filter(o=>o.station).map(o=>o.station))){
      assert.ok(reached.has(station),station);
    }
  });
}

test('Market opening hours',()=>{
  assert.equal(isShopOpen('market',7),false);
  assert.equal(isShopOpen('market',8),true);
  assert.equal(isShopOpen('market',22),true);
  assert.equal(isShopOpen('market',23),false);
});

test('Clothing and furniture opening hours',()=>{
  for(const id of ['clothing','furniture']){
    assert.equal(isShopOpen(id,9),false);
    assert.equal(isShopOpen(id,10),true);
    assert.equal(isShopOpen(id,19),true);
    assert.equal(isShopOpen(id,20),false);
  }
});

test('Shop entrances follow city building geometry',()=>{
  for(const id of SHOP_MAPS){
    const b=CITY_BUILDINGS.find(b=>b.id===id);
    const d=getDoors('outside').find(d=>d.destination===id);
    assert.equal(d.interactionX,b.x+b.width/2);
    assert.equal(d.interactionY,b.y+b.height);
  }
});
