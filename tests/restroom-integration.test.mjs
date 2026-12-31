import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertNewGameReset } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';

import {
  createRestroomStore,
  useRestroom
} from '../src/restroom-system.mjs';

import {
  createConditionStore
} from '../src/condition-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'restroom-open',
  'restroom-panel',
  'restroom-close',
  'restroom-title',
  'restroom-menu',
  'restroom-feedback'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

const start = source.indexOf('const restroomPanel =');
const end = source.indexOf('const loungePanel =');

assert.ok(start >= 0 && end > start);

const ui = source.slice(start, end);

const checks = [
  ['Location guard', /getCurrentMapId\(\) === 'restroom'/],
  ['Menu rendering', /for \(const action of RESTROOM_ACTIONS\)/],
  ['Engine validation', /evaluateRestroomActivity\(/],
  ['Activity execution', /useRestroom\(getRestroomOptions\(id\)\)/],
  ['Game time connected', /day: gameTime.day,\s*hour: gameTime.hour,\s*minute: gameTime.minute/],
  ['Save callback', /save: saveOffice/],
  ['Cooldown display', /check.remaining/],
  ['Disabled button', /button.disabled = !check.success/],
  ['Safe text', /name.textContent = action.name/],
  ['HUD refreshed', /drawHUD\(\);\s*updateConditionHUD\(\);/],
  ['Feedback', /restroomFeedback.textContent = result.success/],
  ['Rollback warning', /!result.rollbackSaved/],
  ['Open listener', /restroomOpenButton.addEventListener\('click', openRestroom\)/],
  ['Close listener', /restroomCloseButton.addEventListener\('click', closeRestroom\)/],
  ['Escape support', /event.code === 'Escape'/],
  ['Focus handling', /event.code === 'Tab'/]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(ui), name);
  });
}

const integration = [
  ['Store initialized', /const restroomStore = createRestroomStore\(\);/],
  ['Store saved', /restroom: restroomStore.serialize\(\)/],
  ['Store restored', /restroomStore.restore\(saved.restroom \?\? null\)/],
  ['New game reset', () => assertNewGameReset(source)],
  ['Render access', /updateLoungeAccess\(\);\s*updateRestroomAccess\(\);/]
];

for (const [name, pattern] of integration) {
  test(name, () => {
    if (typeof pattern === 'function') pattern();
    else assert.ok(pattern.test(source), name);
  });
}

test('Game loop pauses', () => {
  const loop = source.slice(
    source.indexOf('function gameLoop(currentTime) {')
  );

  assert.ok(
    /if \(!restroomPanel.hidden\)\s*\{[^}]*keys.clear\(\);[^}]*requestAnimationFrame\(gameLoop\);[^}]*return;/
      .test(loop)
  );
});

test('Mobile layout', () => {
  assert.ok(
    html.includes('.kanet-mobile .restroom-window')
  );
});

test('Accessible dialog', () => {
  assert.ok(
    html.includes('aria-labelledby="restroom-title"')
  );
});

test('Hidden panel CSS', () => {
  assert.ok(
    html.includes('#restroom-panel[hidden]')
  );
});

test('Recovery and cooldown saved together', () => {
  const conditionStore = createConditionStore();
  const restroomStore = createRestroomStore();

  conditionStore.restore({
    version: 1,
    energy: 40,
    fatigue: 50
  });

  let saved;

  const result = useRestroom({
    id: 'wash-face',
    conditionStore,
    restroomStore,
    mapId: 'restroom',
    day: 1,
    hour: 12,
    minute: 0,
    save() {
      saved = JSON.parse(JSON.stringify({
        condition: conditionStore.serialize(),
        restroom: restroomStore.serialize()
      }));

      return true;
    }
  });

  assert.equal(result.success, true);
  assert.equal(saved.condition.energy, 45);
  assert.equal(saved.condition.fatigue, 42);

  const restored = createRestroomStore();

  restored.restore(saved.restroom);

  assert.equal(
    restored.getRemaining('wash-face', 750),
    30
  );
});

test('Legacy save compatibility', () => {
  const store = createRestroomStore();

  store.restore(null);

  assert.equal(
    store.getRemaining('wash-face', 720),
    0
  );
});