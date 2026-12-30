import { drawCompanyRoomPanel } from './office-expansion.mjs';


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
  rect(ctx, 0, 0, 640, 360, '#0b131d');
  rect(ctx, 32, 20, 576, 320, '#263945');

  // Raised access floor
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 18; col++) {
      const x = 32 + col * 32;
      const y = 84 + row * 32;

      const tone = (row * 13 + col * 7) % 4;

      const base = [
        '#3c505e',
        '#3e5260',
        '#405461',
        '#3d515f'
      ][tone];

      rect(ctx, x, y, 32, 32, '#243744');
      rect(ctx, x + 1, y + 1, 30, 30, base);

      rect(ctx, x + 1, y + 1, 30, 1, '#536976');
      rect(ctx, x + 1, y + 2, 1, 29, '#4b626f');

      rect(ctx, x + 2, y + 30, 29, 1, '#2c404d');
      rect(ctx, x + 30, y + 2, 1, 29, '#2b3e4b');

      // Panel fasteners
      for (const dx of [3, 27]) {
        for (const dy of [3, 27]) {
          rect(ctx, x + dx, y + dy, 2, 2, '#293e4b');
          rect(ctx, x + dx, y + dy, 1, 1, '#71838e');
        }
      }

      // Ventilation tiles
      if (
        row === 3 &&
        [1, 3, 5, 12, 14, 16].includes(col)
      ) {
        rect(ctx, x + 3, y + 3, 26, 26, '#182c38');
        rect(ctx, x + 4, y + 4, 24, 24, '#536b79');

        for (let i = 0; i < 8; i++) {
          rect(
            ctx,
            x + 6,
            y + 6 + i * 2.6,
            20,
            1.5,
            '#172a35'
          );
        }

        rect(ctx, x + 15, y + 5, 1, 22, '#607784');
      }
    }
  }


  // Non-blocking equipment bay markings.
  for(const x of [76,376]){
    rect(ctx,x,102,188,81,'#152e4030');

    rect(ctx,x,102,188,2,'#7eb1c0');
    rect(ctx,x,181,188,2,'#5e8797');
    rect(ctx,x,102,2,81,'#5e8797');
    rect(ctx,x+186,102,2,81,'#5e8797');

    for(let px=x+8;px<x+180;px+=16){
      rect(ctx,px,185,8,2,'#bba56b');
    }
  }

  // Anti-static service mats.
  for(const x of [44,536]){
    rect(ctx,x,291,60,18,'#253845');
    rect(ctx,x+2,293,56,14,'#53636a');

    for(let px=x+4;px<x+56;px+=4){
      rect(ctx,px,294,1,12,'#77858a');
    }
  }

  // Wall contact shadows
  ctx.save();

  try {
    const shadow = ctx.createLinearGradient(0, 84, 0, 108);
    shadow.addColorStop(0, 'rgba(5,15,24,0.38)');
    shadow.addColorStop(1, 'rgba(5,15,24,0)');

    ctx.fillStyle = shadow;
    ctx.fillRect(32, 84, 576, 24);

    // Subtle cool lighting on the floor
    for (const x of [96, 208, 432, 544]) {
      const glow = ctx.createRadialGradient(
        x, 112, 0,
        x, 112, 68
      );

      glow.addColorStop(0, 'rgba(112,190,222,0.10)');
      glow.addColorStop(1, 'rgba(112,190,222,0)');

      ctx.fillStyle = glow;
      ctx.fillRect(x - 64, 84, 128, 96);
    }
  } finally {
    ctx.restore();
  }

  // Central safety corridor
  for (const x of [276, 362]) {
    rect(ctx, x, 92, 3, 105, '#243b49');
    rect(ctx, x + 1, 92, 1, 105, '#84a6b3');
  }

  rect(ctx, 75, 199, 490, 1, '#7393a2');
  rect(ctx, 75, 200, 490, 1, '#283f4d');

  for (let x = 78; x < 563; x += 14) {
    rect(ctx, x, 203, 7, 2, '#c0ae7b');
  }

  // Equipment zone markings
  for (const x of [82, 174, 382, 474]) {
    rect(ctx, x, 180, 84, 1, '#718b98');
    rect(ctx, x, 176, 1, 5, '#718b98');
    rect(ctx, x + 83, 176, 1, 5, '#718b98');
  }

  // Direction markings
  for (const x of [120, 520]) {
    rect(ctx, x - 9, 307, 18, 2, '#8da4af');
    rect(ctx, x - 5, 304, 10, 2, '#8da4af');
    rect(ctx, x - 2, 301, 4, 3, '#8da4af');
  }

  label(
    ctx,
    'AUTHORIZED ACCESS ONLY',
    320,
    320,
    '#a2b4bd',
    9
  );

  rect(ctx, 32, 335, 576, 5, '#192d39');
  rect(ctx, 32, 335, 576, 1, '#536a77');
}

