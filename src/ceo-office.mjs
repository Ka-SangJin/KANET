export const CEO_OFFICE_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const CEO_OFFICE_DOORS = Object.freeze([
  Object.freeze({
    id: 'ceo-office-hallway',
    mapId: 'ceo-office',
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

export const CEO_OFFICE_FURNITURE = Object.freeze([
  { id: 'CEO-DESK', type: 'desk', x: 100, y: 148, width: 160, height: 54 },
  { id: 'CEO-CHAIR', type: 'chair', x: 164, y: 104, width: 32, height: 30 },
  { id: 'VISITOR-01', type: 'chair', x: 108, y: 218, width: 32, height: 28 },
  { id: 'VISITOR-02', type: 'chair', x: 204, y: 218, width: 32, height: 28 },
  { id: 'BOOKSHELF', type: 'shelf', x: 48, y: 96, width: 40, height: 92 },
  { id: 'SOFA-01', type: 'sofa', x: 412, y: 120, width: 152, height: 42 },
  { id: 'SOFA-02', type: 'sofa', x: 412, y: 252, width: 152, height: 42 },
  { id: 'TABLE-01', type: 'table', x: 442, y: 193, width: 92, height: 30 },
  { id: 'CABINET', type: 'cabinet', x: 90, y: 284, width: 144, height: 32 },
  { id: 'PLANT-01', type: 'plant', x: 44, y: 302, width: 24, height: 24 },
  { id: 'PLANT-02', type: 'plant', x: 572, y: 94, width: 24, height: 24 },
  { id: 'PLANT-03', type: 'plant', x: 572, y: 302, width: 24, height: 24 }
].map(Object.freeze));

export function checkCEOOfficeCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 32 ||
    x + 32 > 608 ||
    y < 44 ||
    y + 48 > 340
  ) return true;

  return CEO_OFFICE_FURNITURE.some(obj =>
    x + 8 < obj.x + obj.width &&
    x + 24 > obj.x &&
    y + 40 < obj.y + obj.height &&
    y + 48 > obj.y
  );
}

export function drawCEOOffice(ctx, player, drawPlayer) {
  ctx.save();

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function text(value, x, y, size, color) {
    ctx.font = `bold ${size}px "Malgun Gothic", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  try {
    rect(0, 0, 640, 360, '#19232d');
    rect(32, 20, 576, 320, '#8b7056');
    rect(32, 20, 576, 64, '#35434c');
    rect(32, 78, 576, 6, '#baa16c');

    // Wooden floor
    for (let y = 84; y < 340; y += 16) {
      const offset = ((y - 84) / 16) % 2;

      for (let x = 32 - offset * 24; x < 608; x += 48) {
        const left = Math.max(32, x);
        const right = Math.min(608, x + 47);

        if (right > left) {
          rect(
            left,
            y,
            right - left,
            Math.min(15, 340 - y),
            offset ? '#a88a69' : '#b09473'
          );
        }
      }
    }

    // Executive office sign
    rect(58, 28, 202, 44, '#202c35');
    rect(61, 31, 196, 38, '#46505a');
    text('CEO OFFICE', 159, 48, 13, '#e8d5a3');
    text('가상진 대표이사', 159, 62, 10, '#f0e8d5');

    // Hallway door
    rect(284, 20, 72, 64, '#253039');
    rect(288, 24, 64, 60, '#614c3a');
    rect(294, 30, 52, 48, '#967756');
    rect(338, 54, 4, 5, '#e5c57d');
    text('EXIT', 320, 16, 9, '#cce1d5');

    // Panoramic window
    rect(390, 28, 190, 44, '#263741');
    rect(395, 33, 180, 34, '#9cbacb');

    for (let x = 430; x < 575; x += 36) {
      rect(x, 33, 3, 34, '#536876');
    }

    rect(395, 49, 180, 3, '#536876');

    // Executive desk carpet
    rect(88, 138, 190, 124, '#493b43');
    rect(94, 144, 178, 112, '#68515a');
    rect(98, 148, 170, 4, '#cfb07b');
    rect(98, 248, 170, 4, '#cfb07b');

    // Guest seating carpet
    rect(396, 108, 184, 198, '#354d5b');
    rect(402, 114, 172, 186, '#526f7d');

    const layers = CEO_OFFICE_FURNITURE.map(obj => ({
      depth: obj.y + obj.height,

      draw() {
        const { x, y, width: w, height: h } = obj;

        rect(x + 3, y + 4, w, h, '#766655');

        switch (obj.type) {
          case 'desk':
            rect(x, y, w, h, '#4c3629');
            rect(x + 4, y + 4, w - 8, 32, '#a27c51');
            rect(x + 8, y + 38, w - 16, 12, '#694933');

            rect(x + 16, y + 5, 42, 22, '#1d2c37');
            rect(x + 20, y + 8, 34, 15, '#6ca7bb');
            rect(x + 34, y + 27, 6, 6, '#33444e');

            rect(x + 82, y + 8, 28, 18, '#e0ddcf');
            rect(x + 86, y + 12, 20, 2, '#9b9d97');
            rect(x + 86, y + 17, 16, 2, '#9b9d97');

            rect(x + 116, y + 12, 36, 14, '#d6b879');
            text('CEO', x + 134, y + 22, 8, '#362c22');
            break;

          case 'chair':
            rect(x, y, w, h, '#26323c');
            rect(x + 4, y + 4, w - 8, 9, '#65727c');
            rect(x + 5, y + 15, w - 10, h - 19, '#485661');
            break;

          case 'sofa':
            rect(x, y, w, h, '#303c46');
            rect(x + 5, y + 4, w - 10, 12, '#657780');
            rect(x + 12, y + 18, w - 24, h - 23, '#81949b');
            rect(x + 4, y + 12, 10, h - 16, '#4b5c66');
            rect(x + w - 14, y + 12, 10, h - 16, '#4b5c66');

            for (let i = 1; i < 3; i++) {
              rect(x + Math.floor(w * i / 3), y + 18, 2, h - 23, '#4b5c66');
            }
            break;

          case 'table':
            rect(x, y, w, h, '#4c3629');
            rect(x + 4, y + 4, w - 8, h - 8, '#a4825c');
            rect(x + 12, y + 8, 26, 14, '#e5dfcf');
            rect(x + 56, y + 8, 12, 12, '#ddd4bc');
            break;

          case 'shelf':
            rect(x, y, w, h, '#553d2d');

            for (let row = 0; row < 3; row++) {
              const top = y + 4 + row * 28;

              rect(x + 4, top, w - 8, 24, '#876748');

              for (let i = 0; i < 4; i++) {
                rect(
                  x + 6 + i * 7,
                  top + 3,
                  5,
                  18,
                  ['#b9a16d', '#526e82', '#70836c', '#926665'][i]
                );
              }
            }
            break;

          case 'cabinet':
            rect(x, y, w, h, '#614632');
            rect(x + 4, y + 4, w - 8, 9, '#a27c51');

            for (let i = 0; i < 3; i++) {
              rect(x + 5 + i * 46, y + 15, 42, 13, '#876346');
              rect(x + 22 + i * 46, y + 19, 8, 3, '#d3b67c');
            }
            break;

          case 'plant':
            rect(x + 5, y + 8, 14, 16, '#8c7258');
            rect(x + 10, y - 14, 4, 24, '#315840');
            rect(x, y - 8, 12, 10, '#4f8556');
            rect(x + 12, y - 13, 12, 12, '#649867');
            rect(x + 6, y - 20, 12, 12, '#83ae76');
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

    for (const layer of layers) {
      layer.draw();
    }
  } finally {
    ctx.restore();
  }
}