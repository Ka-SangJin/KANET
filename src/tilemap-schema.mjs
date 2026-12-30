export const TILEMAP_VERSION = 1;
export const DEFAULT_TILE_SIZE = 32;

export const TILE_LAYERS = Object.freeze([
  'ground',
  'decoration',
  'objects',
  'overhead'
]);

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function createTilemap({
  id,
  width,
  height,
  tileSize = DEFAULT_TILE_SIZE
}) {
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Invalid map id');
  }

  if (![width, height, tileSize].every(positiveInteger)) {
    throw new Error('Invalid map dimensions');
  }

  const size = width * height;

  if (size > 1000000) {
    throw new Error('Map too large');
  }

  return {
    version: TILEMAP_VERSION,
    id,
    width,
    height,
    tileSize,
    layers: Object.fromEntries(
      TILE_LAYERS.map(name => [
        name, Array(size).fill(0)
      ])
    ),
    collision: Array(size).fill(0)
  };
}

export function validateTilemap(map) {
  if (!map || map.version !== TILEMAP_VERSION) {
    return false;
  }

  if (typeof map.id !== 'string' || !map.id.trim()) {
    return false;
  }

  if (![map.width, map.height, map.tileSize]
    .every(positiveInteger)) {
    return false;
  }

  const size = map.width * map.height;

  if (size > 1000000) return false;

  for (const name of TILE_LAYERS) {
    const layer = map.layers?.[name];

    if (!Array.isArray(layer) ||
        layer.length !== size ||
        !layer.every(n =>
          Number.isSafeInteger(n) && n >= 0
        )) {
      return false;
    }
  }

  return Array.isArray(map.collision) &&
    map.collision.length === size &&
    map.collision.every(n => n === 0 || n === 1);
}

export function tileIndex(map, x, y) {
  if (!Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 || y < 0 ||
      x >= map.width || y >= map.height) {
    return -1;
  }

  return y * map.width + x;
}

export function getTile(map, layer, x, y) {
  const index = tileIndex(map, x, y);

  if (index < 0 || !TILE_LAYERS.includes(layer)) {
    return 0;
  }

  return map.layers[layer][index];
}

export function setTile(map, layer, x, y, id) {
  const index = tileIndex(map, x, y);

  if (index < 0 ||
      !TILE_LAYERS.includes(layer) ||
      !Number.isSafeInteger(id) || id < 0) {
    return false;
  }

  map.layers[layer][index] = id;
  return true;
}

export function setCollision(map, x, y, blocked) {
  const index = tileIndex(map, x, y);

  if (index < 0) return false;

  map.collision[index] = blocked ? 1 : 0;
  return true;
}

export function isBlocked(map, worldX, worldY) {
  const x = Math.floor(worldX / map.tileSize);
  const y = Math.floor(worldY / map.tileSize);
  const index = tileIndex(map, x, y);

  return index < 0 || map.collision[index] === 1;
}

export function getWorldSize(map) {
  return {
    width: map.width * map.tileSize,
    height: map.height * map.tileSize
  };
}