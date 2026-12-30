
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createLifeStore,performLifeAction,performShoppingAction,
  getShoppingState,getCartTotal
} from '../src/life-system.mjs';

import {createEconomyStore} from '../src/economy-system.mjs';

import {
  SHOP_STAFF,SHOP_FIXTURES,
  getShopStation,checkShopCollision
} from '../src/shop-world.mjs';

function setup(money=200000){
  const lifeStore=createLifeStore();
  const economyStore=createEconomyStore();
  const career={money};

  const ctx={
    lifeStore,economyStore,career,
    time:{day:1,hour:12},
    save:()=>true
  };

  function action(mapId,station,action,id,extra={}){
    const fixture=SHOP_FIXTURES[mapId]
      .find(o=>o.station===station);

    const player={
      x:fixture.x+fixture.width/2-16,
      y:fixture.y+fixture.height+12-44
    };

    return performShoppingAction({
      ...ctx,mapId,player,action,id,...extra
    });
  }

  const data=()=>getShoppingState(lifeStore.serialize());

  return {ctx,action,data,lifeStore,economyStore,career};
}

test('Three checkout staff registered',()=>{
  assert.equal(SHOP_STAFF.market.length,1);
  assert.equal(SHOP_STAFF.shops.length,2);
});

test('Checkout stations are accessible',()=>{
  for(const mapId of ['market','shops']){
    for(const o of SHOP_FIXTURES[mapId]
      .filter(o=>o.art==='checkout')){

      const p={
        x:o.x+o.width/2-16,
        y:o.y+o.height+12-44
      };

      assert.equal(checkShopCollision(mapId,p.x,p.y),false);
      assert.equal(getShopStation(mapId,p),o.station);
    }
  }
});

test('Legacy save has empty cart without migration requirement',()=>{
  const store=createLifeStore();

  assert.ok(!Object.hasOwn(store.serialize(),'shopping'));
  assert.deepEqual(getShoppingState(store.serialize()).carts,{
    market:[],shops:[]
  });
});

test('Cart additions do not charge money or grant inventory',()=>{
  const c=setup();

  assert.ok(c.action('market','market','cartAdd','meal').success);
  assert.ok(c.action('market','market','cartAdd','meal').success);

  assert.equal(c.career.money,200000);
  assert.equal(c.lifeStore.serialize().stock.meal,2);
  assert.equal(getCartTotal(c.lifeStore.serialize(),'market'),9000);
});

test('Quantity decrement and cart clear',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');
  c.action('market','market','cartAdd','meal');

  assert.ok(c.action('market','market','cartRemove','meal').success);
  assert.equal(c.data().carts.market[0].qty,1);

  assert.ok(c.action('market','market','cartClear').success);
  assert.equal(c.data().carts.market.length,0);
});

test('Checkout at shelf rejected',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');

  assert.equal(
    c.action('market','market','checkout').reason,
    'checkout-required'
  );
});

test('Direct purchase disabled in actual shop mode',()=>{
  const c=setup();

  const o=SHOP_FIXTURES.market[0];

  assert.equal(performLifeAction({
    ...c.ctx,mapId:'market',
    player:{x:o.x+o.width/2-16,y:o.y+o.height+12-44},
    action:'buyFood',id:'meal',allowOutdoor:false
  }).reason,'checkout-required');
});

test('Market checkout charges correct total and keeps receipt',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');
  c.action('market','market','cartAdd','meal');
  c.action('market','market','cartAdd','snack');

  const result=c.action('market','market-checkout','checkout');

  assert.ok(result.success);
  assert.equal(c.career.money,189500);
  assert.equal(c.lifeStore.serialize().stock.meal,4);
  assert.equal(c.lifeStore.serialize().stock.snack,3);
  assert.equal(c.data().carts.market.length,0);
  assert.equal(c.data().receipts[0].total,10500);
  assert.equal(c.economyStore.serialize().totalExpense,10500);
});

