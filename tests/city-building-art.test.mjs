import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CITY_BUILDINGS,
  drawBuilding
} from '../src/city-world.mjs';

function render(building) {
  const calls=[];
  let depth=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isFinite));
      assert.ok(w>=0 && h>=0);
      calls.push([x,y,w,h,this.fillStyle]);
    },
    fillText(text,x,y){
      calls.push([text,x,y]);
    }
  };

  drawBuilding(ctx,building);

  assert.equal(depth,0);
  assert.ok(calls.length>20);

  return calls;
}

for(const building of CITY_BUILDINGS) {
  test(`${building.id} exterior renders`,()=>{
    render(building);
  });
}

test('Building exteriors have distinct designs',()=>{
  const signatures=CITY_BUILDINGS.map(b=>
    JSON.stringify(render({...b,x:0,y:0}))
  );

  assert.equal(
    new Set(signatures).size,
    CITY_BUILDINGS.length
  );
});