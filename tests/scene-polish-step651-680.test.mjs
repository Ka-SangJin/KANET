import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ORIGINAL_BUILDING_STYLES,
  getOriginalFacadePlan,drawOriginalBuilding,
  getSceneLighting,drawRoofDetails,
  drawPixelTreeCrown,drawCityParkDetails,
  drawWalkwayDetails,drawWaterDetails,
  drawSceneNight,drawInteriorTileDetails,
  drawCharacterShadowDetail,getPixelWalkBob
} from '../src/scene-polish.mjs';

import {
  CITY_BUILDINGS,CITY_WIDTH,CITY_HEIGHT,
  drawBuilding
} from '../src/city-world.mjs';

import {
  RESEARCH_MAP_ID,RESEARCH_SPAWN,
  RESEARCH_FACILITY_MAP_IDS,RESEARCH_FACILITY_SPAWN,
  RESEARCH_POND,RESEARCH_FACILITY_ENTRANCES,
  drawResearchDistrict,drawResearchFacility
} from '../src/research-district.mjs';

import {
  HQ_MAP_IDS,HQ_ELEVATOR_ID,getHQSpawn,
  drawHQCampus
} from '../src/hq-campus.mjs';

import {drawCharacter} from '../src/character.mjs';

function canvas(){
  const calls=[];
  let depth=0;

  return {
    calls,
    get depth(){return depth},

    save(){depth++},
    restore(){depth--},

    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isFinite));
      assert.ok(w>=0&&h>=0);

      calls.push({
        type:'rect',x,y,w,h,color:this.fillStyle
      });
    },

    fillText(text,x,y){
      assert.ok(Number.isFinite(x));
      assert.ok(Number.isFinite(y));

      calls.push({type:'text',text,x,y});
    },

    measureText(text){
      return {width:String(text).length*6};
    }
  };
}

test('All ten city buildings have original fallback styles',()=>{
  assert.equal(CITY_BUILDINGS.length,10);

  for(const building of CITY_BUILDINGS){
    assert.ok(ORIGINAL_BUILDING_STYLES[building.id]);
    assert.ok(getOriginalFacadePlan(building));
  }
});

for(const building of CITY_BUILDINGS){
  test(building.id+': centered original entrance',()=>{
    const plan=getOriginalFacadePlan(building);

    assert.equal(plan.door.interactionX,
      building.x+building.width/2);

    assert.equal(plan.door.bottom,
      building.y+building.height-3);

    assert.ok(plan.door.width>0);
    assert.ok(plan.roof.height>0);
  });

  test(building.id+': day and night fallback renderer',()=>{
    for(const hour of [6,12,18,23]){
      const ctx=canvas();

      assert.ok(drawOriginalBuilding(ctx,building,hour));
      assert.equal(ctx.depth,0);
      assert.ok(ctx.calls.some(call=>
        call.type==='text'&&call.text===building.name
      ));
    }
  });

  test(building.id+': integrated city renderer',()=>{
    const ctx=canvas();

    drawBuilding(ctx,building,12);

    assert.equal(ctx.depth,0);
    assert.ok(ctx.calls.length>10);
  });
}

test('Unrecognized building falls back to legacy renderer',()=>{
  const ctx=canvas();

  assert.equal(drawOriginalBuilding(ctx,{
    id:'unknown',x:0,y:0,width:180,height:100
  }),false);

  assert.equal(ctx.calls.length,0);
});

test('Original city dimensions unchanged',()=>{
  assert.equal(CITY_WIDTH,1920);
  assert.equal(CITY_HEIGHT,1080);
});

test('Lighting interpolates smoothly',()=>{
  for(let hour=0;hour<=24;hour+=.1){
    const light=getSceneLighting(hour);

    assert.ok(light.darkness>=0&&light.darkness<=1);
    assert.ok(light.warmth>=0&&light.warmth<=1);
    assert.ok(light.lamp>=0&&light.lamp<=1);
  }

  assert.equal(getSceneLighting(12).darkness,0);

  assert.ok(
    getSceneLighting(18).darkness<
    getSceneLighting(20).darkness
  );
});

test('Lighting handles invalid hours',()=>{
  assert.deepEqual(getSceneLighting(NaN),getSceneLighting(12));
});

test('Roof and foliage decorative renderer',()=>{
  const ctx=canvas();

  drawRoofDetails(ctx,0,0,180,60,'#667786');
  drawPixelTreeCrown(ctx,100,100);

  assert.ok(ctx.calls.length>20);
});

test('Park decorations camera culled',()=>{
  const ctx=canvas();

  drawCityParkDetails(ctx,{x:0,y:0});

  assert.equal(ctx.calls.length,0);

  drawCityParkDetails(ctx,{x:650,y:800});

  assert.ok(ctx.calls.length>0);
});

