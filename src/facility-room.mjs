import { drawCompanyFloor, drawCompanyRoomSprite, drawCompanyRoomMat, drawCompanyServiceZone } from './office-expansion.mjs';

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

  function draw(ctx, player, drawPlayer, characterLayers = null) {
    ctx.save();

    try {
      const restroom = id === 'restroom';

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

      function oval(x, y, rx, ry, color) {
        for (let dy = -ry; dy < ry; dy += 0.5) {
          const ratio = (dy + 0.25) / ry;
          const half = rx * Math.sqrt(
            Math.max(0, 1 - ratio * ratio)
          );

          rect(x - half, y + dy, half * 2, 0.5, color);
        }
      }

      function shadow(x, y, w, h) {
        rect(x - 3, y, w + 6, h, '#00000010');
        rect(x - 1, y + 1, w + 2, h - 2, '#00000018');
        rect(x + 1, y + 2, w - 2, h - 4, '#00000020');
      }

      function metal(x, y, w, h) {
        rect(x, y, w, h, '#637880');
        rect(x + 1, y + 1, w - 2, h - 2, '#b0bfc3');
        rect(x + 2, y + 2, w - 4, 1, '#e1e8e9');
        rect(x + 2, y + h - 3, w - 4, 2, '#879ba2');
      }

      // Room shell
      rect(0, 0, 640, 360, '#1b252e');
      rect(32, 20, 576, 320, palette.floor);
      rect(32, 20, 576, 64, palette.wall);

      // Wall panels
      for (let x = 32; x < 608; x += 32) {
        rect(x, 27, 1, 50, '#00000018');
        rect(x + 1, 27, 1, 50, '#ffffff30');

        if (restroom) {
          rect(x, 51, 32, 1, '#00000018');
          rect(x, 52, 32, 1, '#ffffff30');
        }
      }

      rect(32, 20, 576, 5, palette.trim);
      rect(32, 25, 576, 2, '#ffffff40');
      rect(32, 77, 576, 2, '#ffffff35');
      rect(32, 79, 576, 5, palette.trim);

      // Detailed floor tiles
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 18; col++) {
          const x = 32 + col * 32;
          const y = 84 + row * 32;

          rect(
            x, y, 32, 32,
            (row + col) % 2 ? palette.floor : palette.tile
          );

          rect(x, y, 32, 0.8, '#ffffff45');
          rect(x, y, 0.8, 32, '#ffffff25');
          rect(x, y + 31, 32, 1, '#00000020');
          rect(x + 31, y, 1, 32, '#00000018');

          if (restroom) {
            rect(x + 4, y + 4, 24, 0.5, '#ffffff20');
          }
        }
      }


      if(restroom){
        drawCompanyFloor(ctx,32,84,576,256,4,4);

        drawCompanyServiceZone(
          ctx,40,92,234,65,0,4,'#b8cfd3'
        );

        drawCompanyServiceZone(
          ctx,374,162,214,138,0,4,'#aebfc7'
        );

        drawCompanyRoomMat(
          ctx,50,144,204,14,'#65838a','#9eb8bd'
        );
      }else{
        drawCompanyFloor(ctx,32,84,576,256,0,12);

        // The kitchen and buffet use washable tiles.
        drawCompanyServiceZone(
          ctx,40,88,228,68,0,4,'#b3c1be'
        );

        drawCompanyServiceZone(
          ctx,390,88,204,68,0,4,'#b3c1be'
        );

        // Dining bays keep the main aisle clear.
        for(const x of [74,412]){
          for(const y of [158,246]){
            drawCompanyRoomMat(
              ctx,x,y,148,76,'#9c8b71','#c3b49a'
            );
          }
        }
      }

      // Wall contact shadow
      for (let i = 0; i < 8; i++) {
        rect(
          32, 84 + i * 2, 576, 2,
          `rgba(30,45,50,${0.12 - i * 0.014})`
        );
      }

      // Exit door
      rect(284, 20, 72, 64, palette.trim);
      rect(288, 22, 64, 62, '#344851');
      rect(291, 25, 58, 55, '#82959c');
      rect(294, 28, 52, 50, '#9cabb0');

      rect(298, 40, 44, 20, '#526b76');
      rect(300, 42, 40, 16, '#b1cdd3');
      rect(301, 43, 38, 2, '#e2f0f2');

      rect(336, 64, 7, 2, '#e1d4b3');
      rect(336, 64, 2, 6, '#b7ad92');

      rect(292, 26, 56, 11, '#29473e');
      text('EXIT', 320, 31.5, 9, '#b3efcb');

      // Room sign
      shadow(64, 68, 192, 7);
      rect(64, 30, 192, 42, '#35474f');
      rect(66, 32, 188, 38, '#4d646c');
      rect(68, 34, 184, 1, '#a8b9be');

      text(title, 160, 44, 12, '#eef4f1');
      text(subtitle, 160, 59, 8, '#c0d5d7');

      // Window
      rect(392, 30, 180, 42, '#647c85');
      rect(394, 32, 176, 38, '#dbe5e5');
      rect(397, 35, 170, 32, '#b7d7df');

      if (restroom) {
        // Frosted privacy glass
        for (let y = 36; y < 67; y += 4) {
          rect(397, y, 170, 1, '#ffffff35');
        }
      } else {
        // Distant city scenery
        for (let i = 0; i < 8; i++) {
          const bh = 8 + (i * 7) % 15;
          const bx = 399 + i * 21;

          rect(bx, 67 - bh, 18, bh, '#91afb8');

          for (let j = 0; j < 3; j++) {
            rect(bx + 3 + j * 4, 69 - bh, 2, 3, '#d5e4e7');
          }
        }
      }

      for (let x = 425; x < 565; x += 40) {
        rect(x, 35, 3, 32, '#dce7e8');
      }

      rect(397, 49, 170, 2, '#dce7e8');
      rect(390, 70, 184, 4, '#a4b5ba');

      // Wall lighting
      for (const x of [48, 272, 370, 590]) {
        rect(x - 5, 32, 10, 24, '#82979f');
        rect(x - 3, 34, 6, 20, '#e1e8e3');
        rect(x - 2, 36, 4, 16, '#f8f9e9');
      }

      const layers = objects.map(obj => ({
        depth: obj.y + obj.height,

        draw() {
          const { x, y, width: w, height: h } = obj;

          shadow(x, y + h - 3, w, 9);

          switch (obj.type) {
            case 'counter': {
              // Stainless steel buffet counter
              metal(x, y, w, h);
              rect(x + 3, y + 3, w - 6, h - 12, '#879da4');

              const foods = [
                '#e5ddc2',
                '#799b61',
                '#bc7550',
                '#d8b76f',
                '#8da36b',
                '#b98363'
              ];

              let index = 0;

              for (let px = x + 8; px + 22 < x + w; px += 30) {
                metal(px, y + 6, 24, 21);
                rect(px + 3, y + 9, 18, 15, '#52666c');
                rect(px + 4, y + 10, 16, 13, foods[index % foods.length]);

                for (let i = 0; i < 7; i++) {
                  rect(
                    px + 5 + (i * 7) % 13,
                    y + 11 + (i * 5) % 10,
                    2.5, 2,
                    i % 2 ? '#ffffff35' : '#00000020'
                  );
                }

                rect(px + 17, y + 8, 2, 12, '#dce5e5');
                index++;
              }

              // Glass sneeze guard
              rect(x + 4, y + 2, w - 8, 3, '#d4eef0');
              rect(x + 5, y + 3, w - 10, 1, '#ffffff90');

              for (let px = x + 5; px < x + w - 4; px += 48) {
                rect(px, y + 3, 2, 27, '#d5e3e5');
              }

              rect(x + 3, y + h - 9, w - 6, 6, '#526b74');
              text('FOOD SERVICE', x + w / 2, y + h - 6, 6, '#e0eeee');
              break;
            }

            case 'kitchen':
              metal(x, y, w, h);
              rect(x + 4, y + 4, w - 8, h - 10, '#9caeb3');

              // Cooking equipment
              for (let px = x + 10; px + 18 < x + w; px += 28) {
                rect(px, y + 6, 20, 21, '#46575d');

                oval(px + 10, y + 15, 8, 8, '#283b43');
                oval(px + 10, y + 15, 6, 6, '#65777d');
                oval(px + 10, y + 15, 4, 4, '#34484f');

                rect(px + 4, y + 24, 3, 2, '#b3c4c8');
                rect(px + 13, y + 24, 3, 2, '#c67f62');
              }

              rect(x + 4, y + h - 8, w - 8, 5, '#6a818a');
              break;

            case 'table':
              rect(x + 7, y + h - 4, 5, 7, '#58666b');
              rect(x + w - 12, y + h - 4, 5, 7, '#58666b');

              rect(x, y, w, h, '#80654c');
              rect(x + 2, y + 2, w - 4, h - 6, '#c6a17c');
              rect(x + 3, y + 3, w - 6, 1, '#e6c5a1');

              for (let i = 0; i < 5; i++) {
                rect(x + 5, y + 6 + i * 5, w - 10, 0.5, '#b38c67');
              }


              // Table edge and laminated wood detailing.
              rect(x+4,y+4,w-8,2,'#eddebe');

              rect(x+4,y+h-6,w-8,3,'#81664d');

              for(let px=x+8;px<x+w-8;px+=9){
                rect(px,y+h-5,1,1,'#b89470');
              }

              // Dining trays
              for (const px of [x + 10, x + w - 30]) {
                rect(px, y + 8, 20, 18, '#8b9794');
                rect(px + 1, y + 9, 18, 16, '#dce4de');

                oval(px + 7, y + 16, 5, 5, '#f2f1e7');
                oval(px + 7, y + 16, 3, 3, '#c6b887');

                rect(px + 13, y + 11, 4, 5, '#91a775');
                rect(px + 13, y + 18, 4, 5, '#b98460');
                rect(px + 2, y + 22, 9, 1, '#84999c');
              }

              break;

            case 'chair':
              rect(x + 4, y + h - 2, 4, 5, '#45595d');
              rect(x + w - 8, y + h - 2, 4, 5, '#45595d');

              rect(x, y, w, h, '#52686b');
              rect(x + 2, y + 2, w - 4, h - 4, '#91aba8');
              rect(x + 4, y + 4, w - 8, h - 8, '#a3bab6');

              rect(x + 2, y + 2, w - 4, 4, '#617e7e');
              rect(x + 4, y + 3, w - 8, 1, '#c4d6d0');
              break;

            case 'sink': {
              // Keep the original interaction footprint.
              if(drawCompanyRoomSprite(
                ctx,'sink',x,y-12,w,h+12
              )){
                rect(x+w-8,y+8,5,8,'#79aaa5');
                rect(x+w-7,y+6,3,3,'#e0eeee');
                break;
              }

              // Ceramic basin
              const cx = x + w / 2;

              metal(x, y, w, h);
              rect(x + 2, y + 2, w - 4, h - 6, '#f1f4ef');

              oval(cx, y + 18, w / 2 - 6, 11, '#a6bcc1');
              oval(cx, y + 17, w / 2 - 8, 9, '#d9e7e7');
              oval(cx, y + 18, w / 2 - 12, 6, '#c1d6da');

              // Drain
              oval(cx, y + 21, 3, 2, '#647c85');
              rect(cx - 1, y + 20, 2, 1, '#cbd9dc');

              // Chrome faucet
              metal(cx - 4, y + 2, 8, 5);
              metal(cx - 2, y + 3, 4, 9);
              metal(cx - 2, y + 9, 8, 3);

              // Soap dispenser
              rect(x + w - 10, y + 4, 6, 8, '#8ab6ad');
              rect(x + w - 9, y + 2, 4, 3, '#dce7e2');
              rect(x + w - 10, y + 2, 6, 1, '#dce7e2');
              break;
            }

            case 'stall': {
              const cx = x + w / 2;

              // Privacy partition
              rect(x, y, w, h, '#b2c3c5');
              rect(x + 5, y + 5, w - 10, h - 10, '#c5d5d5');

              for (let yy = y + 8; yy < y + h - 8; yy += 16) {
                rect(x + 5, yy, w - 10, 1, '#a8bdbf');
              }

              rect(x, y, 5, h, '#637d84');
              rect(x + 1, y + 1, 1, h - 2, '#c0d1d3');

              rect(x + w - 5, y, 5, h, '#637d84');
              rect(x + w - 4, y + 1, 1, h - 2, '#c0d1d3');

              rect(x + 5, y, w - 10, 5, '#637d84');

              // Toilet tank
              if(!drawCompanyRoomSprite(
                ctx,'toilet',cx-15,y+8,30,61
              )){
              rect(cx - 12, y + 10, 24, 15, '#9fb6bb');
              rect(cx - 11, y + 11, 22, 13, '#edf3ef');
              rect(cx - 10, y + 12, 20, 2, '#ffffff');

              rect(cx + 6, y + 15, 3, 2, '#829da5');

              // Toilet bowl
              oval(cx, y + 34, 13, 15, '#9eb6bc');
              oval(cx, y + 32, 12, 13, '#edf3ef');
              oval(cx, y + 32, 8, 9, '#b3cbd0');
              oval(cx, y + 34, 5, 5, '#d0e1e3');


              }

              // Toilet paper holder
              metal(x + 8, y + 45, 8, 10);
              rect(x + 9, y + 46, 6, 8, '#f1f2e9');

              // Door
              rect(x + 5, y + h - 13, w - 10, 13, '#819ca2');
              rect(x + 6, y + h - 12, w - 12, 1, '#d2dfe0');
              rect(x + w - 15, y + h - 8, 6, 3, '#e1e8e6');

              rect(x + 9, y + h - 9, 3, 4, '#79ba9b');
              break;
            }

            case 'mirror':
              metal(x, y, w, h);
              rect(x + 3, y + 3, w - 6, h - 6, '#c8e0e5');

              for (let i = 0; i < 3; i++) {
                rect(
                  x + 5 + i * 3,
                  y + 5,
                  1.5,
                  h - 10,
                  '#ffffff40'
                );
              }

              break;

            case 'dryer':
              metal(x, y, w, h);
              rect(x + 4, y + 4, w - 8, h - 8, '#dce7e5');

              rect(x + 7, y + 7, w - 14, 4, '#edf3ef');
              rect(x + 8, y + h - 9, w - 16, 5, '#435b64');

              for (let px = x + 10; px < x + w - 9; px += 3) {
                rect(px, y + h - 8, 1, 3, '#849ca3');
              }

              rect(x + w / 2 - 1, y + 5, 2, 2, '#73d7a7');
              break;

            case 'plant':
              if(drawCompanyRoomSprite(
                ctx,'plant',x-2,y-22,32,46
              ))break;

              rect(x + 5, y + 8, 18, 16, '#8b7863');
              rect(x + 7, y + 10, 14, 13, '#c0b49d');
              rect(x + 8, y + 11, 2, 11, '#e0d4ba');

              rect(x + 3, y + 7, 22, 5, '#d1c3a9');
              rect(x + 6, y + 8, 16, 2, '#655644');

              rect(x + 13, y - 18, 2, 27, '#426e48');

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
      }));

      if (Array.isArray(characterLayers)) {
        for (const layer of characterLayers) {
          if (
            Number.isFinite(layer?.depth) &&
            typeof layer.draw === 'function'
          ) {
            layers.push(layer);
          }
        }
      } else if (player && typeof drawPlayer === 'function') {
        layers.push({
          depth: player.y + (player.height ?? 48),
          draw: drawPlayer
        });
      }

      layers.sort((a, b) => a.depth - b.depth);

      for (const layer of layers) layer.draw();

      rect(32, 335, 576, 5, palette.trim);
      rect(32, 335, 576, 1, '#ffffff40');

    } finally {
      ctx.restore();
    }
  }

  return Object.freeze({
    spawn,
    doors,
    furniture: objects,
    collision,
    draw
  });
}