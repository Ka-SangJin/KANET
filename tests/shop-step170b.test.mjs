import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SHOP_FIXTURES,
  SHOP_SPAWN,
  checkShopCollision,
  getShopStation
} from '../src/shop-world.mjs';

const fixtures=SHOP_FIXTURES.market;

test('Ten product displays and one checkout',()=>{
  assert.equal(fixtures.length,11);

  assert.equal(
    fixtures.filter(o=>o.station==='market').length,
    10
  );
});

test('Existing fixtures preserved',()=>{
  for(const id of [
    'cold-1','cold-2','cold-3',
    'shelf-1','shelf-2','shelf-3',
    'checkout'
  ]){
    assert.ok(fixtures.some(o=>o.id===id),id);
  }
});

test('Display artwork variety',()=>{
  const types=new Set(fixtures.map(o=>o.art));
  assert.ok(types.size>=7);
});

test('All fixture IDs unique',()=>{
  assert.equal(
    new Set(fixtures.map(o=>o.id)).size,
    fixtures.length
  );
});

test('Fixtures stay within room boundaries',()=>{
  for(const o of fixtures){
    assert.ok(o.x>=36,o.id);
    assert.ok(o.y>=56,o.id);
    assert.ok(o.x+o.width<=604,o.id);
    assert.ok(o.y+o.height<=330,o.id);
  }
});

test('Fixtures never overlap',()=>{
  for(let i=0;i<fixtures.length;i++){
    for(let j=i+1;j<fixtures.length;j++){
      const a=fixtures[i];
      const b=fixtures[j];

      const overlap=
        a.x<b.x+b.width &&
        a.x+a.width>b.x &&
        a.y<b.y+b.height &&
        a.y+a.height>b.y;

      assert.equal(overlap,false,a.id+' / '+b.id);
    }
  }
});

test('Original player spawn remains safe',()=>{
  assert.equal(
    checkShopCollision('market',SHOP_SPAWN.x,SHOP_SPAWN.y),
    false
  );

  assert.equal(getShopStation('market',SHOP_SPAWN),null);
});

test('Entrance and lower central aisle remain open',()=>{
  for(let y=218;y<=282;y+=4){
    assert.equal(
      checkShopCollision('market',304,y),
      false,
      'Blocked at y='+y
    );
  }
});

for(const o of fixtures){
  test(o.id+': physical collision',()=>{
    assert.equal(
      checkShopCollision(
        'market',
        o.x+o.width/2-16,
        o.y+o.height/2-44
      ),
      true
    );
  });

  if(o.station==='market'){
    test(o.id+': shopping interaction accessible',()=>{
      const player={
        x:o.x+o.width/2-16,
        y:o.y+o.height+12-44
      };

      assert.equal(
        checkShopCollision('market',player.x,player.y),
        false
      );

      assert.equal(
        getShopStation('market',player),
        'market'
      );
    });
  }
}