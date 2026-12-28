import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OUTSIDE_ROAD,
  OUTSIDE_VEHICLES,
  getOutsideVehicles,
  drawOutsideVehicle,
  drawOutsideTraffic
} from '../src/outside.mjs';

test('Twelve vehicles are registered',()=>{
  assert.equal(OUTSIDE_VEHICLES.length,12);
});

test('Vehicle definitions are immutable',()=>{
  assert.ok(Object.isFrozen(OUTSIDE_VEHICLES));

  for(const vehicle of OUTSIDE_VEHICLES) {
    assert.ok(Object.isFrozen(vehicle));
  }
});

test('Vehicle IDs are unique',()=>{
  assert.equal(
    new Set(OUTSIDE_VEHICLES.map(v=>v.id)).size,
    12
  );
});

test('Both traffic directions exist',()=>{
  const vehicles=getOutsideVehicles(0);

  assert.equal(
    vehicles.filter(v=>v.direction===1).length,6
  );

  assert.equal(
    vehicles.filter(v=>v.direction===-1).length,6
  );
});

test('Vehicles move in correct directions',()=>{
  const first=getOutsideVehicles(0);
  const second=getOutsideVehicles(1000);

  for(let i=0;i<first.length;i++) {
    assert.equal(
      second[i].x-first[i].x,
      first[i].speed*first[i].direction
    );
  }
});

test('Traffic remains within lane bounds',()=>{
  for(let time=0;time<120000;time+=100) {
    for(const v of getOutsideVehicles(time)) {
      assert.ok(v.y>=OUTSIDE_ROAD.y+6);
      assert.ok(v.y+v.height<=OUTSIDE_ROAD.y+70);
      assert.ok(v.x>=-110);
      assert.ok(v.x<=2010);
    }
  }
});

test('Vehicles maintain spacing',()=>{
  for(let time=0;time<120000;time+=100) {
    const vehicles=getOutsideVehicles(time);

    for(const lane of [0,1]) {
      const cars=vehicles
        .filter(v=>v.lane===lane)
        .sort((a,b)=>a.x-b.x);

      for(let i=1;i<cars.length;i++) {
        assert.ok(
          cars[i].x-cars[i-1].x>=
          cars[i-1].width
        );
      }
    }
  }
});

test('Invalid time values are safe',()=>{
  for(const time of [NaN,Infinity,-100]) {
    assert.deepEqual(
      getOutsideVehicles(time),
      getOutsideVehicles(0)
    );
  }
});

test('Traffic generation is deterministic',()=>{
  assert.deepEqual(
    getOutsideVehicles(12345),
    getOutsideVehicles(12345)
  );
});

test('Vehicle renderer preserves canvas state',()=>{
  let depth=0;
  let rectangles=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){rectangles++}
  };

  for(const v of getOutsideVehicles(0)) {
    drawOutsideVehicle(ctx,v);
  }

  assert.equal(depth,0);
  assert.ok(rectangles>100);
});

test('Traffic renderer works over time',()=>{
  let depth=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){}
  };

  for(let time=0;time<60000;time+=500) {
    drawOutsideTraffic(ctx,time);
    assert.equal(depth,0);
  }
});