export const LOUNGE_ACTIONS = Object.freeze([
  Object.freeze({
    id: 'sofa',
    name: '소파에서 휴식',
    price: 0,
    energy: 15,
    fatigue: -25,
    cooldown: 60
  }),
  Object.freeze({
    id: 'americano',
    name: '아메리카노',
    price: 2000,
    energy: 5,
    fatigue: -15,
    cooldown: 30
  }),
  Object.freeze({
    id: 'latte',
    name: '카페라테',
    price: 3000,
    energy: 10,
    fatigue: -20,
    cooldown: 30
  })
]);

export function getGameMinute(day, hour, minute = 0) {
  if (
    !Number.isSafeInteger(day) ||
    day < 1 ||
    !Number.isInteger(hour) ||
    hour < 0 || hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 || minute > 59
  ) return null;

  const value = (day - 1) * 1440 + hour * 60 + minute;

  return Number.isSafeInteger(value) ? value : null;
}

export function createLoungeStore() {
  const records = new Map();

  function getRemaining(id, now) {
    const action = LOUNGE_ACTIONS.find(
      item => item.id === id
    );

    if (
      !action ||
      !Number.isSafeInteger(now) ||
      now < 0
    ) return null;

    const group = id === 'sofa' ? 'rest' : 'coffee';

    if (!records.has(group)) return 0;

    return Math.max(
      0,
      records.get(group) + action.cooldown - now
    );
  }

  function record(id, now) {
    if (getRemaining(id, now) !== 0) return false;

    const group = id === 'sofa' ? 'rest' : 'coffee';

    records.set(group, now);

    return true;
  }

  function serialize() {
    return {
      version: 1,
      records: Object.fromEntries(records)
    };
  }

  function reset() {
    records.clear();
  }

  function restore(data) {
    reset();

    if (
      data?.version !== 1 ||
      !data.records ||
      typeof data.records !== 'object' ||
      Array.isArray(data.records)
    ) return false;

    for (const group of ['rest', 'coffee']) {
      const value = data.records[group];

      if (
        Number.isSafeInteger(value) &&
        value >= 0
      ) {
        records.set(group, value);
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

export function useLounge({
  id,
  career,
  conditionStore,
  loungeStore,
  mapId,
  day,
  hour,
  minute = 0,
  save
}) {
  const action = LOUNGE_ACTIONS.find(
    item => item.id === id
  );

  if (!action) {
    return { success: false, reason: 'unknown-action' };
  }

  if (mapId !== 'lounge') {
    return { success: false, reason: 'wrong-location' };
  }

  const now = getGameMinute(day, hour, minute);

  if (
    now === null ||
    !Number.isSafeInteger(career.money) ||
    career.money < 0
  ) {
    return { success: false, reason: 'invalid-state' };
  }

  const remaining = loungeStore.getRemaining(id, now);

  if (remaining > 0) {
    return {
      success: false,
      reason: 'cooldown',
      remaining
    };
  }

  const previous = conditionStore.serialize();

  if (previous.energy >= 100 && previous.fatigue <= 0) {
    return { success: false, reason: 'fully-restored' };
  }

  if (career.money < action.price) {
    return { success: false, reason: 'insufficient-money' };
  }

  const previousMoney = career.money;
  const previousLounge = loungeStore.serialize();

  try {
    const restored = conditionStore.restore({
      ...previous,
      energy: Math.min(100, previous.energy + action.energy),
      fatigue: Math.max(0, previous.fatigue + action.fatigue)
    });

    if (!restored || !loungeStore.record(id, now)) {
      throw new Error('Recovery failed');
    }

    career.money -= action.price;

    if (save() !== true) {
      throw new Error('Lounge save failed');
    }

    const state = conditionStore.getState();

    return {
      success: true,
      action: { ...action },
      remainingMoney: career.money,
      energyRecovered: state.energy - previous.energy,
      fatigueReduced: previous.fatigue - state.fatigue,
      condition: state
    };

  } catch (error) {
    career.money = previousMoney;

    conditionStore.restore(previous);
    loungeStore.restore(previousLounge);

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