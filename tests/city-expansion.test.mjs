import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CITY_AVENUES,
  CITY_JUNCTIONS,
  CITY_DECORATIONS,
  getJunctionSignal,
  getExtendedSurface,
  drawCityRoadNetwork,
  drawJunctionSignals,
  getDecorationLayers,
  drawCityNight
} from '../src/city-expansion.mjs';

import {
  CITY_BUILDINGS
} from '../src/city-world.mjs';

import {
  checkOutsideCollision,
  OUTSIDE_SPAWN
} from '../src/outside.mjs';

test('Three avenues and junctions',()=>{
  assert.equal(CITY_AVENUES.length,3);
  assert.equal(CITY_JUNCTIONS.length,3);
});

test('Traffic signal safety',()=>{
  for(const j of CITY_JUNCTIONS) {
    for(let time=0;time<64000;time+=100) {
      const s=getJunctionSignal(j.id,time);

      assert.ok(
        s.horizontal==='red'||s.vertical==='red'
      );

      if(s.pedestrian==='green') {
        assert.equal(s.horizontal,'red');
        assert.equal(s.vertical,'red');
      }
    }
  }
});

test('Roads do not overlap buildings',()=>{
  for(const r of CITY_AVENUES) {
    for(const b of CITY_BUILDINGS) {
      assert.ok(!(
        r.x<b.x+b.width &&
        r.x+r.width>b.x &&
        r.y<b.y+b.height &&
        r.y+r.height>b.y
      ),`${r.id}: ${b.id}`);
    }
  }
});

test('Road surface detection',()=>{
  for(const r of CITY_AVENUES) {
    assert.equal(
      getExtendedSurface(r.x+10,100),
      'road'
    );
  }
});

test('Crosswalk detection',()=>{
  for(const r of CITY_AVENUES) {
    assert.equal(
      getExtendedSurface(r.x+10,700),
      'crosswalk'
    );
  }
});

test('Decoration IDs are unique',()=>{
  assert.equal(
    new Set(CITY_DECORATIONS.map(o=>o.id)).size,
    CITY_DECORATIONS.length
  );
});

test('Decoration collision',()=>{
  for(const o of CITY_DECORATIONS) {
    assert.equal(
      checkOutsideCollision(
        o.x+o.width/2-16,
        o.y+o.height/2-44
      ),
      true,
      o.id
    );
  }
});

test('HQ spawn remains safe',()=>{
  assert.equal(
    checkOutsideCollision(
      OUTSIDE_SPAWN.x,
      OUTSIDE_SPAWN.y
    ),
    false
  );
});

test('City rendering',()=>{
  let depth=0;
  let draws=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){draws++},
    fillText(){draws++},
    createRadialGradient(){
      return {addColorStop(){}};
    }
  };

  drawCityRoadNetwork(ctx);
  drawJunctionSignals(ctx,12000);

  for(const layer of getDecorationLayers(
    ctx,{x:0,y:500},22
  )) layer.draw();

  drawCityNight(ctx,{x:0,y:500},22);

  assert.equal(depth,0);
  assert.ok(draws>200);
});