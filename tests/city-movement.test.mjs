import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getJunctionStops,
  createCityPedestrians
} from '../src/city-movement.mjs';

import {
  CITY_JUNCTIONS,
  getJunctionSignal
} from '../src/city-expansion.mjs';

import {
  createOutsideTraffic,
  checkOutsideCollision
} from '../src/outside.mjs';

test('Intersection stop positions',()=>{
  for(const lane of [0,1]) {
    for(let time=0;time<32000;time+=100) {
      const stops=getJunctionStops(
        {lane,width:52},time
      );

      const expected=CITY_JUNCTIONS.filter(
        j=>getJunctionSignal(j.id,time)
          .horizontal!=='green'
      ).length;

      assert.equal(stops.length,expected);

      assert.ok(stops.every(
        s=>Number.isFinite(s)&&s>=0
      ));
    }
  }
});

test('Traffic remains operational',()=>{
  const traffic=createOutsideTraffic();

  for(let time=0;time<=180000;time+=100) {
    const cars=traffic.advance(time);

    assert.equal(cars.length,12);

    for(const c of cars) {
      assert.ok(Number.isFinite(c.x));
      assert.ok(Number.isFinite(c.y));
      assert.ok(c.velocity>=0);
    }
  }
});

test('No overlapping traffic',()=>{
  const traffic=createOutsideTraffic();

  for(let time=0;time<=180000;time+=100) {
    const cars=traffic.advance(time);

    for(let i=0;i<cars.length;i++) {
      for(let j=i+1;j<cars.length;j++) {
        const a=cars[i];
        const b=cars[j];

        if(a.lane!==b.lane) continue;

        assert.ok(
          a.x+a.width<=b.x+.001 ||
          b.x+b.width<=a.x+.001,
          `${a.id}/${b.id} at ${time}`
        );
      }
    }
  }
});

test('Citizens are generated',()=>{
  const citizens=createCityPedestrians(
    checkOutsideCollision
  );

  assert.ok(
    citizens.getPositions(0).length>=3
  );
});

test('Citizens move',()=>{
  const citizens=createCityPedestrians(
    checkOutsideCollision
  );

  const before=citizens.getPositions(0);
  const after=citizens.getPositions(1000);

  assert.ok(before.some((c,i)=>
    c.x!==after[i].x||c.y!==after[i].y
  ));
});

test('Citizen routes avoid static obstacles',()=>{
  const citizens=createCityPedestrians(
    checkOutsideCollision
  );

  for(let time=0;time<=180000;time+=100) {
    for(const c of citizens.getPositions(time)) {
      assert.equal(
        checkOutsideCollision(c.x,c.y),
        false,
        `${c.id} at ${time}`
      );
    }
  }
});

test('Citizen movement is deterministic',()=>{
  const citizens=createCityPedestrians(
    checkOutsideCollision
  );

  assert.deepEqual(
    citizens.getPositions(5000),
    citizens.getPositions(5000)
  );
});