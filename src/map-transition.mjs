export const TRANSITION_PHASES = Object.freeze({
  IDLE: 'idle',
  FADE_OUT: 'fade-out',
  HOLD: 'hold',
  FADE_IN: 'fade-in'
});

export const TRANSITION_SETTINGS = Object.freeze({
  fadeOut: 0.35,
  hold: 0.12,
  fadeIn: 0.35
});

export function createMapTransition({
  fadeOut = TRANSITION_SETTINGS.fadeOut,
  hold = TRANSITION_SETTINGS.hold,
  fadeIn = TRANSITION_SETTINGS.fadeIn
} = {}) {
  for (const duration of [fadeOut, hold, fadeIn]) {
    if (
      !Number.isFinite(duration) ||
      duration < 0
    ) {
      throw new RangeError('Invalid transition duration');
    }
  }

  let phase = TRANSITION_PHASES.IDLE;

  let elapsed = 0;
  let opacity = 0;

  let destination = null;
  let onSwitch = null;
  let onComplete = null;
  let onError = null;

  function isActive() {
    return phase !== TRANSITION_PHASES.IDLE;
  }

  function getPhase() {
    return phase;
  }

  function getOpacity() {
    return opacity;
  }

  function getDestination() {
    return destination;
  }

  function reset() {
    phase = TRANSITION_PHASES.IDLE;

    elapsed = 0;
    opacity = 0;

    destination = null;
    onSwitch = null;
    onComplete = null;
    onError = null;
  }

  function start({
    target,
    switchMap,
    complete = null,
    error = null
  } = {}) {
    if (
      isActive() ||
      typeof target !== 'string' ||
      !target.trim() ||
      typeof switchMap !== 'function'
    ) {
      return false;
    }

    if (
      complete !== null &&
      typeof complete !== 'function'
    ) {
      return false;
    }

    if (
      error !== null &&
      typeof error !== 'function'
    ) {
      return false;
    }

    destination = target;
    onSwitch = switchMap;
    onComplete = complete;
    onError = error;

    elapsed = 0;
    opacity = 0;

    phase = TRANSITION_PHASES.FADE_OUT;

    return true;
  }

  function update(dt) {
    if (
      !isActive() ||
      !Number.isFinite(dt) ||
      dt < 0
    ) {
      return;
    }

    elapsed += dt;

    if (phase === TRANSITION_PHASES.FADE_OUT) {
      opacity = fadeOut === 0
        ? 1
        : Math.min(1, elapsed / fadeOut);

      if (elapsed < fadeOut) {
        return;
      }

      opacity = 1;
      elapsed -= fadeOut;

      phase = TRANSITION_PHASES.HOLD;

      try {
        const result = onSwitch(destination);

        if (result === false) {
          throw new Error('Map switch rejected');
        }
      } catch (error) {
        const handler = onError;

        reset();

        if (handler) {
          handler(error);
        }

        return;
      }
    }

    if (phase === TRANSITION_PHASES.HOLD) {
      opacity = 1;

      if (elapsed < hold) {
        return;
      }

      elapsed -= hold;

      phase = TRANSITION_PHASES.FADE_IN;
    }

    if (phase === TRANSITION_PHASES.FADE_IN) {
      opacity = fadeIn === 0
        ? 0
        : Math.max(0, 1 - elapsed / fadeIn);

      if (elapsed < fadeIn) {
        return;
      }

      const target = destination;
      const completed = onComplete;

      reset();

      if (completed) {
        completed(target);
      }
    }
  }

  return Object.freeze({
    start,
    update,
    reset,
    isActive,
    getPhase,
    getOpacity,
    getDestination
  });
}