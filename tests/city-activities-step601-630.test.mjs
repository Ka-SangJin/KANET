import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CITY_EVENTS,CITY_ERRANDS,CITY_ACTIVITY_LOCATIONS,
  getCityResearchStation,getCityActivities,
  normalizeCityActivities,getCityEventStatus,
  getCityErrandStatus,getCityActivitySummary,
  getCityMarketPromotion,getCityDiscountPrice,
  performCityActivity,isCityStationOpen
} from '../src/city-activity-system.mjs';

import {
  createLifeStore,getLifeStation,
  getShopProduct,getShopPrice,getCartTotal,
  getShoppingState,performLifeAction
} from '../src/life-system.mjs';

import {
  RESEARCH_INFO_KIOSKS,RESEARCH_FACILITY_MAP_IDS
} from '../src/research-district.mjs';

import {createAffinityStore} from '../src/npc-affinity.mjs';
import {createEconomyStore} from '../src/economy-system.mjs';

function fixture(){
  return {
    lifeStore:createLifeStore(),
    affinityStore:createAffinityStore(),
    time:{day:1,hour:14},
    save:()=>true
  };
}

function event(f,event,extra={}){
  return performCityActivity({
    ...f,
    action:'cityEvent',
    station:event.station,
    time:{day:event.weekday+1,hour:event.start},
    id:{id:event.id,choice:event.correct},
    ...extra
  });
}

function accept(f,quest,extra={}){
  return performCityActivity({
    ...f,action:'cityErrandStart',
    id:quest.id,station:quest.start,
    ...extra
  });
}

function step(f,quest,index,extra={}){
  return performCityActivity({
    ...f,action:'cityErrandStep',
    id:quest.id,station:quest.steps[index].station,
    ...extra
  });
}

test('Seven events and eight errands',()=>{
  assert.equal(CITY_EVENTS.length,7);
  assert.equal(CITY_ERRANDS.length,8);

  assert.equal(new Set(CITY_EVENTS.map(e=>e.id)).size,7);
  assert.equal(new Set(CITY_ERRANDS.map(e=>e.id)).size,8);
});

test('One event per game weekday',()=>{
  assert.deepEqual(CITY_EVENTS.map(e=>e.weekday),[0,1,2,3,4,5,6]);
});

for(const definition of CITY_EVENTS){
  test(definition.id+': participation and persistence',()=>{
    const f=fixture();

    assert.ok(event(f,definition).success);

    const restored=createLifeStore();

    assert.ok(restored.restore(f.lifeStore.serialize()));

    const record=getCityActivities(restored.serialize()).events[0];

    assert.equal(record.id,definition.id);
    assert.equal(record.count,1);
  });

  test(definition.id+': wrong answer rejected',()=>{
    const f=fixture();

    const result=event(f,definition,{
      id:{id:definition.id,choice:(definition.correct+1)%3}
    });

    assert.equal(result.reason,'incorrect-answer');
    assert.equal(getCityActivities(f.lifeStore.serialize()).events.length,0);
  });

  test(definition.id+': wrong day rejected',()=>{
    const f=fixture();

    assert.equal(event(f,definition,{
      time:{day:definition.weekday+2,hour:definition.start}
    }).reason,'city-event-closed');
  });

  test(definition.id+': closing hour rejected',()=>{
    const f=fixture();

    assert.equal(event(f,definition,{
      time:{day:definition.weekday+1,hour:definition.end}
    }).reason,'city-event-closed');
  });

  test(definition.id+': remote participation rejected',()=>{
    assert.equal(event(fixture(),definition,{
      station:'unknown'
    }).reason,'wrong-location');
  });

  test(definition.id+': weekly renewal and duplicate rejection',()=>{
    const f=fixture();

    assert.ok(event(f,definition).success);
    assert.equal(event(f,definition).reason,'city-event-completed');

    assert.ok(event(f,definition,{
      time:{day:definition.weekday+8,hour:definition.start}
    }).success);

    assert.equal(
      getCityActivities(f.lifeStore.serialize()).events[0].count,
      2
    );
  });

  test(definition.id+': actual location and opening window',()=>{
    assert.ok(CITY_ACTIVITY_LOCATIONS[definition.station]);

    assert.ok(isCityStationOpen(
      definition.station,definition.start
    ));
  });
}

