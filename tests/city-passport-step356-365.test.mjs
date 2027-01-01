import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  CITY_PASSPORT_PLANS,
  createLifeStore,
  getCityPassport,
  getCityPassportProgress,
  normalizeCityPassport,
  getLifeStation,
  performLifeAction
} from '../src/life-system.mjs';

import {
  getCommunityState,
  communityWeek
} from '../src/community.mjs';

import {createEconomyStore} from '../src/economy-system.mjs';

const desk={x:120,y:112};

function findStation(mapId,station){
  for(let y=0;y<360;y+=4){
    for(let x=0;x<640;x+=4){
      const player={x,y};

      if(getLifeStation(mapId,player)===station){
        return player;
      }
    }
  }

  throw Error('Station not found: '+mapId+' / '+station);
}

function completeCommunityEvidence(store,day){
  const state=store.serialize();
  const community=getCommunityState(state);
  const week=communityWeek(day);

  if(community.seminarWeek<week){
    community.seminarWeek=week;
    community.seminars++;
    community.seminarXP+=60;
  }

  if(community.expoWeek<week){
    community.expoWeek=week;
    community.expoVisits++;
  }

  community.lastRestDay=day;

  if(community.lastGalleryDay<day){
    community.lastGalleryDay=day;
    community.galleryVisits++;
  }

  if(!community.viewed.includes('city')){
    community.viewed.push('city');
  }

  assert.equal(
    store.restore({...state,community}),
    true
  );
}

function claim(store,day,options={}){
  return performLifeAction({
    action:'claimCityPassport',
    mapId:'plaza',
    player:desk,
    time:{day,hour:12},
    lifeStore:store,
    save:()=>true,
    ...options
  });
}

function buyFood(store,day,career,economyStore){
  const base={
    mapId:'market',
    time:{day,hour:12},
    lifeStore:store,
    career,
    economyStore,
    save:()=>true
  };

  const shelf=findStation('market','market');

  const checkout=findStation(
    'market','market-checkout'
  );

  assert.equal(
    performLifeAction({
      ...base,
      player:shelf,
      action:'cartAdd',
      id:'meal'
    }).success,true
  );

  assert.equal(
    performLifeAction({
      ...base,
      player:checkout,
      action:'checkout'
    }).success,true
  );
}

function useBank(store,day,career,economyStore){
  const player=findStation('finance','bank-atm');

  const result=performLifeAction({
    action:'bankDeposit',
    id:10000,
    mapId:'finance',
    player,
    time:{day,hour:12},
    lifeStore:store,
    career,
    economyStore,
    save:()=>true
  });

  assert.equal(result.success,true,result.reason);
}

test('Four unique city passport themes',()=>{
  assert.equal(CITY_PASSPORT_PLANS.length,4);

  assert.equal(
    new Set(CITY_PASSPORT_PLANS.map(p=>p.id)).size,
    4
  );
});

test('Weekly themes rotate every seven game days',()=>{
  const store=createLifeStore();

  for(let i=0;i<4;i++){
    const report=getCityPassportProgress(
      store.serialize(),1+i*7
    );

    assert.equal(report.plan.id,CITY_PASSPORT_PLANS[i].id);
    assert.equal(report.total,3);
  }

  assert.equal(
    getCityPassportProgress(store.serialize(),29).plan.id,
    CITY_PASSPORT_PLANS[0].id
  );
});

test('Old life state does not require passport field',()=>{
  const store=createLifeStore();
  const old=store.serialize();

  assert.equal(Object.hasOwn(old,'passport'),false);

  assert.equal(store.restore(old),true);
  assert.deepEqual(store.serialize(),old);

  assert.equal(getCityPassport(old).total,0);
});

test('Invalid game day rejected',()=>{
  const state=createLifeStore().serialize();

  assert.equal(getCityPassportProgress(state,0),null);
  assert.equal(getCityPassportProgress(state,-1),null);
});

test('New passport cannot claim without activity',()=>{
  const store=createLifeStore();

  const report=getCityPassportProgress(store.serialize(),1);

  assert.equal(report.completed,0);
  assert.equal(report.claimable,false);

  assert.equal(
    claim(store,1).reason,
    'passport-incomplete'
  );
});

test('Culture theme can be claimed using completed evidence',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  const report=getCityPassportProgress(store.serialize(),1);

  assert.equal(report.completed,3);
  assert.equal(report.claimable,true);

  const result=claim(store,1);

  assert.equal(result.success,true);
  assert.equal(result.totalStamps,1);

  assert.equal(
    getCityPassport(store.serialize()).total,
    1
  );
});

test('Duplicate and previous-week claims rejected',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  assert.equal(claim(store,1).success,true);

  assert.equal(
    claim(store,1).reason,
    'passport-already-claimed'
  );

  completeCommunityEvidence(store,8);

  assert.equal(
    claim(store,1).reason,
    'passport-already-claimed'
  );
});

test('New week excludes previous week activities',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  assert.equal(claim(store,1).success,true);

  const next=getCityPassportProgress(
    store.serialize(),8
  );

  assert.equal(next.completed,0);
  assert.equal(next.claimable,false);
  assert.equal(next.claimed,false);
});

