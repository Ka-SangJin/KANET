import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAFE_MENU,
  isCafeOpen,
  createCafeStore,
  purchaseCafeItem
} from '../src/cafe-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup() {
  const conditionStore=createConditionStore();

  conditionStore.restore({
    version:1,
    energy:40,
    fatigue:60
  });

  return {
    id:'americano',
    career:{money:20000},
    conditionStore,
    economyStore:createEconomyStore(),
    cafeStore:createCafeStore(),
    mapId:'cafe',
    day:1,
    hour:10,
    minute:0,
    save:()=>true
  };
}

test('Six unique menu items',()=>{
  assert.equal(CAFE_MENU.length,6);
  assert.equal(new Set(CAFE_MENU.map(m=>m.id)).size,6);
});

test('Opening hours',()=>{
  assert.equal(isCafeOpen(7,59),false);
  assert.equal(isCafeOpen(8),true);
  assert.equal(isCafeOpen(21,59),true);
  assert.equal(isCafeOpen(22),false);
});

for(const item of CAFE_MENU) {
  test(`Purchase ${item.id}`,()=>{
    const s=setup();
    s.id=item.id;

    const result=purchaseCafeItem(s);

    assert.equal(result.success,true);
    assert.equal(s.career.money,20000-item.price);
    assert.equal(
      s.conditionStore.getState().energy,
      40+item.energy
    );
    assert.equal(
      s.conditionStore.getState().fatigue,
      60+item.fatigue
    );

    const history=s.economyStore.getHistory();

    assert.equal(history.length,1);
    assert.equal(history[0].amount,item.price);
    assert.equal(history[0].category,item.category);
  });
}

test('Insufficient money',()=>{
  const s=setup();
  s.career.money=100;

  assert.equal(
    purchaseCafeItem(s).reason,
    'insufficient-money'
  );

  assert.equal(s.career.money,100);
  assert.equal(s.economyStore.getHistory().length,0);
});

test('Wrong location',()=>{
  const s=setup();
  s.mapId='office';

  assert.equal(
    purchaseCafeItem(s).reason,
    'wrong-location'
  );
});

test('Closed cafe',()=>{
  const s=setup();
  s.hour=23;

  assert.equal(purchaseCafeItem(s).reason,'closed');
});

test('Unknown item',()=>{
  const s=setup();
  s.id='invalid';

  assert.equal(
    purchaseCafeItem(s).reason,
    'unknown-item'
  );
});

test('Shared beverage cooldown',()=>{
  const s=setup();

  assert.ok(purchaseCafeItem(s).success);

  s.id='latte';

  assert.equal(purchaseCafeItem(s).reason,'cooldown');
  assert.equal(s.career.money,17000);
});

test('Dessert cooldown is independent',()=>{
  const s=setup();

  assert.ok(purchaseCafeItem(s).success);

  s.id='croissant';

  assert.ok(purchaseCafeItem(s).success);
});

test('Cooldown expires after 30 minutes',()=>{
  const s=setup();

  assert.ok(purchaseCafeItem(s).success);

  s.minute=30;

  assert.ok(purchaseCafeItem(s).success);
});

test('Recovery limits',()=>{
  const s=setup();

  s.conditionStore.restore({
    version:1,energy:99,fatigue:1
  });

  assert.ok(purchaseCafeItem(s).success);
  assert.equal(s.conditionStore.getState().energy,100);
  assert.equal(s.conditionStore.getState().fatigue,0);
});

test('Fully restored player cannot purchase',()=>{
  const s=setup();
  s.conditionStore.reset();

  assert.equal(
    purchaseCafeItem(s).reason,
    'fully-restored'
  );
});

test('Cafe cooldown restoration',()=>{
  const s=setup();

  assert.ok(purchaseCafeItem(s).success);

  const restored=createCafeStore();

  assert.ok(restored.restore(s.cafeStore.serialize()));
  assert.equal(restored.getRemaining('latte',610),20);
});

test('Failed save rolls back all changes',()=>{
  const s=setup();

  const before={
    condition:s.conditionStore.serialize(),
    economy:s.economyStore.serialize(),
    cafe:s.cafeStore.serialize(),
    money:s.career.money
  };

  s.save=()=>false;

  const result=purchaseCafeItem(s);

  assert.equal(result.success,false);
  assert.equal(result.reason,'save-failed');
  assert.equal(s.career.money,before.money);

  assert.deepEqual(
    s.conditionStore.serialize(),before.condition
  );

  assert.deepEqual(
    s.economyStore.serialize(),before.economy
  );

  assert.deepEqual(
    s.cafeStore.serialize(),before.cafe
  );
});

test('Successful purchase saves once',()=>{
  const s=setup();
  let calls=0;

  s.save=()=>{
    calls++;
    return true;
  };

  assert.ok(purchaseCafeItem(s).success);
  assert.equal(calls,1);
});