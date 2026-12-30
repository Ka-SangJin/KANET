import { drawCompanyFloor, drawCompanyRoomSprite, drawCompanyRoomMat } from './office-expansion.mjs';

export const HALLWAY_ROOM = Object.freeze({
  x: 32,
  y: 20,
  width: 576,
  height: 320
});

export const HALLWAY_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

function defineDoor(
  destination,
  label,
  x,
  side,
  color
) {
  const top = side === 'top';

  return Object.freeze({
    id: `hallway-${destination}`,

    mapId: 'hallway',
    destination,
    label,

    x,
    y: top ? 20 : 316,

    width: 64,
    height: top ? 64 : 24,

    interactionX: x + 32,
    interactionY: top ? 84 : 330,

    range: 42,

    side,
    color
  });
}

export const HALLWAY_DOORS = Object.freeze([
  defineDoor(
    'server-room',
    '서버실',
    64,
    'top',
    '#80bcf4'
  ),

  defineDoor(
    'meeting-room',
    '회의실',
    176,
    'top',
    '#b4a2dd'
  ),

  defineDoor(
    'office',
    '사무실',
    288,
    'top',
    '#7ed4a7'
  ),

  defineDoor(
    'lounge',
    '휴게실',
    400,
    'top',
    '#e8bd79'
  ),

  defineDoor(
    'cafeteria',
    '구내식당',
    512,
    'top',
    '#df9c82'
  ),

  defineDoor(
    'restroom',
    '화장실',
    144,
    'bottom',
    '#86c7d9'
  ),

  defineDoor(
    'lobby',
    '로비',
    432,
    'bottom',
    '#e6cb8e'
  ),

  defineDoor(
    'ceo-office',
    '사장실',
    528,
    'bottom',
    '#d7ad62'
  )
]);

export const HALLWAY_ACTIVITY_BOARD = Object.freeze({
  id: 'EVENT-BOARD-01',
  x: 112,
  y: 164,
  width: 76,
  height: 18
});

export const HALLWAY_OBSTACLES = Object.freeze([
  HALLWAY_ACTIVITY_BOARD,
  Object.freeze({
    x: 40,
    y: 135,
    width: 26,
    height: 18
  }),

  Object.freeze({
    x: 570,
    y: 135,
    width: 26,
    height: 18
  }),

  Object.freeze({
    x: 42,
    y: 218,
    width: 30,
    height: 20
  }),

  Object.freeze({
    x: 576,
    y: 221,
    width: 16,
    height: 16
  }),

  Object.freeze({
    x: 266,
    y: 261,
    width: 108,
    height: 25
  })
]);

// ========================================
// 복도 충돌 판정
// ========================================

export function checkHallwayCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return true;
  }

  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  if (
    x < HALLWAY_ROOM.x ||
    x + 32 > HALLWAY_ROOM.x + HALLWAY_ROOM.width ||
    y < HALLWAY_ROOM.y + 24 ||
    y + 48 > HALLWAY_ROOM.y + HALLWAY_ROOM.height
  ) {
    return true;
  }

  return HALLWAY_OBSTACLES.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

// ========================================
// 그래픽 유틸리티
// ========================================

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function text(
  ctx,
  value,
  x,
  y,
  color,
  size = 10
) {
  ctx.save();

  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText(value, x, y);

  ctx.restore();
}

// ========================================
// 타일 바닥
// ========================================

