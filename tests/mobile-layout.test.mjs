import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getMobileControlState,
  getMobileViewport
} from '../src/mobile-controls.mjs';

const read = path =>
  readFileSync(
    new URL(`../${path}`, import.meta.url),
    'utf8'
  );

test('Mobile controls enabled during gameplay', () => {
  assert.deepEqual(
    getMobileControlState(),
    { visible: true, canMove: true }
  );
});

for (const state of [
  'blocked',
  'talking',
  'questExpanded'
]) {
  test(`Mobile controls hidden: ${state}`, () => {
    assert.deepEqual(
      getMobileControlState({ [state]: true }),
      { visible: false, canMove: false }
    );
  });
}

test('Mobile viewport portrait', () => {
  assert.deepEqual(
    getMobileViewport(null, 390, 844),
    {
      width: 390,
      height: 844,
      top: 0,
      left: 0
    }
  );
});

test('Mobile viewport landscape', () => {
  assert.equal(
    getMobileViewport(null, 844, 390).height,
    390
  );
});

test('Keyboard visual viewport height', () => {
  assert.deepEqual(
    getMobileViewport({
      width: 390,
      height: 420,
      offsetTop: 10,
      offsetLeft: 0
    }, 390, 844),
    {
      width: 390,
      height: 420,
      top: 10,
      left: 0
    }
  );
});

test('Invalid viewport falls back safely', () => {
  assert.equal(
    getMobileViewport({ height: NaN }, 390, 844).height,
    844
  );

  assert.equal(
    getMobileViewport({ height: 0 }, 390, 844).height,
    844
  );
});

test('Mobile stylesheet linked and deployed', () => {
  assert.ok(
    read('index.html').includes('mobile-layout.css')
  );

  assert.ok(
    read('tools/build.mjs').includes(
      "'mobile-layout.css'"
    )
  );
});

test('Mobile landscape CSS present', () => {
  assert.ok(
    read('src/mobile-layout.css').includes(
      '(orientation: landscape)'
    )
  );
});

test('Mobile dialogue buttons prevent event bubbling', () => {
  const source = read('src/mobile-controls.mjs');

  assert.ok(
    source.includes('mobile-dialogue-button')
  );

  assert.ok(
    source.includes('event.stopPropagation()')
  );
});

test('Mobile safe area viewport configured', () => {
  assert.ok(
    read('index.html').includes('viewport-fit=cover')
  );
});