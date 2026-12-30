
import {HOME_FURNITURE as HOME_FIXTURES} from '../src/home.mjs';

function homeFixturePosition(id,fallback){
  const mapping={
    study:'desk',
    fridge:'fridge',
    wardrobe:'wardrobe',
    decor:'coffee-table',
    bills:'dining-table'
  };
  const o=HOME_FIXTURES.find(v=>v.id===mapping[id]);
  return o?{
    x:o.x+o.width/2-16,
    y:o.y+o.height-32
  }:fallback;
}
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createLifeStore,
  getLifeStation,
  performLifeAction,
  billDue,
  getLifeAvatar,
  getHomeDecor,
  isShopOpen
} from '../src/life-system.mjs';

import {createConditionStore} from '../src/condition-system.mjs';
import {createEconomyStore} from '../src/economy-system.mjs';

import {
  HOME_SPAWN,
  checkHomeCollision,
  drawHome
} from '../src/home.mjs';

import {
  avatars,
  drawCharacter
} from '../src/character.mjs';

const positions={
  bills:[228,236],
  decor:[352,124],
  study:[212,132],
  fridge:[100,260],
  wardrobe:[172,52],
  market:[185,562],
  shops:[1550,996]
};

function place(id){

  const [x,y]=positions[id];

  return {
    mapId:['market','shops'].includes(id)
      ?'outside':'home',
    player:['market','shops'].includes(id)
      ?{x,y}
      :homeFixturePosition(id,{x,y})
  };
}

function setup(){

  const c={
    lifeStore:createLifeStore(),
    conditionStore:createConditionStore(),
    economyStore:createEconomyStore(),
    career:{money:200000},
    time:{day:1,hour:12},
    save:()=>true
  };

  c.lifeStore.start(1);
  c.conditionStore.apply('work',3);

  return c;
}

const run=(c,station,action,id)=>
  performLifeAction({
    ...c,
    ...place(station),
    action,
    id
  });

for(const id of Object.keys(positions)){

  test('Station reachable: '+id,()=>{

    assert.equal(
      getLifeStation(
        place(id).mapId,
        place(id).player
      ),
      id
    );
  });
}

test('Every home station walkable from entrance',()=>{

  const queue=[[HOME_SPAWN.x,HOME_SPAWN.y]];
  const seen=new Set();
  const found=new Set();

  for(let i=0;i<queue.length;i++){

    const [x,y]=queue[i];
    const key=x+','+y;

    if(seen.has(key)||checkHomeCollision(x,y)){
      continue;
    }

    seen.add(key);

    found.add(
      getLifeStation('home',{x,y})
    );

    for(const [a,b] of [
      [4,0],[-4,0],[0,4],[0,-4]
    ]){
      queue.push([x+a,y+b]);
    }
  }

  for(const s of [
    'study','fridge','wardrobe','decor','bills'
  ]){
    assert.ok(found.has(s),s);
  }
});

test('Legacy save starts without old debt',()=>{

  const store=createLifeStore();

  assert.equal(store.restore(null),false);

  store.start(30);

  assert.equal(billDue(store.serialize(),36),0);
  assert.equal(billDue(store.serialize(),37),14000);
});

test('Food purchase and transaction history',()=>{

  const c=setup();

  assert.ok(run(c,'market','buyFood','meal').success);

  assert.equal(c.career.money,195500);
  assert.equal(c.lifeStore.serialize().stock.meal,3);
  assert.equal(
    c.economyStore.getHistory()[0].category,
    'groceries'
  );
});

test('Food consumption only uses stock and restores condition',()=>{

  const c=setup();

  const before=c.conditionStore.getState().energy;

  assert.ok(run(c,'fridge','eat','meal').success);

  assert.equal(c.lifeStore.serialize().stock.meal,1);

  assert.ok(
    c.conditionStore.getState().energy>before
  );

  assert.equal(c.career.money,200000);
});

test('Empty fridge cannot recover',()=>{

  const c=setup();

  const data=c.lifeStore.serialize();

  data.stock.meal=0;

  c.lifeStore.restore(data);

  assert.equal(
    run(c,'fridge','eat','meal').reason,
    'no-stock'
  );
});

