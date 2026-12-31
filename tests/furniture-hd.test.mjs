import {drawDepthSorted} from '../src/office-rendering.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as furniture from '../src/furniture-hd.mjs';

const definitions = [
  ['Desk',       0,  0, 98, 54],
  ['Computer',   0,  0, 40, 35],
  ['Chair',      0,  0, 30, 30],
  ['Plant',     -3, -7, 27, 31],
  ['Server',     0,  0, 37, 50],
  ['Cup',        0,  0, 12, 12],
  ['Paper',      0,  0, 18, 22]
];

function capture(name,x=0,y=0) {
  const calls=[];

  const ctx={
    fillStyle:'',
    fillRect(x,y,w,h) {
      calls.push({
        x,y,w,h,color:this.fillStyle
      });
    }
  };

  furniture[`draw${name}HD`](ctx,x,y);

  return calls;
}

for(const [name,minX,minY,maxX,maxY] of definitions) {
  test(`${name}: valid geometry and palette`,()=>{
    const calls=capture(name);

    assert.ok(calls.length>=10);

    for(const p of calls) {
      assert.ok(
        [p.x,p.y,p.w,p.h].every(Number.isFinite)
      );

      assert.ok(p.w>0 && p.h>0);

      assert.ok(
        /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(p.color)
      );

      assert.ok(p.x>=minX);
      assert.ok(p.y>=minY);
      assert.ok(p.x+p.w<=maxX);
      assert.ok(p.y+p.h<=maxY);
    }
  });

  test(`${name}: material color variation`,()=>{
    assert.ok(
      new Set(capture(name).map(p=>p.color)).size>=6
    );
  });

  test(`${name}: deterministic rendering`,()=>{
    const expected=capture(name);

    for(let i=0;i<100;i++) {
      assert.deepEqual(capture(name),expected);
    }
  });

  test(`${name}: position independent`,()=>{
    const original=capture(name);
    const moved=capture(name,100,200);

    assert.equal(original.length,moved.length);

    for(let i=0;i<original.length;i++) {
      assert.ok(
        Math.abs(moved[i].x-original[i].x-100)<1e-8
      );

      assert.ok(
        Math.abs(moved[i].y-original[i].y-200)<1e-8
      );

      assert.equal(moved[i].w,original[i].w);
      assert.equal(moved[i].h,original[i].h);
      assert.equal(moved[i].color,original[i].color);
    }
  });
}

const office=readFileSync(
  new URL('../src/office.mjs',import.meta.url),
  'utf8'
);

for(const [name] of definitions) {
  test(`${name}: office renderer connected`,()=>{
    assert.ok(
      office.includes(`draw${name}HD(ctx, x, y);`)
    );
  });
}

test('Deployment module registered',()=>{
  const build=readFileSync(
    new URL('../tools/build.mjs',import.meta.url),
    'utf8'
  );

  assert.ok(build.includes('furniture-hd.mjs'));
});

test('Existing furniture depth ordering preserved',()=>{
  const rendering=readFileSync(
    new URL('../src/office-rendering.mjs',import.meta.url),
    'utf8'
  );

  assert.ok(
    /drawOfficeDepthLayer\s*\(\s*\{/.test(office),
    'Office depth layer must be connected'
  );

  assert.ok(
    /drawDepthSorted\(\s*objects\s*\)/.test(rendering),
    'Depth layer must invoke depth sorting'
  );

  const order=[];

  drawDepthSorted([
    {depth:80,draw:()=>order.push('front')},
    {depth:20,draw:()=>order.push('back')},
    {depth:50,draw:()=>order.push('middle-a')},
    {depth:50,draw:()=>order.push('middle-b')}
  ]);

  assert.deepEqual(order,[
    'back','middle-a','middle-b','front'
  ]);
});