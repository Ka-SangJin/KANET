import { getGameMinute } from './lounge-system.mjs';

export const RESTROOM_ACTIONS = Object.freeze([
  Object.freeze({
    id: 'wash-hands',
    name: '손 씻기',
    energy: 0,
    fatigue: -3,
    cooldown: 30
  }),
  Object.freeze({
    id: 'wash-face',
    name: '세수하기',
    energy: 5,
    fatigue: -8,
    cooldown: 60
  }),
  Object.freeze({
    id: 'toilet',
    name: '화장실 이용',
    energy: 0,
    fatigue: -10,
    cooldown: 120
  })
]);

export function getRestroomAction(id) {
  return RESTROOM_ACTIONS.find(
    action => action.id === id
  ) ?? null;
}

export function createRestroomStore() {
  const records = new Map();

  function getRemaining(id, now) {
    const action = getRestroomAction(id);

    if (
      !action ||
      !Number.isSafeInteger(now) ||
      now < 0
    ) return null;

    if (!records.has(id)) return 0;

    return Math.max(
      0,
      action.cooldown - (now - records.get(id))
    );
  }

  function record(id, now) {
    if (getRemaining(id, now) !== 0) return false;

    records.set(id, now);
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

    for (const action of RESTROOM_ACTIONS) {
      const value = data.records[action.id];

      if (
        Number.isSafeInteger(value) &&
        value >= 0
      ) {
        records.set(action.id, value);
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

export function evaluateRestroomActivity({
  id,
  conditionStore,
  restroomStore,
  mapId,
  day,
  hour,
  minute = 0
}) {
  const action = getRestroomAction(id);

  if (!action) {
    return { success: false, reason: 'unknown-action' };
  }

  if (mapId !== 'restroom') {
    return { success: false, reason: 'wrong-location' };
  }

  const now = getGameMinute(day, hour, minute);

  if (now === null) {
    return { success: false, reason: 'invalid-time' };
  }

  const remaining = restroomStore.getRemaining(id, now);

  if (remaining > 0) {
    return {
      success: false,
      reason: 'cooldown',
      remaining
    };
  }

  const state = conditionStore.getState();

  const energy = Math.min(
    100,
    state.energy + action.energy
  );

  const fatigue = Math.max(
    0,
    state.fatigue + action.fatigue
  );

  if (
    energy === state.energy &&
    fatigue === state.fatigue
  ) {
    return {
      success: false,
      reason: 'fully-restored'
    };
  }

  return {
    success: true,
    action: { ...action },
    now,
    energy,
    fatigue
  };
}

export function useRestroom(options) {
  const {
    conditionStore,
    restroomStore,
    save
  } = options;

  const result = evaluateRestroomActivity(options);

  if (!result.success) return result;

  const previous = conditionStore.serialize();
  const previousRestroom = restroomStore.serialize();

  try {
    const restored = conditionStore.restore({
      ...previous,
      energy: result.energy,
      fatigue: result.fatigue
    });

    if (
      !restored ||
      !restroomStore.record(
        result.action.id,
        result.now
      )
    ) {
      throw new Error('Restroom recovery failed');
    }

    if (save() !== true) {
      throw new Error('Restroom save failed');
    }

    const state = conditionStore.getState();

    return {
      success: true,
      action: result.action,
      energyRecovered: state.energy - previous.energy,
      fatigueReduced: previous.fatigue - state.fatigue,
      condition: state
    };

  } catch (error) {
    conditionStore.restore(previous);
    restroomStore.restore(previousRestroom);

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