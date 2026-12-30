import test from 'node:test';
import assert from 'node:assert/strict';

import * as life from '../src/life-system.mjs';

import {
  getShopStation,
  getMarketDepartment,
  checkShopCollision
} from '../src/shop-world.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

import {
  validateSnapshot,
  CLOUD_SCHEMA_VERSION
} from '../src/cloud-schema.mjs';

const departments=new Map();

let checkout=null;

for(let y=44;y<=292;y+=4){
  for(let x=32;x<=576;x+=4){

    if(checkShopCollision('market',x,y))continue;

    const player={x,y};

    const station=getShopStation('market',player);

    if(station==='market-checkout'&&!checkout){
      checkout=player;
    }

    const department=getMarketDepartment('market',player);

    if(station==='market'&&department){
      departments.set(department,player);
    }
  }
}

const productIds=new Set([
  'meal','snack','sandwich','kimbap',
  'salad','yogurt','water','milk',
  'juice','coffee','chips','bread',
  'ramen','soda','fruit','riceball'
]);

for(const exported of Object.values(life)){
  if(Array.isArray(exported)){
    for(const item of exported){
      if(typeof item?.id==='string'){
        productIds.add(item.id);
      }
    }
  }
}

for(const department of departments.keys()){
  for(const product of life.getShopProducts('market',department)){
    productIds.add(product.id);
  }
}

const products=[...productIds]
  .map(id=>life.getShopProduct(id))
  .filter(item=>item?.category==='groceries');

const newProduct=products.find(item=>
  !['meal','snack'].includes(item.id)&&
  departments.has(item.department)
);

function setup(money=1000000){

  const career={money};

  const lifeStore=life.createLifeStore();
  const economyStore=createEconomyStore();
  const conditionStore=createConditionStore();

  const context={
    mapId:'market',
    time:{day:2,hour:12,minute:0},
    career,
    lifeStore,
    economyStore,
    conditionStore,
    save:()=>true,
    allowOutdoor:false
  };

  return {
    career,
    lifeStore,
    economyStore,
    conditionStore,

    act(action,id,player,extra={}){
      return life.performLifeAction({
        ...context,
        action,id,player,
        ...extra
      });
    }
  };
}

test('Market has accessible departments',()=>{
  assert.ok(departments.size>=3);
  assert.ok(checkout);

  console.log(
    '[INFO] Departments:',
    [...departments.keys()]
  );
});

test('Additional grocery products registered',()=>{
  assert.ok(products.length>2);
  assert.ok(newProduct);

  console.log(
    '[INFO] Grocery products:',
    products.map(i=>i.id)
  );
});

test('Legacy life save compatibility',()=>{
  const store=life.createLifeStore();

  const legacy={
    version:1,
    stock:{meal:7,snack:4},
    outfit:'original',
    outfits:['original','casual'],
    owned:[],
    decor:[],
    startDay:1,
    paidWeeks:0
  };

  assert.equal(store.restore(legacy),true);

  const restored=store.serialize();

  assert.equal(restored.stock.meal,7);
  assert.equal(restored.stock.snack,4);
  assert.equal(restored.outfit,'original');
  assert.equal(restored.startDay,1);
});

test('Bulk quantity purchase and checkout',()=>{
  assert.ok(newProduct);
  assert.ok(checkout);

  const s=setup();
  const item=newProduct;
  const player=departments.get(item.department);

  const initial=s.career.money;

  const result=s.act(
    'cartAddMany',
    {id:item.id,qty:5},
    player
  );

  assert.equal(result.success,true,JSON.stringify(result));

  assert.equal(s.career.money,initial);

  let cart=life.getShoppingState(
    s.lifeStore.serialize()
  ).carts.market;

  assert.equal(cart.find(i=>i.id===item.id).qty,5);

  const removed=s.act(
    'cartRemoveMany',
    {id:item.id,qty:2},
    player
  );

  assert.equal(removed.success,true);

  cart=life.getShoppingState(
    s.lifeStore.serialize()
  ).carts.market;

  assert.equal(cart.find(i=>i.id===item.id).qty,3);

  const paid=s.act('checkout',undefined,checkout);

  assert.equal(paid.success,true,JSON.stringify(paid));

  assert.equal(
    s.career.money,
    initial-item.price*3
  );

  assert.equal(
    s.lifeStore.serialize().stock[item.id],
    3
  );

  const shopping=life.getShoppingState(
    s.lifeStore.serialize()
  );

  assert.equal(shopping.carts.market.length,0);
  assert.equal(shopping.receipts.at(-1).total,item.price*3);

  assert.equal(
    s.act('checkout',undefined,checkout).success,
    false
  );
});

