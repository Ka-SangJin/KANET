import test from 'node:test';
import assert from 'node:assert/strict';

import {CITY_BUILDINGS,CITY_OBSTACLES,drawBuilding}
  from '../src/city-world.mjs';

import {
  getExteriorBuildingPlan,
  CITY_DISTRICT_GROUNDS
} from '../src/city-art.mjs';

import {CITY_AVENUES} from '../src/city-expansion.mjs';

import {
  OUTSIDE_OBSTACLES,
  OUTSIDE_ROAD,
  checkOutsideCollision
} from '../src/outside.mjs';

const buildings=[
  ...CITY_BUILDINGS,
  {...OUTSIDE_OBSTACLES[0],id:'company'}
];

const overlap=(a,b)=>
  a.x<b.x+b.width&&a.x+a.width>b.x&&
  a.y<b.y+b.height&&a.y+a.height>b.y;

for(const b of buildings){
  test(b.id+' modular geometry',()=>{
    const p=getExteriorBuildingPlan(b);

    if(b.id==='restaurant'){
      assert.equal(p,null);

      const rectangles=[];
      const labels=[];

      let depth=0;

      const ctx={
        save(){depth++;},
        restore(){depth--;},

        fillRect(x,y,w,h){
          rectangles.push({x,y,w,h});
        },

        fillText(text){
          labels.push(text);
        }
      };

      drawBuilding(ctx,b,12);

      assert.ok(rectangles.length>20);
      assert.ok(labels.includes('KANET BISTRO'));
      assert.equal(depth,0);

      assert.equal(checkOutsideCollision(
        b.x+b.width/2-16,
        b.y+b.height-40
      ),false);

      return;
    }

    assert.ok(p);
    assert.ok(p.parts.length>=1);

    let x=b.x;

    for(const a of p.parts){
      assert.ok(Math.abs(a.x-x)<0.001);
      assert.ok(a.width>0);
      assert.ok(Math.abs(a.height-b.height)<0.001);
      x+=a.width;
    }

    assert.ok(Math.abs(x-b.x-b.width)<0.001);
    assert.equal(p.entranceX,b.x+b.width/2);

    assert.equal(checkOutsideCollision(
      p.entranceX-16,p.entranceY-40
    ),false);
  });

  test(b.id+' driving lanes clear',()=>{
    for(const r of [OUTSIDE_ROAD,...CITY_AVENUES]){
      assert.equal(overlap(b,r),false);
    }
  });
}

test('Original source sprites are not repeated in full',()=>{
  for(const b of buildings){
    const p=getExteriorBuildingPlan(b);

    if(b.id==='restaurant'){
      assert.equal(p,null);
      continue;
    }

    assert.ok(p);

    if(b.id==='home')continue;

    assert.ok(p.parts.some(a=>a.kind==='module'));
    assert.ok(p.parts.filter(a=>a.kind==='base').length>=2);
  }
});

test('Buildings never overlap each other',()=>{
  for(let i=0;i<buildings.length;i++){
    for(let j=i+1;j<buildings.length;j++){
      assert.equal(overlap(buildings[i],buildings[j]),false);
    }
  }
});

test('Landscaping remains outside roads',()=>{
  for(const lot of CITY_DISTRICT_GROUNDS){
    for(const road of [OUTSIDE_ROAD,...CITY_AVENUES]){
      assert.equal(overlap(lot,road),false);
    }
  }
});

test('Building collision objects preserved',()=>{
  for(const b of CITY_BUILDINGS){
    assert.ok(CITY_OBSTACLES.includes(b));
  }
});

test('Company and tower have wider facades',()=>{
  assert.equal(OUTSIDE_OBSTACLES[0].width,544);
  assert.equal(CITY_BUILDINGS.find(b=>b.id==='tower').width,392);
});