test('Walkway detail preserves original footprint',()=>{
  const ctx=canvas();

  const path={x:20,y:40,width:180,height:24};

  drawWalkwayDetails(ctx,path);

  for(const call of ctx.calls){
    assert.ok(call.x>=path.x);
    assert.ok(call.y>=path.y);
    assert.ok(call.x+call.w<=path.x+path.width);
    assert.ok(call.y+call.h<=path.y+path.height);
  }
});

test('Animated water stays inside pond',()=>{
  const a=canvas();
  const b=canvas();

  drawWaterDetails(a,RESEARCH_POND,12);
  drawWaterDetails(b,RESEARCH_POND,12.1);

  assert.notDeepEqual(a.calls,b.calls);

  for(const call of a.calls){
    assert.ok(call.x>=RESEARCH_POND.x);
    assert.ok(call.y>=RESEARCH_POND.y);

    assert.ok(call.x+call.w<=
      RESEARCH_POND.x+RESEARCH_POND.width);

    assert.ok(call.y+call.h<=
      RESEARCH_POND.y+RESEARCH_POND.height);
  }
});

test('Night overlay day and night behavior',()=>{
  const ctx=canvas();

  drawSceneNight(ctx,{x:0,y:0},12);

  assert.equal(ctx.calls.length,0);

  drawSceneNight(ctx,{x:0,y:0},23,[{x:100,y:100}]);

  assert.ok(ctx.calls.length>1);
  assert.equal(ctx.depth,0);
});

for(const hour of [0,6,12,18,23]){
  test('Research district hour '+hour,()=>{
    const ctx=canvas();
    let drawn=0;

    drawResearchDistrict(
      ctx,RESEARCH_SPAWN,()=>drawn++,
      hour,{x:0,y:300}
    );

    assert.equal(drawn,1);
    assert.equal(ctx.depth,0);
  });
}

test('Research entrance coordinates preserved',()=>{
  assert.equal(RESEARCH_MAP_ID,'research-district');

  for(const door of RESEARCH_FACILITY_ENTRANCES){
    assert.equal(door.interactionX,door.x+24);
    assert.equal(door.interactionY,door.y+44);
  }
});

for(const id of RESEARCH_FACILITY_MAP_IDS){
  test(id+': interior renderer balanced',()=>{
    const ctx=canvas();

    let drawn=0;

    assert.ok(drawResearchFacility(
      ctx,id,RESEARCH_FACILITY_SPAWN,()=>drawn++
    ));

    assert.equal(drawn,1);
    assert.equal(ctx.depth,0);
  });
}

for(const mapId of HQ_MAP_IDS){
  test(mapId+': headquarters polished renderer',()=>{
    const ctx=canvas();

    let drawn=0;

    assert.ok(drawHQCampus(
      ctx,mapId,getHQSpawn(mapId),()=>drawn++
    ));

    assert.equal(drawn,1);
    assert.equal(ctx.depth,0);
  });
}

test('Elevator indicator retains all five floor values',()=>{
  for(let floor=1;floor<=5;floor++){
    const ctx=canvas();

    drawHQCampus(
      ctx,HQ_ELEVATOR_ID,getHQSpawn(HQ_ELEVATOR_ID),
      ()=>{},floor
    );

    assert.ok(ctx.calls.some(c=>
      c.type==='text'&&c.text===floor+'F'
    ));
  }
});

test('Interior tiles remain bounded',()=>{
  const ctx=canvas();

  drawInteriorTileDetails(ctx,10,20,67,79);

  for(const call of ctx.calls){
    assert.ok(call.x>=10);
    assert.ok(call.y>=20);
    assert.ok(call.x+call.w<=77);
    assert.ok(call.y+call.h<=99);
  }
});

test('Walk frame and scale behavior preserved',()=>{
  assert.equal(getPixelWalkBob(0,2),0);
  assert.equal(getPixelWalkBob(1,2),-1);
  assert.equal(getPixelWalkBob(2,2),0);
  assert.equal(getPixelWalkBob(3,2),-1);
  assert.equal(getPixelWalkBob(1,4),-2);
});

test('Animated character shadow',()=>{
  const idle=canvas();
  const walking=canvas();

  drawCharacterShadowDetail(idle,0,0,2,0);
  drawCharacterShadowDetail(walking,0,0,2,1);

  assert.notDeepEqual(idle.calls,walking.calls);
});

for(const direction of ['down','up','left','right']){
  test(direction+': character animation renders four frames',()=>{
    for(let frame=0;frame<4;frame++){
      const ctx=canvas();

      drawCharacter(ctx,10,20,0,2,direction,frame);

      assert.ok(ctx.calls.length>20);
    }
  });
}