// ========================================
// 벽 및 배선
// ========================================

function drawWalls(ctx) {
  rect(ctx, 32, 20, 576, 64, '#263d4d');

  // Industrial wall panels
  for (let x = 32; x < 608; x += 48) {
    rect(ctx, x, 28, 48, 50, '#2b4353');
    rect(ctx, x + 1, 29, 46, 48, '#354d5d');
    rect(ctx, x + 1, 29, 46, 1, '#4c6574');
    rect(ctx, x + 47, 29, 1, 48, '#1d303d');

    rect(ctx, x + 4, 32, 2, 2, '#80949f');
    rect(ctx, x + 42, 73, 2, 2, '#627b89');
  }

  rect(ctx, 32, 20, 576, 6, '#142632');
  rect(ctx, 32, 26, 576, 2, '#536d7e');

  // Overhead cable trays
  const cableColors = [
    '#548cbb',
    '#72a28d',
    '#c5aa68',
    '#9676a8',
    '#8c9ea9'
  ];

  for (const x of [44, 365]) {
    rect(ctx, x - 2, 35, 234, 18, '#172c39');
    rect(ctx, x, 36, 230, 15, '#243946');

    rect(ctx, x, 36, 230, 1, '#738a98');
    rect(ctx, x, 50, 230, 2, '#4d6676');

    cableColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, 38 + i * 2.3, 228, 1.5);
    });

    for (let i = 0; i < 10; i++) {
      const bx = x + 4 + i * 24;

      rect(ctx, bx, 35, 3, 17, '#647d8b');
      rect(ctx, bx, 35, 1, 17, '#9aadb7');
    }
  }


  // Rack identification plates below the cable tray.
  for(const [x,number] of [
    [88,1],[180,2],[388,3],[480,4]
  ]){
    drawCompanyRoomPanel(ctx,x+14,55,44,13,'#506b7b');

    label(ctx,'RACK 0'+number,x+36,62,'#d3e3ea',7);
  }

  // Vertical cable conduits
  for (const x of [118, 210, 418, 510]) {
    rect(ctx, x - 1, 51, 14, 33, '#152a37');
    rect(ctx, x, 51, 12, 32, '#344e5e');

    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cableColors[i];
      ctx.fillRect(x + 1 + i * 2.7, 52, 1.7, 31);
    }

    for (const y of [55, 68, 80]) {
      rect(ctx, x - 1, y, 14, 2, '#78909d');
    }
  }

  // Industrial lighting
  for (const x of [55, 164, 255, 365, 466, 569]) {
    ctx.save();

    try {
      const glow = ctx.createRadialGradient(
        x + 10, 62, 0,
        x + 10, 62, 23
      );

      glow.addColorStop(0, 'rgba(146,218,241,0.23)');
      glow.addColorStop(1, 'rgba(146,218,241,0)');

      ctx.fillStyle = glow;
      ctx.fillRect(x - 13, 39, 46, 39);
    } finally {
      ctx.restore();
    }

    rect(ctx, x - 1, 57, 22, 10, '#172c38');
    rect(ctx, x, 58, 20, 8, '#526e7e');
    rect(ctx, x + 2, 59, 16, 5, '#9acfe0');
    rect(ctx, x + 4, 60, 12, 2, '#d9f6fa');

    rect(ctx, x + 1, 65, 18, 1, '#304a59');
  }

  // Lower wall trim
  rect(ctx, 32, 77, 576, 2, '#526d7b');
  rect(ctx, 32, 79, 576, 5, '#182d3a');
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

  function r(dx, dy, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  }

  const color =
    item.type === 'router' ? '#69b5e8' :
    item.type === 'switch' ? '#62d6bc' :
    '#9eacce';

  // Soft floor shadow
  r(-5, 91, 82, 10, '#293e4a');
  r(-3, 92, 78, 7, '#20323f');
  r(0, 93, 72, 5, '#152631');

  // Cabinet
  r(0, 0, 72, 96, '#101923');
  r(1, 1, 70, 94, '#3c5263');
  r(2, 2, 68, 2, '#718897');
  r(2, 4, 2, 87, '#536b7c');
  r(4, 4, 64, 88, '#15232e');
  r(68, 4, 2, 88, '#233746');

  // Upper metal panel
  r(5, 3, 62, 12, '#354b5a');
  r(6, 4, 60, 1, '#587180');
  r(8, 5, 56, 8, '#1a2e3d');

  label(ctx, item.id, x + 36, y + 9, '#d1e5ef', 7);

  r(9, 13, 54, 2, color);
  r(9, 13, 54, 0.5, '#b5d8e7');

  // Mounting rails
  for (const rail of [6, 63]) {
    r(rail, 16, 3, 74, '#526b7b');
    r(rail, 16, 0.7, 74, '#8095a3');

    for (let i = 0; i < 12; i++) {
      r(rail + 1, 17 + i * 6, 1.5, 2, '#14232d');
    }
  }

  // Six equipment units
  for (let row = 0; row < 6; row++) {
    const sy = 17 + row * 11;

    r(10, sy, 52, 10, '#0b151e');
    r(11, sy + 1, 50, 8, '#394d5c');
    r(12, sy + 1, 48, 0.7, '#718895');
    r(12, sy + 8, 48, 0.7, '#1d303e');

    // Rack screws
    r(11.5, sy + 3.5, 1.2, 1.2, '#a2b2bc');
    r(59.5, sy + 6.5, 1.2, 1.2, '#a2b2bc');

    if (item.type === 'server') {
      // Hot-swappable storage bays
      for (let disk = 0; disk < 5; disk++) {
        const dx = 14 + disk * 8;

        r(dx, sy + 2, 7, 6, '#14232e');
        r(dx + 0.7, sy + 2.7, 5.6, 4.6, '#435967');
        r(dx + 1, sy + 3, 5, 0.6, '#8297a3');
        r(dx + 1, sy + 5, 4, 1.4, '#263b49');
        r(dx + 5, sy + 5, 1, 2, '#9badb6');

        const active =
          Math.floor(time / (220 + disk * 31) + row) % 4 !== 0;

        r(
          dx + 1,
          sy + 7,
          1.5,
          0.8,
          active ? '#64e8a5' : '#2c5449'
        );
      }
    } else {
      const router = item.type === 'router';
      const count = router ? 4 : 8;
      const gap = router ? 9 : 5;

      // Interface ports
      for (let port = 0; port < count; port++) {
        const px = 14 + port * gap;

        r(px, sy + 3.5, 4.5, 4.5, '#8597a2');
        r(px + 0.5, sy + 4, 3.5, 3.5, '#0b1720');

        // Connector contacts
        for (let pin = 0; pin < 3; pin++) {
          r(
            px + 0.9 + pin * 0.9,
            sy + 4.3,
            0.5,
            1.1,
            '#bba46d'
          );
        }

        r(px + 1.5, sy + 6.5, 1.5, 0.8, '#415665');

        const active =
          Math.floor(
            time / (120 + index * 17 + port * 6)
          ) % 4 !== 0;

        r(
          px + 0.5,
          sy + 2,
          1.5,
          1,
          active ? '#62e6a4' : '#29483e'
        );

        // Decorative patch cable connectors
        if (!router && (port + row) % 3 === 0) {
          const cable = [
            '#6599cc',
            '#d5b66d',
            '#73aa91'
          ][(port + row) % 3];

          r(px + 0.7, sy + 5, 3.1, 2.5, cable);
          r(px + 1.6, sy + 7, 1.3, 2, cable);
        }
      }

      if (router) {
        r(51, sy + 3, 3, 4, '#152630');
        r(51.5, sy + 3.5, 2, 2, '#607d8b');
      }
    }

    const blinking =
      Math.floor(time / (160 + row * 37 + index * 20)) % 3 !== 0;

    led(ctx, x + 55, y + sy + 3, '#59efa6', true);
    led(ctx, x + 58, y + sy + 3, '#70cfff', blinking);
    led(
      ctx,
      x + 55,
      y + sy + 6,
      '#e9be66',
      blinking && row % 2 === 0
    );
  }

  // Lower ventilation panel
  r(9, 84, 54, 7, '#243744');
  r(10, 84, 52, 0.7, '#6b8290');

  for (let i = 0; i < 13; i++) {
    r(11 + i * 4, 86, 2.5, 3.5, '#0e202b');
    r(11 + i * 4, 86, 0.5, 3.5, '#607987');
  }

  // Base and feet
  r(3, 91, 66, 3, '#314655');
  r(5, 94, 12, 3, '#0d1720');
  r(55, 94, 12, 3, '#0d1720');

  // Cabinet side highlights
  r(1, 5, 0.8, 84, '#647b89');
  r(70, 5, 1, 84, '#0b1720');
}

