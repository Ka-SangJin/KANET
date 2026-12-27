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

export const HALLWAY_OBSTACLES = Object.freeze([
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

  ctx.fillRect(
    Math.round(x),
    Math.round(y),
    Math.round(w),
    Math.round(h)
  );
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
  rect(ctx, 0, 0, 640, 360, '#152331');

  rect(ctx, 32, 20, 576, 320, '#8c9eaa');

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 18; col++) {
      const x = 32 + col * 32;
      const y = 84 + row * 32;

      const base = (row + col) % 2 === 0
        ? '#a5b7c2'
        : '#a0b2bd';

      rect(ctx, x, y, 32, 32, base);

      rect(ctx, x, y, 32, 1, '#b8c8d1');
      rect(ctx, x, y, 1, 32, '#b1c2cd');

      rect(ctx, x, y + 31, 32, 1, '#91a5b0');
      rect(ctx, x + 31, y, 1, 32, '#95a8b2');

      if ((row * 7 + col * 3) % 9 === 0) {
        rect(ctx, x + 8, y + 12, 5, 1, '#9cafba');
        rect(ctx, x + 13, y + 13, 3, 1, '#9cafba');
      }
    }
  }

  // 복도 양쪽 마감재
  rect(ctx, 32, 84, 5, 256, '#728996');
  rect(ctx, 603, 84, 5, 256, '#728996');

  // 중앙 안내선
  rect(ctx, 80, 188, 480, 3, '#7293a5');
  rect(ctx, 80, 204, 480, 3, '#7293a5');

  for (let x = 90; x < 560; x += 24) {
    rect(ctx, x, 196, 10, 2, '#d0dce0');
  }

  // 사무실 방향 안내선
  rect(ctx, 318, 109, 3, 79, '#7293a5');

  // 로비 방향 안내선
  rect(ctx, 462, 207, 3, 101, '#7293a5');

  // 중앙 회사 표식
  rect(ctx, 274, 184, 92, 27, '#7995a5');
  rect(ctx, 276, 186, 88, 23, '#8da7b5');

  text(
    ctx,
    'K A N E T',
    320,
    198,
    '#d7e5eb',
    11
  );
}

// ========================================
// 벽면
// ========================================

function drawHallwayWalls(ctx) {
  rect(ctx, 32, 20, 576, 64, '#536d7e');

  rect(ctx, 32, 20, 576, 5, '#263e50');
  rect(ctx, 32, 25, 576, 3, '#87a4b2');

  rect(ctx, 32, 28, 576, 36, '#7892a1');

  rect(ctx, 32, 64, 576, 3, '#a3b8be');
  rect(ctx, 32, 67, 576, 12, '#526b7b');

  rect(ctx, 32, 79, 576, 5, '#344e5c');

  for (let x = 32; x < 608; x += 32) {
    rect(ctx, x, 28, 1, 36, '#6d8796');
  }

  // 벽 그림자
  rect(ctx, 32, 84, 576, 5, '#829aa7');
  rect(ctx, 32, 89, 576, 3, '#91a7b2');

  // 하단 벽
  rect(ctx, 32, 334, 576, 6, '#344c5c');

  // 출입문 사이 벽 조명
  for (const x of [144, 256, 368, 480]) {
    rect(ctx, x, 35, 16, 23, '#587180');

    rect(ctx, x + 2, 37, 12, 19, '#d5d9bd');

    rect(ctx, x + 4, 39, 8, 15, '#f0eed2');

    rect(ctx, x + 3, 57, 10, 2, '#4b6473');
  }
}

// ========================================
// 출입문
// ========================================

function drawTopDoor(ctx, door) {
  const x = door.x;
  const y = door.y;

  const office = door.destination === 'office';

  const frame = office
    ? '#365d57'
    : '#354e61';

  const panel = office
    ? '#527e74'
    : '#466578';

  // 출입문 그림자
  rect(ctx, x - 3, y + 3, 70, 64, '#405b6b');

  // 외곽 프레임
  rect(ctx, x - 2, y, 68, 64, frame);

  // 내부
  rect(ctx, x + 2, y + 3, 60, 61, '#263d4d');

  // 양쪽 문
  rect(ctx, x + 5, y + 19, 26, 42, panel);
  rect(ctx, x + 33, y + 19, 26, 42, panel);

  // 유리창
  rect(ctx, x + 9, y + 24, 18, 17, '#294655');
  rect(ctx, x + 37, y + 24, 18, 17, '#294655');

  rect(ctx, x + 11, y + 26, 14, 13, '#8cbbce');
  rect(ctx, x + 39, y + 26, 14, 13, '#8cbbce');

  // 유리 반사광
  rect(ctx, x + 12, y + 27, 10, 2, '#b1d7e2');
  rect(ctx, x + 40, y + 27, 10, 2, '#b1d7e2');

  // 손잡이
  rect(ctx, x + 26, y + 45, 3, 9, '#c6d7dd');
  rect(ctx, x + 35, y + 45, 3, 9, '#c6d7dd');

  // 출입문 표지판
  rect(ctx, x + 2, y + 2, 60, 15, '#1b3446');

  rect(ctx, x + 2, y + 16, 60, 2, door.color);

  text(
    ctx,
    door.label,
    x + 32,
    y + 10,
    door.color,
    10
  );

  // 문턱
  rect(ctx, x, y + 60, 64, 4, '#a3bdca');

  // 출입 표시등
  rect(
    ctx,
    x + 61,
    y + 25,
    4,
    7,
    office || door.destination === 'server-room' ? '#75edad' : '#d7ac67'
  );
}

