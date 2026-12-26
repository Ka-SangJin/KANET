
import {
  drawRackSignal,
  drawConsoleSignal
} from './server-signals.mjs';

export const SERVER_ROOM_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const SERVER_ROOM_DOORS = Object.freeze([
  Object.freeze({
    id: 'server-room-hallway',
    mapId: 'server-room',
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

function device(id, name, type, x, bottom, width, status) {
  return Object.freeze({
    id,
    name,
    type,
    x,
    bottom,
    width,
    status
  });
}

export const SERVER_DEVICES = Object.freeze([
  device(
    'RACK-01',
    '코어 라우터',
    'router',
    88, 174, 72,
    'R1 · R2 / 라우터 정상 작동'
  ),

  device(
    'RACK-02',
    '네트워크 스위치',
    'switch',
    180, 174, 72,
    'SW1 · SW2 / 스위치 정상 작동'
  ),

  device(
    'RACK-03',
    '파일 서버',
    'server',
    388, 174, 72,
    'FILE-SRV / 스토리지 정상'
  ),

  device(
    'RACK-04',
    '서비스 서버',
    'server',
    480, 174, 72,
    'WEB-SRV · DB-SRV / 서비스 정상'
  ),

  device(
    'COOL-01',
    '항온항습기',
    'cooling',
    48, 286, 52,
    '실내 온도 22°C / 냉각 정상'
  ),

  device(
    'NOC-01',
    '네트워크 관제 콘솔',
    'console',
    260, 282, 120,
    '네트워크 관제 시스템 정상'
  ),

  device(
    'UPS-01',
    '무정전 전원 장치',
    'ups',
    540, 286, 52,
    '전원 정상 / 배터리 100%'
  )
]);

export const SERVER_ROOM_OBSTACLES = Object.freeze(
  SERVER_DEVICES.map(item =>
    Object.freeze({
      x: item.x,
      y: item.bottom - 20,
      width: item.width,
      height: 20
    })
  )
);

// ========================================
// 충돌 판정
// ========================================

export function checkServerRoomCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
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

  return SERVER_ROOM_OBSTACLES.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

// ========================================
// 장비 접근 감지
// ========================================

export function findNearbyServerDevice(player) {
  if (
    !player ||
    !Number.isFinite(player.x) ||
    !Number.isFinite(player.y)
  ) {
    return null;
  }

  const px = player.x + 16;
  const py = player.y + 44;

  let nearest = null;
  let bestDistance = 36;

  for (const item of SERVER_DEVICES) {
    if (py < item.bottom) {
      continue;
    }

    const x = Math.max(
      item.x,
      Math.min(px, item.x + item.width)
    );

    const distance = Math.hypot(
      px - x,
      py - item.bottom
    );

    if (distance < bestDistance) {
      nearest = item;
      bestDistance = distance;
    }
  }

  return nearest;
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

function label(ctx, value, x, y, color, size = 8) {
  ctx.save();

  ctx.fillStyle = color;

  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText(value, x, y);

  ctx.restore();
}

function led(ctx, x, y, color, active) {
  if (active) {
    ctx.save();

    ctx.globalAlpha = 0.16;

    rect(ctx, x - 1, y - 1, 4, 4, color);

    ctx.restore();
  }

  rect(
    ctx,
    x,
    y,
    2,
    2,
    active ? color : '#263e45'
  );
}

// ========================================
// 서버실 바닥
// ========================================

function drawFloor(ctx) {
  rect(ctx, 0, 0, 640, 360, '#0a111c');

  rect(ctx, 32, 20, 576, 320, '#263949');

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 18; col++) {
      const x = 32 + col * 32;
      const y = 84 + row * 32;

      const color = (row + col) % 2
        ? '#304655'
        : '#344b5b';

      rect(ctx, x, y, 32, 32, color);

      rect(ctx, x, y, 32, 1, '#415b6a');
      rect(ctx, x, y, 1, 32, '#405967');

      rect(ctx, x + 31, y, 1, 32, '#243947');
      rect(ctx, x, y + 31, 32, 1, '#243947');

      rect(ctx, x + 3, y + 3, 2, 2, '#233643');
      rect(ctx, x + 27, y + 27, 2, 2, '#233643');

      // 이중 바닥 통풍구

      if (
        row === 3 &&
        [1, 3, 5, 12, 14, 16].includes(col)
      ) {
        rect(ctx, x + 4, y + 4, 24, 24, '#253946');

        for (let i = 0; i < 6; i++) {
          rect(
            ctx,
            x + 7,
            y + 7 + i * 3,
            18,
            1,
            '#132631'
          );
        }
      }
    }
  }

  // 중앙 안전 통로

  rect(ctx, 276, 91, 2, 113, '#60899a');
  rect(ctx, 362, 91, 2, 113, '#60899a');

  rect(ctx, 75, 199, 490, 2, '#567a8d');

  for (let x = 78; x < 563; x += 14) {
    rect(ctx, x, 202, 7, 2, '#7594a0');
  }

  label(
    ctx,
    'AUTHORIZED ACCESS ONLY',
    320,
    320,
    '#879fa7',
    9
  );

  rect(ctx, 32, 335, 576, 5, '#182c39');
}

// ========================================
// 벽 및 배선
// ========================================

function drawWalls(ctx) {
  rect(ctx, 32, 20, 576, 64, '#24394a');

  rect(ctx, 32, 20, 576, 6, '#152633');
  rect(ctx, 32, 26, 576, 3, '#435d70');

  for (let x = 32; x < 608; x += 32) {
    rect(ctx, x, 29, 1, 49, '#314c60');
  }

  rect(ctx, 32, 78, 576, 6, '#172b39');

  // 상단 케이블 트레이

  for (const x of [44, 365]) {
    rect(ctx, x, 36, 230, 14, '#142632');

    const cables = [
      '#5391bc',
      '#568c76',
      '#b89e5e',
      '#805e91'
    ];

    cables.forEach((color, i) => {
      rect(ctx, x, 38 + i * 3, 230, 2, color);
    });

    for (let i = 0; i < 7; i++) {
      rect(ctx, x + 6 + i * 34, 35, 4, 17, '#4a6171');
    }
  }

  // 서버 랙 연결 배선

  for (const x of [118, 210, 418, 510]) {
    rect(ctx, x, 49, 12, 34, '#192d39');
    rect(ctx, x + 2, 49, 2, 34, '#4d8dbb');
    rect(ctx, x + 5, 49, 2, 34, '#b9a568');
    rect(ctx, x + 8, 49, 2, 34, '#509580');
  }

  // 벽 조명

  for (const x of [55, 164, 255, 365, 466, 569]) {
    rect(ctx, x, 58, 20, 8, '#182d3b');
    rect(ctx, x + 2, 59, 16, 5, '#82b8ce');
    rect(ctx, x + 4, 60, 12, 3, '#c3ecf4');
  }
}

// ========================================
// 복도 출입문
// ========================================

function drawExit(ctx) {
  const x = 288;
  const y = 20;

  rect(ctx, x - 3, y, 70, 64, '#172d3c');

  rect(ctx, x, y, 64, 64, '#3e6376');

  rect(ctx, x + 3, y + 3, 58, 59, '#213b4a');

  rect(ctx, x + 5, y + 19, 26, 41, '#456779');
  rect(ctx, x + 33, y + 19, 26, 41, '#456779');

  rect(ctx, x + 9, y + 24, 18, 16, '#244453');
  rect(ctx, x + 37, y + 24, 18, 16, '#244453');

  rect(ctx, x + 11, y + 26, 14, 12, '#79a9bd');
  rect(ctx, x + 39, y + 26, 14, 12, '#79a9bd');

  rect(ctx, x + 25, y + 45, 3, 8, '#aac6d0');
  rect(ctx, x + 36, y + 45, 3, 8, '#aac6d0');

  rect(ctx, x + 3, y + 3, 58, 13, '#153a43');

  label(ctx, 'EXIT', 320, 30, '#8be8c6', 10);

  rect(ctx, x, y + 60, 64, 4, '#91b7c3');

  led(ctx, x + 61, y + 27, '#55efad', true);
}

// ========================================
// 서버 랙
// ========================================

function drawRack(ctx, item, time, index) {
  const x = item.x;
  const y = item.bottom - 96;

  // 바닥 그림자

  rect(ctx, x - 4, y + 90, 80, 12, '#1d303d');

  // 외곽 하우징

  rect(ctx, x, y, 72, 96, '#101b26');

  rect(ctx, x + 2, y + 2, 68, 91, '#40576a');

  rect(ctx, x + 5, y + 4, 62, 87, '#142331');

  // 양측 장착 레일

  for (const offset of [6, 63]) {
    rect(ctx, x + offset, y + 14, 3, 75, '#506677');

    for (let i = 0; i < 12; i++) {
      rect(
        ctx,
        x + offset + 1,
        y + 16 + i * 6,
        1,
        2,
        '#182c38'
      );
    }
  }

  // 랙 식별표

  rect(ctx, x + 8, y + 4, 56, 9, '#273d50');

  label(
    ctx,
    item.id,
    x + 36,
    y + 9,
    '#b7cfdd',
    7
  );

  const color =
    item.type === 'router'
      ? '#69b5e8'
      : item.type === 'switch'
        ? '#62d6bc'
        : '#9eacce';

  rect(ctx, x + 9, y + 13, 54, 2, color);

  // 장비 슬롯

  for (let row = 0; row < 6; row++) {
    const sy = y + 17 + row * 11;

    rect(ctx, x + 10, sy, 52, 10, '#0c1720');

    rect(ctx, x + 11, sy + 1, 50, 8, '#354957');

    rect(ctx, x + 12, sy + 2, 48, 1, '#4c6371');

    if (item.type === 'server') {
      // 서버 디스크 베이

      for (let disk = 0; disk < 5; disk++) {
        const dx = x + 13 + disk * 8;

        rect(ctx, dx, sy + 3, 7, 5, '#182731');
        rect(ctx, dx + 1, sy + 4, 4, 2, '#415465');
      }

    } else {
      // 라우터 및 스위치 포트

      const count = item.type === 'router' ? 4 : 8;

      const gap = item.type === 'router' ? 9 : 5;

      for (let port = 0; port < count; port++) {
        const px = x + 13 + port * gap;

        rect(ctx, px, sy + 4, 4, 4, '#101b24');

        const active =
          Math.floor(
            time / (120 + index * 17 + port * 6)
          ) % 4 !== 0;

        led(
          ctx,
          px + 1,
          sy + 2,
          '#62e6a4',
          active
        );
      }
    }

    const blinking =
      Math.floor(
        time / (160 + row * 37 + index * 20)
      ) % 3 !== 0;

    led(ctx, x + 55, sy + 3, '#59efa6', true);

    led(
      ctx,
      x + 58,
      sy + 3,
      '#70cfff',
      blinking
    );

    led(
      ctx,
      x + 55,
      sy + 6,
      '#e9be66',
      blinking && row % 2 === 0
    );
  }

  // 하단 통풍구

  for (let i = 0; i < 10; i++) {
    rect(
      ctx,
      x + 12 + i * 5,
      y + 85,
      3,
      4,
      '#526a7c'
    );
  }

  // 받침대

  rect(ctx, x + 5, y + 93, 12, 4, '#101a24');
  rect(ctx, x + 55, y + 93, 12, 4, '#101a24');
}

// ========================================
// 항온항습기
// ========================================

function drawCooling(ctx, item, time) {
  const x = item.x;
  const y = item.bottom - 72;

  rect(ctx, x - 3, y + 67, 58, 10, '#20313e');

  rect(ctx, x, y, 52, 72, '#637987');
  rect(ctx, x + 3, y + 3, 46, 65, '#94aab3');

  rect(ctx, x + 7, y + 6, 38, 12, '#193d4a');

  label(ctx, '22 C', x + 26, y + 12, '#7ce2ec', 9);

  rect(ctx, x + 7, y + 22, 38, 35, '#364f5c');

  const cx = x + 26;
  const cy = y + 39;

  for (let blade = 0; blade < 4; blade++) {
    const angle =
      time * 0.003 + blade * Math.PI / 2;

    for (let r = 4; r < 14; r += 2) {
      rect(
        ctx,
        cx + Math.cos(angle) * r - 2,
        cy + Math.sin(angle) * r - 2,
        4,
        4,
        '#839da9'
      );
    }
  }

  rect(ctx, cx - 3, cy - 3, 7, 7, '#bed0d7');

  for (let i = 0; i < 7; i++) {
    rect(ctx, x + 7, y + 24 + i * 5, 38, 1, '#263f4d');
  }

  label(ctx, 'COOL-01', x + 26, y + 63, '#253c48', 7);
}

// ========================================
// UPS
// ========================================

function drawUPS(ctx, item) {
  const x = item.x;
  const y = item.bottom - 65;

  rect(ctx, x - 3, y + 60, 58, 10, '#1b303d');

  rect(ctx, x, y, 52, 65, '#111e2a');
  rect(ctx, x + 3, y + 3, 46, 58, '#3b5262');

  label(ctx, 'UPS-01', x + 26, y + 10, '#b9d3e0', 8);

  rect(ctx, x + 7, y + 17, 38, 16, '#112c30');

  label(ctx, '100%', x + 26, y + 24, '#77e5ad', 9);

  for (let i = 0; i < 5; i++) {
    rect(ctx, x + 8 + i * 7, y + 36, 5, 4, '#65cf9b');
  }

  for (let i = 0; i < 4; i++) {
    rect(ctx, x + 8, y + 44 + i * 3, 36, 1, '#172c39');
  }

  led(ctx, x + 44, y + 8, '#60eda5', true);
}

// ========================================
// 네트워크 관제 콘솔
// ========================================

function drawConsole(ctx, item, time) {
  const x = item.x;
  const y = item.bottom - 63;

  rect(ctx, x - 4, y + 57, 128, 11, '#1b303c');

  rect(ctx, x + 5, y + 43, 8, 20, '#172835');
  rect(ctx, x + 107, y + 43, 8, 20, '#172835');

  rect(ctx, x, y + 35, 120, 18, '#253d4c');
  rect(ctx, x, y + 35, 120, 12, '#617989');

  for (let i = 0; i < 3; i++) {
    const mx = x + 3 + i * 39;

    rect(ctx, mx + 15, y + 24, 6, 12, '#243643');

    rect(ctx, mx + 9, y + 34, 18, 3, '#21333f');

    rect(ctx, mx, y, 36, 28, '#101b25');
    rect(ctx, mx + 2, y + 2, 32, 23, '#123443');

    const graphColor = [
      '#66dcba',
      '#62bce8',
      '#e1b86a'
    ][i];

    for (let line = 0; line < 4; line++) {
      rect(
        ctx,
        mx + 3,
        y + 5 + line * 5,
        30,
        1,
        '#1c4855'
      );
    }

    for (let j = 0; j < 28; j++) {
      const value =
        Math.sin(j * 0.45 + time * 0.002 + i) * 4 +
        Math.cos(j * 0.8 + time * 0.001) * 2;

      rect(
        ctx,
        mx + 4 + j,
        y + 13 + value,
        1,
        2,
        graphColor
      );
    }

    led(ctx, mx + 31, y + 25, '#63e5b2', true);
  }

  // 키보드

  rect(ctx, x + 40, y + 39, 39, 7, '#192c37');

  for (let i = 0; i < 9; i++) {
    rect(ctx, x + 42 + i * 4, y + 40, 3, 2, '#627984');
    rect(ctx, x + 42 + i * 4, y + 43, 3, 2, '#627984');
  }

  rect(ctx, x + 85, y + 39, 6, 7, '#253b47');

  label(ctx, 'NOC-01', x + 60, y + 50, '#adc9d5', 7);
}

// ========================================
// 서버실 렌더링
// ========================================

export function drawServerRoom(
  ctx,
  player,
  drawPlayer,
  time = performance.now(),
  signal = null
) {
  ctx.save();

  try {
    ctx.imageSmoothingEnabled = false;

    drawFloor(ctx);
    drawWalls(ctx);
    drawExit(ctx);

    const objects = [];

    SERVER_DEVICES.forEach((item, index) => {
      objects.push({
        depth: item.bottom,

        draw() {
          switch (item.type) {
            case 'cooling':
              drawCooling(ctx, item, time);
              break;

            case 'ups':
              drawUPS(ctx, item);
              break;

            case 'console':
              drawConsole(ctx, item, time);

              drawConsoleSignal(ctx, signal, time);
              break;

            default:
              drawRack(ctx, item, time, index);

              if (item.id === 'RACK-01') {
                drawRackSignal(ctx, signal, time);
              }
          }
        }
      });
    });

    if (player && typeof drawPlayer === 'function') {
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