test('Claim requires actual information desk location',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  assert.equal(
    getLifeStation('plaza',desk),
    'plaza-info'
  );

  assert.equal(
    claim(store,1,{mapId:'home'}).reason,
    'wrong-location'
  );

  assert.equal(
    claim(store,1,{player:{x:300,y:230}}).reason,
    'wrong-location'
  );
});

test('Closed information desk cannot award stamp',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  assert.equal(
    claim(store,1,{
      time:{day:1,hour:22}
    }).reason,
    'closed'
  );

  assert.equal(getCityPassport(store.serialize()).total,0);
});

test('Failed save rolls back stamp collection',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);

  const before=store.serialize();

  const result=claim(store,1,{
    save:()=>false
  });

  assert.equal(result.success,false);
  assert.equal(result.reason,'save-failed');
  assert.deepEqual(store.serialize(),before);
});

test('Stamp collection survives life store restore',()=>{
  const store=createLifeStore();

  completeCommunityEvidence(store,1);
  claim(store,1);

  const restored=createLifeStore();

  assert.equal(restored.restore(store.serialize()),true);

  assert.deepEqual(
    getCityPassport(restored.serialize()),
    getCityPassport(store.serialize())
  );

  assert.equal(
    claim(restored,1).reason,
    'passport-already-claimed'
  );
});

test('Shopping cart alone is not purchase evidence',()=>{
  const store=createLifeStore();

  const state=store.serialize();

  state.shopping={
    version:1,
    carts:{
      market:[{id:'meal',qty:1}],
      shops:[]
    },
    receipts:[]
  };

  assert.equal(store.restore(state),true);

  const report=getCityPassportProgress(store.serialize(),8);

  assert.equal(
    report.activities.find(a=>a.id==='market').completed,
    false
  );
});

test('Actual market checkout counts as activity',()=>{
  const store=createLifeStore();
  const career={money:100000};
  const economyStore=createEconomyStore();

  buyFood(store,8,career,economyStore);

  const report=getCityPassportProgress(store.serialize(),8);

  assert.equal(
    report.activities.find(a=>a.id==='market').completed,
    true
  );

  assert.equal(career.money,95500);
});

test('Actual bank deposit counts as activity',()=>{
  const store=createLifeStore();
  const career={money:100000};
  const economyStore=createEconomyStore();

  useBank(store,15,career,economyStore);

  const report=getCityPassportProgress(store.serialize(),15);

  assert.equal(
    report.activities.find(a=>a.id==='bank').completed,
    true
  );
});

test('All four stamp designs collectible through gameplay evidence',()=>{
  const store=createLifeStore();
  const career={money:300000};
  const economyStore=createEconomyStore();

  for(let index=0;index<4;index++){
    const day=1+index*7;

    completeCommunityEvidence(store,day);

    const plan=CITY_PASSPORT_PLANS[index];

    if(plan.activities.includes('market')){
      buyFood(store,day,career,economyStore);
    }

    if(plan.activities.includes('bank')){
      useBank(store,day,career,economyStore);
    }

    const before=career.money;
    const result=claim(store,day,{career,economyStore});

    assert.equal(result.success,true,result.reason);
    assert.equal(career.money,before);
  }

  const passport=getCityPassport(store.serialize());

  assert.equal(passport.total,4);
  assert.equal(passport.collected.length,4);
  assert.equal(passport.recent.length,4);

  assert.ok(normalizeCityPassport(passport));
});

test('Passport collection history is bounded',()=>{
  const store=createLifeStore();

  const recent=Array.from({length:24},(_,i)=>{
    const week=i+6;

    return {
      week,
      day:week*7+1,
      plan:CITY_PASSPORT_PLANS[
        week%CITY_PASSPORT_PLANS.length
      ].id
    };
  });

  const state=store.serialize();

  state.passport={
    version:1,
    total:30,
    lastWeek:29,
    collected:CITY_PASSPORT_PLANS.map(p=>p.id),
    recent
  };

  assert.equal(store.restore(state),true);

  const passport=getCityPassport(store.serialize());

  assert.equal(passport.total,30);
  assert.equal(passport.recent.length,24);
});

test('Invalid passport is rejected without modifying old life data',()=>{
  const store=createLifeStore();
  const old=store.serialize();

  const bad={
    version:1,
    total:100,
    lastWeek:0,
    collected:['culture'],
    recent:[]
  };

  assert.equal(normalizeCityPassport(bad),null);

  assert.equal(
    store.restore({...old,passport:bad}),
    true
  );

  assert.deepEqual(store.serialize(),old);
});

test('Inventory and community guide are integrated',()=>{
  const source=readFileSync('src/life-ui.mjs','utf8');

  assert.ok(source.includes('paintCityPassport(s,t,false)'));
  assert.ok(source.includes('paintCityPassport(s,t,true)'));
  assert.ok(source.includes('paintCityGuide(t)'));
  assert.ok(source.includes("act('claimCityPassport')"));
});