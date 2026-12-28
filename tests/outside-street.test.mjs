import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_OFFSET_X, HQ_OFFSET_Y,
  OUTSIDE_ROAD,
  OUTSIDE_CROSSWALK,
  getOutsideSurface,
  drawOutsideStreet,
  checkOutsideCollision
} from '../src/outside.mjs';

for (const [x,y,expected] of [
  [100,100,'ground'],
  [100,220,'sidewalk'],
  [100,250,'road'],
  [320,250,'crosswalk'],
  [320,300,'crosswalk'],
  [100,330,'sidewalk'],
  [100,350,'ground'],
  [288,238,'crosswalk'],
  [352,238,'road'],
  [320,314,'sidewalk'],
  [-1,100,null],
  [1920,100,null],
  [100,1080,null],
  [NaN,100,null],
  [100,Infinity,null]
]) {
  test(`Surface ${x},${y}: ${expected}`, () => {
    const validSample=expected!==null;
    assert.equal(getOutsideSurface(
      validSample?x+HQ_OFFSET_X:x,
      validSample?y+HQ_OFFSET_Y:y
    ),expected);
  });
}

test('Road geometry is immutable', () => {
  assert.ok(Object.isFrozen(OUTSIDE_ROAD));
  assert.ok(Object.isFrozen(OUTSIDE_CROSSWALK));
});

test('Crosswalk spans entire road', () => {
  assert.equal(OUTSIDE_CROSSWALK.y,OUTSIDE_ROAD.y);
  assert.equal(
    OUTSIDE_CROSSWALK.height,
    OUTSIDE_ROAD.height
  );
});

test('Crosswalk is walkable', () => {
  for (let y = 190; y <= 290; y += 2) {
    assert.equal(checkOutsideCollision(304+HQ_OFFSET_X,y+HQ_OFFSET_Y),false);
  }
});

test('Street renderer preserves canvas state', () => {
  let depth = 0;
  let rectangles = 0;

  const ctx = {
    save(){depth++},
    restore(){depth--},
    fillRect(){rectangles++}
  };

  drawOutsideStreet(ctx);

  assert.equal(depth,0);
  assert.ok(rectangles > 300);
});