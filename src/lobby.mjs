export const LOBBY_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const LOBBY_DOORS = Object.freeze([
  Object.freeze({
    id: 'lobby-hallway',
    mapId: 'lobby',
    destination: 'hallway',
    x: 288,
    y: 20,
    width: 64,
    height: 64,
    interactionX: 320,
    interactionY: 84,
    range: 42
  })
]);

export const LOBBY_FURNITURE = Object.freeze([
  { id: 'RECEPTION-01', type: 'reception', x: 64, y: 118, width: 184, height: 52 },
  { id: 'SOFA-01', type: 'sofa', x: 416, y: 116, width: 144, height: 42 },
  { id: 'SOFA-02', type: 'sofa', x: 416, y: 244, width: 144, height: 42 },
  { id: 'TABLE-01', type: 'table', x: 442, y: 190, width: 92, height: 28 },
  { id: 'INFO-01', type: 'info', x: 64, y: 228, width: 48, height: 48 },
  { id: 'PLANT-01', type: 'plant', x: 42, y: 94, width: 24, height: 24 },
  { id: 'PLANT-02', type: 'plant', x: 572, y: 94, width: 24, height: 24 },
  { id: 'PLANT-03', type: 'plant', x: 42, y: 302, width: 24, height: 24 },
  { id: 'PLANT-04', type: 'plant', x: 572, y: 302, width: 24, height: 24 }
].map(Object.freeze));

export function checkLobbyCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 32 ||
    x + 32 > 608 ||
    y < 44 ||
    y + 48 > 340
  ) return true;

  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  return LOBBY_FURNITURE.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

export function drawLobby(ctx, player, drawPlayer) {
  ctx.save();

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function text(value, x, y, size, color) {
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  rect(0, 0, 640, 360, '#18232e');
  rect(32, 20, 576, 320, '#bac3c9');
  rect(32, 20, 576, 64, '#536a7d');
  rect(32, 78, 576, 6, '#334b60');

  // Marble floor
  for (let y = 84; y < 340; y += 32) {
    for (let x = 32; x < 608; x += 32) {
      rect(
        x, y, 31, Math.min(31, 340 - y),
        ((x - 32) / 32 + (y - 84) / 32) % 2
          ? '#c5cdd2'
          : '#d6dde0'
      );
    }
  }

  // Central entrance carpet
  rect(270, 92, 100, 244, '#344e68');
  rect(276, 98, 88, 232, '#466783');
  rect(280, 102, 3, 224, '#b3a178');
  rect(357, 102, 3, 224, '#b3a178');

  // Hallway door
  rect(284, 20, 72, 64, '#273b4e');
  rect(288, 24, 64, 60, '#506d83');
  rect(294, 30, 52, 48, '#8ca9b9');
  rect(338, 54, 4, 5, '#d6c58e');

  text('OFFICE', 320, 16, 9, '#d3e6ef');

  // Company sign
  rect(60, 28, 194, 44, '#243c52');
  rect(66, 34, 182, 32, '#304e69');

  text('KANET', 157, 49, 18, '#edf5fa');
  text('NETWORK SOLUTIONS', 157, 61, 8, '#a8c6db');

  // Window
  rect(398, 28, 182, 44, '#273f52');
  rect(403, 33, 172, 34, '#91b7ce');

  for (let x = 440; x < 575; x += 42) {
    rect(x, 33, 4, 34, '#536d80');
  }

  rect(403, 49, 172, 3, '#536d80');

  // Visitor waiting area
  rect(396, 102, 184, 200, '#8a9ca9');
  rect(402, 108, 172, 188, '#a6b5bf');

  // Decorative main entrance
  rect(260, 326, 120, 14, '#30495c');
  rect(266, 329, 108, 8, '#8db2c7');
  rect(318, 326, 4, 14, '#30495c');

  const layers = LOBBY_FURNITURE.map(obj => ({
    depth: obj.y + obj.height,

    draw() {
      const { x, y, width: w, height: h } = obj;

      rect(x + 3, y + 4, w, h, '#89959e');

      switch (obj.type) {
        case 'reception':
          rect(x, y, w, h, '#344e64');
          rect(x + 4, y + 4, w - 8, 28, '#c6b99f');
          rect(x + 8, y + 34, w - 16, 14, '#49677d');

          rect(x + 20, y + 7, 34, 20, '#243746');
          rect(x + 24, y + 10, 26, 13, '#7ba9c0');
          rect(x + 34, y + 27, 6, 5, '#394d59');

          rect(x + 78, y + 9, 36, 18, '#e6e5db');
          rect(x + 82, y + 13, 28, 2, '#a2a8a5');
          rect(x + 82, y + 18, 24, 2, '#a2a8a5');

          text('RECEPTION', x + w / 2, y + 45, 10, '#e4edf3');
          break;

        case 'sofa':
          rect(x, y, w, h, '#344858');
          rect(x + 5, y + 4, w - 10, 12, '#627d91');
          rect(x + 12, y + 18, w - 24, h - 23, '#8da6b6');
          rect(x + 4, y + 12, 10, h - 16, '#536f84');
          rect(x + w - 14, y + 12, 10, h - 16, '#536f84');

          for (let i = 1; i < 3; i++) {
            rect(x + Math.floor(w * i / 3), y + 18, 2, h - 23, '#536f84');
          }
          break;

        case 'table':
          rect(x, y, w, h, '#5d6c75');
          rect(x + 4, y + 4, w - 8, h - 8, '#b8c6ce');
          rect(x + 12, y + 8, 24, 14, '#e9e9e1');
          rect(x + 15, y + 11, 18, 2, '#7d99ab');
          rect(x + 15, y + 15, 14, 2, '#7d99ab');
          break;

        case 'info':
          rect(x, y, w, h, '#344d61');
          rect(x + 5, y + 4, w - 10, 30, '#1c3040');
          rect(x + 9, y + 8, w - 18, 22, '#78a9c1');

          text('INFO', x + w / 2, y + 22, 9, '#e9f3f7');

          rect(x + 12, y + 37, w - 24, 7, '#6c8595');
          break;

        case 'plant':
          rect(x + 5, y + 8, 14, 16, '#8d7962');
          rect(x + 10, y - 14, 4, 24, '#376b47');
          rect(x, y - 8, 12, 10, '#579461');
          rect(x + 12, y - 13, 12, 12, '#65a36c');
          rect(x + 6, y - 20, 12, 12, '#82b880');
          break;
      }
    }
  }));

  if (player && typeof drawPlayer === 'function') {
    layers.push({
      depth: player.y + (player.height ?? 48),
      draw: drawPlayer
    });
  }

  layers.sort((a, b) => a.depth - b.depth);

  for (const layer of layers) layer.draw();

  ctx.restore();
}