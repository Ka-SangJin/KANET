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

  // Room shell
  rect(0, 0, 640, 360, '#171e28');
  rect(32, 20, 576, 320, '#d8cfc0');
  rect(32, 20, 576, 64, '#a9b6bf');
  rect(32, 78, 576, 6, '#657583');

  // Floor tiles
  for (let y = 84; y < 340; y += 32) {
    for (let x = 32; x < 608; x += 32) {
      const alternate = ((x - 32) / 32 + (y - 84) / 32) % 2;

      rect(
        x, y, 31, Math.min(31, 340 - y),
        alternate ? '#c9c2b6' : '#d4cdc1'
      );
    }
  }

  // Carpet
  rect(158, 140, 324, 156, '#455967');
  rect(164, 146, 312, 144, '#536b78');
  rect(170, 152, 300, 132, '#607987');

  // Exit door
  rect(284, 20, 72, 64, '#53616c');
  rect(288, 24, 64, 60, '#34444e');
  rect(294, 30, 52, 48, '#526773');
  rect(338, 54, 4, 5, '#e0bf75');

  text('EXIT', 320, 16, 9, '#b5d9bd');

  // Presentation display
  rect(92, 30, 156, 42, '#26313b');
  rect(97, 35, 146, 32, '#152c3d');

  text('NETWORK OPERATIONS', 170, 47, 9, '#8ed8ef');
  text('TEAM BRIEFING', 170, 60, 8, '#d6e9f2');

  // Whiteboard
  rect(392, 30, 154, 42, '#677781');
  rect(396, 34, 146, 34, '#edf0eb');

  rect(407, 42, 26, 10, '#5e8197');
  rect(455, 42, 26, 10, '#5e8197');
  rect(503, 42, 26, 10, '#5e8197');
  rect(433, 46, 22, 2, '#74848b');
  rect(481, 46, 22, 2, '#74848b');
  rect(419, 59, 96, 2, '#a3b5ba');

  // Wall clock
  rect(564, 30, 24, 24, '#56616c');
  rect(568, 34, 16, 16, '#f3f1df');
  rect(575, 36, 2, 7, '#35414c');
  rect(575, 42, 6, 2, '#35414c');

  const objects = [];

  // Conference table
  objects.push({
    depth: MEETING_TABLE.y + MEETING_TABLE.height,
    draw() {
      const { x, y, width, height } = MEETING_TABLE;

      rect(x + 4, y + 6, width, height, '#34434b');
      rect(x, y, width, height, '#654b3a');
      rect(x + 4, y + 4, width - 8, height - 10, '#aa805a');
      rect(x + 8, y + 8, width - 16, 4, '#c19a70');
      rect(x + 8, y + height - 12, width - 16, 5, '#79583e');

      // Documents and laptops
      for (const px of [220, 340, 400]) {
        rect(px, y + 18, 24, 16, '#e4e6de');
        rect(px + 4, y + 22, 16, 2, '#8c9da2');
        rect(px + 4, y + 27, 12, 2, '#8c9da2');
      }

      rect(280, y + 15, 38, 24, '#303b45');
      rect(284, y + 18, 30, 16, '#4d899c');
      rect(277, y + 39, 44, 7, '#687681');

      // Conference microphone
      rect(316, y + 48, 8, 6, '#26343c');
      rect(319, y + 38, 2, 12, '#26343c');
      rect(319, y + 37, 8, 3, '#26343c');
    }
  });

  for (const chair of MEETING_CHAIRS) {
    objects.push({
      depth: chair.y + chair.height,
      draw() {
        const { x, y, width, height } = chair;

        rect(x + 4, y + height - 2, 4, 7, '#343e46');
        rect(x + width - 8, y + height - 2, 4, 7, '#343e46');
        rect(x, y, width, height, '#364650');
        rect(x + 4, y + 4, width - 8, height - 8, '#647d89');
        rect(x + 4, y + 2, width - 8, 4, '#8298a2');
      }
    });
  }

  for (const plant of plants) {
    objects.push({
      depth: plant.y + plant.height,
      draw() {
        const { x, y } = plant;

        rect(x + 6, y + 8, 16, 16, '#997454');
        rect(x + 4, y + 8, 20, 4, '#bd9368');
        rect(x + 12, y - 14, 4, 24, '#376e4a');
        rect(x + 2, y - 8, 12, 10, '#48895a');
        rect(x + 14, y - 13, 12, 12, '#5b9e67');
        rect(x + 8, y - 20, 12, 12, '#75b87a');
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

  ctx.restore();
}