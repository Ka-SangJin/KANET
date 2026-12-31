import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderOfficeFrame } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

const ids = [
  'condition-hud',
  'condition-energy-bar',
  'condition-fatigue-bar',
  'condition-energy-value',
  'condition-fatigue-value',
  'condition-label'
];

for (const id of ids) {
  test(`HUD element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

function createHUD() {
  const elements = new Map(
    ids.map(id => [
      id,
      {
        hidden: false,
        value: 0,
        textContent: '',
        dataset: {}
      }
    ])
  );

  elements.set('kanet-topbar', {
    hidden: false
  });

  const titleScreen = { hidden: true };
  const conditionStore = createConditionStore();

  const start = source.indexOf(
    'const conditionHUD ='
  );

  const end = source.indexOf(
    'const meetingPanel =',
    start
  );

  assert.ok(start >= 0 && end > start);

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    conditionStore,
    titleScreen,
    document: {
      getElementById: id => elements.get(id)
    }
  });

  vm.runInContext(
    source.slice(start, end),
    context
  );

  return {
    elements,
    titleScreen,
    conditionStore,
    update() {
      vm.runInContext(
        'updateConditionHUD()',
        context
      );
    }
  };
}

test('Initial HUD values', () => {
  const hud = createHUD();
  hud.update();

  assert.equal(
    hud.elements.get('condition-energy-bar').value,
    100
  );

  assert.equal(
    hud.elements.get('condition-fatigue-bar').value,
    0
  );

  assert.equal(
    hud.elements.get('condition-label').textContent,
    '양호'
  );
});

test('Work updates HUD', () => {
  const hud = createHUD();

  hud.conditionStore.apply('work');
  hud.update();

  assert.equal(
    hud.elements.get('condition-energy-value').textContent,
    '92/100'
  );

  assert.equal(
    hud.elements.get('condition-fatigue-value').textContent,
    '12/100'
  );
});

test('Exhaustion displayed', () => {
  const hud = createHUD();

  hud.conditionStore.apply('work', 20);
  hud.update();

  assert.equal(
    hud.elements.get('condition-label').textContent,
    '탈진'
  );

  assert.equal(
    hud.elements.get('condition-hud').dataset.level,
    'exhausted'
  );
});

test('Recovery updates HUD', () => {
  const hud = createHUD();

  hud.conditionStore.apply('work', 20);
  hud.update();

  hud.conditionStore.apply('sleep');
  hud.update();

  assert.equal(
    hud.elements.get('condition-label').textContent,
    '양호'
  );
});

test('Title screen hides HUD', () => {
  const hud = createHUD();

  hud.titleScreen.hidden = false;
  hud.update();

  assert.equal(
    hud.elements.get('condition-hud').hidden,
    true
  );
});

test('HUD toggle hides condition', () => {
  const hud = createHUD();

  hud.elements.get('kanet-topbar').hidden = true;
  hud.update();

  assert.equal(
    hud.elements.get('condition-hud').hidden,
    true
  );

  hud.elements.get('kanet-topbar').hidden = false;
  hud.update();

  assert.equal(
    hud.elements.get('condition-hud').hidden,
    false
  );
});

test('HUD updates in render loop', () => {
  const {calls} = renderOfficeFrame(source);
  assert.equal(calls.filter(name => name === 'updateConditionHUD').length, 1);
  assert.equal(calls.filter(name => name === 'updateMeetingAccess').length, 1);
  assert.ok(calls.indexOf('updateMeetingAccess') < calls.indexOf('updateConditionHUD'));
});

test('Mobile styling included', () => {
  assert.ok(
    html.includes('.kanet-mobile #condition-hud')
  );
});