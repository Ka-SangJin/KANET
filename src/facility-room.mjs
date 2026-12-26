export function createFacilityRoom({
  id,
  title,
  subtitle,
  palette,
  furniture
}) {
  const spawn = Object.freeze({
    x: 304,
    y: 102,
    direction: 'down'
  });

  const doors = Object.freeze([
    Object.freeze({
      id: `${id}-hallway`,
      mapId: id,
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

  const objects = Object.freeze(
    furniture.map(item => Object.freeze({ ...item }))
  );

  function collision(x, y) {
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

    return objects.some(obj =>
      feet.x < obj.x + obj.width &&
      feet.x + feet.width > obj.x &&
      feet.y < obj.y + obj.height &&
      feet.y + feet.height > obj.y
    );
  }

  function draw(ctx, player, drawPlayer) {
    ctx.save();

    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }

    function text(value, x, y, size, color) {
      ctx.font = `bold ${size}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }

    rect(0, 0, 640, 360, '#1b252e');
    rect(32, 20, 576, 320, palette.floor);
    rect(32, 20, 576, 64, palette.wall);
    rect(32, 78, 576, 6, palette.trim);

    for (let y = 84; y < 340; y += 32) {
      for (let x = 32; x < 608; x += 32) {
        rect(
          x, y, 31, Math.min(31, 340 - y),
          ((x - 32) / 32 + (y - 84) / 32) % 2
            ? palette.floor
            : palette.tile
        );
      }
    }

    rect(284, 20, 72, 64, palette.trim);
    rect(288, 24, 64, 60, '#35464e');
    rect(294, 30, 52, 48, '#657981');
    rect(338, 54, 4, 5, '#dfbd76');

    text('EXIT', 320, 16, 9, '#b9e1c7');

    rect(64, 30, 192, 42, '#35474f');

    text(title, 160, 47, 12, '#eef4f1');
    text(subtitle, 160, 61, 8, '#c0d5d7');

    rect(392, 30, 180, 42, '#657b84');
    rect(397, 35, 170, 32, '#d7e7e9');

    for (let x = 425; x < 565; x += 40) {
      rect(x, 35, 3, 32, '#829ba3');
    }

    const layers = objects.map(obj => ({
      depth: obj.y + obj.height,
      draw() {
        const { x, y, width: w, height: h } = obj;

        rect(x + 3, y + 4, w, h, '#89918e');

        switch (obj.type) {
          case 'counter':
            rect(x, y, w, h, '#56686f');
            rect(x + 3, y + 3, w - 6, h - 8, '#a6b5b8');

            for (let px = x + 8; px + 20 < x + w; px += 30) {
              rect(px, y + 6, 22, 18, '#48595e');
              rect(px + 3, y + 9, 16, 12, '#c3b183');
              rect(px + 5, y + 11, 12, 8, '#7e9b63');
            }

            break;

          case 'kitchen':
            rect(x, y, w, h, '#6d7d83');
            rect(x + 4, y + 4, w - 8, h - 8, '#b5c2c5');

            for (let px = x + 10; px + 12 < x + w; px += 24) {
              rect(px, y + 8, 12, 12, '#39474c');
              rect(px + 3, y + 11, 6, 6, '#77878b');
            }

            break;

          case 'table':
            rect(x, y, w, h, '#80654c');
            rect(x + 4, y + 4, w - 8, h - 8, '#c6a17c');

            for (const px of [x + 10, x + w - 30]) {
              rect(px, y + 8, 20, 14, '#e4e5db');
              rect(px + 4, y + 11, 12, 8, '#a4ad89');
            }

            break;

          case 'chair':
            rect(x, y, w, h, '#52686b');
            rect(x + 3, y + 3, w - 6, h - 6, '#91aba8');
            break;

          case 'sink':
            rect(x, y, w, h, '#71868d');
            rect(x + 3, y + 3, w - 6, h - 6, '#edf3ef');
            rect(x + 8, y + 8, w - 16, h - 14, '#9ebac2');
            rect(x + w / 2 - 2, y + 3, 4, 8, '#63777d');
            rect(x + w / 2 - 2, y + h - 10, 4, 4, '#52676e');
            break;

          case 'stall':
            rect(x, y, w, h, '#b2c3c5');
            rect(x, y, 5, h, '#637d84');
            rect(x + w - 5, y, 5, h, '#637d84');
            rect(x + 5, y, w - 10, 5, '#637d84');

            rect(x + w / 2 - 11, y + 10, 22, 14, '#edf3ef');
            rect(x + w / 2 - 10, y + 23, 20, 18, '#dce9e7');
            rect(x + w / 2 - 6, y + 26, 12, 11, '#9eb9c1');

            rect(x + 5, y + h - 7, w - 10, 7, '#839da2');
            rect(x + w - 14, y + h - 6, 4, 4, '#d8e0d9');
            break;

          case 'mirror':
            rect(x, y, w, h, '#607c85');
            rect(x + 3, y + 3, w - 6, h - 6, '#c8e0e5');
            rect(x + 7, y + 5, 4, h - 10, '#e5f1f1');
            break;

          case 'dryer':
            rect(x, y, w, h, '#697f85');
            rect(x + 4, y + 4, w - 8, h - 8, '#d8e4e2');
            rect(x + 8, y + h - 9, w - 16, 4, '#465b62');
            break;

          case 'plant':
            rect(x + 6, y + 8, 16, 16, '#98704f');
            rect(x + 12, y - 12, 4, 22, '#376b47');
            rect(x + 2, y - 8, 12, 10, '#579461');
            rect(x + 14, y - 13, 12, 12, '#65a36c');
            rect(x + 8, y - 20, 12, 12, '#82b880');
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

    for (const layer of layers) layer.draw();

    ctx.restore();
  }

  return Object.freeze({
    spawn,
    doors,
    furniture: objects,
    collision,
    draw
  });
}