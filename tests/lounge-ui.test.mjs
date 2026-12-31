import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'lounge-open',
  'lounge-panel',
  'lounge-close',
  'lounge-title',
  'lounge-menu',
  'lounge-balance',
  'lounge-feedback'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

const start = source.indexOf('const loungePanel =');
const end = source.indexOf('const cafeteriaPanel =');

assert.ok(start >= 0 && end > start);

const ui = source.slice(start, end);

const checks = [
  ['Location guard', /getCurrentMapId\(\) === 'lounge'/],
  ['Menu rendering', /for \(const action of LOUNGE_ACTIONS\)/],
  ['Cooldown lookup', /loungeStore.getRemaining\(/],
  ['Cooldown restriction', /remaining > 0/],
  ['Money restriction', /career.money < action.price/],
  ['Full recovery restriction', /state.energy >= 100 && state.fatigue <= 0/],
  ['Disabled button', /button.disabled = Boolean\(unavailable\)/],
  ['Activity handler', /useLoungeActivity\(action.id\)/],
  ['Safe menu text', /name.textContent = action.name/],
  ['Feedback', /loungeFeedback.textContent = result.success/],
  ['Rollback warning', /!result.rollbackSaved/],
  ['Open listener', /loungeOpenButton.addEventListener\('click', openLounge\)/],
  ['Close listener', /loungeCloseButton.addEventListener\('click', closeLounge\)/],
  ['Escape support', /event.code === 'Escape'/],
  ['Keyboard focus handling', /event.code === 'Tab'/],
  ['Menu refresh', /renderLoungeMenu\(\);/]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(ui), name);
  });
}

test('Render updates lounge access', () => {
  assert.ok(
    /updateCafeteriaAccess\(\);\s*updateLoungeAccess\(\);/
      .test(source)
  );
});

test('Game pauses while lounge panel is open', () => {
  const loop = source.slice(
    source.indexOf('function gameLoop(currentTime) {')
  );

  assert.ok(
    /if \(!loungePanel.hidden\)\s*\{[^}]*keys.clear\(\);[^}]*requestAnimationFrame\(gameLoop\);[^}]*return;/
      .test(loop)
  );
});

test('Mobile layout supported', () => {
  assert.ok(
    html.includes('.kanet-mobile .lounge-window')
  );
});

test('Accessible dialog', () => {
  assert.ok(
    html.includes('aria-labelledby="lounge-title"')
  );
});

test('Hidden panel CSS', () => {
  assert.ok(
    html.includes('#lounge-panel[hidden]')
  );
});