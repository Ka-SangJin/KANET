import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_ELEVATOR_ID,HQ_FLOORS,HQ_MAP_IDS,
  HQ_DOORS,HQ_LOBBY_DOOR,
  isHQMap,getHQMapSize,getHQMovementRoom,
  getHQCamera,getHQSpawn,getHQTravelSpawn,
  getHQFurniture,checkHQCollision,drawHQCampus
} from '../src/hq-campus.mjs';

import {
  getAllMaps,areMapsConnected,createMapManager
} from '../src/map-manager.mjs';

import {
  getDoors,isValidDoor,findNearestDoor
} from '../src/door-system.mjs';

import {checkLobbyCollision} from '../src/lobby.mjs';
import {createWarpStore,findWarpSpawn} from '../src/warp-system.mjs';

test('29 total maps',()=>{
  assert.equal(getAllMaps().length,32);
  assert.equal(HQ_MAP_IDS.length,5);
  assert.equal(HQ_FLOORS.length,4);
});

test('Unknown campus maps rejected',()=>{
  assert.equal(isHQMap('invalid'),false);
  assert.equal(isHQMap('constructor'),false);
  assert.equal(getHQSpawn('invalid'),null);
});

test('Existing lobby connections preserved',()=>{
  assert.ok(areMapsConnected('lobby','hallway'));
  assert.ok(areMapsConnected('lobby','outside'));
  assert.ok(areMapsConnected('lobby',HQ_ELEVATOR_ID));
});

test('Lobby elevator entrance reachable',()=>{
  const p={
    x:HQ_LOBBY_DOOR.interactionX-16,
    y:HQ_LOBBY_DOOR.interactionY-40
  };

  assert.equal(checkLobbyCollision(p.x,p.y),false);

  const door=findNearestDoor(p,'lobby');
  assert.equal(door.destination,HQ_ELEVATOR_ID);
});

test('Elevator has five floor destinations',()=>{
  assert.equal(getDoors(HQ_ELEVATOR_ID).length,5);

  assert.deepEqual(
    getDoors(HQ_ELEVATOR_ID).map(d=>d.destination),
    ['lobby',...HQ_FLOORS.map(f=>f.id)]
  );
});

test('Return to lobby uses safe entrance',()=>{
  const p=getHQTravelSpawn('lobby',HQ_ELEVATOR_ID);

  assert.equal(checkLobbyCollision(p.x,p.y),false);
});

test('Invalid HQ route rejected',()=>{
  assert.equal(getHQTravelSpawn('hq-cloud','outside'),null);
  assert.equal(getHQTravelSpawn(HQ_ELEVATOR_ID,'outside'),null);
});

for(const id of HQ_MAP_IDS){
  test(id+': valid doors',()=>{
    for(const door of getDoors(id)){
      assert.ok(isValidDoor(door));

      const p={
        x:door.interactionX-16,
        y:door.interactionY-40
      };

      assert.equal(checkHQCollision(id,p.x,p.y),false);
      if(id===HQ_ELEVATOR_ID){
        // Five logical floor destinations share one physical door.
        assert.equal(findNearestDoor(p,id)?.interactionX,door.interactionX);
      }else{
        assert.equal(findNearestDoor(p,id)?.id,door.id);
      }
    }
  });

  test(id+': safe spawn',()=>{
    const p=getHQSpawn(id);
    assert.equal(checkHQCollision(id,p.x,p.y),false);
  });

  test(id+': invalid position blocked',()=>{
    assert.equal(checkHQCollision(id,NaN,10),true);
    assert.equal(checkHQCollision(id,-1,100),true);
    assert.equal(checkHQCollision(id,32,0),true);

    const size=getHQMapSize(id);
    assert.equal(checkHQCollision(id,32,size.height),true);
  });

  test(id+': movement room matches world size',()=>{
    const room=getHQMovementRoom(id);
    const size=getHQMapSize(id);

    if(id===HQ_ELEVATOR_ID){
      assert.deepEqual(room,{
        x:208,y:40,width:224,height:272
      });
    }else{
      assert.equal(room.width,size.width-64);
      assert.equal(room.height,size.height-40);
    }
  });

  test(id+': renderer draws player once',()=>{
    let count=0;
    let depth=0;

    const ctx={
      save(){depth++},
      restore(){depth--},
      fillRect(){},
      fillText(){}
    };

    assert.equal(drawHQCampus(
      ctx,id,getHQSpawn(id),()=>count++
    ),true);

    assert.equal(depth,0);
    assert.equal(count,1);
  });
}

for(const floor of HQ_FLOORS){
  const id=floor.id;

  test(id+': large office floor',()=>{
    assert.deepEqual(getHQMapSize(id),{
      width:1280,height:720
    });

    assert.equal(
      getHQFurniture(id).filter(o=>o.type==='desk').length,
      18
    );
  });

  test(id+': bidirectional elevator connections',()=>{
    assert.ok(areMapsConnected(id,HQ_ELEVATOR_ID));
    assert.ok(areMapsConnected(HQ_ELEVATOR_ID,id));
    assert.equal(areMapsConnected('outside',id),false);
  });

  test(id+': safe round trip',()=>{
    for(const [next,prev] of [
      [id,HQ_ELEVATOR_ID],
      [HQ_ELEVATOR_ID,id]
    ]){
      const p=getHQTravelSpawn(next,prev);
      assert.ok(p);
      assert.equal(checkHQCollision(next,p.x,p.y),false);
    }
  });

  test(id+': furniture collisions',()=>{
    for(const o of getHQFurniture(id)){
      assert.equal(checkHQCollision(
        id,o.x+o.width/2-16,o.y+o.height/2-44
      ),true);
    }
  });

  test(id+': central aisle remains clear',()=>{
    for(let y=44;y<=640;y+=16){
      assert.equal(checkHQCollision(id,624,y),false);
    }
  });

  test(id+': camera follows player',()=>{
    assert.deepEqual(getHQCamera(id,{x:1200,y:640}),{
      x:640,y:360
    });
  });

  test(id+': warp supports expanded coordinates',()=>{
    const p={x:624,y:560,direction:'down'};

    assert.deepEqual(
      findWarpSpawn(
        p,(x,y)=>checkHQCollision(id,x,y),
        1280,720
      ),
      p
    );
  });

  test(id+': save and restore map',()=>{
    const m=createMapManager({
      initialMap:'lobby',
      availableMaps:getAllMaps().map(m=>m.id)
    });

    assert.ok(m.travel(HQ_ELEVATOR_ID));
    assert.ok(m.travel(id));

    const restored=createMapManager({
      availableMaps:getAllMaps().map(m=>m.id)
    });

    assert.ok(restored.restore(m.serialize()));
    assert.equal(restored.getCurrentMapId(),id);

    const warp=createWarpStore();
    warp.visit(id);

    assert.ok(warp.has(id));

    const savedWarp=createWarpStore();
    assert.ok(savedWarp.restore(warp.serialize()));
    assert.ok(savedWarp.has(id));
  });
}