function drawHallwayFloor(ctx) {
  rect(ctx, 0, 0, 640, 360, '#17242f');
  rect(ctx, 32, 20, 576, 320, '#b2c0c7');

  const colors = [
    '#c2cdd3',
    '#bac8d0',
    '#c9d3d8',
    '#becbd2'
  ];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 18; col++) {
      const x = 32 + col * 32;
      const y = 84 + row * 32;

      rect(ctx, x, y, 32, 32, '#96aab5');
      rect(ctx, x + 1, y + 1, 30, 30,
        colors[(row * 7 + col * 3) % 4]);

      rect(ctx, x + 1, y + 1, 30, 0.7, '#ffffff70');
      rect(ctx, x + 1, y + 2, 0.7, 29, '#ffffff40');
      rect(ctx, x + 2, y + 30, 29, 1, '#9eafb8');

      for (let i = 0; i < 4; i++) {
        const dx = 4 + i * 6;
        const dy = 5 + (row * 7 + col * 3 + i * 4) % 21;

        rect(ctx, x + dx, y + dy, 5, 0.5, '#9baeb950');
      }
    }
  }


  drawCompanyFloor(ctx,32,84,576,256,0,4);

  rect(ctx, 32, 84, 5, 256, '#667f8e');
  rect(ctx, 37, 84, 1, 256, '#d2dce0');
  rect(ctx, 603, 84, 5, 256, '#667f8e');
  rect(ctx, 602, 84, 1, 256, '#d2dce0');


  for(const door of HALLWAY_DOORS){
    const x=door.interactionX-28;
    const y=door.side==='top'?87:311;

    drawCompanyRoomMat(
      ctx,x,y,56,14,'#526c79',door.color
    );
  }

  rect(ctx, 80, 188, 480, 19, '#a4b8c3');
  rect(ctx, 80, 188, 480, 1.5, '#688c9e');
  rect(ctx, 80, 205.5, 480, 1.5, '#688c9e');

  for (let x = 90; x < 560; x += 24) {
    rect(ctx, x, 196, 10, 1.5, '#e4ecee');
  }

  rect(ctx, 317, 109, 5, 79, '#829fae');
  rect(ctx, 319, 109, 1, 79, '#dce6e9');

  rect(ctx, 461, 207, 5, 101, '#829fae');
  rect(ctx, 463, 207, 1, 101, '#dce6e9');

  for (const x of [220, 420]) {
    rect(ctx, x, 194, 12, 3, '#e3ecee');
    rect(ctx, x + 9, 191, 3, 9, '#e3ecee');
    rect(ctx, x + 12, 193, 3, 5, '#e3ecee');
  }

  rect(ctx, 271, 181, 98, 33, '#6b8797');
  rect(ctx, 273, 183, 94, 29, '#c0b18a');
  rect(ctx, 275, 185, 90, 25, '#45677d');
  rect(ctx, 277, 187, 86, 1, '#91b0c0');

  text(ctx, 'K A N E T', 320, 198, '#e0edf2', 12);
}

// ========================================
// 벽면
// ========================================

function drawHallwayWalls(ctx) {
  rect(ctx, 32, 20, 576, 64, '#637e8e');
  rect(ctx, 32, 20, 576, 5, '#263e50');
  rect(ctx, 32, 25, 576, 2, '#b4c7cf');

  for (let x = 32; x < 608; x += 32) {
    rect(ctx, x, 27, 31, 37, '#839ca9');
    rect(ctx, x, 27, 1, 37, '#627f90');
    rect(ctx, x + 1, 27, 1, 37, '#b5c8d0');
  }

  rect(ctx, 32, 64, 576, 2, '#c5d3d7');
  rect(ctx, 32, 66, 576, 12, '#526e7e');
  rect(ctx, 32, 78, 576, 2, '#91a9b5');
  rect(ctx, 32, 80, 576, 4, '#344e5c');

  for (let i = 0; i < 8; i++) {
    rect(ctx, 32, 84 + i * 2, 576, 2,
      `rgba(28,43,54,${0.12 - i * 0.014})`);
  }

  rect(ctx, 32, 334, 576, 6, '#344c5c');
  rect(ctx, 32, 334, 576, 1, '#9cb2be');

  for (const x of [144, 256, 368, 480]) {
    rect(ctx, x - 3, 31, 22, 31, '#ffffff08');
    rect(ctx, x, 35, 16, 23, '#4c6778');
    rect(ctx, x + 1, 36, 14, 21, '#8ca5b1');
    rect(ctx, x + 3, 38, 10, 17, '#e1dfc6');
    rect(ctx, x + 5, 40, 6, 13, '#fff7df');
    rect(ctx, x + 3, 57, 10, 2, '#344f60');
  }
}

// ========================================
// 출입문
// ========================================

