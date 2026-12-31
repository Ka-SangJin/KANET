/*
 * Office rendering module
 *
 * Responsible for camera selection, structural artwork
 * and depth-ordered rendering.
 *
 * Does not own game state, inventory, NPC schedules,
 * movement, collision or persistence.
 */

export function chooseWorldCamera({
  player,
  isHomeMap,
  isOutdoorMap,
  isOutsideOfficeMap,
  getHomeCamera,
  getCityCamera,
  getOfficeCamera
}){
  if(isHomeMap()) return getHomeCamera(player);
  if(isOutdoorMap()) return getCityCamera(player);
  if(!isOutsideOfficeMap()) return getOfficeCamera(player);
  return {x:0,y:0};
}

export function drawOfficeWalls({
  ctx,room,TILE,rect,drawCompanyWallDetails
}){
  const { x, y, width, height } = room;

  // 상단 벽
  rect(x, y, width, 64, '#9bbfce');
  rect(x, y, width, 3, '#c6dce4');

  // 벽 하단 패널
  rect(x, y + 30, width, 34, '#628ca0');

  for (let i = 0; i < Math.ceil(width/TILE); i++) {
    const px = x + i * TILE;

    rect(px, y + 30, 2, 34, '#4e768a');
    rect(px + 2, y + 30, 1, 34, '#80a9bb');
  }

  // 몰딩
  rect(x, y + 27, width, 3, '#d0e3e9');
  rect(x, y + 30, width, 2, '#466779');
  rect(x, y + 60, width, 4, '#39596b');

  // 벽 그림자
  rect(x, y + 64, width, 5, '#609fb9');

  // 외곽선
  rect(x - 3, y - 3, width + 6, 3, '#263d50');
  rect(x - 3, y, 3, height, '#263d50');
  rect(x + width, y, 3, height, '#263d50');
  rect(x - 3, y + height, width + 6, 3, '#263d50');
  drawCompanyWallDetails(ctx);
}

export function drawOfficeEntrance({
  ctx,rect
}){
  const x = 288;
  const y = 20;

  rect(x - 3, y, 70, 64, '#344f61');
  rect(x, y, 64, 64, '#294555');

  // 문 내부
  rect(x + 4, y + 4, 56, 60, '#486d80');
  rect(x + 6, y + 6, 52, 58, '#355567');

  // 문턱
  rect(x, y + 59, 64, 5, '#a0c8d8');

  // 중앙 복도 표지판
  rect(x + 78, y + 10, 65, 17, '#243c4a');
  rect(x + 80, y + 12, 61, 13, '#e0f0ed');

  ctx.fillStyle = '#243c4a';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('HALLWAY', x + 89, y + 22);
}

export function drawDepthSorted(objects){
  objects.sort((a,b)=>a.depth-b.depth);

  for(const object of objects){
    object.draw();
  }
}

export function drawOfficeDepthLayer({
  ctx,
  OFFICE_FIXTURES,
  desks,
  plants,
  servers,
  npcs,
  player,
  career,
  avatars,
  lifeStore,
  drawOfficeFixture,
  drawDetailedWorkstation,
  drawWorkspaceUpgrade,
  drawDesk,
  drawComputer,
  drawCup,
  drawPaper,
  drawChair,
  drawPlant,
  drawServer,
  drawNPC,
  drawCharacter,
  getLifeAvatar,
  isGameVisible
}){
  const objects = [];

  for(const item of OFFICE_FIXTURES) {
    objects.push({
      depth:item.y+item.height,
      draw:()=>drawOfficeFixture(ctx,item)
    });
  }

  desks.forEach((desk, i) => {
    const { x, y } = desk;

    // 책상
    objects.push({
      depth: y + 48,
      draw: () => {
        const detailed=drawDetailedWorkstation(
          ctx,desk,i,
          ()=>drawDesk(x,y)
        );

        // Preserve original artwork fallback.
        if(!detailed){
          drawDesk(x,y);
          drawComputer(x+12,y-5);

          if(i%2===0){
            drawCup(x+73,y+15);
          }else{
            drawPaper(x+65,y+8);
          }
        }
        drawWorkspaceUpgrade(ctx,desk,career.xp);
      }
    });

    // 의자
    objects.push({
      depth: y + 74,
      draw: () => {
        drawChair(x + 14, y + 48);
      }
    });
  });

  // 화분
  plants.forEach(p => {
    objects.push({
      depth: p.y + 29,
      draw: () => drawPlant(p.x, p.y)
    });
  });

  // 서버
  servers.forEach(s => {
    objects.push({
      depth: s.y + 44,
      draw: () => drawServer(s.x, s.y)
    });
  });

    // NPC 직원
  if (isGameVisible()) {
    npcs.forEach(npc => {
      objects.push({
        depth: npc.y + 48,
        draw: () => drawNPC(ctx, npc)
      });
    });
  }

  // 플레이어
  if (isGameVisible()) {
    objects.push({
      depth: player.y + player.height,
      draw: () => {
        drawCharacter(
          ctx,
          Math.round(player.x),
          Math.round(player.y),
          getLifeAvatar(avatars[player.avatar]||avatars[0],lifeStore.serialize()),
          2,
          player.direction,
          player.walkFrame
        );
      }
    });
  }

  // 화면 위쪽부터 순서대로 출력
  drawDepthSorted(objects);
}
