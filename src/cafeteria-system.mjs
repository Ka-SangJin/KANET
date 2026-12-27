export const CAFETERIA_MENU = Object.freeze([
  Object.freeze({
    id: 'rice',
    name: '주먹밥',
    price: 1500,
    action: 'snack',
    amount: 0.6,
    description: '간단하게 먹을 수 있는 주먹밥'
  }),
  Object.freeze({
    id: 'sandwich',
    name: '샌드위치',
    price: 3000,
    action: 'snack',
    amount: 1,
    description: '가볍게 체력을 회복하는 간식'
  }),
  Object.freeze({
    id: 'ramen',
    name: '라면',
    price: 4000,
    action: 'meal',
    amount: 0.7,
    description: '따뜻하고 간편한 한 끼'
  }),
  Object.freeze({
    id: 'lunch',
    name: '오늘의 정식',
    price: 6000,
    action: 'meal',
    amount: 1,
    description: '균형 잡힌 구내식당 정식'
  }),
  Object.freeze({
    id: 'premium',
    name: '특선 정식',
    price: 9000,
    action: 'meal',
    amount: 1.5,
    description: '체력을 크게 회복하는 특별 메뉴'
  })
]);

export function isCafeteriaOpen(hour, minute = 0) {
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59
  ) return false;

  const time = hour * 60 + minute;

  return time >= 540 && time < 1080;
}

export function getFood(id) {
  return CAFETERIA_MENU.find(
    item => item.id === id
  ) ?? null;
}

export function evaluateFoodPurchase({
  id,
  money,
  energy,
  fatigue,
  mapId,
  hour,
  minute = 0
} = {}) {
  const food = getFood(id);

  if (!food) {
    return { success: false, reason: 'unknown-food' };
  }

  if (mapId !== 'cafeteria') {
    return { success: false, reason: 'wrong-location' };
  }

  if (!isCafeteriaOpen(hour, minute)) {
    return { success: false, reason: 'closed' };
  }

  if (
    !Number.isSafeInteger(money) ||
    money < 0 ||
    !Number.isFinite(energy) ||
    !Number.isFinite(fatigue) ||
    energy < 0 || energy > 100 ||
    fatigue < 0 || fatigue > 100
  ) {
    return { success: false, reason: 'invalid-state' };
  }

  if (energy >= 100 && fatigue <= 0) {
    return { success: false, reason: 'fully-restored' };
  }

  if (money < food.price) {
    return { success: false, reason: 'insufficient-money' };
  }

  return {
    success: true,
    food: { ...food },
    remainingMoney: money - food.price
  };
}

export function purchaseFood({
  id,
  career,
  conditionStore,
  mapId,
  hour,
  minute = 0,
  save
}) {
  const previous = conditionStore.serialize();
  const previousMoney = career.money;

  const result = evaluateFoodPurchase({
    id,
    money: previousMoney,
    energy: previous.energy,
    fatigue: previous.fatigue,
    mapId,
    hour,
    minute
  });

  if (!result.success) return result;

  try {
    const state = conditionStore.apply(
      result.food.action,
      result.food.amount
    );

    if (!state) {
      throw new Error('Recovery failed');
    }

    career.money = result.remainingMoney;

    if (save() !== true) {
      throw new Error('Purchase save failed');
    }

    return {
      success: true,
      food: result.food,
      remainingMoney: career.money,
      energyRecovered: state.energy - previous.energy,
      fatigueReduced: previous.fatigue - state.fatigue,
      condition: state
    };
  } catch (error) {
    career.money = previousMoney;
    conditionStore.restore(previous);

    let rollbackSaved = false;

    try {
      rollbackSaved = save() === true;
    } catch {}

    return {
      success: false,
      reason: 'save-failed',
      rollbackSaved
    };
  }
}