function drawTopDoor(ctx, door) {
  const { x, y } = door;
  const office = door.destination === 'office';

  const frame = office ? '#365d57' : '#354e61';
  const panel = office ? '#71978b' : '#7795a7';

  rect(ctx, x - 4, y + 3, 72, 65, '#00000020');
  rect(ctx, x - 2, y, 68, 64, frame);
  rect(ctx, x, y + 1, 64, 62, '#8ba5b1');
  rect(ctx, x + 2, y + 3, 60, 61, '#263d4d');

  for (const dx of [5, 33]) {
    rect(ctx, x + dx, y + 19, 26, 42, frame);
    rect(ctx, x + dx + 1, y + 20, 24, 40, panel);
    rect(ctx, x + dx + 2, y + 21, 22, 1, '#c1d3d7');
    rect(ctx, x + dx + 2, y + 58, 22, 1, '#456475');

    rect(ctx, x + dx + 4, y + 24, 18, 18, '#314e5e');
    rect(ctx, x + dx + 5, y + 25, 16, 16, '#a2c8d8');
    rect(ctx, x + dx + 6, y + 26, 14, 2, '#d8ebef');
    rect(ctx, x + dx + 6, y + 29, 1.5, 11, '#e1eef2');
    rect(ctx, x + dx + 4, y + 56, 18, 2, '#5b7a8a');
  }

  for (const dx of [26, 35]) {
    rect(ctx, x + dx - 1, y + 45, 5, 10, '#496776');
    rect(ctx, x + dx, y + 46, 3, 8, '#d5e0e4');
    rect(ctx, x + dx, y + 46, 1, 8, '#f4f7f7');
  }

  rect(ctx, x + 2, y + 2, 60, 15, '#192f40');
  rect(ctx, x + 3, y + 3, 58, 1, '#607d8e');
  rect(ctx, x + 2, y + 16, 60, 2, door.color);

  text(ctx, door.label, x + 32, y + 10, door.color, 10);

  rect(ctx, x, y + 60, 64, 4, '#a3bdca');
  rect(ctx, x + 1, y + 60, 62, 1, '#e0ebef');

  rect(ctx, x + 61, y + 24, 6, 13, '#243b4b');
  rect(ctx, x + 62, y + 25, 4, 5, '#527383');

  rect(ctx, x + 63, y + 26, 2, 3,
    office || door.destination === 'server-room'
      ? '#75edad' : '#d7ac67');

  rect(ctx, x + 62, y + 32, 4, 2, '#9bb1bc');
}

function drawBottomDoor(ctx, door) {
  const { x, y } = door;

  rect(ctx, x - 4, y - 1, 72, 25, '#344e60');
  rect(ctx, x - 2, y, 68, 24, '#7895a5');
  rect(ctx, x, y + 2, 64, 22, '#203c50');
  rect(ctx, x, y, 64, 3, door.color);
  rect(ctx, x + 2, y + 4, 60, 1, '#9eb4c1');

  text(ctx, door.label, x + 32, y + 12, door.color, 10);

  rect(ctx, x + 2, y + 20, 60, 3, '#8ba5b4');
  rect(ctx, x + 3, y + 20, 58, 1, '#d6e4e9');

  rect(ctx, x + 22, y - 13, 20, 11, '#7895a5');
  rect(ctx, x + 27, y - 10, 10, 2, '#e5eef1');
  rect(ctx, x + 29, y - 8, 6, 2, '#e5eef1');
  rect(ctx, x + 31, y - 6, 2, 2, '#e5eef1');
}

// ========================================
// 화분
// ========================================

function drawHallwayPlant(ctx, x, y) {
  if(drawCompanyRoomSprite(
    ctx,'plant',x-3,y-16,32,48
  ))return;

  rect(ctx, x - 2, y + 28, 30, 7, '#00000015');
  rect(ctx, x, y + 29, 26, 5, '#00000020');

  rect(ctx, x + 3, y + 18, 20, 14, '#6c797d');
  rect(ctx, x + 5, y + 20, 16, 11, '#b5c0c3');
  rect(ctx, x + 6, y + 21, 2, 9, '#e0e6e6');
  rect(ctx, x + 1, y + 17, 24, 5, '#c5cfd0');
  rect(ctx, x + 4, y + 18, 18, 2, '#655949');
  rect(ctx, x + 12, y - 5, 2, 24, '#426e48');

  for (const [dx, dy, w, h, color] of [
    [1, 4, 10, 11, '#3f845f'],
    [14, 3, 11, 12, '#438c65'],
    [6, -5, 14, 15, '#4c9c70'],
    [8, -9, 9, 9, '#74b68a'],
    [0, 0, 8, 6, '#6cb887'],
    [18, 0, 8, 7, '#6cb887']
  ]) {
    rect(ctx, x + dx, y + dy, w, h, color);
    rect(ctx, x + dx + 1, y + dy, w - 2, 1, '#a0c6a5');
  }
}

