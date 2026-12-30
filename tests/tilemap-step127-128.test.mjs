import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createTilemap,
  validateTilemap,
  tileIndex,
  getTile,
  setTile,
  setCollision,
  isBlocked,
  getWorldSize
} from '../src/tilemap-schema.mjs';

import {
  getVisibleTileBounds,
  getTileSource,
  renderTileLayer,
  renderTilemap
} from '../src/tilemap-renderer.mjs';

const makeMap = () => createTilemap({
  id: 'test',
  width: 120,
  height: 68
});

test('Default tile size', () => {
  assert.equal(makeMap().tileSize, 32);
});

test('Valid tilemap', () => {
  assert.equal(validateTilemap(makeMap()), true);
});

test('Invalid dimensions rejected', () => {
  assert.throws(() => createTilemap({
    id: 'bad', width: -1, height: 10
  }));
});

test('Invalid layer rejected', () => {
  const map = makeMap();
  map.layers.ground.pop();
  assert.equal(validateTilemap(map), false);
});

test('Four independent layers', () => {
  const map = makeMap();
  setTile(map, 'ground', 0, 0, 3);
  assert.equal(getTile(map, 'objects', 0, 0), 0);
});

test('Tile index calculation', () => {
  assert.equal(tileIndex(makeMap(), 3, 2), 243);
});

test('Tile placement and retrieval', () => {
  const map = makeMap();
  assert.equal(setTile(map, 'ground', 3, 2, 7), true);
  assert.equal(getTile(map, 'ground', 3, 2), 7);
});

test('Out of bounds placement rejected', () => {
  assert.equal(
    setTile(makeMap(), 'ground', -1, 0, 1),
    false
  );
});

test('Invalid tile id rejected', () => {
  assert.equal(
    setTile(makeMap(), 'ground', 0, 0, -1),
    false
  );
});

test('Collision in world coordinates', () => {
  const map = makeMap();
  setCollision(map, 2, 3, true);
  assert.equal(isBlocked(map, 65, 97), true);
  assert.equal(isBlocked(map, 0, 0), false);
});

test('Collision removal', () => {
  const map = makeMap();
  setCollision(map, 2, 3, true);
  setCollision(map, 2, 3, false);
  assert.equal(isBlocked(map, 65, 97), false);
});

test('World boundary collision', () => {
  assert.equal(isBlocked(makeMap(), -1, 0), true);
});

test('World dimensions', () => {
  assert.deepEqual(getWorldSize(makeMap()), {
    width: 3840,
    height: 2176
  });
});

test('Tileset source coordinates', () => {
  assert.deepEqual(getTileSource(6, 4, 32), {
    x: 32, y: 32
  });
});

test('Empty tile has no source', () => {
  assert.equal(getTileSource(0, 4, 32), null);
});

test('Camera visible bounds', () => {
  assert.deepEqual(
    getVisibleTileBounds(makeMap(), {
      x: 64, y: 32, width: 640, height: 360
    }),
    {
      startX: 2, startY: 1,
      endX: 22, endY: 13
    }
  );
});

test('Camera bounds clamped to map', () => {
  const bounds = getVisibleTileBounds(makeMap(), {
    x: 3800, y: 2100,
    width: 640, height: 360
  });

  assert.equal(bounds.endX, 120);
  assert.equal(bounds.endY, 68);
});

function mockContext() {
  return {
    calls: [],
    imageSmoothingEnabled: true,
    save() {},
    restore() {},
    drawImage(...args) {
      this.calls.push(args);
    }
  };
}

const tileset = { width: 128, height: 128 };

const camera = {
  x: 0, y: 0,
  width: 64, height: 64
};

test('Offscreen tiles excluded', () => {
  const map = makeMap();
  map.layers.ground.fill(1);

  const ctx = mockContext();

  assert.equal(
    renderTileLayer(
      ctx, map, 'ground', tileset, camera
    ),
    4
  );

  assert.equal(ctx.calls.length, 4);
});

test('Invalid atlas tiles skipped', () => {
  const map = makeMap();
  setTile(map, 'ground', 0, 0, 999);

  assert.equal(
    renderTileLayer(
      mockContext(), map,
      'ground', tileset, camera
    ),
    0
  );
});

test('Camera relative drawing', () => {
  const map = makeMap();
  const ctx = mockContext();

  setTile(map, 'ground', 2, 1, 1);

  renderTileLayer(ctx, map, 'ground', tileset, {
    x: 64, y: 32,
    width: 64, height: 64
  });

  assert.equal(ctx.calls[0][5], 0);
  assert.equal(ctx.calls[0][6], 0);
});

test('Actors drawn before overhead layer', () => {
  const map = makeMap();
  const order = [];
  const ctx = mockContext();

  setTile(map, 'ground', 0, 0, 1);
  setTile(map, 'decoration', 0, 0, 2);
  setTile(map, 'objects', 0, 0, 3);
  setTile(map, 'overhead', 0, 0, 4);

  ctx.drawImage = (...args) => {
    order.push(args[1] / 32 + 1);
  };

  renderTilemap(ctx, map, tileset, camera, {
    drawActors() {
      order.push('actor');
    }
  });

  assert.deepEqual(order, [
    1, 2, 3, 'actor', 4
  ]);
});

test('JSON serialization round trip', () => {
  const map = makeMap();
  const restored = JSON.parse(JSON.stringify(map));

  assert.equal(validateTilemap(restored), true);
  assert.deepEqual(restored, map);
});