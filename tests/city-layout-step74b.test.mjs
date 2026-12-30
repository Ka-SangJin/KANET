import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CITY_WIDTH,
  CITY_HEIGHT,
  CITY_BUILDINGS,
  CITY_TREES,
  CITY_WALKWAYS,
  getCityLayers
} from '../src/city-world.mjs';

import {
  CITY_AVENUES,
  CITY_JUNCTIONS,
  CITY_DECORATIONS
} from '../src/city-expansion.mjs';

import {
  createCityPedestrians
} from '../src/city-movement.mjs';

import {
  OUTSIDE_ROAD,
  OUTSIDE_SPAWN,
  OUTSIDE_DOORS,
  OUTSIDE_OBSTACLES,
  OUTSIDE_LANDSCAPE,
  TRAFFIC_SIGNAL_OBSTACLES,
  checkOutsideCollision,
  getOutsideSurface,
  createOutsideTraffic
} from '../src/outside.mjs';

const roads=[
  OUTSIDE_ROAD,
  ...CITY_AVENUES
];

const objects=[
  ...CITY_BUILDINGS,
  ...CITY_TREES,
  ...CITY_DECORATIONS,
  ...OUTSIDE_OBSTACLES,
  ...OUTSIDE_LANDSCAPE,
  ...TRAFFIC_SIGNAL_OBSTACLES
];

const overlap=(a,b)=>
  a.x<b.x+b.width&&
  a.x+a.width>b.x&&
  a.y<b.y+b.height&&
  a.y+a.height>b.y;

const noRoad=o=>assert.ok(
  !roads.some(r=>overlap(o,r)),
  'Road overlap: '+JSON.stringify(o)
);

test('Original city content preserved',()=>{
  assert.equal(CITY_WIDTH,1920);
  assert.equal(CITY_HEIGHT,1080);
  assert.equal(CITY_BUILDINGS.length, 10);
  assert.equal(CITY_TREES.length,15);
  assert.equal(CITY_DECORATIONS.length,46);

  assert.equal(
    new Set(CITY_BUILDINGS.map(b=>b.id)).size,10
  );

  const cafe=CITY_BUILDINGS.find(b=>b.id==='cafe');

  assert.equal(cafe.x+cafe.width/2,529);
  assert.equal(cafe.y+cafe.height,618);
  assert.ok(cafe.height>=118);
  assert.equal(cafe.width,184);
  assert.equal(cafe.height,148);

  assert.ok(
    OUTSIDE_DOORS.some(d=>d.destination==='lobby')
  );

  assert.equal(
    checkOutsideCollision(OUTSIDE_SPAWN.x,OUTSIDE_SPAWN.y),
    false
  );
});

test('Three continuous vertical roads',()=>{
  assert.equal(CITY_AVENUES.length,3);

  for(const r of CITY_AVENUES){
    assert.equal(r.y,0);
    assert.equal(r.height,CITY_HEIGHT);
    assert.ok(r.x>=0&&r.x+r.width<=CITY_WIDTH);
    assert.ok(overlap(r,OUTSIDE_ROAD));
  }
});

test('Static objects never overlap roads',()=>{
  for(const o of objects) noRoad(o);
});

test('Tree canopies never overlap roads',()=>{
  for(const t of CITY_TREES){
    noRoad({
      id:t.id,
      x:t.x-9,
      y:t.y-29,
      width:40,
      height:48
    });
  }
});

test('Building and tree graphics clear of roads',()=>{
  let count=0;

  const ctx={
    save(){},
    restore(){},
    fillText(){},

    fillRect(x,y,width,height){
      count++;
      noRoad({x,y,width,height});
    }
  };

  for(let y=0;y<=720;y+=360){
    for(let x=0;x<=1280;x+=320){
      for(const layer of getCityLayers(ctx,{x,y})){
        layer.draw();
      }
    }
  }

  assert.ok(count>1000);
});

test('Ten accessible building entrances',()=>{
  assert.equal(CITY_WALKWAYS.length, 10);

  for(const p of CITY_WALKWAYS){
    const b=CITY_BUILDINGS.find(b=>b.id===p.id);
    const r=CITY_AVENUES.find(r=>r.id===p.roadId);

    const center=b.x+b.width/2;

    const curb=p.side==='left'
      ?r.x-10
      :r.x+r.width+10;

    assert.ok(overlap(p,{
      x:center-1,y:p.y,width:2,height:p.height
    }));

    assert.equal(
      p.side==='left'?p.x+p.width:p.x,
      curb
    );

    assert.ok(!objects.some(o=>overlap(o,p)),p.id);

    noRoad(p);

    assert.equal(
      checkOutsideCollision(center-16,b.y+b.height-40),
      false,p.id
    );

    const y=p.y+12;

    assert.equal(
      getOutsideSurface(center,y),
      'sidewalk'
    );

    const n=Math.ceil(Math.abs(center-curb));

    for(let i=0;i<=n;i++){
      const x=center+(curb-center)*i/Math.max(1,n);

      assert.equal(
        checkOutsideCollision(x-16,y-44),
        false,p.id
      );
    }
  }
});

test('Intersection and crosswalk classification',()=>{
  for(const j of CITY_JUNCTIONS){
    assert.equal(
      getOutsideSurface(j.x-15,j.y+20),
      'crosswalk'
    );

    assert.equal(
      getOutsideSurface(j.x+j.width+15,j.y+20),
      'crosswalk'
    );

    assert.equal(
      getOutsideSurface(j.x+j.width/2,j.y+20),
      'road'
    );

    assert.equal(
      getOutsideSurface(j.x+j.width/2,700),
      'crosswalk'
    );

    assert.equal(
      getOutsideSurface(j.x+j.width/2,806),
      'crosswalk'
    );
  }
});

test('Ten citizens walk safely',()=>{
  const city=createCityPedestrians(
    checkOutsideCollision
  );

  const first=city.getPositions(0);

  assert.equal(first.length,10);

  for(let t=0;t<=120000;t+=100){
    for(const c of city.getPositions(t)){
      assert.equal(
        checkOutsideCollision(c.x,c.y),
        false,c.id
      );

      noRoad({
        id:c.id,
        x:c.x+8,
        y:c.y+40,
        width:16,
        height:8
      });
    }
  }

  assert.ok(
    city.getPositions(1000).every(
      (c,i)=>c.x!==first[i].x
    )
  );
});

test('Twelve vehicles avoid static obstacles',()=>{
  const traffic=createOutsideTraffic();

  for(let t=0;t<=120000;t+=250){
    const cars=traffic.advance(t);

    assert.equal(cars.length,12);

    for(const c of cars){
      assert.ok(
        !objects.some(o=>overlap(c,o)),
        c.id
      );
    }
  }
});