test('Wrong department rejected',()=>{
  assert.ok(newProduct);

  const s=setup();

  const wrong=[...departments.entries()]
    .find(([name])=>name!==newProduct.department);

  assert.ok(wrong);

  const result=s.act(
    'cartAddMany',
    {id:newProduct.id,qty:1},
    wrong[1]
  );

  assert.equal(result.success,false);
  assert.equal(result.reason,'wrong-location');
});

test('Invalid quantity rejected',()=>{
  const s=setup();

  const player=departments.get(newProduct.department);

  for(const qty of [0,-1,1.5,21]){
    const result=s.act(
      'cartAddMany',
      {id:newProduct.id,qty},
      player
    );

    assert.equal(result.success,false);
  }
});

test('Insufficient balance preserves cart',()=>{
  const s=setup(0);
  const player=departments.get(newProduct.department);

  assert.equal(
    s.act(
      'cartAddMany',
      {id:newProduct.id,qty:1},
      player
    ).success,
    true
  );

  const before=s.lifeStore.serialize();

  const result=s.act('checkout',undefined,checkout);

  assert.equal(result.success,false);
  assert.equal(result.reason,'insufficient-money');
  assert.deepEqual(s.lifeStore.serialize(),before);
  assert.equal(s.career.money,0);
});

test('Checkout save failure restores all state',()=>{
  const s=setup();
  const player=departments.get(newProduct.department);

  assert.equal(
    s.act(
      'cartAddMany',
      {id:newProduct.id,qty:1},
      player
    ).success,
    true
  );

  const before=s.lifeStore.serialize();
  const economy=s.economyStore.serialize();
  const money=s.career.money;

  let calls=0;

  const result=s.act(
    'checkout',
    undefined,
    checkout,
    {save:()=>++calls>1}
  );

  assert.equal(result.success,false);
  assert.equal(result.reason,'save-failed');

  assert.deepEqual(s.lifeStore.serialize(),before);
  assert.deepEqual(s.economyStore.serialize(),economy);
  assert.equal(s.career.money,money);
});

test('New food inventory survives save and restore',()=>{
  const s=setup();
  const player=departments.get(newProduct.department);

  assert.equal(
    s.act(
      'cartAddMany',
      {id:newProduct.id,qty:2},
      player
    ).success,
    true
  );

  assert.equal(
    s.act('checkout',undefined,checkout).success,
    true
  );

  const state=s.lifeStore.serialize();
  const restored=life.createLifeStore();

  assert.equal(restored.restore(state),true);
  assert.deepEqual(restored.serialize(),state);
});

test('Food consumption improves game condition',()=>{
  const s=setup();
  const player=departments.get(newProduct.department);

  assert.equal(
    s.act(
      'cartAddMany',
      {id:newProduct.id,qty:1},
      player
    ).success,
    true
  );

  assert.equal(
    s.act('checkout',undefined,checkout).success,
    true
  );

  s.conditionStore.restore({
    version:1,
    energy:20,
    fatigue:60
  });

  let fridge=null;

  for(let y=24;y<672&&!fridge;y+=8){
    for(let x=32;x<1248;x+=8){
      if(life.getLifeStation('home',{x,y})==='fridge'){
        fridge={x,y};
        break;
      }
    }
  }

  assert.ok(fridge,'Fridge interaction not found');

  const result=s.act(
    'eat',
    newProduct.id,
    fridge,
    {mapId:'home'}
  );

  assert.equal(result.success,true,JSON.stringify(result));

  const condition=s.conditionStore.serialize();

  assert.ok(
    condition.energy>20||
    condition.fatigue<60
  );

  assert.equal(
    s.lifeStore.serialize().stock[newProduct.id]??0,
    0
  );
});

test('Cloud archive accepts expanded life state',()=>{
  const s=setup();
  const player=departments.get(newProduct.department);

  assert.equal(
    s.act(
      'cartAddMany',
      {id:newProduct.id,qty:1},
      player
    ).success,
    true
  );

  assert.equal(
    s.act('checkout',undefined,checkout).success,
    true
  );

  const state=s.lifeStore.serialize();

  const snapshot={
    schemaVersion:CLOUD_SCHEMA_VERSION,
    createdAt:Date.now(),

    entries:{
      'router-academy-profile':JSON.stringify({
        nickname:'STEP200'
      }),

      'router-academy-office-v1':JSON.stringify({
        nickname:'STEP200',
        player:{x:304,y:102},
        gameTime:{day:2,hour:12},
        life:state
      })
    }
  };

  const validated=validateSnapshot(snapshot);

  const restored=JSON.parse(
    validated.entries['router-academy-office-v1']
  );

  assert.deepEqual(restored.life,state);
});