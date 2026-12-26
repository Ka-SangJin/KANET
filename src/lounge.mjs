export const LOUNGE_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const LOUNGE_DOORS = Object.freeze([
  Object.freeze({
    id: 'lounge-hallway',
    mapId: 'lounge',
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

export const LOUNGE_FURNITURE = Object.freeze([
  { id: 'SOFA-01', type: 'sofa', x: 88, y: 150, width: 128, height: 42 },
  { id: 'SOFA-02', type: 'sofa', x: 88, y: 256, width: 128, height: 42 },
  { id: 'TABLE-01', type: 'table', x: 108, y: 210, width: 88, height: 28 },
  { id: 'VEND-01', type: 'vending', x: 476, y: 98, width: 52, height: 48 },
  { id: 'VEND-02', type: 'vending', x: 540, y: 98, width: 52, height: 48 },
  { id: 'COFFEE-01', type: 'coffee', x: 410, y: 98, width: 54, height: 40 },
  { id: 'TABLE-02', type: 'round', x: 448, y: 224, width: 72, height: 48 },
  { id: 'CHAIR-01', type: 'chair', x: 470, y: 192, width: 28, height: 24 },
  { id: 'CHAIR-02', type: 'chair', x: 470, y: 280, width: 28, height: 24 },
  { id: 'PLANT-01', type: 'plant', x: 44, y: 104, width: 28, height: 24 },
  { id: 'PLANT-02', type: 'plant', x: 564, y: 294, width: 28, height: 24 }
].map(Object.freeze));

export function checkLoungeCollision(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return true;
  }

  if (
    x < 32 ||
    x + 32 > 608 ||
    y < 44 ||
    y + 48 > 340
  ) {
    return true;
  }

  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  return LOUNGE_FURNITURE.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

export function drawLounge(ctx, player, drawPlayer) {
  ctx.save();

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function text(value, x, y, size, color) {
    ctx.font = `bold ${size}px monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(value, x, y);
  }

  rect(0, 0, 640, 360, '#1d252c');
  rect(32, 20, 576, 320, '#c9b89e');
  rect(32, 20, 576, 64, '#b6c3b8');
  rect(32, 78, 576, 6, '#72877b');

  // Wooden floor
  for (let y = 84; y < 340; y += 16) {
    for (let x = 32; x < 608; x += 64) {
      rect(
        x, y, 63, 15,
        ((x - 32) / 64 + (y - 84) / 16) % 2
          ? '#c4ad90'
          : '#d1b99c'
      );
    }
  }

  // Relaxation carpet
  rect(72, 136, 160, 176, '#8c9b86');
  rect(78, 142, 148, 164, '#a1af98');

  // Cafe carpet
  rect(416, 184, 136, 128, '#8d7967');
  rect(422, 190, 124, 116, '#ac9780');

  // Exit
  rect(284, 20, 72, 64, '#596c63');
  rect(288, 24, 64, 60, '#354a40');
  rect(294, 30, 52, 48, '#657d70');
  rect(338, 54, 4, 5, '#dfbf75');

  text('EXIT', 320, 16, 9, '#c5e6cc');

  // Window
  rect(88, 30, 156, 42, '#61756c');
  rect(94, 36, 144, 30, '#9fc8d5');
  rect(164, 36, 4, 30, '#61756c');
  rect(94, 49, 144, 3, '#61756c');

  // Lounge sign
  rect(412, 32, 164, 34, '#405a4e');

  text('STAFF LOUNGE', 494, 46, 12, '#e3eee3');
  text('TAKE A BREAK', 494, 58, 8, '#b6d0bc');

  const objects = [];

  for (const obj of LOUNGE_FURNITURE) {
    objects.push({
      depth: obj.y + obj.height,

      draw() {
        const { x, y, width: w, height: h } = obj;

        rect(x + 3, y + 4, w, h, '#756b5d');

        switch (obj.type) {
          case 'sofa':
            rect(x, y, w, h, '#344f46');
            rect(x + 5, y + 4, w - 10, 12, '#638777');
            rect(x + 10, y + 18, w - 20, h - 23, '#80a28f');
            rect(x + 4, y + 12, 9, h - 16, '#56776a');
            rect(x + w - 13, y + 12, 9, h - 16, '#56776a');

            for (let i = 1; i < 3; i++) {
              rect(x + Math.floor(w * i / 3), y + 18, 2, h - 23, '#54776a');
            }
            break;

          case 'table':
          case 'round':
            rect(x, y, w, h, '#72543d');
            rect(x + 4, y + 4, w - 8, h - 8, '#b88d63');

            rect(x + 12, y + 8, 12, 10, '#f1eee4');
            rect(x + 14, y + 10, 8, 6, '#79513a');
            rect(x + 24, y + 10, 3, 6, '#e2ded4');

            rect(x + w - 26, y + 8, 16, 12, '#dce4db');
            break;

          case 'vending':
            rect(x, y, w, h, '#35444c');
            rect(x + 4, y + 4, w - 8, h - 8, '#627d89');
            rect(x + 6, y + 6, 30, 26, '#20343e');

            for (let row = 0; row < 3; row++) {
              for (let col = 0; col < 4; col++) {
                const colors = ['#d58b70', '#85b4c5', '#b7ca79'];

                rect(
                  x + 8 + col * 7,
                  y + 8 + row * 8,
                  5, 6,
                  colors[(row + col) % 3]
                );
              }
            }

            rect(x + 40, y + 9, 6, 8, '#9ad8b4');
            rect(x + 12, y + 36, 28, 7, '#25343b');
            break;

          case 'coffee':
            rect(x, y, w, h, '#775a43');
            rect(x + 4, y + 3, w - 8, h - 6, '#ad9277');
            rect(x + 8, y + 4, 30, 27, '#38464b');
            rect(x + 12, y + 7, 22, 7, '#7d9297');
            rect(x + 20, y + 15, 6, 5, '#202d32');
            rect(x + 17, y + 22, 12, 8, '#edece3');
            rect(x + 41, y + 12, 7, 14, '#d7d4c7');
            break;

          case 'chair':
            rect(x, y, w, h, '#425d51');
            rect(x + 4, y + 4, w - 8, h - 8, '#799b88');
            break;

          case 'plant':
            rect(x + 6, y + 8, 16, 16, '#98704f');
            rect(x + 12, y - 14, 4, 24, '#376b47');
            rect(x + 2, y - 8, 12, 10, '#579461');
            rect(x + 14, y - 13, 12, 12, '#65a36c');
            rect(x + 8, y - 20, 12, 12, '#82b880');
            break;
        }
      }
    });
  }

  if (player && typeof drawPlayer === 'function') {
    objects.push({
      depth: player.y + (player.height ?? 48),
      draw: drawPlayer
    });
  }

  objects.sort((a, b) => a.depth - b.depth);

  for (const obj of objects) {
    obj.draw();
  }

  ctx.restore();
}