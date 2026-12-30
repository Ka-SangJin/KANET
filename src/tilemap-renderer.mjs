import {
  TILE_LAYERS,
  getTile
} from './tilemap-schema.mjs';

export function loadTileset(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error('Tileset load failed'));

    image.src = url;
  });
}

export function getVisibleTileBounds(map, camera) {
  const size = map.tileSize;

  const clampX = n =>
    Math.max(0, Math.min(map.width, n));

  const clampY = n =>
    Math.max(0, Math.min(map.height, n));

  return {
    startX: clampX(Math.floor(camera.x / size)),
    startY: clampY(Math.floor(camera.y / size)),
    endX: clampX(Math.ceil(
      (camera.x + camera.width) / size
    )),
    endY: clampY(Math.ceil(
      (camera.y + camera.height) / size
    ))
  };
}

export function getTileSource(id, columns, size) {
  if (!Number.isSafeInteger(id) || id <= 0 ||
      !Number.isSafeInteger(columns) || columns <= 0 ||
      !Number.isSafeInteger(size) || size <= 0) {
    return null;
  }

  const index = id - 1;

  return {
    x: (index % columns) * size,
    y: Math.floor(index / columns) * size
  };
}

export function renderTileLayer(
  ctx, map, layer, tileset, camera
) {
  if (!TILE_LAYERS.includes(layer)) return 0;

  const size = map.tileSize;
  const columns = Math.floor(tileset.width / size);
  const rows = Math.floor(tileset.height / size);

  if (columns < 1 || rows < 1) return 0;

  const bounds = getVisibleTileBounds(map, camera);
  let rendered = 0;

  ctx.save();

  try {
    ctx.imageSmoothingEnabled = false;

    for (let y = bounds.startY; y < bounds.endY; y++) {
      for (let x = bounds.startX; x < bounds.endX; x++) {
        const id = getTile(map, layer, x, y);

        if (!id || id > columns * rows) continue;

        const source = getTileSource(id, columns, size);

        ctx.drawImage(
          tileset,
          source.x, source.y,
          size, size,
          x * size - camera.x,
          y * size - camera.y,
          size, size
        );

        rendered++;
      }
    }
  } finally {
    ctx.restore();
  }

  return rendered;
}

export function renderTilemap(
  ctx, map, tileset, camera,
  { drawActors = null } = {}
) {
  let rendered = 0;

  for (const layer of [
    'ground', 'decoration', 'objects'
  ]) {
    rendered += renderTileLayer(
      ctx, map, layer, tileset, camera
    );
  }

  if (typeof drawActors === 'function') {
    drawActors(ctx, camera);
  }

  rendered += renderTileLayer(
    ctx, map, 'overhead', tileset, camera
  );

  return rendered;
}