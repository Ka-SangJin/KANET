import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertPanelPauses } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'cafeteria-open',
  'cafeteria-panel',
  'cafeteria-title',
  'cafeteria-close',
  'cafeteria-balance',
  'cafeteria-menu',
  'cafeteria-feedback'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

const checks = [
  ['Menu rendering', /for \(const food of CAFETERIA_MENU\)/],
  ['Location guard', /getCurrentMapId\(\) === 'cafeteria'/],
  ['Opening hours', /!isCafeteriaOpen\(gameTime.hour, gameTime.minute\)/],
  ['Purchase validation', /const check = evaluateFoodPurchase\(/],
  ['Unavailable purchase disabled', /button.disabled = !check.success/],
  ['Purchase handler', /const result = buyCafeteriaFood\(food.id\)/],
  ['Menu refreshed', /renderCafeteriaMenu\(\);/],
  ['Balance displayed', /cafeteriaBalance.textContent =/],
  ['Purchase feedback', /cafeteriaFeedback.textContent = result.success/],
  ['Save rollback warning', /!result.rollbackSaved/],
  ['Safe text rendering', /name.textContent = food.name/],
  ['Access updated', /updateConditionHUD\(\);\s*updateCafeteriaAccess\(\);/],
  ['Game paused during order', () => assertPanelPauses(source, 'cafeteria')],
  ['Open event', /cafeteriaOpenButton.addEventListener\(\s*'click',\s*openCafeteria/],
  ['Close event', /addEventListener\('click', closeCafeteria\)/]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    if (typeof pattern === 'function') pattern();
    else assert.ok(pattern.test(source), name);
  });
}

test('Mobile layout included', () => {
  assert.ok(
    html.includes('.kanet-mobile .cafeteria-window')
  );
});

test('Accessible ordering dialog', () => {
  assert.ok(html.includes(
    'aria-labelledby="cafeteria-title"'
  ));
});