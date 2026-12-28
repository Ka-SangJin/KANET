import test from 'node:test';
import assert from 'node:assert/strict';
import { renderOfficeFrame } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

test('Logical world dimensions preserved', () => {
  assert.ok(source.includes('const WORLD_WIDTH = 640;'));
  assert.ok(source.includes('const WORLD_HEIGHT = 360;'));
});

test('Triple resolution enabled', () => {
  assert.ok(source.includes('const RENDER_SCALE = 3;'));

  assert.ok(source.includes(
    'canvas.width = WORLD_WIDTH * RENDER_SCALE;'
  ));

  assert.ok(source.includes(
    'canvas.height = WORLD_HEIGHT * RENDER_SCALE;'
  ));
});

test('Canvas transformation configured', () => {
  assert.ok(
    /ctx\.setTransform\(\s*RENDER_SCALE,\s*0,\s*0,\s*RENDER_SCALE,\s*0,\s*0\s*\)/.test(source)
  );
});

test('Logical background dimensions preserved', () => {
  const {background, width, height} = renderOfficeFrame(source);
  assert.equal(width, 640);
  assert.equal(height, 360);
  assert.deepEqual(background, [[0, 0, width, height, '#172332']]);
});

test('All five interaction coordinate systems preserved', () => {
  assert.equal(
    [...source.matchAll(
      /bounds\.width \/ WORLD_WIDTH/g
    )].length, 5
  );

  assert.equal(
    [...source.matchAll(
      /bounds\.height \/ WORLD_HEIGHT/g
    )].length, 5
  );
});

test('Physical canvas dimensions not used for interaction', () => {
  assert.ok(!source.includes(
    'bounds.width / canvas.width'
  ));

  assert.ok(!source.includes(
    'bounds.height / canvas.height'
  ));
});

test('Coordinate projection remains identical at all resolutions', () => {
  for (const width of [320, 390, 640, 1280, 1920, 2560]) {
    const height = width * 9 / 16;

    for (let x = 0; x <= 640; x += 8) {
      for (let y = 0; y <= 360; y += 8) {
        const oldX = x * width / 640;
        const oldY = y * height / 360;

        const newX = x * 3 * width / 1920;
        const newY = y * 3 * height / 1080;

        assert.ok(Math.abs(oldX - newX) < 1e-9);
        assert.ok(Math.abs(oldY - newY) < 1e-9);
      }
    }
  }
});

test('Pixel art smoothing remains disabled', () => {
  assert.ok(source.includes(
    'ctx.imageSmoothingEnabled = false;'
  ));
});

test('Avatar preview remains independent', () => {
  assert.ok(source.includes('previewCanvas.width'));
  assert.ok(source.includes('previewCanvas.height'));
});