export function chooseMovementRoom(
  isHomeMap,isOutsideOfficeMap,HOME_ROOM,OFFICE_ROOM
){
  if(isHomeMap()) return HOME_ROOM;
  return isOutsideOfficeMap()
    ?{x:32,y:20,width:576,height:320}
    :OFFICE_ROOM;
}

export function hasOfficeFootCollision(
  x,y,obstacles,npcs
){
  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  // 가구 충돌
  const furnitureCollision = obstacles.some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );

  // NPC 충돌
  const npcCollision = npcs.some(npc =>
    feet.x < npc.x + 24 &&
    feet.x + feet.width > npc.x + 8 &&
    feet.y < npc.y + 48 &&
    feet.y + feet.height > npc.y + 36
  );

  return furnitureCollision || npcCollision;
}

export function recoverPlayerCollision({
  player,checkCollision,isOutdoorMap,
  getMovementRoom,CITY_WIDTH,CITY_HEIGHT
}){
  if (!checkCollision(player.x, player.y)) {
    return;
  }

  const originX = player.x;
  const originY = player.y;

  const outdoor=isOutdoorMap();
  const bounds=getMovementRoom();

  const minX=outdoor?0:bounds.x;
  const minY=outdoor?0:bounds.y+24;

  const maxX=(outdoor
    ?CITY_WIDTH:bounds.x+bounds.width)-player.width;

  const maxY=(outdoor
    ?CITY_HEIGHT:bounds.y+bounds.height)-player.height;

  // 주변의 안전한 위치 탐색
  for (let radius = 4; radius <= 640; radius += 4) {
    for (let angle = 0; angle < 360; angle += 15) {
      const rad = angle * Math.PI / 180;

      const x = originX + Math.cos(rad) * radius;
      const y = originY + Math.sin(rad) * radius;

      if (
        x < minX ||
        x > maxX ||
        y < minY ||
        y > maxY
      ) {
        continue;
      }

      if (!checkCollision(x, y)) {
        player.x = x;
        player.y = y;

        return;
      }
    }
  }
}

export function advancePlayerMovement({
  player,keys,dt,checkMovementCollision,
  isOutdoorMap,getMovementRoom
}){
  let dx = 0;
  let dy = 0;

  if (keys.has('KeyW') || keys.has('ArrowUp')) {
    dy -= 1;
  }

  if (keys.has('KeyS') || keys.has('ArrowDown')) {
    dy += 1;
  }

  if (keys.has('KeyA') || keys.has('ArrowLeft')) {
    dx -= 1;
  }

  if (keys.has('KeyD') || keys.has('ArrowRight')) {
    dx += 1;
  }

  player.moving = dx !== 0 || dy !== 0;

  if (!player.moving) {
  player.walkTime = 0;
  player.walkFrame = 0;
  return;
}

player.walkTime += dt;

player.walkFrame =
  Math.floor(player.walkTime / 0.13) % 4;

  // 방향 전환
  if (dx > 0) player.direction = 'right';
  else if (dx < 0) player.direction = 'left';
  else if (dy > 0) player.direction = 'down';
  else if (dy < 0) player.direction = 'up';

  // 대각선 속도 보정
  const length = Math.hypot(dx, dy);

  dx /= length;
  dy /= length;

  const nextX = player.x + dx * player.speed * dt;
const nextY = player.y + dy * player.speed * dt;

// X축 충돌 검사
if (!checkMovementCollision(nextX, player.y)) {
  player.x = nextX;
}

// Y축 충돌 검사
if (!checkMovementCollision(player.x, nextY)) {
  player.y = nextY;
}

  if (isOutdoorMap()) return;

  const bounds=getMovementRoom();

  player.x=Math.max(
    bounds.x,
    Math.min(player.x,bounds.x+bounds.width-player.width)
  );

  player.y=Math.max(
    bounds.y+24,
    Math.min(player.y,bounds.y+bounds.height-player.height)
  );
}
