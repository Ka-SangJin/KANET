import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  isMobileLab,
  getMobileHistoryKey,
  needsCommandScroll
} from '../src/mobile-lab.mjs';

const desktop = {
  userAgent: 'Windows NT 10.0',
  maxTouchPoints: 0
};

const phone = {
  userAgent: 'Android Mobile',
  maxTouchPoints: 5
};

const read = path =>
  readFileSync(
    new URL(`../${path}`, import.meta.url),
    'utf8'
  );

test('Desktop CLI remains unchanged', () => {
  assert.equal(isMobileLab(desktop), false);
});

test('Mobile CLI detects phone', () => {
  assert.equal(isMobileLab(phone), true);
});

test('Mobile preview activates CLI layout', () => {
  assert.equal(
    isMobileLab(desktop, '?mobilePreview=1'),
    true
  );
});

test('Previous command uses existing history key', () => {
  assert.equal(
    getMobileHistoryKey('previous', 'text'),
    'ArrowUp'
  );
});

test('Next command uses existing history key', () => {
  assert.equal(
    getMobileHistoryKey('next', 'text'),
    'ArrowDown'
  );
});

test('Password history is disabled', () => {
  for (const direction of ['previous', 'next']) {
    assert.equal(
      getMobileHistoryKey(direction, 'password'),
      null
    );
  }
});

test('Invalid history action is rejected', () => {
  assert.equal(
    getMobileHistoryKey('invalid', 'text'),
    null
  );
});

test('Visible command form does not scroll', () => {
  assert.equal(
    needsCommandScroll(
      { top: 40, bottom: 100 },
      { top: 0, height: 300 }
    ),
    false
  );
});

test('Keyboard-obscured form requires scrolling', () => {
  assert.equal(
    needsCommandScroll(
      { top: 280, bottom: 350 },
      { top: 0, height: 300 }
    ),
    true
  );
});

test('Command form above viewport requires scrolling', () => {
  assert.equal(
    needsCommandScroll(
      { top: -40, bottom: 20 },
      { top: 0, height: 300 }
    ),
    true
  );
});

test('Mobile preview forwarded to CLI', () => {
  assert.ok(
    read('src/office.mjs')
      .includes("'&mobilePreview=1'")
  );
});

test('CLI stylesheet registered', () => {
  assert.ok(
    read('lab.html').includes('mobile-lab.css')
  );
});

test('Mobile CLI assets registered for deployment', () => {
  const source = read('tools/build.mjs');

  assert.ok(source.includes("'mobile-lab.mjs'"));
  assert.ok(source.includes("'mobile-lab.css'"));
});

test('Mobile input prevents small-font zoom', () => {
  assert.match(
    read('src/mobile-lab.css'),
    /#command\s*\{[^}]*font-size:\s*16px/
  );
});

test('Mobile CLI safely skips non-browser environments', async () => {
  const { installMobileLabControls } =
    await import('../src/mobile-lab.mjs');

  assert.equal(
    installMobileLabControls(),
    false
  );
});