// ========================================
// 항온항습기
// ========================================

function drawCooling(ctx, item, time) {
  const x = item.x;
  const y = item.bottom - 72;

  function r(dx, dy, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  }

  // Shadow
  r(-4, 67, 60, 10, '#293e4b');
  r(-2, 69, 56, 6, '#192d39');

  // Metal housing
  r(0, 0, 52, 72, '#415765');
  r(1, 1, 50, 69, '#91a5af');
  r(2, 2, 48, 2, '#c5d4da');
  r(2, 4, 2, 63, '#b4c6ce');
  r(48, 4, 2, 63, '#637d8b');

  r(5, 5, 42, 15, '#506b79');
  r(7, 7, 38, 11, '#102e3b');

  label(ctx, '22 C', x + 26, y + 12, '#80e9ed', 9);

  r(8, 18, 36, 1, '#a7c0c9');

  // Fan housing
  r(5, 22, 42, 37, '#536d7a');
  r(7, 24, 38, 33, '#203744');

  const cx = x + 26;
  const cy = y + 40;

  ctx.save();

  try {
    ctx.fillStyle = '#102630';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(time * 0.003);

    for (let blade = 0; blade < 5; blade++) {
      ctx.rotate(Math.PI * 2 / 5);

      ctx.fillStyle = '#8faab5';
      ctx.beginPath();
      ctx.moveTo(1, 2);
      ctx.lineTo(4, -2);
      ctx.lineTo(13, -5);
      ctx.lineTo(14, 0);
      ctx.lineTo(8, 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#607c8a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b9ced6';
    ctx.fillRect(-2, -2, 4, 4);

  } finally {
    ctx.restore();
  }

  // Protective grille
  for (let i = 0; i < 9; i++) {
    r(7, 25 + i * 3.5, 38, 0.8, '#415b68');
  }

  r(7, 24, 1, 33, '#718b98');
  r(44, 24, 1, 33, '#718b98');

  label(ctx, 'COOL-01', x + 26, y + 63, '#29434f', 7);

  led(ctx, x + 44, y + 62, '#68efad', true);

  r(4, 69, 44, 2, '#405965');
}

// ========================================
// UPS
// ========================================

function drawUPS(ctx, item) {
  const x = item.x;
  const y = item.bottom - 65;

  function r(dx, dy, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  }

  r(-4, 60, 60, 10, '#293e4a');
  r(-2, 62, 56, 6, '#182b37');

  // Cabinet
  r(0, 0, 52, 65, '#101b25');
  r(1, 1, 50, 62, '#3d5363');
  r(2, 2, 48, 1.5, '#728995');
  r(2, 4, 2, 56, '#526c7b');
  r(48, 4, 2, 56, '#1c303e');

  label(ctx, 'UPS-01', x + 26, y + 9, '#d1e3eb', 8);

  // LCD
  r(6, 15, 40, 20, '#14242f');
  r(7, 16, 38, 18, '#112f33');
  r(8, 17, 36, 1, '#315b58');

  label(ctx, '100%', x + 26, y + 24, '#82f0b7', 10);

  // Battery gauge
  r(7, 37, 38, 7, '#162c36');

  for (let i = 0; i < 5; i++) {
    r(9 + i * 7, 38, 5, 5, '#5dc894');
    r(9 + i * 7, 38, 5, 1, '#a0e9c2');
  }

  // Ventilation grille
  r(6, 47, 40, 12, '#243946');

  for (let i = 0; i < 5; i++) {
    r(8, 48 + i * 2, 36, 0.8, '#101f2b');
  }

  led(ctx, x + 44, y + 7, '#60eda5', true);

  r(5, 62, 10, 3, '#101b25');
  r(37, 62, 10, 3, '#101b25');
}

// ========================================
// 네트워크 관제 콘솔
// ========================================

function drawConsole(ctx, item, time) {
  const x = item.x;
  const y = item.bottom - 63;

  function r(dx, dy, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  }

  // Floor shadow
  r(-5, 57, 130, 11, '#293e49');
  r(-2, 59, 124, 7, '#192e3a');

  // Desk frame
  for (const leg of [5, 107]) {
    r(leg, 43, 8, 20, '#172835');
    r(leg + 1, 44, 2, 18, '#506b7a');
  }

  // Work surface
  r(0, 35, 120, 18, '#253d4c');
  r(0, 35, 120, 12, '#718995');
  r(1, 35, 118, 1, '#a3b8c2');
  r(1, 46, 118, 2, '#3e5968');

  for (let i = 0; i < 3; i++) {
    const mx = 3 + i * 39;

    // Monitor stand
    r(mx + 15, 24, 6, 12, '#243643');
    r(mx + 16, 26, 2, 8, '#607b89');
    r(mx + 9, 34, 18, 3, '#21333f');

    // Monitor frame
    r(mx, 0, 36, 28, '#0b1720');
    r(mx + 1, 1, 34, 26, '#415968');
    r(mx + 2, 2, 32, 23, '#102e3b');

    const graphColor = [
      '#66dcba',
      '#62bce8',
      '#e1b86a'
    ][i];

    // Grid
    for (let line = 0; line < 4; line++) {
      r(mx + 3, 5 + line * 5, 30, 0.5, '#244854');
    }

    for (let col = 0; col < 6; col++) {
      r(mx + 4 + col * 5, 5, 0.5, 17, '#1d404d');
    }

    // Monitor heading
    r(mx + 4, 3, 12, 1, graphColor);
    r(mx + 26, 3, 5, 1, '#597e8b');

    if (i === 0) {
      // Traffic waveform
      ctx.save();

      ctx.strokeStyle = graphColor;
      ctx.lineWidth = 0.9;
      ctx.beginPath();

      for (let j = 0; j < 28; j++) {
        const value =
          Math.sin(j * 0.45 + time * 0.002) * 4 +
          Math.cos(j * 0.8 + time * 0.001) * 2;

        const gx = x + mx + 4 + j;
        const gy = y + 13 + value;

        if (j === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }

      ctx.stroke();
      ctx.restore();

    } else if (i === 1) {
      // Network utilization
      for (let j = 0; j < 9; j++) {
        const h = 4 + Math.abs(
          Math.sin(j * 0.8 + time * 0.001)
        ) * 11;

        r(mx + 4 + j * 3, 22 - h, 2, h, graphColor);
      }

    } else {
      // Decorative event log
      for (let j = 0; j < 5; j++) {
        r(mx + 4, 7 + j * 3, 2, 1.5, graphColor);
        r(mx + 8, 7 + j * 3, 16 + j % 3 * 3, 1, '#628e9c');
      }
    }

    led(ctx, x + mx + 31, y + 25, '#63e5b2', true);
  }

  // Keyboard
  r(39, 38, 41, 9, '#142630');
  r(40, 39, 39, 7, '#354c59');

  for (let row = 0; row < 3; row++) {
    for (let key = 0; key < 12; key++) {
      r(
        41 + key * 3,
        39.5 + row * 2,
        2.2,
        1.4,
        '#8196a0'
      );
    }
  }

  r(52, 44, 15, 1.5, '#b1c0c7');

  // Mouse and pad
  r(84, 37, 11, 10, '#405965');
  r(87, 38, 5, 8, '#1b303c');
  r(89, 39, 1, 3, '#91a7b0');

  label(ctx, 'NOC-01', x + 60, y + 50, '#c2d8e1', 7);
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