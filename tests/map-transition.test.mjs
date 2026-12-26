import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMapTransition
} from '../src/map-transition.mjs';

function setup(options = {}) {
  const transition = createMapTransition({
    fadeOut: 1,
    hold: 1,
    fadeIn: 1,
    ...options
  });

  const events = [];

  function start() {
    return transition.start({
      target: 'hallway',

      switchMap(target) {
        events.push(`switch:${target}`);
      },

      complete(target) {
        events.push(`complete:${target}`);
      },

      error() {
        events.push('error');
      }
    });
  }

  return {
    transition,
    events,
    start
  };
}

test('Transition 01 - initially idle', () => {
  const { transition } = setup();

  assert.equal(transition.isActive(), false);
  assert.equal(transition.getPhase(), 'idle');
});

test('Transition 02 - initial opacity', () => {
  assert.equal(setup().transition.getOpacity(), 0);
});

test('Transition 03 - begin transition', () => {
  const { transition, start } = setup();

  assert.equal(start(), true);
  assert.equal(transition.isActive(), true);
});

test('Transition 04 - destination', () => {
  const { transition, start } = setup();

  start();

  assert.equal(transition.getDestination(), 'hallway');
});

test('Transition 05 - fade out', () => {
  const { transition, start } = setup();

  start();
  transition.update(0.5);

  assert.equal(transition.getOpacity(), 0.5);
});

test('Transition 06 - switch at full opacity', () => {
  const { transition, start, events } = setup();

  start();
  transition.update(1);

  assert.equal(transition.getOpacity(), 1);
  assert.equal(transition.getPhase(), 'hold');

  assert.deepEqual(events, ['switch:hallway']);
});

test('Transition 07 - hold phase', () => {
  const { transition, start } = setup();

  start();
  transition.update(1.5);

  assert.equal(transition.getPhase(), 'hold');
  assert.equal(transition.getOpacity(), 1);
});

test('Transition 08 - fade in', () => {
  const { transition, start } = setup();

  start();
  transition.update(2.5);

  assert.equal(transition.getPhase(), 'fade-in');
  assert.equal(transition.getOpacity(), 0.5);
});

test('Transition 09 - finish transition', () => {
  const { transition, start } = setup();

  start();
  transition.update(3);

  assert.equal(transition.isActive(), false);
  assert.equal(transition.getOpacity(), 0);
});

test('Transition 10 - callback order', () => {
  const { transition, start, events } = setup();

  start();
  transition.update(3);

  assert.deepEqual(events, [
    'switch:hallway',
    'complete:hallway'
  ]);
});

test('Transition 11 - prevent duplicates', () => {
  const { start } = setup();

  assert.equal(start(), true);
  assert.equal(start(), false);
});

test('Transition 12 - switch only once', () => {
  const { transition, start, events } = setup();

  start();

  for (let i = 0; i < 100; i++) {
    transition.update(0.05);
  }

  assert.equal(events.length, 2);
});

test('Transition 13 - manual reset', () => {
  const { transition, start } = setup();

  start();
  transition.update(0.5);
  transition.reset();

  assert.equal(transition.isActive(), false);
  assert.equal(transition.getDestination(), null);
  assert.equal(transition.getOpacity(), 0);
});

test('Transition 14 - negative delta ignored', () => {
  const { transition, start } = setup();

  start();
  transition.update(-1);

  assert.equal(transition.getOpacity(), 0);
});

test('Transition 15 - NaN ignored', () => {
  const { transition, start } = setup();

  start();
  transition.update(NaN);

  assert.equal(transition.getOpacity(), 0);
});

test('Transition 16 - large delta handled', () => {
  const { transition, start, events } = setup();

  start();
  transition.update(100);

  assert.equal(transition.isActive(), false);
  assert.equal(events.length, 2);
});

test('Transition 17 - missing target', () => {
  const { transition } = setup();

  assert.equal(
    transition.start({
      switchMap() {}
    }),
    false
  );
});

test('Transition 18 - missing callback', () => {
  const { transition } = setup();

  assert.equal(
    transition.start({ target: 'hallway' }),
    false
  );
});

test('Transition 19 - error recovery', () => {
  const { transition } = setup();

  let failed = false;

  transition.start({
    target: 'hallway',

    switchMap() {
      throw new Error('Test failure');
    },

    error() {
      failed = true;
    }
  });

  transition.update(1);

  assert.equal(failed, true);
  assert.equal(transition.isActive(), false);
  assert.equal(transition.getOpacity(), 0);
});

test('Transition 20 - rejected map switch', () => {
  const { transition } = setup();

  transition.start({
    target: 'hallway',
    switchMap: () => false
  });

  transition.update(1);

  assert.equal(transition.isActive(), false);
});

test('Transition 21 - zero duration', () => {
  const { transition, start, events } = setup({
    fadeOut: 0,
    hold: 0,
    fadeIn: 0
  });

  start();
  transition.update(0);

  assert.equal(events.length, 2);
  assert.equal(transition.isActive(), false);
});

test('Transition 22 - invalid duration', () => {
  assert.throws(() => {
    createMapTransition({ fadeOut: -1 });
  });
});

test('Transition 23 - repeated travel', () => {
  const { transition, start, events } = setup();

  start();
  transition.update(3);

  start();
  transition.update(3);

  assert.equal(events.length, 4);
});

test('Transition 24 - no early map switch', () => {
  const { transition, start, events } = setup();

  start();
  transition.update(0.99);

  assert.equal(events.length, 0);
});

test('Transition 25 - independent instances', () => {
  const first = setup();
  const second = setup();

  first.start();

  assert.equal(first.transition.isActive(), true);
  assert.equal(second.transition.isActive(), false);
});