function drawBottomDoor(ctx, door) {
  const x = door.x;
  const y = door.y;

  rect(ctx, x - 3, y, 70, 24, '#334e60');

  rect(ctx, x, y + 2, 64, 22, '#203c50');

  rect(ctx, x, y, 64, 3, door.color);

  text(
    ctx,
    door.label,
    x + 32,
    y + 12,
    door.color,
    10
  );

  // 아래 방향 화살표
  rect(ctx, x + 27, y - 9, 10, 2, '#e0ebef');
  rect(ctx, x + 29, y - 7, 6, 2, '#e0ebef');
  rect(ctx, x + 31, y - 5, 2, 2, '#e0ebef');
}

// ========================================
// 화분
// ========================================

function drawHallwayPlant(ctx, x, y) {
  rect(ctx, x - 2, y + 28, 30, 6, '#8199a5');

  rect(ctx, x + 3, y + 18, 20, 14, '#795541');
  rect(ctx, x + 5, y + 20, 16, 11, '#b7815b');

  rect(ctx, x + 1, y + 17, 24, 5, '#cc9671');

  rect(ctx, x + 11, y + 4, 4, 15, '#416346');

  rect(ctx, x + 1, y + 4, 10, 11, '#3f845f');
  rect(ctx, x + 14, y + 3, 11, 12, '#438c65');

  rect(ctx, x + 6, y - 5, 14, 15, '#4c9c70');

  rect(ctx, x + 8, y - 7, 9, 7, '#74b68a');
  rect(ctx, x + 1, y + 2, 7, 5, '#6cb887');
  rect(ctx, x + 18, y + 2, 7, 5, '#6cb887');
}

// ========================================
// 정수기
// ========================================

function drawWaterDispenser(ctx, x, y) {
  rect(ctx, x - 2, y + 46, 34, 7, '#8096a3');

  rect(ctx, x + 5, y, 20, 18, '#4d86a5');
  rect(ctx, x + 3, y + 3, 24, 13, '#76b8d6');

  rect(ctx, x + 6, y + 3, 5, 11, '#b0e1ef');

  rect(ctx, x + 1, y + 17, 28, 34, '#536d7c');
  rect(ctx, x + 3, y + 18, 24, 30, '#d0dce0');

  rect(ctx, x + 6, y + 24, 18, 13, '#587788');

  rect(ctx, x + 8, y + 22, 5, 5, '#d86464');
  rect(ctx, x + 17, y + 22, 5, 5, '#5f9ed0');

  rect(ctx, x + 7, y + 37, 16, 3, '#90a7b3');

  rect(ctx, x + 5, y + 48, 20, 3, '#526a79');
}

// ========================================
// 소화기
// ========================================

function drawFireExtinguisher(ctx, x, y) {
  rect(ctx, x - 2, y + 26, 20, 5, '#8298a3');

  rect(ctx, x + 3, y + 4, 10, 23, '#863c3b');

  rect(ctx, x + 1, y + 8, 14, 17, '#c64d49');

  rect(ctx, x + 3, y + 9, 3, 14, '#e47868');

  rect(ctx, x + 1, y + 14, 14, 6, '#e6e1cb');

  rect(ctx, x + 5, y, 6, 6, '#344959');

  rect(ctx, x + 7, y - 2, 10, 3, '#263b4a');

  rect(ctx, x + 14, y + 1, 2, 13, '#344959');
}

// ========================================
// 벤치
// ========================================

function drawBench(ctx, x, y) {
  rect(ctx, x - 4, y + 29, 116, 8, '#8399a5');

  rect(ctx, x + 5, y + 16, 6, 19, '#495f70');
  rect(ctx, x + 97, y + 16, 6, 19, '#495f70');

  rect(ctx, x, y, 108, 19, '#795744');

  rect(ctx, x + 2, y + 2, 104, 7, '#b68b63');
  rect(ctx, x + 2, y + 11, 104, 6, '#a77a57');

  rect(ctx, x - 1, y + 19, 110, 12, '#75513e');

  rect(ctx, x, y + 19, 108, 8, '#c1976c');

  rect(ctx, x, y + 27, 108, 3, '#9a6e4d');

  for (const offset of [1, 103]) {
    rect(ctx, x + offset, y + 13, 4, 17, '#506675');
    rect(ctx, x + offset - 1, y + 12, 6, 4, '#748c99');
  }
}

// ========================================
// 복도 렌더링
// ========================================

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