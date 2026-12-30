import { drawCompanyFloor, drawCompanyRoomSprite, drawCompanyServiceZone } from './office-expansion.mjs';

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

  try {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }

    function text(value, x, y, size, color) {
      ctx.font = `bold ${size}px monospace`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }

    function ellipse(x, y, rx, ry, color) {
      const step = 0.5;

      for (let dy = -ry; dy < ry; dy += step) {
        const center = dy + step / 2;
        const ratio = center / ry;
        const half = rx * Math.sqrt(
          Math.max(0, 1 - ratio * ratio)
        );

        rect(
          x - half,
          y + dy,
          half * 2,
          Math.min(step, ry - dy),
          color
        );
      }
    }

    function shadow(x, y, w, h) {
      rect(x - 3, y, w + 6, h, '#00000010');
      rect(x - 1, y + 1, w + 2, h - 2, '#00000018');
      rect(x + 1, y + 2, w - 2, h - 4, '#00000020');
    }

    function cup(x, y) {
      ellipse(x + 5, y + 9, 7, 3, '#00000022');
      rect(x + 8, y + 2, 4, 6, '#e6e1d5');
      rect(x + 9, y + 3, 2, 4, '#9a7b5d');
      rect(x, y, 9, 9, '#dedbd0');
      rect(x + 1, y + 1, 2, 7, '#f8f5eb');
      ellipse(x + 4.5, y + 1, 4.5, 2, '#eee9dd');
      ellipse(x + 4.5, y + 1, 3.5, 1.3, '#795039');
    }

    // Room shell
    rect(0, 0, 640, 360, '#202a2d');
    rect(32, 20, 576, 320, '#cfb89a');
    rect(32, 20, 576, 64, '#b9c6b8');

    for (let x = 32; x < 608; x += 48) {
      rect(x, 27, 47, 50, '#c2cdbf');
      rect(x, 27, 1, 50, '#a3b3a4');
      rect(x + 1, 27, 1, 50, '#d6ded1');
    }

    rect(32, 20, 576, 5, '#53695e');
    rect(32, 25, 576, 2, '#e0e6d8');
    rect(32, 77, 576, 2, '#d5ddcf');
    rect(32, 79, 576, 5, '#71877a');

    // Staggered wooden floor
    const woods = [
      '#c7ac8b',
      '#d2b99a',
      '#ceb395',
      '#c3a787'
    ];

    for (let row = 0; row < 16; row++) {
      const y = 84 + row * 16;

      for (let col = -1; col < 10; col++) {
        const rawX = 32 + col * 64 + (row % 2) * 32;
        const x = Math.max(32, rawX);
        const w = Math.min(608, rawX + 64) - x;

        if (w <= 0) continue;

        const tone = ((row * 7 + col * 3) % 4 + 4) % 4;

        rect(x, y, w, 16, woods[tone]);
        rect(x, y, w, 0.7, '#e3cdb0');
        rect(x, y + 15, w, 1, '#a98d6e');
        rect(x, y, 0.7, 16, '#b49878');

        if (w > 24) {
          rect(x + 6, y + 5, w - 15, 0.5, '#b99c7c');
          rect(x + 12, y + 11, w - 20, 0.5, '#e0c6a5');
        }
      }
    }


    drawCompanyFloor(ctx,32,84,576,256,0,12);

    drawCompanyServiceZone(
      ctx,396,86,204,76,0,4,'#becbc2'
    );

    for (let i = 0; i < 8; i++) {
      rect(
        32, 84 + i * 2, 576, 2,
        `rgba(40,48,40,${0.12 - i * 0.014})`
      );
    }

    // Carpets
    function carpet(x, y, w, h, edge, border, base) {
      shadow(x, y + h - 4, w, 9);
      rect(x, y, w, h, edge);
      rect(x + 3, y + 3, w - 6, h - 6, border);
      rect(x + 7, y + 7, w - 14, h - 14, base);

      for (let yy = y + 9; yy < y + h - 8; yy += 4) {
        rect(x + 9, yy, w - 18, 0.5, '#ffffff10');
      }
    }

    carpet(72, 136, 160, 176, '#657965', '#b2bca2', '#8fa38c');
    carpet(416, 184, 136, 128, '#806b58', '#c5b096', '#ad957b');

    // Exit
    rect(284, 20, 72, 64, '#52695c');
    rect(288, 22, 64, 62, '#344b40');
    rect(291, 25, 58, 55, '#748b7d');
    rect(294, 28, 52, 50, '#8da194');

    rect(298, 40, 44, 20, '#405c50');
    rect(300, 42, 40, 16, '#a8c7c6');
    rect(301, 43, 38, 2, '#d7e8e4');

    rect(336, 64, 7, 2, '#e4d4ac');
    rect(336, 64, 2, 6, '#b4aa8d');

    rect(292, 26, 56, 11, '#304e40');
    text('EXIT', 320, 31.5, 9, '#b7efc9');

    rect(288, 81, 64, 3, '#b0bfb3');

    // Window and exterior scenery
    shadow(88, 68, 156, 7);

    rect(86, 28, 160, 46, '#657d70');
    rect(89, 31, 154, 40, '#e0e6dc');
    rect(94, 36, 144, 30, '#b4d8e1');

    rect(94, 36, 144, 12, '#c5e2e8');

    // Distant buildings
    for (let i = 0; i < 7; i++) {
      const bx = 96 + i * 20;
      const bh = 8 + (i * 7) % 13;

      rect(bx, 66 - bh, 17, bh, '#8daeb7');

      for (let j = 0; j < 3; j++) {
        rect(bx + 3 + j * 4, 68 - bh, 2, 3, '#c5d9dc');
      }
    }

    rect(164, 35, 4, 32, '#e2e8df');
    rect(94, 49, 144, 3, '#dce5dc');
    rect(86, 70, 160, 4, '#8c9e90');

    // Lounge sign
    shadow(412, 63, 164, 7);
    rect(412, 32, 164, 34, '#3b5547');
    rect(414, 34, 160, 30, '#4f6e5c');
    rect(416, 36, 156, 1, '#a6bba6');

    text('STAFF LOUNGE', 494, 45, 12, '#eef3e7');
    text('TAKE A BREAK', 494, 57, 8, '#c2d6c0');

    // Warm wall lamps
    for (const x of [52, 263, 370, 590]) {
      rect(x - 5, 32, 10, 24, '#84988a');
      rect(x - 3, 34, 6, 20, '#eee3c8');
      rect(x - 2, 36, 4, 16, '#fff5dc');
    }

    const objects = [];

    for (const obj of LOUNGE_FURNITURE) {
      objects.push({
        depth: obj.y + obj.height,

        draw() {
          const { x, y, width: w, height: h } = obj;

          shadow(x, y + h - 3, w, 10);

          switch (obj.type) {
            case 'sofa': {
              const upper = obj.id === 'SOFA-01';
              const backY = upper ? y : y + h - 13;
              const seatY = upper ? y + 14 : y + 3;

              rect(x + 7, y + h - 2, 7, 5, '#36443d');
              rect(x + w - 14, y + h - 2, 7, 5, '#36443d');

              rect(x, y, w, h, '#3c584c');
              rect(x + 2, y + 2, w - 4, h - 4, '#648674');

              rect(x + 5, backY, w - 10, 13, '#527361');
              rect(x + 7, backY + 2, w - 14, 9, '#789a86');
              rect(x + 7, backY + 2, w - 14, 1, '#a4bca8');

              for (let i = 0; i < 3; i++) {
                const sx = x + 13 + i * 34;

                rect(sx, seatY, 32, 23, '#4c6c5b');
                rect(sx + 1, seatY + 1, 30, 21, '#87a794');
                rect(sx + 2, seatY + 2, 28, 1, '#b0c6b4');
                rect(sx + 2, seatY + 20, 28, 1, '#648875');
              }

              // Armrests
              for (const ax of [x + 2, x + w - 13]) {
                rect(ax, y + 8, 11, h - 12, '#4b6a59');
                rect(ax + 2, y + 9, 7, h - 15, '#759785');
                rect(ax + 2, y + 9, 7, 1, '#a2bda8');
              }

              // Throw pillows
              for (const [px, color] of [
                [x + 17, '#c4b69a'],
                [x + w - 32, '#b6c6ae']
              ]) {
                const py = upper ? y + 10 : y + 17;

                rect(px, py, 14, 13, '#526d5d');
                rect(px + 1, py + 1, 12, 11, color);
                rect(px + 2, py + 2, 10, 1, '#e3dfcb');
              }

              break;
            }

            case 'table':
              rect(x + 7, y + h - 5, 5, 8, '#4d4136');
              rect(x + w - 12, y + h - 5, 5, 8, '#4d4136');

              rect(x, y, w, h, '#77543d');
              rect(x + 2, y + 2, w - 4, h - 6, '#b78d63');
              rect(x + 3, y + 3, w - 6, 1, '#e0b78c');

              for (let i = 0; i < 4; i++) {
                rect(x + 5, y + 6 + i * 4, w - 10, 0.5, '#a77e56');
              }

              cup(x + 13, y + 7);

              // Magazine
              rect(x + w - 29, y + 6, 20, 15, '#76634f');
              rect(x + w - 30, y + 5, 20, 15, '#d9e3dc');
              rect(x + w - 27, y + 7, 14, 5, '#6b9a91');
              rect(x + w - 27, y + 14, 12, 1, '#8c9d95');
              rect(x + w - 27, y + 17, 9, 1, '#8c9d95');
              break;

            case 'round':
              ellipse(x + w / 2, y + h - 5, 12, 5, '#465047');
              rect(x + w / 2 - 4, y + 22, 8, 20, '#53635a');

              ellipse(x + w / 2, y + 21, w / 2, 21, '#77543d');
              ellipse(x + w / 2, y + 19, w / 2 - 2, 18, '#b99067');
              ellipse(x + w / 2, y + 18, w / 2 - 5, 15, '#c9a37a');

              cup(x + 15, y + 11);
              cup(x + 44, y + 18);
              break;

            case 'vending': {
              const drinks = obj.id === 'VEND-01';

              rect(x, y, w, h, '#35474e');
              rect(x + 1, y + 1, w - 2, h - 2, '#788d95');
              rect(x + 2, y + 2, w - 4, 1, '#b6c7cc');

              rect(x + 4, y + 3, w - 8, 7, '#304b55');
              text(drinks ? 'DRINKS' : 'SNACKS',
                x + w / 2, y + 6.5, 6, '#d5ebe5');

              rect(x + 4, y + 11, 34, 25, '#233e49');
              rect(x + 5, y + 12, 32, 23, '#44636e');

              const colors = [
                '#d58b70', '#85b4c5', '#b7ca79',
                '#e0c07d', '#a798c1'
              ];

              for (let row = 0; row < 3; row++) {
                for (let col = 0; col < 4; col++) {
                  const px = x + 7 + col * 7.5;
                  const py = y + 13 + row * 7;
                  const color = colors[(row * 3 + col) % colors.length];

                  if (drinks) {
                    rect(px + 1, py, 3, 1, '#d7e0df');
                    rect(px, py + 1, 5, 5, color);
                    rect(px + 1, py + 2, 1, 3, '#ffffff60');
                  } else {
                    rect(px, py, 6, 6, color);
                    rect(px + 1, py + 1, 4, 1, '#eee4d0');
                    rect(px + 1, py + 3, 4, 2, '#00000020');
                  }
                }

                rect(x + 5, y + 19 + row * 7, 32, 1, '#a3b9bd');
              }

              rect(x + 6, y + 12, 1, 23, '#ffffff35');

              // Payment terminal
              rect(x + 40, y + 12, 8, 17, '#344b53');
              rect(x + 41, y + 13, 6, 5, '#94d6b4');

              for (let i = 0; i < 3; i++) {
                rect(x + 41, y + 20 + i * 2, 2, 1, '#b6c8cc');
                rect(x + 45, y + 20 + i * 2, 2, 1, '#b6c8cc');
              }

              rect(x + 10, y + 38, 32, 7, '#23353d');
              rect(x + 12, y + 39, 28, 2, '#15272f');
              rect(x + 12, y + 44, 28, 1, '#9eafb3');
              break;
            }

            case 'coffee':
              // Wooden coffee counter
              rect(x, y + 8, w, h - 8, '#785c44');
              rect(x + 2, y + 9, w - 4, h - 12, '#ac8c6d');
              rect(x + 3, y + 10, w - 6, 1, '#d3b89a');

              // Espresso machine
              if(!drawCompanyRoomSprite(
                ctx,'appliance',x+5,y,35,32
              )){
              rect(x + 5, y, 35, 32, '#35464b');
              rect(x + 7, y + 2, 31, 28, '#a3b3b5');
              rect(x + 8, y + 3, 29, 1, '#e0e8e5');

              rect(x + 10, y + 5, 25, 8, '#263e45');
              rect(x + 12, y + 7, 13, 3, '#7ed5ac');
              rect(x + 29, y + 7, 3, 3, '#e4bb72');

              rect(x + 10, y + 15, 25, 13, '#26363c');
              rect(x + 18, y + 14, 10, 3, '#c1cccb');
              rect(x + 22, y + 17, 2, 4, '#a9b6b6');

              cup(x + 18, y + 21);

              rect(x + 9, y + 29, 27, 3, '#71888c');

              for (let i = 0; i < 7; i++) {
                rect(x + 11 + i * 3, y + 30, 1, 1, '#354b52');
              }


              }

              // Stacked paper cups
              for (let i = 0; i < 4; i++) {
                rect(x + 43, y + 12 + i * 3, 7, 5, '#dedbd0');
                rect(x + 43, y + 12 + i * 3, 7, 1, '#faf6e9');
              }

              rect(x + 3, y + h - 5, w - 6, 2, '#82644b');
              break;

            case 'chair': {
              const backY = y < 224 ? y + 1 : y + h - 7;

              rect(x + 4, y + h - 3, 4, 6, '#3e5045');
              rect(x + w - 8, y + h - 3, 4, 6, '#3e5045');

              rect(x, y, w, h, '#456456');
              rect(x + 3, y + 3, w - 6, h - 6, '#8caa96');
              rect(x + 4, y + 4, w - 8, 1, '#b6cbb9');

              rect(x + 2, backY, w - 4, 6, '#587b68');
              rect(x + 4, backY + 1, w - 8, 1, '#a1bca8');
              break;
            }

            case 'plant':
              if(drawCompanyRoomSprite(
                ctx,'plant',x-2,y-22,32,46
              ))break;

              rect(x + 5, y + 8, 18, 16, '#88775e');
              rect(x + 7, y + 10, 14, 13, '#b9aa8e');
              rect(x + 8, y + 11, 2, 11, '#dfd0b2');

              rect(x + 3, y + 7, 22, 5, '#c8b99e');
              rect(x + 6, y + 8, 16, 2, '#5e5140');

              rect(x + 13, y - 18, 2, 27, '#416b45');

              for (const [dx, dy, lw, lh, color] of [
                [2, -7, 12, 8, '#3d7952'],
                [14, -10, 12, 9, '#4b9060'],
                [6, -17, 12, 10, '#568f5d'],
                [13, -22, 8, 12, '#6ca875'],
                [1, -13, 9, 6, '#619d68'],
                [18, -3, 9, 6, '#397b50']
              ]) {
                rect(x + dx, y + dy, lw, lh, color);
                rect(x + dx + 1, y + dy, lw - 2, 1, '#82b48a');
              }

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

    rect(32, 335, 576, 5, '#68796d');
    rect(32, 335, 576, 1, '#b2c0b1');

  } finally {
    ctx.restore();
  }
}