export const MAX_ENERGY = 100;
export const MAX_FATIGUE = 100;

export const CONDITION_ACTIONS = Object.freeze({
  walk: Object.freeze({ energy: -0.04, fatigue: 0.02 }),
  work: Object.freeze({ energy: -8, fatigue: 12 }),
  meeting: Object.freeze({ energy: -3, fatigue: 4 }),
  meal: Object.freeze({ energy: 35, fatigue: -10 }),
  snack: Object.freeze({ energy: 15, fatigue: -3 }),

  market_sandwich: Object.freeze({energy:24,fatigue:-5}),
  market_kimbap: Object.freeze({energy:28,fatigue:-7}),
  market_salad: Object.freeze({energy:20,fatigue:-8}),
  market_yogurt: Object.freeze({energy:12,fatigue:-6}),
  market_water: Object.freeze({energy:3,fatigue:-5}),
  market_milk: Object.freeze({energy:12,fatigue:-4}),
  market_juice: Object.freeze({energy:10,fatigue:-5}),
  market_coffee: Object.freeze({energy:4,fatigue:-16}),
  market_chips: Object.freeze({energy:10,fatigue:-2}),
  market_bread: Object.freeze({energy:18,fatigue:-4}),

  rest: Object.freeze({ energy: 15, fatigue: -25 }),
  sleep: Object.freeze({ energy: 100, fatigue: -100 })
});

const clamp = value =>
  Math.max(0, Math.min(100, value));

export function getConditionLevel(energy, fatigue) {
  if (energy <= 10 || fatigue >= 90) {
    return 'exhausted';
  }

  if (energy <= 30 || fatigue >= 70) {
    return 'tired';
  }

  if (energy <= 60 || fatigue >= 40) {
    return 'normal';
  }

  return 'good';
}

export function getMovementMultiplier(energy, fatigue) {
  const level = getConditionLevel(energy, fatigue);

  return {
    good: 1,
    normal: 1,
    tired: 0.85,
    exhausted: 0.65
  }[level];
}

export function createConditionStore() {
  let energy = MAX_ENERGY;
  let fatigue = 0;

  function getState() {
    return {
      energy,
      fatigue,
      level: getConditionLevel(energy, fatigue),
      movementMultiplier:
        getMovementMultiplier(energy, fatigue)
    };
  }

  function apply(action, amount = 1) {
    if (
      !Object.hasOwn(CONDITION_ACTIONS, action) ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 60
    ) return null;

    const effect = CONDITION_ACTIONS[action];

    energy = clamp(
      energy + effect.energy * amount
    );

    fatigue = clamp(
      fatigue + effect.fatigue * amount
    );

    return getState();
  }

  function serialize() {
    return {
      version: 1,
      energy,
      fatigue
    };
  }

  function reset() {
    energy = MAX_ENERGY;
    fatigue = 0;
  }

  function restore(data) {
    reset();

    if (
      data?.version !== 1 ||
      !Number.isFinite(data.energy) ||
      !Number.isFinite(data.fatigue)
    ) return false;

    energy = clamp(data.energy);
    fatigue = clamp(data.fatigue);

    return true;
  }

  return Object.freeze({
    getState,
    apply,
    serialize,
    restore,
    reset
  });
}