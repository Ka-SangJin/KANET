import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_FIXTURES,
  SHOP_SPAWN,
  checkShopCollision,
  getShopStation
} from '../src/shop-world.mjs';

function reachable(map){
  const start={
    x:SHOP_SPAWN.x,
    y:SHOP_SPAWN.y
  };

  const queue=[start];
  const visited=new Set([`${start.x},${start.y}`]);

  for(let i=0;i<queue.length;i++){
    const p=queue[i];

    for(const [dx,dy] of [[4,0],[-4,0],[0,4],[0,-4]]){
      const x=p.x+dx;
      const y=p.y+dy;
      const key=`${x},${y}`;

      if(visited.has(key))continue;
      if(checkShopCollision(map,x,y))continue;

      visited.add(key);
      queue.push({x,y});
    }
  }

  return queue;
}

for(const map of ['market','shops']){
  const fixtures=SHOP_FIXTURES[map];
  const positions=reachable(map);

  test(map+': spawn stays clear',()=>{
    assert.equal(
      checkShopCollision(map,SHOP_SPAWN.x,SHOP_SPAWN.y),
      false
    );
  });

  test(map+': no overlapping furniture',()=>{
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

  test(map+': exit reachable',()=>{
    assert.ok(positions.some(p=>
      Math.abs(p.x-304)<=4 &&
      Math.abs(p.y-282)<=4
    ));
  });

  test(map+': central aisle clear',()=>{
    for(let y=224;y<=280;y+=4){
      assert.equal(
        checkShopCollision(map,304,y),
        false
      );
    }
  });

  for(const o of fixtures){
    test(map+'/'+o.id+': accessible',()=>{
      assert.ok(positions.some(p=>{
        const x=p.x+16;
        const y=p.y+44;

        const dx=x-Math.max(o.x,Math.min(x,o.x+o.width));
        const dy=y-Math.max(o.y,Math.min(y,o.y+o.height));

        return Math.hypot(dx,dy)<=26 &&
          (!o.station||getShopStation(map,p)===o.station);
      }),o.id);
    });
  }
}

test('Clothing fitting decorations installed',()=>{
  const ids=SHOP_FIXTURES.shops.map(o=>o.id);

  assert.ok(ids.includes('fitting-room'));
  assert.ok(ids.includes('fitting-mirror'));
});

test('Living room arranged as a showroom',()=>{
  const fixtures=SHOP_FIXTURES.shops;

  const sofa=fixtures.find(o=>o.id==='display-sofa');
  const table=fixtures.find(o=>o.id==='display-table');

  assert.ok(table.y>=sofa.y+sofa.height);
  assert.ok(table.x>=sofa.x);
  assert.ok(table.x+table.width<=sofa.x+sofa.width);
});