test('Mixed clothes and furniture cart',()=>{
  const c=setup();

  assert.ok(c.action('shops','clothing','cartAdd','formal').success);
  assert.ok(c.action('shops','furniture','cartAdd','bed').success);

  assert.ok(c.action('shops','furniture-checkout','checkout').success);

  assert.equal(c.career.money,136000);
  assert.ok(c.lifeStore.serialize().outfits.includes('formal'));
  assert.ok(c.lifeStore.serialize().owned.includes('bed'));
  assert.equal(c.economyStore.getHistory().length,2);
});

test('Repeat checkout does not charge twice',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');
  c.action('market','market-checkout','checkout');

  assert.equal(
    c.action('market','market-checkout','checkout').reason,
    'empty-cart'
  );

  assert.equal(c.career.money,195500);
});

test('Insufficient funds keeps shopping cart',()=>{
  const c=setup(1000);

  c.action('market','market','cartAdd','meal');

  assert.equal(
    c.action('market','market-checkout','checkout').reason,
    'insufficient-money'
  );

  assert.equal(c.data().carts.market.length,1);
  assert.equal(c.career.money,1000);
});

test('Closed shop rejects checkout',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');

  assert.equal(c.action(
    'market','market-checkout','checkout',null,
    {time:{day:1,hour:23}}
  ).reason,'closed');
});

test('Duplicate clothes rejected',()=>{
  const c=setup();

  c.action('shops','clothing','cartAdd','formal');

  assert.equal(
    c.action('shops','clothing','cartAdd','formal').reason,
    'already-owned'
  );
});

test('Wrong category cannot be added at another display',()=>{
  const c=setup();

  assert.equal(
    c.action('shops','clothing','cartAdd','bed').reason,
    'wrong-location'
  );
});

test('Market and shopping center carts are isolated',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');
  c.action('shops','clothing','cartAdd','formal');

  c.action('market','market-checkout','checkout');

  assert.equal(c.data().carts.market.length,0);
  assert.equal(c.data().carts.shops.length,1);
});

test('Cart and receipt persist in life save',()=>{
  const c=setup();

  c.action('market','market','cartAdd','meal');
  c.action('market','market-checkout','checkout');
  c.action('shops','clothing','cartAdd','formal');

  const restored=createLifeStore();
  assert.ok(restored.restore(c.lifeStore.serialize()));

  assert.deepEqual(
    restored.serialize(),c.lifeStore.serialize()
  );
});

test('Invalid cart data cannot erase legacy life progress',()=>{
  const c=setup();
  const saved=c.lifeStore.serialize();

  saved.stock.meal=10;
  saved.shopping={
    version:1,
    carts:{market:[{id:'meal',qty:-100}],shops:[]},
    receipts:[]
  };

  const restored=createLifeStore();
  assert.ok(restored.restore(saved));
  assert.equal(restored.serialize().stock.meal,10);
  assert.equal(getShoppingState(restored.serialize()).carts.market.length,0);
});

test('Failed checkout rolls back all items money and economy',()=>{
  const c=setup();

  c.action('shops','clothing','cartAdd','formal');
  c.action('shops','furniture','cartAdd','bed');

  const previous=c.lifeStore.serialize();
  const economy=c.economyStore.serialize();

  let calls=0;

  const result=c.action(
    'shops','clothing-checkout','checkout',null,
    {save:()=>++calls>1}
  );

  assert.equal(result.success,false);
  assert.equal(result.reason,'save-failed');
  assert.equal(result.rollbackSaved,true);

  assert.equal(c.career.money,200000);

  assert.deepEqual(c.lifeStore.serialize(),previous);
  assert.deepEqual(c.economyStore.serialize(),economy);
});

test('Cart save failure rolls back addition',()=>{
  const c=setup();
  const before=c.lifeStore.serialize();

  let calls=0;

  const result=c.action(
    'market','market','cartAdd','meal',
    {save:()=>++calls>1}
  );

  assert.equal(result.success,false);
  assert.deepEqual(c.lifeStore.serialize(),before);
});
