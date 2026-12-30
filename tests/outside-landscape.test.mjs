import {HQ_BOTTOM} from '../src/hq-world.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_OFFSET_X, HQ_OFFSET_Y,
  OUTSIDE_LANDSCAPE,
  OUTSIDE_SPAWN,
  checkOutsideCollision,
  drawOutsideLandscape
} from '../src/outside.mjs';

test('Landscape contains 15 objects',()=>{
  assert.equal(OUTSIDE_LANDSCAPE.length,15);
});

test('Landscape objects are immutable',()=>{
  assert.ok(Object.isFrozen(OUTSIDE_LANDSCAPE));

  for(const obj of OUTSIDE_LANDSCAPE) {
    assert.ok(Object.isFrozen(obj));
  }
});

test('Landscape IDs are unique',()=>{
  assert.equal(
    new Set(OUTSIDE_LANDSCAPE.map(o=>o.id)).size,
    OUTSIDE_LANDSCAPE.length
  );
});

for(const obj of OUTSIDE_LANDSCAPE) {
  test(`${obj.id} blocks movement`,()=>{
    assert.equal(
      checkOutsideCollision(
        obj.x+obj.width/2-16,
        obj.y+obj.height/2-44
      ),
      true
    );
  });
}

test('Outdoor spawn remains safe',()=>{
  assert.equal(
    checkOutsideCollision(
      OUTSIDE_SPAWN.x,
      OUTSIDE_SPAWN.y
    ),
    false
  );
});

test('Central entrance path remains clear',()=>{
  for(let y=Math.ceil(HQ_BOTTOM-HQ_OFFSET_Y-40);y<=312;y+=2) {
    assert.equal(checkOutsideCollision(304+HQ_OFFSET_X,y+HQ_OFFSET_Y),false);
  }
});

test('Landscape renderer draws player once',()=>{
  let calls=0;
  let rectangles=0;
  let depth=0;

  const ctx={
    save(){depth++},
    restore(){depth--},
    translate(){},
    scale(){},
    drawImage(){},
    fillRect(){rectangles++},
    fillText(){}
  };

  drawOutsideLandscape(
    ctx,
    {...OUTSIDE_SPAWN},
    ()=>calls++
  );

  assert.equal(calls,1);
  assert.equal(depth,0);
  assert.ok(rectangles>500);
});

test('Landscape renders without player',()=>{
  const ctx={
    save(){},
    restore(){},
    translate(){},
    scale(){},
    drawImage(){},
    fillRect(){},
    fillText(){}
  };

  assert.doesNotThrow(
    ()=>drawOutsideLandscape(ctx,null)
  );
});