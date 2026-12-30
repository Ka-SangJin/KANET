import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FINANCE_SPAWN,
  FINANCE_DOORS,
  FINANCE_OUTSIDE_DOOR,
  getFinanceReturnSpawn,
  checkFinanceCollision,
  getFinanceStation,
  normalizeBank,
  getBankState,
  performBankAction,
  isBankOpen,
  drawFinance
} from '../src/finance.mjs';

import {
  createLifeStore,
  performLifeAction
} from '../src/life-system.mjs';

import {createEconomyStore} from '../src/economy-system.mjs';
import {checkOutsideCollision} from '../src/outside.mjs';
import {areMapsConnected} from '../src/map-manager.mjs';
import {isValidDoor} from '../src/door-system.mjs';

const teller={x:160,y:124};
const atm={x:480,y:115};

function setup(extra={}){
  return {
    action:'bankDeposit',
    id:50000,
    mapId:'finance',
    player:{...teller},
    time:{day:1,hour:12,minute:0},
    career:{money:200000},
    lifeStore:createLifeStore(),
    economyStore:createEconomyStore(),
    save:()=>true,
    ...extra
  };
}

const state=p=>getBankState(p.lifeStore.serialize());

test('Finance map accessible',()=>{
  assert.ok(areMapsConnected('outside','finance'));
  assert.ok(areMapsConnected('finance','outside'));
});

test('Both finance doors valid',()=>{
  assert.ok(isValidDoor(FINANCE_OUTSIDE_DOOR));
  assert.ok(isValidDoor(FINANCE_DOORS[0]));
});

test('Bank spawn safe',()=>{
  assert.equal(checkFinanceCollision(
    FINANCE_SPAWN.x,FINANCE_SPAWN.y
  ),false);

  assert.ok(getFinanceReturnSpawn(checkOutsideCollision));
});

test('Teller accessible',()=>{
  assert.equal(getFinanceStation(teller),'bank-teller');
});

test('ATM accessible',()=>{
  assert.equal(getFinanceStation(atm),'bank-atm');
});

test('Distant player rejected',()=>{
  assert.equal(getFinanceStation(FINANCE_SPAWN),null);
});

test('Counter collision',()=>{
  assert.equal(checkFinanceCollision(160,90),true);
});

test('Opening hours',()=>{
  assert.equal(isBankOpen(8),false);
  assert.equal(isBankOpen(9),true);
  assert.equal(isBankOpen(15),true);
  assert.equal(isBankOpen(16),false);
});

test('Deposit preserves total financial assets',()=>{
  const p=setup();

  assert.ok(performBankAction(p).success);

  assert.equal(p.career.money,150000);
  assert.equal(state(p).balance,50000);
  assert.equal(p.economyStore.getHistory().length,0);
});

test('Withdrawal preserves total assets',()=>{
  const p=setup();

  performBankAction(p);

  p.action='bankWithdraw';

  assert.ok(performBankAction(p).success);
  assert.equal(p.career.money,200000);
  assert.equal(state(p).balance,0);
});

test('Insufficient money rejected',()=>{
  const p=setup({career:{money:1000}});

  assert.equal(
    performBankAction(p).reason,
    'insufficient-money'
  );
});

test('Insufficient bank balance rejected',()=>{
  const p=setup({action:'bankWithdraw'});

  assert.equal(
    performBankAction(p).reason,
    'bank-balance'
  );
});

test('Invalid transfer sizes rejected',()=>{
  for(const id of [-1,0,1,NaN,1000000000]){
    assert.equal(
      performBankAction(setup({id})).success,
      false
    );
  }
});

test('ATM works at midnight',()=>{
  const p=setup({
    player:atm,time:{day:1,hour:0}
  });

  assert.ok(performBankAction(p).success);
});

test('Closed bank teller refuses transactions',()=>{
  const p=setup({time:{day:1,hour:3}});

  assert.equal(performBankAction(p).reason,'closed');
});

test('ATM cannot open savings plan',()=>{
  const p=setup({
    player:atm,action:'bankSavingOpen'
  });

  assert.equal(
    performBankAction(p).reason,
    'bank-teller-only'
  );
});

test('Seven-day savings plan matures',()=>{
  const p=setup({action:'bankSavingOpen'});

  assert.ok(performBankAction(p).success);

  p.action='bankSavingPay';

  for(let day=2;day<=7;day++){
    p.time.day=day;
    assert.ok(performBankAction(p).success);
  }

  assert.equal(state(p).saving.principal,70000);
  assert.equal(p.career.money,130000);

  p.time.day=8;
  p.action='bankSavingClose';

  const result=performBankAction(p);

  assert.equal(result.success,true);
  assert.equal(result.interest,1400);
  assert.equal(p.career.money,201400);
  assert.equal(state(p).saving,null);

  assert.equal(
    p.economyStore.getHistory()[0].amount,
    1400
  );
});

test('Duplicate daily installments rejected',()=>{
  const p=setup({action:'bankSavingOpen'});

  performBankAction(p);

  p.action='bankSavingPay';

  assert.equal(
    performBankAction(p).reason,
    'bank-paid'
  );
});

test('Early cancellation returns principal only',()=>{
  const p=setup({action:'bankSavingOpen'});

  performBankAction(p);
  p.action='bankSavingClose';

  assert.equal(performBankAction(p).interest,0);
  assert.equal(p.career.money,200000);
  assert.equal(state(p).saving,null);
});

test('No duplicate maturity bonus',()=>{
  const p=setup({action:'bankSavingOpen'});

  performBankAction(p);

  p.action='bankSavingClose';
  performBankAction(p);

  const money=p.career.money;

  assert.equal(performBankAction(p).success,false);
  assert.equal(p.career.money,money);
});

test('Old life saves remain compatible',()=>{
  const old=createLifeStore().serialize();

  delete old.bank;

  const store=createLifeStore();

  assert.ok(store.restore(old));
  assert.equal(getBankState(store.serialize()).balance,0);
});

test('Bank save and restore',()=>{
  const p=setup();

  performBankAction(p);

  const restored=createLifeStore();

  assert.ok(restored.restore(p.lifeStore.serialize()));

  assert.equal(
    getBankState(restored.serialize()).balance,
    50000
  );
});

test('Invalid bank data rejected',()=>{
  assert.equal(normalizeBank({
    version:1,balance:-100,saving:null,history:[]
  }),null);
});

test('Failed save restores cash and bank state',()=>{
  let calls=0;

  const p=setup({
    save:()=>++calls>1
  });

  const before=p.lifeStore.serialize();

  const result=performBankAction(p);

  assert.equal(result.success,false);
  assert.equal(result.rollbackSaved,true);
  assert.equal(p.career.money,200000);
  assert.deepEqual(p.lifeStore.serialize(),before);
});

test('Life system delegates bank actions',()=>{
  const p=setup();

  assert.ok(performLifeAction(p).success);
  assert.equal(state(p).balance,50000);
});

test('Wrong map cannot access banking',()=>{
  assert.equal(
    performBankAction(setup({mapId:'home'})).reason,
    'wrong-location'
  );
});

test('Bank fallback rendering',()=>{
  let calls=0;

  const ctx=new Proxy({},{
    get(target,key){
      if(key in target)return target[key];

      return ()=>{
        calls++;
        if(key==='measureText')return {width:24};
      };
    }
  });

  assert.equal(drawFinance(ctx,teller,()=>{}),true);
  assert.ok(calls>100);
});