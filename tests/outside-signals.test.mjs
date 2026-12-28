import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TRAFFIC_CYCLE,
  getTrafficSignal,
  getTrafficMovementTime,
  createOutsideTraffic, OUTSIDE_CROSSWALK,
  drawTrafficSignals
} from '../src/outside.mjs';

for(const [time,vehicle,pedestrian] of [
  [0,'green','red'],
  [11999,'green','red'],
  [12000,'yellow','red'],
  [14999,'yellow','red'],
  [15000,'red','red'],
  [16999,'red','red'],
  [17000,'red','green'],
  [26999,'red','green'],
  [27000,'red','red'],
  [28999,'red','red'],
  [29000,'green','red']
]) {
  test(`Signal phase ${time}`,()=>{
    const signal=getTrafficSignal(time);

    assert.equal(signal.vehicle,vehicle);
    assert.equal(signal.pedestrian,pedestrian);
    assert.ok(signal.remaining>0);
  });
}

test('Vehicle and pedestrian green never overlap',()=>{
  for(let time=0;time<TRAFFIC_CYCLE*3;time+=10) {
    const signal=getTrafficSignal(time);

    assert.ok(
      !(signal.vehicle==='green' &&
        signal.pedestrian==='green')
    );
  }
});

test('Vehicles slow during yellow',()=>{
  const early=getTrafficMovementTime(12500)-
    getTrafficMovementTime(12000);

  const late=getTrafficMovementTime(15000)-
    getTrafficMovementTime(14500);

  assert.ok(early>late);
});

test('Traffic movement clock stops during red',()=>{
  assert.equal(
    getTrafficMovementTime(17000),
    getTrafficMovementTime(26000)
  );
});

test('Traffic clock remains continuous between cycles',()=>{
  assert.ok(
    Math.abs(
      getTrafficMovementTime(29000)-
      getTrafficMovementTime(28999)
    )<1
  );
});

test('Crosswalk is clear during pedestrian green',()=>{
  const traffic=createOutsideTraffic();
  const left=OUTSIDE_CROSSWALK.x-2;
  const right=OUTSIDE_CROSSWALK.x+
    OUTSIDE_CROSSWALK.width+2;

  for(let time=0;time<TRAFFIC_CYCLE*100;time+=50) {
    const vehicles=traffic.advance(time);
    if(getTrafficSignal(time).pedestrian!=='green') {
      continue;
    }

    for(const v of vehicles) {
      assert.ok(
        v.x>=right || v.x+v.width<=left,
        `Crosswalk blocked at ${time}: ${v.id}`
      );
    }
  }
});

test('Invalid time is handled safely',()=>{
  for(const time of [NaN,Infinity,-1]) {
    assert.deepEqual(
      getTrafficSignal(time),
      getTrafficSignal(0)
    );
  }
});

test('Signal renderer preserves canvas state',()=>{
  let depth=0;
  let rectangles=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(){rectangles++},
    fillText(){}
  };

  for(let time=0;time<TRAFFIC_CYCLE;time+=500) {
    drawTrafficSignals(ctx,time);
    assert.equal(depth,0);
  }

  assert.ok(rectangles>100);
});