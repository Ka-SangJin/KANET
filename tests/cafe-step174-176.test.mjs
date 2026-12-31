import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

import {
  CAFE_FURNITURE,
  CAFE_SPAWN,
  CAFE_DOORS,
  checkCafeCollision,
  drawCafe
} from '../src/cafe.mjs';

test('Original furniture preserved',()=>{
  assert.equal(CAFE_FURNITURE.length,14);

  for(const id of [
    'COUNTER','CABINET',
    'SOFA01','SOFA02',
    'TABLE01','TABLE02','TABLE03',
    'CHAIR01','CHAIR02','CHAIR03','CHAIR04',
    'PLANT01','PLANT02','PLANT03'
  ]){
    assert.ok(CAFE_FURNITURE.some(o=>o.id===id),id);
  }
});

test('Safe cafe entrance',()=>{
  assert.equal(
    checkCafeCollision(CAFE_SPAWN.x,CAFE_SPAWN.y),
    false
  );
});

test('Exit remains accessible',()=>{
  assert.equal(checkCafeCollision(304,282),false);
  assert.ok(CAFE_DOORS.length);
});

test('Furniture remains collidable',()=>{
  for(const o of CAFE_FURNITURE){
    const x=o.x+o.width/2-16;
    const y=o.y+o.height/2-44;

    if(y<44)continue;

    assert.equal(checkCafeCollision(x,y),true,o.id);
  }
});

test('Central aisle remains clear',()=>{
  for(let y=128;y<=280;y+=4){
    assert.equal(checkCafeCollision(320,y),false);
  }
});

test('Cafe fallback rendering without purchased sprites',()=>{
  let playerDraws=0;

  const ctx=new Proxy({},{
    get(target,key){
      return target[key]??(()=>{});
    }
  });

  assert.doesNotThrow(()=>{
    drawCafe(
      ctx,
      {...CAFE_SPAWN,height:48},
      ()=>playerDraws++
    );
  });

  assert.equal(playerDraws,1);
});

test('Cafe private artwork installation and public exclusion policy',()=>{
  const privateRoot=new URL('../private-art/',import.meta.url);

  // Purchased artwork is intentionally excluded from public builds.
  assert.equal(
    existsSync(new URL('../dist/private-art/',import.meta.url)),
    false,
    'Private artwork must not be included in dist'
  );

  const publicCheckout=
    process.env.CI==='true'||!existsSync(privateRoot);

  if(publicCheckout){
    assert.equal(
      existsSync(privateRoot),
      false,
      'Public checkout must not contain private artwork'
    );
    return;
  }

  // Local development: verify every required purchased asset.
  for(const name of [
    'cafe-cabinet','cafe-appliance',
    'cafe-desserts','cafe-table',
    'cafe-chair','cafe-plant'
  ]){
    assert.ok(
      existsSync(new URL('limezu/shops/'+name+'.png',privateRoot)),
      name
    );
  }
});