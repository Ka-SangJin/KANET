import { drawCompanyFloor, drawCompanyRoomSprite } from './office-expansion.mjs';

export const MEETING_ROOM_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const MEETING_ROOM_DOORS = Object.freeze([
  Object.freeze({
    id: 'meeting-room-hallway',
    mapId: 'meeting-room',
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

export const MEETING_TABLE = Object.freeze({
  x: 190,
  y: 178,
  width: 260,
  height: 72
});

export const MEETING_CHAIRS = Object.freeze(
  [210, 270, 330, 390].flatMap(x => [
    Object.freeze({ x, y: 155, width: 34, height: 22 }),
    Object.freeze({ x, y: 253, width: 34, height: 22 })
  ])
);

const plants = [
  { x: 48, y: 100, width: 28, height: 24 },
  { x: 564, y: 100, width: 28, height: 24 },
  { x: 48, y: 294, width: 28, height: 24 },
  { x: 564, y: 294, width: 28, height: 24 }
];

export const MEETING_OBSTACLES = Object.freeze([
  MEETING_TABLE,
  ...MEETING_CHAIRS,
  ...plants.map(Object.freeze)
]);

export function checkMeetingRoomCollision(x, y) {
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

  return MEETING_OBSTACLES.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

export function drawMeetingRoom(ctx, player, drawPlayer) {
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

    function shadow(x, y, w, h) {
      rect(x - 3, y, w + 6, h, '#00000012');
      rect(x - 1, y + 1, w + 2, h - 2, '#00000018');
      rect(x + 1, y + 2, w - 2, h - 4, '#00000020');
    }

    // Room shell
    rect(0, 0, 640, 360, '#17232c');
    rect(32, 20, 576, 320, '#d2c8b8');
    rect(32, 20, 576, 64, '#c5cbd0');

    // Wall panels
    for (let x = 32; x < 608; x += 48) {
      rect(x, 27, 47, 50, '#c1c9cd');
      rect(x, 27, 1, 50, '#a9b5bc');
      rect(x + 1, 27, 1, 50, '#d7dfe2');
    }

    rect(32, 20, 576, 5, '#52616c');
    rect(32, 25, 576, 2, '#e2e6e7');
    rect(32, 76, 576, 2, '#e0e2df');
    rect(32, 78, 576, 6, '#71818b');

    // Wooden floor
    const wood = [
      '#cbb79b',
      '#d2bfa4',
      '#ceba9e',
      '#c7b296'
    ];

    for (let row = 0; row < 16; row++) {
      const y = 84 + row * 16;

      for (let col = -1; col < 10; col++) {
        const rawX = 32 + col * 64 + (row % 2) * 32;
        const x = Math.max(32, rawX);
        const end = Math.min(608, rawX + 64);
        const w = end - x;

        if (w <= 0) continue;

        const color = wood[
          ((row * 7 + col * 3) % 4 + 4) % 4
        ];

        rect(x, y, w, 16, color);
        rect(x, y, w, 0.7, '#e1d0b8');
        rect(x, y + 15, w, 1, '#ad9a80');
        rect(x, y, 0.7, 16, '#b6a185');

        if (w > 24) {
          rect(x + 7, y + 5, w - 18, 0.5, '#bba78b');
          rect(x + 12, y + 11, w - 20, 0.5, '#dfcbb0');
        }
      }
    }


    drawCompanyFloor(ctx,32,84,576,256,0,12);

    // Wall shadow
    for (let i = 0; i < 8; i++) {
      rect(
        32, 84 + i * 2, 576, 2,
        `rgba(38,48,55,${0.12 - i * 0.014})`
      );
    }

    // Conference carpet
    shadow(158, 290, 324, 10);
    rect(158, 140, 324, 156, '#354d5c');
    rect(161, 143, 318, 150, '#728792');
    rect(165, 147, 310, 142, '#526b7b');
    rect(169, 151, 302, 134, '#5c7584');

    for (let y = 154; y < 284; y += 4) {
      rect(171, y, 298, 0.5, '#ffffff09');
    }

    rect(171, 153, 298, 1, '#8da1ac');
    rect(171, 283, 298, 1, '#405b6b');


    // Woven carpet border and corner detailing.
    for(const x of [174,454]){
      for(const y of [156,270]){
        rect(x,y,12,12,'#8fa5ae');
        rect(x+2,y+2,8,8,'#526b7b');
        rect(x+4,y+4,4,4,'#b4c1c5');
      }
    }

    // Exit door
    rect(284, 20, 72, 64, '#43545f');
    rect(288, 22, 64, 62, '#283d4a');
    rect(291, 25, 58, 55, '#667e8c');
    rect(293, 27, 54, 51, '#7d939e');

    rect(298, 39, 44, 21, '#344f5d');
    rect(300, 41, 40, 17, '#9bbbc7');
    rect(301, 42, 38, 2, '#d4e7ed');

    rect(336, 64, 7, 2, '#e0e5e4');
    rect(336, 64, 2, 6, '#b6c3c8');

    rect(292, 26, 56, 11, '#233e4b');
    text('EXIT', 320, 31.5, 9, '#a1edc5');

    rect(288, 81, 64, 3, '#aab9bf');

    // Presentation display
    shadow(92, 69, 156, 7);

    rect(90, 28, 160, 46, '#29343e');
    rect(92, 30, 156, 42, '#101d27');
    rect(94, 32, 152, 37, '#36505f');
    rect(96, 34, 148, 33, '#102d3e');

    text('NETWORK OPERATIONS', 170, 40, 8, '#9cdef1');

    // Decorative network topology
    rect(112, 51, 116, 1, '#6a9eb1');

    for (const x of [112, 170, 228]) {
      rect(x - 9, 47, 18, 10, '#284e60');
      rect(x - 8, 48, 16, 8, '#6598b0');

      for (let p = 0; p < 4; p++) {
        rect(x - 6 + p * 3, 51, 2, 2, '#183c4b');
      }

      rect(x + 5, 48, 2, 1, '#81efb0');
    }

    text('TEAM BRIEFING', 170, 63, 6, '#b9d6e2');

    rect(241, 70, 2, 1, '#6de5a8');

    // Whiteboard
    shadow(392, 69, 154, 6);

    rect(392, 30, 154, 42, '#788b95');
    rect(394, 32, 150, 38, '#c6d0d2');
    rect(396, 34, 146, 34, '#f1f3ed');

    for (const x of [407, 455, 503]) {
      rect(x, 42, 26, 10, '#6d96ad');
      rect(x + 1, 43, 24, 8, '#d5e4eb');
      rect(x + 4, 46, 18, 2, '#7393a6');
    }

    rect(433, 46, 22, 1, '#55798b');
    rect(481, 46, 22, 1, '#55798b');

    rect(419, 58, 96, 1, '#a4b6bd');
    rect(430, 61, 66, 1, '#a4b6bd');

    rect(400, 70, 138, 3, '#8a9da6');
    rect(509, 68, 12, 2, '#344c5b');
    rect(523, 68, 12, 2, '#a96864');

    // Wall clock
    rect(564, 30, 24, 24, '#465964');
    rect(566, 32, 20, 20, '#a9b6bc');
    rect(568, 34, 16, 16, '#f4f1e8');

    rect(575, 35, 1, 2, '#52616a');
    rect(575, 47, 1, 2, '#52616a');
    rect(569, 41, 2, 1, '#52616a');
    rect(581, 41, 2, 1, '#52616a');

    rect(575, 37, 1.5, 6, '#34444e');
    rect(575, 42, 6, 1.5, '#34444e');

    // Indirect wall lighting
    for (const x of [48, 263, 369, 588]) {
      rect(x - 5, 31, 10, 25, '#82949e');
      rect(x - 3, 33, 6, 21, '#e5dfc9');
      rect(x - 2, 35, 4, 17, '#fff4d6');
    }

    const objects = [];

    // Conference table
    objects.push({
      depth: MEETING_TABLE.y + MEETING_TABLE.height,

      draw() {
        const { x, y, width: w, height: h } = MEETING_TABLE;

        shadow(x, y + h - 4, w, 12);

        // Metal base
        rect(x + 14, y + h - 15, 10, 18, '#35444d');
        rect(x + w - 24, y + h - 15, 10, 18, '#35444d');

        // Walnut tabletop
        rect(x, y, w, h, '#4d362a');
        rect(x + 2, y + 2, w - 4, h - 9, '#8d674a');
        rect(x + 4, y + 4, w - 8, h - 13, '#b58a63');

        rect(x + 4, y + 4, w - 8, 1.5, '#dfb78c');
        rect(x + 4, y + h - 10, w - 8, 2, '#79563e');

        for (let i = 0; i < 13; i++) {
          const gy = y + 7 + i * 4;

          rect(
            x + 8 + (i * 17) % 23,
            gy,
            w - 45,
            0.6,
            i % 2 ? '#c99f78' : '#a77b56'
          );
        }


        // Beveled tabletop edge and wood inlay.
        rect(x+6,y+6,w-12,2,'#e0bb90');
        rect(x+6,y+h-13,w-12,2,'#70513c');

        for(const px of [x+8,x+w-14]){
          rect(px,y+8,6,h-24,'#96704e');
          rect(px+1,y+8,1,h-24,'#d0aa80');
        }

        // Central cable management
        rect(x + 42, y + 46, w - 84, 9, '#6f503b');
        rect(x + 44, y + 47, w - 88, 7, '#39474d');

        for (const px of [250, 320, 390]) {
          rect(px - 4, y + 49, 8, 3, '#182b34');
        }

        // Documents
        for (const px of [220, 340, 400]) {
          rect(px + 1, y + 19, 25, 17, '#795a43');
          rect(px, y + 18, 24, 16, '#e8e9df');
          rect(px + 2, y + 20, 20, 12, '#f6f5ec');

          for (let i = 0; i < 3; i++) {
            rect(px + 4, y + 22 + i * 3, 16 - i * 2, 0.8, '#8b9da6');
          }

          rect(px + 20, y + 21, 1.5, 10, '#375f7a');
        }

        // Laptop
        rect(279, y + 14, 40, 25, '#26333d');
        rect(281, y + 16, 36, 21, '#526873');
        rect(283, y + 18, 32, 17, '#143544');

        for (let i = 0; i < 5; i++) {
          rect(286, y + 20 + i * 2.5, 16 + i % 3 * 3, 0.8, '#79bda9');
        }

        rect(277, y + 39, 44, 8, '#485962');
        rect(279, y + 40, 40, 6, '#263740');

        for (let i = 0; i < 12; i++) {
          rect(280 + i * 3, y + 41, 2, 1.5, '#84969f');
          rect(280 + i * 3, y + 43, 2, 1.5, '#84969f');
        }

        // Coffee cups
        for (const px of [255, 378, 431]) {
          rect(px - 1, y + 25, 11, 9, '#00000020');
          rect(px, y + 24, 8, 8, '#d8d9cf');
          rect(px + 1, y + 25, 6, 4, '#624331');
          rect(px + 8, y + 26, 3, 4, '#e5e6dc');
          rect(px + 9, y + 27, 1, 2, '#a17c59');
          rect(px + 1, y + 29, 1, 2, '#f4f3e9');
        }

        // Conference microphone
        rect(316, y + 58, 9, 6, '#243640');
        rect(319, y + 49, 2, 12, '#52616a');
        rect(319, y + 48, 8, 3, '#1c303a');
        rect(323, y + 59, 1.5, 1.5, '#71e7a7');
      }
    });

    // Leather conference chairs
    for (const chair of MEETING_CHAIRS) {
      objects.push({
        depth: chair.y + chair.height,

        draw() {
          const { x, y, width: w, height: h } = chair;
          const upper = y < MEETING_TABLE.y;

          shadow(x, y + h - 2, w, 7);

          rect(x + 5, y + h - 3, 4, 6, '#34434c');
          rect(x + w - 9, y + h - 3, 4, 6, '#34434c');

          rect(x, y, w, h, '#263740');
          rect(x + 3, y + 2, w - 6, h - 4, '#4d626e');
          rect(x + 5, y + 4, w - 10, h - 8, '#667d89');

          const backY = upper ? y + 1 : y + h - 7;

          rect(x + 2, backY, w - 4, 6, '#344b58');
          rect(x + 4, backY + 1, w - 8, 1.5, '#8a9da6');

          rect(x + 1, y + 7, 4, 10, '#283c48');
          rect(x + w - 5, y + 7, 4, 10, '#283c48');

          rect(x + 6, y + 8, w - 12, 0.6, '#8b9da6');
          rect(x + 6, y + 13, w - 12, 0.6, '#526975');
        }
      });
    }

    // Decorative plants
    for (const plant of plants) {
      objects.push({
        depth: plant.y + plant.height,

        draw() {
          const { x, y } = plant;

          if(drawCompanyRoomSprite(
            ctx,'plant',x-2,y-22,32,46
          ))return;

          shadow(x + 3, y + 20, 22, 7);

          rect(x + 5, y + 8, 18, 16, '#786e5e');
          rect(x + 7, y + 10, 14, 13, '#b8ac94');
          rect(x + 8, y + 11, 2, 11, '#d8cbb0');

          rect(x + 3, y + 7, 22, 5, '#c7bba4');
          rect(x + 6, y + 8, 16, 2, '#5c5142');

          rect(x + 13, y - 17, 2, 26, '#426e48');

          const leaves = [
            [2, -7, 12, 8, '#3d7952'],
            [14, -10, 12, 9, '#4b9060'],
            [6, -17, 12, 10, '#568f5d'],
            [13, -22, 8, 12, '#6ca875'],
            [1, -13, 9, 6, '#619d68'],
            [18, -3, 9, 6, '#397b50']
          ];

          for (const [dx, dy, w, h, color] of leaves) {
            rect(x + dx, y + dy, w, h, color);
            rect(x + dx + 1, y + dy, w - 2, 1, '#82b48a');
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

    for (const object of objects) {
      object.draw();
    }

    rect(32, 335, 576, 5, '#64727a');
    rect(32, 335, 576, 1, '#aab4b9');

  } finally {
    ctx.restore();
  }
}