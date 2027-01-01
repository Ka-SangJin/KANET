import {HQ_LOBBY_DOOR,drawHQLobbyLift} from './hq-campus.mjs';
import {
  drawCompanyFloor,
  drawCompanyFurniture
} from './office-expansion.mjs';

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
  }),
  Object.freeze({
    id: 'lobby-outside',
    mapId: 'lobby',
    destination: 'outside',
    x: 260,
    y: 326,
    width: 120,
    height: 14,
    interactionX: 320,
    interactionY: 330,
    range: 42
  }),
  HQ_LOBBY_DOOR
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

// Reception uses the existing counter bounds and the actor's 32x48 size.
const RECEPTION_COUNTER = LOBBY_FURNITURE.find(obj => obj.id === 'RECEPTION-01');

export const LOBBY_RECEPTION_POSITION = Object.freeze({
  x: Math.round(RECEPTION_COUNTER.x + (RECEPTION_COUNTER.width - 32) / 2),
  y: RECEPTION_COUNTER.y - 50,
  direction: 'down'
});

// Distance from the visitor-side service point, not through the desk.
// Only the receptionist at their assigned station gets this extra reach.
export function getLobbyReceptionInteractionDistance(npc, player) {
  if (
    npc?.id !== 'receptionist' || npc.mapId !== 'lobby' ||
    npc.activity === 'travel' ||
    !Number.isFinite(npc.x) || !Number.isFinite(npc.y) ||
    !Number.isFinite(player?.x) || !Number.isFinite(player?.y) ||
    Math.hypot(npc.x - LOBBY_RECEPTION_POSITION.x,
      npc.y - LOBBY_RECEPTION_POSITION.y) > 8 ||
    checkLobbyCollision(player.x, player.y)
  ) return Infinity;

  const centerX = player.x + 16;
  const feetTop = player.y + 40;
  const front = RECEPTION_COUNTER.y + RECEPTION_COUNTER.height;
  if (
    centerX < RECEPTION_COUNTER.x ||
    centerX > RECEPTION_COUNTER.x + RECEPTION_COUNTER.width ||
    feetTop < front
  ) return Infinity;

  return Math.hypot(centerX - (npc.x + 16), feetTop - front);
}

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

  try {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }

    function text(value, x, y, size, color) {
      ctx.font = `bold ${size}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }

    function shadow(x, y, w, h) {
      rect(x - 3, y, w + 6, h, '#00000010');
      rect(x - 1, y + 1, w + 2, h - 2, '#00000018');
      rect(x + 1, y + 2, w - 2, h - 4, '#00000020');
    }

    // Room shell
    rect(0, 0, 640, 360, '#18232e');
    rect(32, 20, 576, 320, '#c6ced2');
    rect(32, 20, 576, 64, '#526b80');

    // Premium wall panels
    for (let x = 32; x < 608; x += 48) {
      rect(x, 27, 47, 50, '#60798c');
      rect(x, 27, 1, 50, '#344e62');
      rect(x + 1, 27, 1, 50, '#8ca2b1');
    }

    rect(32, 20, 576, 5, '#263e51');
    rect(32, 25, 576, 2, '#9aafbb');
    rect(32, 77, 576, 2, '#b6c4cb');
    rect(32, 79, 576, 5, '#344e62');

    // Marble floor
    const marble = [
      '#d6dfe2',
      '#cbd5da',
      '#d1dade',
      '#dce3e5'
    ];

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 18; col++) {
        const x = 32 + col * 32;
        const y = 84 + row * 32;

        rect(x, y, 32, 32, '#aebdc5');

        rect(
          x + 1, y + 1, 30, 30,
          marble[(row * 7 + col * 3) % 4]
        );

        rect(x + 1, y + 1, 30, 0.7, '#ffffff90');
        rect(x + 1, y + 2, 0.7, 29, '#ffffff60');
        rect(x + 2, y + 30, 29, 1, '#aabac2');

        // Subtle marble veins
        for (let i = 0; i < 5; i++) {
          const dx = 3 + i * 5;
          const dy = 4 + (row * 3 + col * 7 + i * 3) % 22;

          rect(x + dx, y + dy, 5, 0.5, '#a0b2bd50');
          rect(x + dx, y + dy + 0.5, 4, 0.5, '#ffffff60');
        }
      }
    }

    drawCompanyFloor(ctx,32,84,576,256,4,4);

    // Reception and waiting zones.
    rect(44,108,216,76,'#a5b6bc');
    rect(47,111,210,70,'#c5d0d3');

    rect(44,190,216,2,'#8a9da7');

    // Wall contact shadows
    for (let i = 0; i < 8; i++) {
      rect(
        32, 84 + i * 2, 576, 2,
        `rgba(25,40,55,${0.12 - i * 0.014})`
      );
    }

    // Central entrance carpet
    shadow(270, 328, 100, 8);

    rect(270, 92, 100, 244, '#233e55');
    rect(273, 95, 94, 238, '#b2a078');
    rect(276, 98, 88, 232, '#3c5c77');

    rect(280, 102, 80, 224, '#496c89');

    for (let y = 104; y < 326; y += 4) {
      rect(281, y, 78, 0.5, '#ffffff0c');
    }

    rect(280, 102, 1, 224, '#b5a67f');
    rect(359, 102, 1, 224, '#b5a67f');

    // Hallway door
    rect(284, 20, 72, 64, '#253b4d');
    rect(288, 22, 64, 62, '#496779');
    rect(291, 25, 58, 55, '#7896a7');
    rect(294, 28, 52, 50, '#a3bbc7');

    rect(298, 40, 44, 20, '#415d70');
    rect(300, 42, 40, 16, '#bad4de');
    rect(301, 43, 38, 2, '#e5f1f4');

    rect(336, 64, 7, 2, '#e0d4b1');
    rect(336, 64, 2, 6, '#b8aa8a');

    rect(292, 26, 56, 11, '#304e63');
    text('OFFICE', 320, 31.5, 8, '#e0eef4');

    // Company branding
    shadow(60, 69, 194, 7);

    rect(58, 26, 198, 48, '#263c4e');
    rect(60, 28, 194, 44, '#9cabb5');
    rect(62, 30, 190, 40, '#233f57');
    rect(64, 32, 186, 36, '#304e69');

    // Network symbol
    for (const [dx, dy] of [
      [0, 0], [12, -7], [12, 7]
    ]) {
      rect(78 + dx, 47 + dy, 6, 6, '#87c9dd');
      rect(79 + dx, 48 + dy, 4, 4, '#d0edf2');
    }

    rect(84, 49, 8, 1.5, '#a3d6e4');
    rect(90, 43, 1.5, 14, '#a3d6e4');

    text('KANET', 170, 44, 20, '#f0f6fa');
    text('NETWORK SOLUTIONS', 170, 60, 8, '#afcddd');

    // Large glass window
    shadow(398, 69, 182, 7);

    rect(396, 26, 186, 48, '#263e51');
    rect(398, 28, 182, 44, '#91a9b7');
    rect(403, 33, 172, 34, '#b5d6e5');

    rect(403, 33, 172, 12, '#cce6ee');

    // Decorative city skyline
    for (let i = 0; i < 8; i++) {
      const bx = 405 + i * 21;
      const bh = 10 + (i * 7) % 19;

      rect(bx, 67 - bh, 18, bh, '#8faeba');

      for (let yy = 70 - bh; yy < 64; yy += 6) {
        for (let j = 0; j < 3; j++) {
          rect(bx + 3 + j * 5, yy, 2, 3, '#c6dce2');
        }
      }
    }

    for (let x = 440; x < 575; x += 42) {
      rect(x, 33, 4, 34, '#607e91');
      rect(x + 1, 33, 1, 34, '#c5d7df');
    }

    rect(403, 49, 172, 3, '#718c9d');
    rect(404, 34, 170, 1, '#ffffff80');

    // Wall lights
    for (const x of [43, 269, 370, 593]) {
      rect(x - 4, 32, 8, 24, '#314b60');
      rect(x - 3, 34, 6, 20, '#a5bbc6');
      rect(x - 2, 36, 4, 16, '#f2f4df');
    }

    drawHQLobbyLift(ctx);

    // Visitor waiting area
    shadow(396, 295, 184, 9);

    rect(396, 102, 184, 200, '#647e90');
    rect(399, 105, 178, 194, '#c1cdd3');
    rect(403, 109, 170, 186, '#91a7b6');

    for (let y = 112; y < 294; y += 4) {
      rect(405, y, 166, 0.5, '#ffffff10');
    }

    // Main entrance threshold
    rect(260, 326, 120, 14, '#2c465b');
    rect(263, 328, 114, 10, '#7e9ba9');
    rect(266, 329, 108, 8, '#b0d1df');

    rect(268, 330, 104, 1, '#e0edf0');
    rect(318, 326, 4, 14, '#344f63');

    text('ENTRANCE', 320, 317, 7, '#d3e5ed');

    const layers = LOBBY_FURNITURE.map(obj => ({
      depth: obj.y + obj.height,

      draw() {
        const { x, y, width: w, height: h } = obj;

        shadow(x, y + h - 3, w, 10);

        switch (obj.type) {
          case 'reception':
            // Premium reception counter
            rect(x, y, w, h, '#263e52');
            rect(x + 2, y + 2, w - 4, 31, '#a49783');
            rect(x + 4, y + 4, w - 8, 27, '#d0c2aa');

            rect(x + 5, y + 5, w - 10, 1, '#eee3d0');

            for (let i = 0; i < 5; i++) {
              rect(
                x + 7, y + 8 + i * 5,
                w - 14, 0.5, '#b5a58d'
              );
            }

            rect(x + 4, y + 33, w - 8, 15, '#49687e');
            rect(x + 5, y + 34, w - 10, 1, '#a8c1cf');
            rect(x + 5, y + 47, w - 10, 2, '#b7a37b');

            // Reception computer
            rect(x + 20, y + 5, 36, 23, '#233744');
            rect(x + 22, y + 7, 32, 19, '#526e7d');
            rect(x + 24, y + 9, 28, 15, '#153847');

            for (let i = 0; i < 4; i++) {
              rect(
                x + 27, y + 11 + i * 3,
                13 + i % 3 * 3, 0.8, '#7fc6c3'
              );
            }

            rect(x + 36, y + 28, 5, 4, '#405763');
            rect(x + 29, y + 31, 19, 2, '#405763');

            // Keyboard
            rect(x + 58, y + 20, 25, 9, '#354b59');

            for (let i = 0; i < 7; i++) {
              rect(x + 60 + i * 3, y + 22, 2, 2, '#a1b4be');
              rect(x + 60 + i * 3, y + 25, 2, 2, '#a1b4be');
            }

            // Visitor documents
            rect(x + 94, y + 9, 31, 20, '#a6957f');
            rect(x + 93, y + 8, 31, 20, '#f0eee4');

            for (let i = 0; i < 4; i++) {
              rect(x + 97, y + 12 + i * 3, 22, 1, '#9baab0');
            }

            // Access card reader
            rect(x + 145, y + 9, 23, 20, '#405663');
            rect(x + 147, y + 11, 19, 16, '#718b98');
            rect(x + 150, y + 13, 13, 6, '#234c50');
            rect(x + 152, y + 15, 9, 2, '#86e1ad');
            rect(x + 151, y + 22, 11, 2, '#293f4b');

            text(
              'RECEPTION',
              x + w / 2, y + 41, 10, '#e5eff4'
            );
            break;

          case 'sofa': {
            const upper = obj.id === 'SOFA-01';
            const backY = upper ? y : y + h - 13;
            const seatY = upper ? y + 14 : y + 3;

            rect(x + 8, y + h - 2, 7, 5, '#344650');
            rect(x + w - 15, y + h - 2, 7, 5, '#344650');

            rect(x, y, w, h, '#304858');
            rect(x + 2, y + 2, w - 4, h - 4, '#536f83');

            rect(x + 5, backY, w - 10, 13, '#486579');
            rect(x + 7, backY + 2, w - 14, 9, '#7894a6');

            rect(
              x + 7, backY + 2,
              w - 14, 1, '#a7bbc7'
            );

            for (let i = 0; i < 3; i++) {
              const sx = x + 14 + i * 39;

              rect(sx, seatY, 37, 23, '#3e596d');
              rect(sx + 1, seatY + 1, 35, 21, '#8aa5b7');
              rect(sx + 2, seatY + 2, 33, 1, '#bdced7');
              rect(sx + 2, seatY + 20, 33, 1, '#607f94');
            }

            for (const ax of [x + 2, x + w - 13]) {
              rect(ax, y + 8, 11, h - 12, '#415e72');
              rect(ax + 2, y + 9, 7, h - 15, '#7895a8');
              rect(ax + 2, y + 9, 7, 1, '#b1c5d0');
            }

            // Decorative cushions
            for (const px of [x + 19, x + w - 34]) {
              const py = upper ? y + 10 : y + 17;

              rect(px, py, 15, 13, '#526b7b');
              rect(px + 1, py + 1, 13, 11, '#c1b69e');
              rect(px + 2, py + 2, 11, 1, '#e5dcc7');
            }

            break;
          }

          case 'table':
            // Glass coffee table
            rect(x + 8, y + h - 4, 5, 7, '#465d6b');
            rect(x + w - 13, y + h - 4, 5, 7, '#465d6b');

            rect(x, y, w, h, '#536c7c');
            rect(x + 2, y + 2, w - 4, h - 4, '#a8c3cf');
            rect(x + 4, y + 4, w - 8, h - 8, '#c3d7df');

            rect(x + 4, y + 4, w - 8, 1, '#f2f7f8');
            rect(x + 6, y + 6, 1, h - 12, '#ffffff90');

            // Company brochure
            rect(x + 12, y + 8, 24, 14, '#e9e9e1');
            rect(x + 14, y + 10, 20, 5, '#547e98');
            rect(x + 15, y + 17, 18, 1, '#7d99ab');
            rect(x + 15, y + 19, 14, 1, '#7d99ab');

            // Magazine
            rect(x + 53, y + 7, 25, 16, '#8b9ea8');
            rect(x + 54, y + 8, 23, 14, '#e2e6e4');
            rect(x + 56, y + 10, 19, 6, '#8eb1bf');
            rect(x + 56, y + 18, 16, 1, '#8399a3');
            break;

          case 'info':
            // Digital visitor information kiosk
            rect(x, y, w, h, '#304a5e');
            rect(x + 1, y + 1, w - 2, h - 2, '#7794a5');
            rect(x + 2, y + 2, w - 4, 1, '#b8cdd6');

            rect(x + 5, y + 4, w - 10, 31, '#182f40');
            rect(x + 7, y + 6, w - 14, 27, '#21475d');

            text('INFO', x + w / 2, y + 12, 9, '#d9edf3');

            for (let i = 0; i < 3; i++) {
              rect(x + 10, y + 19 + i * 4, 4, 2, '#8ad6d2');
              rect(x + 16, y + 19 + i * 4, 19, 1, '#a8c8d5');
            }

            rect(x + 10, y + 37, w - 20, 7, '#415e70');
            rect(x + 14, y + 39, w - 28, 2, '#9ab4c3');

            rect(x + w - 6, y + 36, 2, 2, '#7be3ad');
            break;

          case 'plant':
            if(drawCompanyFurniture(ctx,'plant',x,y,w,h)){
              break;
            }
            rect(x + 4, y + 8, 16, 16, '#78858a');
            rect(x + 6, y + 10, 12, 13, '#b6c3c7');
            rect(x + 7, y + 11, 2, 11, '#e0e6e7');

            rect(x + 2, y + 7, 20, 5, '#c1cdd0');
            rect(x + 5, y + 8, 14, 2, '#635a4c');

            rect(x + 11, y - 18, 2, 27, '#426e48');

            for (const [dx, dy, lw, lh, color] of [
              [1, -7, 11, 8, '#3d7952'],
              [12, -10, 11, 9, '#4b9060'],
              [5, -17, 11, 10, '#568f5d'],
              [12, -22, 8, 12, '#6ca875'],
              [0, -13, 9, 6, '#619d68'],
              [16, -3, 8, 6, '#397b50']
            ]) {
              rect(x + dx, y + dy, lw, lh, color);
              rect(
                x + dx + 1, y + dy,
                lw - 2, 1, '#82b48a'
              );
            }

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

    // Floor boundary, leaving entrance visible
    rect(32, 335, 228, 5, '#526b7b');
    rect(380, 335, 228, 5, '#526b7b');

    rect(32, 335, 228, 1, '#a9bbc6');
    rect(380, 335, 228, 1, '#a9bbc6');

  } finally {
    ctx.restore();
  }
}