import { applyTransaction } from './economy-system.mjs';
import { getGameMinute } from './lounge-system.mjs';

export const CAFE_MENU = Object.freeze([
  {
    id:'americano',
    name:'아메리카노',
    price:3000,
    energy:8,
    fatigue:-20,
    category:'coffee'
  },
  {
    id:'latte',
    name:'카페라테',
    price:4500,
    energy:15,
    fatigue:-25,
    category:'coffee'
  },
  {
    id:'vanilla-latte',
    name:'바닐라라테',
    price:5000,
    energy:20,
    fatigue:-28,
    category:'coffee'
  },
  {
    id:'chocolate',
    name:'초콜릿 음료',
    price:4800,
    energy:25,
    fatigue:-15,
    category:'coffee'
  },
  {
    id:'croissant',
    name:'크루아상',
    price:3500,
    energy:25,
    fatigue:-5,
    category:'cafeteria'
  },
  {
    id:'cheesecake',
    name:'치즈케이크',
    price:6000,
    energy:35,
    fatigue:-12,
    category:'cafeteria'
  }
].map(Object.freeze));

export const CAFE_OPEN_HOUR = 8;
export const CAFE_CLOSE_HOUR = 22;
export const CAFE_COOLDOWN = 30;

export function isCafeOpen(hour,minute=0) {
  return Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    minute>=0 && minute<60 &&
    hour>=CAFE_OPEN_HOUR &&
    hour<CAFE_CLOSE_HOUR;
}

export function createCafeStore() {
  const records = new Map();

  function getRemaining(id,now) {
    const item=CAFE_MENU.find(m=>m.id===id);

    if(!item || !Number.isSafeInteger(now) || now<0) {
      return null;
    }

    const group=item.category;

    if(!records.has(group)) return 0;

    return Math.max(
      0,records.get(group)+CAFE_COOLDOWN-now
    );
  }

  function record(id,now) {
    if(getRemaining(id,now)!==0) return false;

    const item=CAFE_MENU.find(m=>m.id===id);
    records.set(item.category,now);

    return true;
  }

  function serialize() {
    return {
      version:1,
      records:Object.fromEntries(records)
    };
  }

  function reset() {
    records.clear();
  }

  function restore(data) {
    reset();

    if(
      data?.version!==1 ||
      !data.records ||
      typeof data.records!=='object' ||
      Array.isArray(data.records)
    ) return false;

    for(const group of ['coffee','cafeteria']) {
      const value=data.records[group];

      if(Number.isSafeInteger(value)&&value>=0) {
        records.set(group,value);
      }
    }

    return true;
  }

  return Object.freeze({
    getRemaining,
    record,
    serialize,
    restore,
    reset
  });
}

export function purchaseCafeItem({
  id,
  career,
  economyStore,
  conditionStore,
  cafeStore,
  mapId,
  day,
  hour,
  minute=0,
  save
}) {
  const item=CAFE_MENU.find(m=>m.id===id);

  if(!item) {
    return {success:false,reason:'unknown-item'};
  }

  if(mapId!=='cafe') {
    return {success:false,reason:'wrong-location'};
  }

  const now=getGameMinute(day,hour,minute);

  if(
    now===null ||
    !Number.isSafeInteger(career.money) ||
    career.money<0 ||
    typeof save!=='function'
  ) {
    return {success:false,reason:'invalid-state'};
  }

  if(!isCafeOpen(hour,minute)) {
    return {success:false,reason:'closed'};
  }

  const remaining=cafeStore.getRemaining(id,now);

  if(remaining!==0) {
    return {success:false,reason:'cooldown',remaining};
  }

  const previousCondition=conditionStore.serialize();
  const previousCafe=cafeStore.serialize();
  const previousEconomy=economyStore.serialize();
  const previousMoney=career.money;

  if(
    previousCondition.energy>=100 &&
    previousCondition.fatigue<=0
  ) {
    return {success:false,reason:'fully-restored'};
  }

  if(career.money<item.price) {
    return {success:false,reason:'insufficient-money'};
  }

  try {
    const restored=conditionStore.restore({
      ...previousCondition,
      energy:Math.min(
        100,previousCondition.energy+item.energy
      ),
      fatigue:Math.max(
        0,previousCondition.fatigue+item.fatigue
      )
    });

    if(!restored || !cafeStore.record(id,now)) {
      throw new Error('Cafe recovery failed');
    }

    const result=applyTransaction({
      career,
      economyStore,
      type:'expense',
      category:item.category,
      amount:item.price,
      day,
      description:`ATELIER COFFEE - ${item.name}`,
      save:()=>true
    });

    if(!result.success) {
      throw new Error(result.reason);
    }

    if(save()!==true) {
      throw new Error('Cafe save failed');
    }

    const state=conditionStore.getState();

    return {
      success:true,
      item:{...item},
      balance:career.money,
      energyRecovered:
        state.energy-previousCondition.energy,
      fatigueReduced:
        previousCondition.fatigue-state.fatigue
    };

  } catch {
    career.money=previousMoney;
    conditionStore.restore(previousCondition);
    cafeStore.restore(previousCafe);
    economyStore.restore(previousEconomy);

    let rollbackSaved=false;

    try {
      rollbackSaved=save()===true;
    } catch {}

    return {
      success:false,
      reason:'save-failed',
      rollbackSaved
    };
  }
}