import test from 'node:test';
import assert from 'node:assert/strict';

import {CITY_BUILDINGS} from '../src/city-world.mjs';

import {
  getTowerCollisionRects,
  getExteriorCollisionRects
} from '../src/city-art.mjs';

import {checkOutsideCollision} from '../src/outside.mjs';

const b=CITY_BUILDINGS.find(b=>b.id==='tower');
const rectangles=getTowerCollisionRects(b);

function blocked(x,y){
  return rectangles.some(r=>
    x>=r.x&&x<r.x+r.width&&
    y>=r.y&&y<r.y+r.height
  );
}

test('Upper right transparent area is walkable',()=>{
  assert.equal(blocked(
    b.x+b.width-20,b.y+16
  ),false);
});

test('Upper left structure remains solid',()=>{
  assert.equal(blocked(
    b.x+20,b.y+16
  ),true);
});

test('Lower right structure remains solid',()=>{
  assert.equal(blocked(
    b.x+b.width-20,b.y+b.height-16
  ),true);
});

test('Main entrance structure remains solid',()=>{
  assert.equal(blocked(
    b.x+b.width/2,b.y+b.height-8
  ),true);
});

test('Collision rectangles stay inside bounds',()=>{
  for(const r of rectangles){
    assert.ok(r.x>=b.x-0.001);
    assert.ok(r.y>=b.y-0.001);
    assert.ok(r.x+r.width<=b.x+b.width+0.001);
    assert.ok(r.y+r.height<=b.y+b.height+0.001);
  }
});

test('Fallback keeps original collision',()=>{
  assert.deepEqual(getExteriorCollisionRects(b),[b]);
});

test('Other buildings remain unchanged',()=>{
  for(const building of CITY_BUILDINGS){
    if(building.id==='tower')continue;

    assert.deepEqual(
      getExteriorCollisionRects(building),
      [building]
    );
  }
});

test('Local artwork collision integration',()=>{
  const imageDescriptor=Object.getOwnPropertyDescriptor(
    globalThis,'Image'
  );
  const locationDescriptor=Object.getOwnPropertyDescriptor(
    globalThis,'location'
  );

  Object.defineProperty(globalThis,'Image',{
    configurable:true,
    value:class {
      complete=true;
      naturalWidth=208;
      naturalHeight=256;
    }
  });

  Object.defineProperty(globalThis,'location',{
    configurable:true,
    value:{hostname:'127.0.0.1'}
  });

  try{
    assert.equal(checkOutsideCollision(
      b.x+b.width-40,b.y+16-44
    ),false);

    assert.equal(checkOutsideCollision(
      b.x+b.width-40,b.y+b.height-16-44
    ),true);
  }finally{
    if(imageDescriptor){
      Object.defineProperty(
        globalThis,'Image',imageDescriptor
      );
    }else{
      delete globalThis.Image;
    }

    if(locationDescriptor){
      Object.defineProperty(
        globalThis,'location',locationDescriptor
      );
    }else{
      delete globalThis.location;
    }
  }
});