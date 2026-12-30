import { drawCompanyFloor, drawCompanyRoomSprite, drawCompanyRoomPanel } from './office-expansion.mjs';

export const CEO_OFFICE_SPAWN = Object.freeze({
  x: 304,
  y: 102,
  direction: 'down'
});

export const CEO_OFFICE_DOORS = Object.freeze([
  Object.freeze({
    id: 'ceo-office-hallway',
    mapId: 'ceo-office',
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

export const CEO_OFFICE_FURNITURE = Object.freeze([
  { id: 'CEO-DESK', type: 'desk', x: 100, y: 148, width: 160, height: 54 },
  { id: 'CEO-CHAIR', type: 'chair', x: 164, y: 104, width: 32, height: 30 },
  { id: 'VISITOR-01', type: 'chair', x: 108, y: 218, width: 32, height: 28 },
  { id: 'VISITOR-02', type: 'chair', x: 204, y: 218, width: 32, height: 28 },
  { id: 'BOOKSHELF', type: 'shelf', x: 48, y: 96, width: 40, height: 92 },
  { id: 'SOFA-01', type: 'sofa', x: 412, y: 120, width: 152, height: 42 },
  { id: 'SOFA-02', type: 'sofa', x: 412, y: 252, width: 152, height: 42 },
  { id: 'TABLE-01', type: 'table', x: 442, y: 193, width: 92, height: 30 },
  { id: 'CABINET', type: 'cabinet', x: 90, y: 284, width: 144, height: 32 },
  { id: 'PLANT-01', type: 'plant', x: 44, y: 302, width: 24, height: 24 },
  { id: 'PLANT-02', type: 'plant', x: 572, y: 94, width: 24, height: 24 },
  { id: 'PLANT-03', type: 'plant', x: 572, y: 302, width: 24, height: 24 }
].map(Object.freeze));

export function checkCEOOfficeCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 32 ||
    x + 32 > 608 ||
    y < 44 ||
    y + 48 > 340
  ) return true;

  return CEO_OFFICE_FURNITURE.some(obj =>
    x + 8 < obj.x + obj.width &&
    x + 24 > obj.x &&
    y + 40 < obj.y + obj.height &&
    y + 48 > obj.y
  );
}

export function drawCEOOffice(ctx, player, drawPlayer) {
  ctx.save();

  try {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }

    function text(value, x, y, size, color) {
      ctx.font = `bold ${size}px "Malgun Gothic", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }

    function shadow(x, y, w, h) {
      rect(x - 3, y, w + 6, h, '#00000012');
      rect(x - 1, y + 1, w + 2, h - 2, '#00000020');
      rect(x + 1, y + 2, w - 2, h - 4, '#00000025');
    }

    function wood(x, y, w, h) {
      rect(x, y, w, h, '#51392a');
      rect(x + 1, y + 1, w - 2, h - 2, '#96704c');
      rect(x + 2, y + 2, w - 4, 1, '#c5a17a');

      for (let i = 5; i < h - 2; i += 4) {
        rect(x + 3, y + i, w - 6, 0.5, '#795638');
      }

      rect(x + 2, y + h - 2, w - 4, 1, '#67482f');
    }

    function gold(x, y, w, h) {
      rect(x, y, w, h, '#9b773c');
      rect(x + 1, y + 1, w - 2, h - 2, '#d9b96e');
      rect(x + 1, y + 1, w - 2, 1, '#f0d99a');
    }

    function carpet(x, y, w, h, base, inner) {
      shadow(x, y + h - 3, w, 8);

      rect(x, y, w, h, '#352d2e');
      rect(x + 3, y + 3, w - 6, h - 6, '#b69a65');
      rect(x + 5, y + 5, w - 10, h - 10, base);
      rect(x + 9, y + 9, w - 18, h - 18, '#c1a475');
      rect(x + 10, y + 10, w - 20, h - 20, inner);

      for (let yy = y + 12; yy < y + h - 11; yy += 4) {
        rect(x + 12, yy, w - 24, 0.5, '#ffffff0c');
      }

      for (const xx of [x + 6, x + w - 12]) {
        for (const yy of [y + 6, y + h - 12]) {
          rect(xx, yy, 6, 6, '#c6ac79');
          rect(xx + 2, yy + 2, 2, 2, base);
        }
      }
    }

    // Room shell
    rect(0, 0, 640, 360, '#19232d');
    rect(32, 20, 576, 320, '#72553e');
    rect(32, 20, 576, 64, '#35434c');

    // Premium walnut wall panels
    for (let x = 32; x < 608; x += 48) {
      rect(x, 27, 47, 50, '#414d53');
      rect(x + 3, 30, 41, 44, '#505b60');
      rect(x + 4, 31, 39, 1, '#758087');
      rect(x + 3, 30, 1, 44, '#a08b65');
    }

    rect(32, 20, 576, 5, '#25323a');
    rect(32, 25, 576, 2, '#c1a36d');
    rect(32, 77, 576, 2, '#d3b77e');
    rect(32, 79, 576, 5, '#554936');

    // Detailed wooden floor
    const planks = [
      '#ac8a65',
      '#b39370',
      '#a58360',
      '#b99a76',
      '#ad8e6d'
    ];

    for (let row = 0; row < 16; row++) {
      const y = 84 + row * 16;
      const offset = row % 2 ? 32 : 0;

      for (let x = 32 - offset; x < 608; x += 64) {
        const left = Math.max(32, x);
        const right = Math.min(608, x + 63);
        const w = right - left;

        if (w <= 0) continue;

        const index = Math.abs(row * 7 + x) % planks.length;

        rect(left, y, w, 15, planks[index]);
        rect(left, y, w, 0.7, '#d2b594');
        rect(left, y + 14, w, 1, '#8b6b4d');

        if (w > 10) {
          for (let i = 0; i < 3; i++) {
            rect(
              left + 3,
              y + 4 + i * 3,
              w - 6,
              0.5,
              '#8c6c4d60'
            );
          }
        }
      }
    }


    if(drawCompanyFloor(ctx,32,84,576,256,0,12)){
      rect(32,84,576,256,'#4a2f1420');
    }

    // Wall contact shadow
    for (let i = 0; i < 8; i++) {
      rect(
        32, 84 + i * 2, 576, 2,
        `rgba(35,26,20,${0.15 - i * 0.018})`
      );
    }

    // Executive office sign
    shadow(58, 69, 202, 7);

    rect(56, 26, 206, 48, '#242e34');
    gold(58, 28, 202, 44);
    rect(61, 31, 196, 38, '#303b43');

    text('CEO OFFICE', 159, 43, 15, '#e8d5a3');
    rect(91, 51, 136, 0.8, '#ad9669');
    text('가상진 대표이사', 159, 61, 10, '#f0e8d5');

    // Hallway door
    rect(284, 20, 72, 64, '#253039');
    wood(288, 22, 64, 62);
    wood(293, 27, 54, 52);

    rect(299, 40, 42, 21, '#60472f');
    rect(301, 42, 38, 17, '#ad8960');
    rect(302, 43, 36, 1, '#d1ad83');

    gold(335, 61, 8, 4);
    rect(335, 63, 2, 6, '#b99a58');

    rect(292, 25, 56, 11, '#31473e');
    text('EXIT', 320, 30.5, 8, '#cce1d5');

    // Panoramic city window
    shadow(390, 69, 190, 7);

    rect(388, 26, 194, 48, '#263741');
    gold(390, 28, 190, 44);
    rect(395, 33, 180, 34, '#b4d1df');
    rect(395, 33, 180, 12, '#d0e4ec');

    for (let i = 0; i < 9; i++) {
      const bx = 397 + i * 19;
      const bh = 9 + (i * 7) % 22;

      rect(bx, 67 - bh, 16, bh, '#839da9');
      rect(bx + 1, 68 - bh, 14, 1, '#b8cdd5');

      for (let yy = 70 - bh; yy < 65; yy += 6) {
        for (let j = 0; j < 3; j++) {
          rect(bx + 3 + j * 4, yy, 2, 3, '#d0e0e5');
        }
      }
    }

    for (let x = 430; x < 575; x += 36) {
      rect(x, 33, 3, 34, '#536876');
      rect(x + 1, 33, 1, 34, '#b9ccd3');
    }

    rect(395, 49, 180, 3, '#536876');
    rect(396, 34, 178, 1, '#ffffff90');
    rect(389, 70, 192, 4, '#a48a5f');


    // Gold framed wall insets.
    drawCompanyRoomPanel(ctx,39,29,12,40,'#8a7654');
    drawCompanyRoomPanel(ctx,589,29,12,40,'#8a7654');

    // Warm wall lighting
    for (const x of [44, 272, 368, 594]) {
      rect(x - 6, 31, 12, 30, '#e7c78c10');
      gold(x - 4, 35, 8, 22);
      rect(x - 2, 37, 4, 18, '#fff0c9');
    }

    // Executive and visitor carpets
    carpet(88, 138, 190, 124, '#493b43', '#68515a');
    carpet(396, 108, 184, 198, '#354d5b', '#526f7d');

    // Furniture
    const layers = CEO_OFFICE_FURNITURE.map(obj => ({
      depth: obj.y + obj.height,

      draw() {
        const { x, y, width: w, height: h } = obj;

        shadow(x, y + h - 3, w, 9);

        switch (obj.type) {
          case 'desk':
            // Solid walnut executive desk
            wood(x, y, w, h);
            wood(x + 3, y + 3, w - 6, 33);

            rect(x + 6, y + 37, w - 12, 13, '#5c402d');
            rect(x + 9, y + 39, w - 18, 9, '#805b3c');
            rect(x + 9, y + 39, w - 18, 1, '#c3a077');

            for (const dx of [8, w - 20]) {
              wood(x + dx, y + 37, 12, 14);
              gold(x + dx + 3, y + 41, 6, 3);
            }


            // Finished executive desk front.
            for(const px of [x+20,x+82]){
              rect(px,y+38,58,11,'#49382d');
              rect(px+2,y+40,54,7,'#916c49');
              rect(px+3,y+40,52,1,'#d3b185');
              gold(px+24,y+43,10,2);
            }

            // Leather desk pad
            rect(x + 64, y + 5, 47, 27, '#3c3835');
            rect(x + 66, y + 7, 43, 23, '#514b45');

            // Executive monitor
            rect(x + 16, y + 5, 42, 23, '#17252d');
            rect(x + 18, y + 7, 38, 19, '#526873');
            rect(x + 20, y + 9, 34, 15, '#15343e');

            // Network dashboard
            for (let i = 0; i < 5; i++) {
              rect(
                x + 23 + i * 5,
                y + 22 - (3 + i * 7 % 9),
                3,
                3 + i * 7 % 9,
                '#6fbfae'
              );
            }

            rect(x + 23, y + 11, 14, 1, '#a3d6ce');
            rect(x + 34, y + 28, 6, 4, '#33444e');
            rect(x + 28, y + 32, 18, 2, '#33444e');

            // Documents
            rect(x + 75, y + 10, 28, 18, '#a49b88');
            rect(x + 74, y + 9, 28, 18, '#ece7d9');

            for (let i = 0; i < 4; i++) {
              rect(x + 78, y + 13 + i * 3, 20, 1, '#a4a9a3');
            }

            // Fountain pen
            rect(x + 69, y + 10, 2, 15, '#202b30');
            rect(x + 69, y + 10, 2, 3, '#d6b56d');

            // Gold CEO nameplate
            gold(x + 116, y + 12, 36, 14);
            text('CEO', x + 134, y + 19, 9, '#362c22');

            // Desk lamp
            gold(x + 145, y + 3, 10, 5);
            rect(x + 149, y - 9, 2, 13, '#c7a96c');
            gold(x + 140, y - 12, 19, 5);
            rect(x + 142, y - 8, 15, 1, '#fff1c7');
            break;

          case 'chair': {
            const executive = obj.id === 'CEO-CHAIR';

            // Metal legs
            rect(x + 4, y + h - 2, 4, 5, '#35444c');
            rect(x + w - 8, y + h - 2, 4, 5, '#35444c');

            rect(x, y, w, h, '#26323c');
            rect(x + 2, y + 2, w - 4, h - 4, '#46545e');

            rect(x + 4, y + 3, w - 8, 10,
              executive ? '#303b43' : '#687780');

            rect(x + 5, y + 4, w - 10, 1, '#8e9ba2');

            rect(x + 6, y + 15, w - 12, h - 19, '#596770');
            rect(x + 7, y + 16, w - 14, 1, '#9aa7ad');

            rect(x + 2, y + 12, 4, h - 15, '#29363e');
            rect(x + w - 6, y + 12, 4, h - 15, '#29363e');

            if (executive) {
              rect(x + 7, y + 8, w - 14, 1, '#73818a');
              rect(x + w / 2, y + 4, 0.8, 8, '#53636d');
            }

            break;
          }

          case 'sofa': {
            const upper = obj.id === 'SOFA-01';
            const backY = upper ? y : y + h - 13;
            const seatY = upper ? y + 14 : y + 3;

            rect(x + 7, y + h - 2, 7, 5, '#44392d');
            rect(x + w - 14, y + h - 2, 7, 5, '#44392d');

            rect(x, y, w, h, '#29363e');
            rect(x + 2, y + 2, w - 4, h - 4, '#485a64');

            rect(x + 5, backY, w - 10, 13, '#34454f');
            rect(x + 7, backY + 2, w - 14, 9, '#657780');
            rect(x + 8, backY + 2, w - 16, 1, '#98a8ae');

            for (let i = 0; i < 3; i++) {
              const sx = x + 14 + i * 42;

              rect(sx, seatY, 40, 23, '#34454e');
              rect(sx + 1, seatY + 1, 38, 21, '#81949b');
              rect(sx + 2, seatY + 2, 36, 1, '#b4c0c3');
              rect(sx + 2, seatY + 20, 36, 1, '#53666f');

              // Leather stitching
              for (let j = 0; j < 8; j++) {
                rect(sx + 4 + j * 4, seatY + 4, 2, 0.5, '#a3b1b6');
              }
            }

            for (const ax of [x + 2, x + w - 13]) {
              rect(ax, y + 8, 11, h - 12, '#354650');
              rect(ax + 2, y + 9, 7, h - 15, '#657983');
              rect(ax + 2, y + 9, 7, 1, '#a0b1b8');
            }

            for (const px of [x + 18, x + w - 34]) {
              const py = upper ? y + 9 : y + 17;

              rect(px, py, 16, 13, '#4c4943');
              rect(px + 1, py + 1, 14, 11, '#b5a17e');
              rect(px + 2, py + 2, 12, 1, '#e0cba5');
            }

            break;
          }

          case 'table':
            wood(x + 8, y + h - 4, 5, 7);
            wood(x + w - 13, y + h - 4, 5, 7);
            wood(x, y, w, h);

            rect(x + 4, y + 4, w - 8, h - 8, '#b08b64');
            rect(x + 5, y + 5, w - 10, 1, '#dfbd96');

            // Magazine
            rect(x + 12, y + 8, 26, 14, '#e5dfcf');
            rect(x + 14, y + 10, 22, 5, '#607d8b');
            rect(x + 15, y + 17, 19, 1, '#8c9c9f');

            // Coffee and saucer
            rect(x + 55, y + 9, 15, 13, '#d1c5ae');
            rect(x + 58, y + 11, 9, 9, '#f0e8d7');
            rect(x + 60, y + 13, 5, 5, '#76513b');
            rect(x + 67, y + 13, 3, 4, '#e4d9c4');
            break;

          case 'shelf':
            wood(x, y, w, h);

            for (let row = 0; row < 3; row++) {
              const top = y + 4 + row * 28;

              rect(x + 4, top, w - 8, 24, '#59412e');

              for (let i = 0; i < 4; i++) {
                const bx = x + 6 + i * 7;
                const bh = 15 + (row + i * 3) % 5;

                const colors = [
                  '#b9a16d',
                  '#526e82',
                  '#70836c',
                  '#926665'
                ];

                rect(bx, top + 22 - bh, 5, bh, colors[i]);
                rect(bx, top + 23 - bh, 1, bh - 2, '#ffffff30');
                rect(bx + 1, top + 25 - bh, 3, 1, '#d6c39b');
                rect(bx + 1, top + 19, 3, 1, '#d6c39b');
              }

              wood(x + 2, top + 23, w - 4, 4);
            }
            break;

          case 'cabinet':
            // Awards display cabinet
            wood(x, y, w, h);

            for (let i = 0; i < 3; i++) {
              const cx = x + 5 + i * 46;

              rect(cx, y + 15, 42, 13, '#805c3e');
              rect(cx + 1, y + 16, 40, 1, '#c3a077');
              gold(cx + 17, y + 19, 8, 3);
            }


            // Reuse owned cabinet drawer artwork.
            for(let i=0;i<3;i++){
              drawCompanyRoomSprite(
                ctx,'drawers',
                x+5+i*46,y+13,42,16
              );
            }

            // Trophy displays
            for (const dx of [15, 58, 103]) {
              rect(x + dx - 3, y + 7, 22, 6, '#44372c');
              gold(x + dx, y + 4, 16, 4);
              gold(x + dx + 6, y - 4, 4, 9);
              gold(x + dx + 2, y - 13, 12, 10);

              rect(x + dx - 1, y - 12, 3, 7, '#c4a15a');
              rect(x + dx + 14, y - 12, 3, 7, '#c4a15a');
              rect(x + dx + 4, y - 12, 2, 7, '#f2d58d');
            }
            break;

          case 'plant':
            if(drawCompanyRoomSprite(
              ctx,'plant',x-4,y-22,32,46
            ))break;

            rect(x + 4, y + 8, 16, 16, '#80684f');
            rect(x + 6, y + 10, 12, 13, '#bca68a');
            rect(x + 7, y + 11, 2, 11, '#ddc8a7');

            rect(x + 2, y + 7, 20, 5, '#c5ae8e');
            rect(x + 5, y + 8, 14, 2, '#594938');

            rect(x + 11, y - 18, 2, 27, '#315840');

            for (const [dx, dy, lw, lh, color] of [
              [0, -8, 12, 10, '#4f8556'],
              [12, -13, 12, 12, '#649867'],
              [6, -20, 12, 12, '#83ae76'],
              [1, -15, 8, 7, '#63976b'],
              [15, -5, 9, 7, '#3f774e']
            ]) {
              rect(x + dx, y + dy, lw, lh, color);
              rect(
                x + dx + 1, y + dy,
                lw - 2, 1, '#a1c28d'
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

    // Bottom wooden trim
    rect(32, 335, 576, 5, '#604936');
    rect(32, 335, 576, 1, '#c1a37c');

  } finally {
    ctx.restore();
  }
}