// ========================================
// 정수기
// ========================================

function drawWaterDispenser(ctx, x, y) {
  rect(ctx, x - 2, y + 46, 34, 7, '#00000018');

  rect(ctx, x + 5, y, 20, 18, '#477f9c');
  rect(ctx, x + 3, y + 3, 24, 13, '#8ac3dc');
  rect(ctx, x + 5, y + 4, 20, 4, '#a7d7e7');
  rect(ctx, x + 6, y + 4, 3, 11, '#d3edf4');
  rect(ctx, x + 21, y + 5, 3, 10, '#589bbd');
  rect(ctx, x + 10, y + 15, 10, 4, '#4e819b');

  rect(ctx, x + 1, y + 17, 28, 34, '#536d7c');
  rect(ctx, x + 2, y + 18, 26, 32, '#a6bac3');
  rect(ctx, x + 4, y + 19, 22, 28, '#e1e8e9');
  rect(ctx, x + 5, y + 20, 20, 1, '#ffffff');

  rect(ctx, x + 6, y + 25, 18, 14, '#425e6d');
  rect(ctx, x + 7, y + 26, 16, 11, '#7796a5');

  rect(ctx, x + 8, y + 22, 5, 5, '#d86464');
  rect(ctx, x + 17, y + 22, 5, 5, '#5f9ed0');
  rect(ctx, x + 9, y + 27, 3, 4, '#c4d4db');
  rect(ctx, x + 18, y + 27, 3, 4, '#c4d4db');
  rect(ctx, x + 7, y + 37, 16, 3, '#b6c8ce');

  for (let i = 0; i < 6; i++) {
    rect(ctx, x + 8 + i * 2.5, y + 38, 1, 1, '#526e7b');
  }

  rect(ctx, x + 6, y + 43, 18, 1, '#a4b6bf');
  rect(ctx, x + 5, y + 48, 20, 3, '#526a79');
  rect(ctx, x + 23, y + 20, 2, 2, '#75d8a8');
}

// ========================================
// 소화기
// ========================================

function drawFireExtinguisher(ctx, x, y) {
  rect(ctx, x - 2, y + 26, 20, 5, '#00000020');

  rect(ctx, x + 3, y + 4, 10, 23, '#863c3b');
  rect(ctx, x + 1, y + 8, 14, 17, '#b94542');
  rect(ctx, x + 2, y + 9, 12, 15, '#d45b52');
  rect(ctx, x + 3, y + 9, 2, 14, '#ed8a78');
  rect(ctx, x + 12, y + 9, 2, 14, '#963e3b');

  rect(ctx, x + 2, y + 14, 12, 7, '#e9e5d3');
  rect(ctx, x + 4, y + 16, 8, 1, '#8b8c80');
  rect(ctx, x + 4, y + 18, 6, 1, '#8b8c80');

  rect(ctx, x + 5, y, 6, 6, '#344959');
  rect(ctx, x + 7, y - 2, 10, 3, '#263b4a');
  rect(ctx, x + 7, y - 2, 9, 1, '#a8b7be');
  rect(ctx, x + 14, y + 1, 2, 13, '#344959');
  rect(ctx, x + 15, y + 2, 1, 11, '#617782');

  rect(ctx, x + 2, y + 2, 5, 5, '#354b58');
  rect(ctx, x + 3, y + 3, 3, 3, '#e2e8de');
  rect(ctx, x + 4, y + 4, 1, 2, '#56876a');
}

// ========================================
// 벤치
// ========================================

