
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_BUILDING,HQ_BOTTOM,HQ_PARKING,HQ_FORECOURT,
  HQ_ENTRANCE,isHQNight,drawHQBuilding,drawHQForecourt
} from '../src/hq-world.mjs';

import {
  OUTSIDE_OBSTACLES,OUTSIDE_SPAWN,
  OUTSIDE_DOORS,OUTSIDE_LANDSCAPE,OUTSIDE_ROAD,
  TRAFFIC_SIGNAL_OBSTACLES,checkOutsideCollision,
  getOutsideSurface
} from '../src/outside.mjs';

import {
  CITY_BUILDINGS,CITY_WALKWAYS,CITY_TREES
} from '../src/city-world.mjs';

import {
  CITY_AVENUES,CITY_DECORATIONS
} from '../src/city-expansion.mjs';

import {findNearestDoor} from '../src/door-system.mjs';

const overlap=(a,b)=>
  a.x<b.x+b.width&&a.x+a.width>b.x&&
  a.y<b.y+b.height&&a.y+a.height>b.y;

test('HQ area exceeds twice the previous headquarters',()=>{
  assert.ok(HQ_BUILDING.width*HQ_BUILDING.height>352*120*2);
});

test('HQ is the largest building in the city by area',()=>{
  const area=HQ_BUILDING.width*HQ_BUILDING.height;

  for(const b of CITY_BUILDINGS)
    assert.ok(area>b.width*b.height,b.id);
});

test('HQ collision follows its visible building footprint',()=>{
  assert.deepEqual(OUTSIDE_OBSTACLES[0],HQ_BUILDING);

  for(let x=HQ_BUILDING.x+16;
      x<HQ_BUILDING.x+HQ_BUILDING.width-16;x+=16){

    for(let y=HQ_BUILDING.y+8;y<HQ_BOTTOM-8;y+=16)
      assert.equal(checkOutsideCollision(x-16,y-44),true);
  }
});

test('HQ never overlaps other buildings or walkways',()=>{
  for(const o of [...CITY_BUILDINGS,...CITY_WALKWAYS])
    assert.ok(!overlap(HQ_BUILDING,o),o.id);
});

test('HQ and landscape do not overlap roads',()=>{
  for(const o of [HQ_BUILDING,HQ_FORECOURT,...OUTSIDE_LANDSCAPE]){
    for(const road of [OUTSIDE_ROAD,...CITY_AVENUES])
      assert.ok(!overlap(o,road),o.id);
  }
});

test('All 15 landscape objects preserved',()=>{
  assert.equal(OUTSIDE_LANDSCAPE.length,15);

  for(const o of OUTSIDE_LANDSCAPE)
    assert.ok(!overlap(o,HQ_BUILDING),o.id);
});

test('HQ does not overlap existing city decorations',()=>{
  for(const o of [...CITY_TREES,...CITY_DECORATIONS])
    assert.ok(!overlap(HQ_BUILDING,o),o.id);
});

test('Lobby exit spawn is safe',()=>{
  assert.equal(
    checkOutsideCollision(OUTSIDE_SPAWN.x,OUTSIDE_SPAWN.y),
    false
  );

  assert.equal(findNearestDoor(OUTSIDE_SPAWN,'outside'),null);
});

test('Main entrance is approachable',()=>{
  const p={
    x:HQ_ENTRANCE.interactionX-16,
    y:HQ_ENTRANCE.interactionY-36
  };

  assert.equal(checkOutsideCollision(p.x,p.y),false);
  assert.equal(findNearestDoor(p,'outside')?.destination,'lobby');
  assert.equal(OUTSIDE_DOORS[0].interactionY,HQ_BOTTOM);
});

test('Entrance walkway to crosswalk is unobstructed',()=>{
  for(let y=HQ_BOTTOM-40;y<=OUTSIDE_ROAD.y;y+=2)
    assert.equal(checkOutsideCollision(944,y),false);
});

test('Four parking bays remain outside driving lanes',()=>{
  assert.equal(HQ_PARKING.length,4);

  const obstacles=[
    HQ_BUILDING,...OUTSIDE_LANDSCAPE,
    ...TRAFFIC_SIGNAL_OBSTACLES,
    ...CITY_BUILDINGS,...CITY_DECORATIONS,
    OUTSIDE_ROAD,...CITY_AVENUES
  ];

  for(const p of HQ_PARKING){
    assert.ok(p.y>=HQ_BOTTOM);
    assert.equal(getOutsideSurface(p.x+12,p.y+15),'sidewalk');

    for(const o of obstacles)
      assert.ok(!overlap(p,o),p.id);
  }
});

test('Day and night boundaries',()=>{
  assert.equal(isHQNight(5),true);
  assert.equal(isHQNight(6),false);
  assert.equal(isHQNight(12),false);
  assert.equal(isHQNight(18),true);
});

test('HQ renders sign and balanced canvas state',()=>{
  const labels=[];
  let rectangles=0;
  let depth=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){rectangles++},
    fillText(v){labels.push(v)}
  };

  drawHQBuilding(ctx,12);
  drawHQForecourt(ctx);

  assert.equal(depth,0);
  assert.ok(rectangles>300);
  assert.ok(labels.includes('KANET'));
  assert.equal(labels.filter(x=>x==='P').length,4);
});

test('Day and night use different facade lighting',()=>{
  function colors(hour){
    const result=[];

    const ctx={
      save(){},
      restore(){},
      fillRect(){result.push(this.fillStyle)},
      fillText(){}
    };

    drawHQBuilding(ctx,hour);
    return result;
  }

  assert.notDeepEqual(colors(12),colors(22));
});