test('Full condition does not consume food',()=>{

  const c=setup();

  c.conditionStore.reset();

  const data=c.lifeStore.serialize();

  assert.equal(
    run(c,'fridge','eat','meal').reason,
    'fully-restored'
  );

  assert.deepEqual(c.lifeStore.serialize(),data);
});

test('Wrong location and closed shop rejected',()=>{

  const c=setup();

  assert.equal(
    run(c,'fridge','buyFood','meal').reason,
    'wrong-location'
  );

  c.time.hour=2;

  assert.equal(
    run(c,'market','buyFood','meal').reason,
    'closed'
  );

  assert.equal(isShopOpen('shops',20),false);
});

test('Insufficient balance leaves no mutation',()=>{

  const c=setup();

  c.career.money=0;

  const data=c.lifeStore.serialize();

  assert.equal(
    run(c,'market','buyFood','meal').reason,
    'insufficient-money'
  );

  assert.deepEqual(c.lifeStore.serialize(),data);
});

test('Outfit ownership and appearance preserve base avatar',()=>{

  const c=setup();

  const base={...avatars[5]};

  assert.equal(
    run(c,'wardrobe','wear','formal').reason,
    'not-owned'
  );

  assert.ok(
    run(c,'shops','buyOutfit','formal').success
  );

  assert.equal(
    run(c,'shops','buyOutfit','formal').reason,
    'already-owned'
  );

  assert.ok(
    run(c,'wardrobe','wear','formal').success
  );

  const avatar=getLifeAvatar(
    avatars[5],
    c.lifeStore.serialize()
  );

  assert.equal(avatar.hair,base.hair);
  assert.equal(avatar.gender,base.gender);
  assert.notEqual(avatar.shirt,base.shirt);
  assert.deepEqual(avatars[5],base);

  const ctx={fillRect(){}};

  drawCharacter(ctx,0,0,avatar);
});

test('Furniture purchase and reversible decoration',()=>{

  const c=setup();

  assert.ok(
    run(c,'shops','buyFurniture','bed').success
  );

  assert.ok(
    run(c,'decor','decorate','bed').success
  );

  const colors=getHomeDecor(c.lifeStore.serialize());

  assert.equal(colors.bed,'#826ca4');

  const painted=[];

  const ctx={
    save(){},
    restore(){},
    fillText(){},
    fillRect(){
      painted.push(this.fillStyle);
    }
  };

  drawHome(ctx,HOME_SPAWN,()=>{},colors);

  assert.ok(painted.includes(colors.bed));

  assert.ok(
    run(c,'decor','decorate','bed').success
  );

  assert.equal(
    getHomeDecor(c.lifeStore.serialize()).bed,
    undefined
  );
});

test('Weekly bill cannot charge twice',()=>{

  const c=setup();

  c.time.day=15;

  assert.equal(
    billDue(c.lifeStore.serialize(),15),
    28000
  );

  assert.ok(run(c,'bills','payBill').success);

  assert.equal(c.career.money,172000);

  assert.equal(
    run(c,'bills','payBill').reason,
    'no-bill'
  );

  assert.equal(
    c.economyStore.getHistory()[0].category,
    'living'
  );
});

test('Save round trip and corrupt data',()=>{

  const c=setup();

  run(c,'market','buyFood','meal');
  run(c,'shops','buyFurniture','rug');

  const store=createLifeStore();
  const data=c.lifeStore.serialize();

  assert.ok(store.restore(data));

  assert.deepEqual(store.serialize(),data);

  assert.equal(
    store.restore({
      ...data,
      stock:{meal:-1,snack:2}
    }),
    false
  );

  assert.equal(store.serialize().stock.meal,2);
});

test('Save failure rolls back purchase, money, history and recovery',()=>{

  const c=setup();

  c.save=()=>false;

  const snap=()=>[
    c.lifeStore.serialize(),
    c.career.money,
    c.economyStore.serialize(),
    c.conditionStore.serialize()
  ];

  const before=snap();

  assert.equal(
    run(c,'market','buyFood','meal').reason,
    'save-failed'
  );

  assert.deepEqual(snap(),before);

  assert.equal(
    run(c,'fridge','eat','meal').reason,
    'save-failed'
  );

  assert.deepEqual(snap(),before);
});