function drawBench(ctx, x, y) {
  rect(ctx, x - 4, y + 29, 116, 8, '#00000015');
  rect(ctx, x, y + 30, 108, 6, '#00000018');

  for (const dx of [5, 97]) {
    rect(ctx, x + dx, y + 16, 6, 19, '#495f70');
    rect(ctx, x + dx + 1, y + 17, 2, 17, '#9bafb9');
  }

  rect(ctx, x, y, 108, 19, '#795744');

  for (const dy of [2, 11, 20]) {
    rect(ctx, x + 2, y + dy, 104, 7, '#ba9169');
    rect(ctx, x + 3, y + dy, 102, 1, '#e1ba91');

    for (let i = 0; i < 3; i++) {
      rect(ctx, x + 6 + i * 8,
        y + dy + 2 + i, 75, 0.5, '#a77b55');
    }
  }

  rect(ctx, x, y + 27, 108, 3, '#8c6347');

  for (const offset of [1, 103]) {
    rect(ctx, x + offset, y + 13, 4, 17, '#506675');
    rect(ctx, x + offset - 1, y + 12, 6, 4, '#748c99');
    rect(ctx, x + offset, y + 12, 4, 1, '#c0cdd2');
  }
}

// ========================================
// 복도 렌더링
// ========================================

function drawActivityBoard(ctx) {
  const { x, y, width: w } = HALLWAY_ACTIVITY_BOARD;

  rect(ctx, x - 4, y + 14, w + 8, 8, '#00000020');

  for (const dx of [8, w - 14]) {
    rect(ctx, x + dx, y - 5, 6, 23, '#344957');
    rect(ctx, x + dx + 1, y - 4, 2, 21, '#91a8b4');
    rect(ctx, x + dx - 3, y + 15, 12, 3, '#536d7b');
  }

  rect(ctx, x, y - 40, w, 46, '#243947');
  rect(ctx, x + 1, y - 39, w - 2, 44, '#8ba2ae');
  rect(ctx, x + 3, y - 37, w - 6, 40, '#344d5d');
  rect(ctx, x + 5, y - 35, w - 10, 36, '#132c3a');

  rect(ctx, x + 6, y - 34, w - 12, 12, '#254b5d');

  text(ctx, '업무 상황',
    x + w / 2, y - 28, '#d6f2ff', 9);

  rect(ctx, x + 7, y - 22, w - 14, 1, '#527e91');

  const colors = ['#72d8a5', '#e7bd70', '#80b8ec'];

  for (let i = 0; i < 3; i++) {
    const row = y - 18 + i * 6;

    rect(ctx, x + 8, row - 1, w - 16, 5, '#203e4e');
    rect(ctx, x + 9, row, 4, 4, colors[i]);
    rect(ctx, x + 10, row, 2, 1, '#ffffff70');
    rect(ctx, x + 17, row, 34 + i * 3, 1.5, '#8caebd');
    rect(ctx, x + 17, row + 3, 24, 0.8, '#52798b');
    rect(ctx, x + w - 13, row + 1, 3, 2, colors[i]);
  }

  rect(ctx, x + 6, y - 35, 1, 36, '#ffffff20');
  rect(ctx, x + w - 10, y + 2, 3, 2, '#6df0ac');
}

export function drawHallway(
  ctx,
  player,
  drawPlayer
) {
  ctx.save();

  try {
    ctx.imageSmoothingEnabled = false;

    drawHallwayFloor(ctx);
    drawHallwayWalls(ctx);

    for (const door of HALLWAY_DOORS) {
      if (door.side === 'top') {
        drawTopDoor(ctx, door);
      } else {
        drawBottomDoor(ctx, door);
      }
    }

    const objects = [
      {
        depth: HALLWAY_ACTIVITY_BOARD.y +
          HALLWAY_ACTIVITY_BOARD.height,
        draw: () => drawActivityBoard(ctx)
      },
      {
        depth: 153,
        draw: () => drawHallwayPlant(ctx, 40, 121)
      },

      {
        depth: 153,
        draw: () => drawHallwayPlant(ctx, 570, 121)
      },

      {
        depth: 238,
        draw: () => drawWaterDispenser(ctx, 42, 187)
      },

      {
        depth: 237,
        draw: () => drawFireExtinguisher(ctx, 576, 210)
      },

      {
        depth: 286,
        draw: () => drawBench(ctx, 266, 251)
      }
    ];

    if (
      player &&
      typeof drawPlayer === 'function'
    ) {
      objects.push({
        depth: player.y + 48,
        draw: drawPlayer
      });
    }

    objects.sort((a, b) => a.depth - b.depth);

    for (const object of objects) {
      object.draw();
    }
  } finally {
    ctx.restore();
  }
}