function trustedFixture(quest){
  const f=fixture();

  if(quest.trust){
    for(let day=1;day<=3;day++){
      for(let i=0;i<3;i++){
        f.affinityStore.gain(quest.mentor,'casual',day);
      }
    }

    f.time.day=4;
  }

  return f;
}

for(const quest of CITY_ERRANDS){
  test(quest.id+': complete sequential delivery',()=>{
    const f=trustedFixture(quest);

    assert.ok(accept(f,quest).success);

    for(let i=0;i<quest.steps.length;i++){
      assert.ok(step(f,quest,i).success);
    }

    const result=getCityErrandStatus(f.lifeStore.serialize(),quest.id);

    assert.equal(result.status,'completed');
    assert.equal(result.stage,quest.steps.length);
  });

  test(quest.id+': wrong location rejected',()=>{
    const f=trustedFixture(quest);

    assert.equal(accept(f,quest,{station:'unknown'}).reason,'wrong-location');

    assert.ok(accept(f,quest).success);

    assert.equal(step(f,quest,0,{station:'unknown'}).reason,'wrong-location');
  });

  test(quest.id+': duplicate acceptance and completion rejected',()=>{
    const f=trustedFixture(quest);

    assert.ok(accept(f,quest).success);
    assert.equal(accept(f,quest).reason,'city-errand-started');

    for(let i=0;i<quest.steps.length;i++){
      assert.ok(step(f,quest,i).success);
    }

    assert.equal(step(f,quest,0).reason,'city-errand-inactive');
  });

  test(quest.id+': every destination exists',()=>{
    assert.ok(CITY_ACTIVITY_LOCATIONS[quest.start]);

    for(const step of quest.steps){
      assert.ok(CITY_ACTIVITY_LOCATIONS[step.station]);
      assert.ok(isCityStationOpen(step.station,14));
    }
  });

  test(quest.id+': state survives restore',()=>{
    const f=trustedFixture(quest);

    accept(f,quest);
    step(f,quest,0);

    const restored=createLifeStore();

    assert.ok(restored.restore(f.lifeStore.serialize()));

    assert.equal(getCityErrandStatus(restored.serialize(),quest.id).stage,1);
  });
}

test('Restricted errand requires trusted NPC relationship',()=>{
  const quest=CITY_ERRANDS.find(e=>e.trust>0);

  assert.equal(
    accept(fixture(),quest).reason,
    'city-trust-required'
  );
});

test('Errand completion grants existing capped affinity',()=>{
  const quest=CITY_ERRANDS.find(e=>e.id==='research-poster');
  const f=fixture();

  accept(f,quest);

  for(let i=0;i<quest.steps.length;i++){
    assert.ok(step(f,quest,i).success);
  }

  assert.equal(f.affinityStore.get(quest.mentor).score,1);
});

test('Failed save restores both city activity and affinity state',()=>{
  const quest=CITY_ERRANDS.find(e=>e.id==='research-poster');
  const f=fixture();

  accept(f,quest);

  for(let i=0;i<quest.steps.length-1;i++){
    assert.ok(step(f,quest,i).success);
  }

  const before=f.lifeStore.serialize();
  const affinity=f.affinityStore.serialize();

  const result=step(f,quest,quest.steps.length-1,{
    save:()=>false
  });

  assert.equal(result.success,false);
  assert.deepEqual(f.lifeStore.serialize(),before);
  assert.deepEqual(f.affinityStore.serialize(),affinity);
});

test('Existing saves without city activity data remain valid',()=>{
  const original=createLifeStore().serialize();
  const restored=createLifeStore();

  assert.ok(restored.restore(original));

  assert.deepEqual(getCityActivities(restored.serialize()),{
    version:1,events:[],errands:[]
  });
});

test('City achievement records derived from completion',()=>{
  const f=fixture();

  for(const definition of CITY_EVENTS){
    assert.ok(event(f,definition).success);
  }

  const summary=getCityActivitySummary(f.lifeStore.serialize());

  assert.equal(summary.eventKinds,7);
  assert.equal(summary.events,7);
  assert.ok(summary.achievements.find(a=>a.id==='event-collector').earned);
});

test('Invalid city records rejected',()=>{
  assert.equal(normalizeCityActivities({
    version:1,
    events:[{id:'unknown',day:1,week:0,count:1}],
    errands:[]
  }),null);

  assert.equal(normalizeCityActivities({
    version:1,
    events:[],
    errands:[{
      id:'gallery-invitation',
      acceptedDay:1,lastDay:1,stage:99,completedDay:null
    }]
  }),null);
});

for(const kiosk of RESEARCH_INFO_KIOSKS){
  test(kiosk.id+': actual kiosk interaction',()=>{
    const player={
      x:kiosk.x+42-16,
      y:kiosk.y+48-44
    };

    assert.equal(
      getCityResearchStation('research-district',player),
      'city-'+kiosk.id
    );

    assert.equal(
      getLifeStation('research-district',player),
      'city-'+kiosk.id
    );
  });
}

for(const mapId of RESEARCH_FACILITY_MAP_IDS){
  test(mapId+': exhibition interaction',()=>{
    assert.equal(
      getLifeStation(mapId,{x:116,y:122}),
      'city-exhibit-'+mapId
    );

    assert.equal(
      getCityResearchStation(mapId,{x:304,y:236}),
      null
    );
  });
}

test('Research event wired to real life action',()=>{
  const f=fixture();
  const definition=CITY_EVENTS[0];

  const result=performLifeAction({
    ...f,
    mapId:'research-center',
    player:{x:116,y:122},
    time:{day:1,hour:12},
    action:'cityEvent',
    id:{id:definition.id,choice:definition.correct}
  });

  assert.ok(result.success);
});

test('Remote research event rejected by life action',()=>{
  const f=fixture();

  const result=performLifeAction({
    ...f,
    mapId:'office',
    player:{x:116,y:122},
    action:'cityEvent',
    id:{id:CITY_EVENTS[0].id,choice:CITY_EVENTS[0].correct}
  });

  assert.equal(result.reason,'wrong-location');
});

test('Market discount requires event participation',()=>{
  const f=fixture();
  const item=getShopProduct('sandwich');

  assert.equal(getCityDiscountPrice(f.lifeStore.serialize(),item,6),item.price);

  assert.ok(event(f,CITY_EVENTS[5]).success);

  assert.equal(getShopPrice(f.lifeStore.serialize(),item,6),2720);
  assert.equal(getShopPrice(f.lifeStore.serialize(),item,7),3200);
});

test('Only featured products discounted',()=>{
  const f=fixture();

  event(f,CITY_EVENTS[5]);

  const state=f.lifeStore.serialize();

  assert.ok(getCityMarketPromotion(state,6));
  assert.equal(getCityMarketPromotion(state,7),null);
  assert.equal(getShopPrice(state,getShopProduct('meal'),6),4500);
  assert.equal(getShopPrice(state,getShopProduct('salad'),6),3570);
  assert.equal(getShopPrice(state,getShopProduct('juice'),6),1870);
});

function marketCheckout(){
  for(let y=0;y<=1080;y+=8){
    for(let x=0;x<=1920;x+=8){
      if(getLifeStation('market',{x,y})==='market-checkout'){
        return {x,y};
      }
    }
  }

  throw Error('Market checkout unavailable');
}

test('Discount applied to actual checkout balance and receipt',()=>{
  const f=fixture();

  event(f,CITY_EVENTS[5]);

  const before=f.lifeStore.serialize();
  const shopping=getShoppingState(before);

  shopping.carts.market=[{id:'sandwich',qty:2}];

  assert.ok(f.lifeStore.restore({...before,shopping}));

  assert.equal(getCartTotal(f.lifeStore.serialize(),'market',6),5440);
  assert.equal(getCartTotal(f.lifeStore.serialize(),'market',7),6400);

  const career={money:100000};

  const result=performLifeAction({
    ...f,
    action:'checkout',
    mapId:'market',
    player:marketCheckout(),
    time:{day:6,hour:14},
    career,
    economyStore:createEconomyStore()
  });

  assert.equal(result.success,true,result.reason);
  assert.equal(career.money,94560);
  assert.equal(result.receipt.total,5440);
  assert.equal(result.receipt.lines[0].unitPrice,2720);
  assert.equal(f.lifeStore.serialize().stock.sandwich,2);
  assert.equal(getShoppingState(f.lifeStore.serialize()).carts.market.length,0);
});

test('New game resets city activity records',()=>{
  const f=fixture();

  event(f,CITY_EVENTS[0]);
  f.lifeStore.reset();

  assert.equal(getCityActivitySummary(f.lifeStore.serialize()).events,0);
});