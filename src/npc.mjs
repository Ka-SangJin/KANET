import { drawCharacter } from './character.mjs';
import {createDepartmentNPCs} from './department-system.mjs';
import { getNPCQuestState } from './quest.mjs';
export const npcs = [
  {
    id: 'sales',
    name: '김민수',
    rank: '대리',
    department: '영업팀',
    x: 212,
    y: 155,
    avatar: 3,
    direction: 'down',
    hasQuest: true,
    speed: 35,
    route: [
      { x: 212, y: 155 },
      { x: 212, y: 95 },
      { x: 140, y: 95 },
      { x: 212, y: 95 }
    ]
  },
  {
    id: 'developer',
    name: '이서연',
    rank: '사원',
    department: '개발팀',
    x: 400,
    y: 245,
    avatar: 2,
    direction: 'left',
    hasQuest: false,
    speed: 42,
    route: [
      { x: 400, y: 245 },
      { x: 400, y: 165 },
      { x: 400, y: 90 },
      { x: 376, y: 90 },
      { x: 400, y: 90 }
    ]
  },
  {
    id: 'manager',
    name: '박지훈',
    rank: '팀장',
    department: '네트워크팀',
    x: 340,
    y: 85,
    avatar: 0,
    direction: 'down',
    hasQuest: true,
    speed: 28,
    route: [
      { x: 340, y: 85 },
      { x: 300, y: 85 },
      { x: 348, y: 85 }
    ]
  }
];

// NPC 공통 초기 설정

const expandedRoutes={
  sales:[
    {x:184,y:130},
    {x:216,y:130},
    {x:216,y:310},
    {x:184,y:310}
  ],
  developer:[
    {x:824,y:130},
    {x:856,y:130},
    {x:856,y:310},
    {x:824,y:310}
  ],
  manager:[
    {x:620,y:110},
    {x:636,y:110},
    {x:636,y:310},
    {x:620,y:310}
  ]
};

for(const npc of npcs) {
  const route=expandedRoutes[npc.id];

  if(route) {
    npc.route=route;
    npc.x=route[0].x;
    npc.y=route[0].y;
  }
}

npcs.forEach(npc => {
  npc.routeIndex = 1;
  npc.waitTime = Math.random() * 4;
  npc.walkTime = 0;
  npc.walkFrame = 0;
  npc.moving = false;
});

export function installDepartmentNPCs(){
  for(const npc of createDepartmentNPCs()){
    if(npcs.some(n=>n.id===npc.id))continue;
    npcs.push({...npc,routeIndex:1,waitTime:Math.random()*4,walkTime:0,walkFrame:0,moving:false});
  }
  return npcs;
}
export function drawNPC(ctx, npc) {
  drawCharacter(
    ctx,
    Math.round(npc.x),
    Math.round(npc.y),
    npc.avatar,
    2,
    npc.direction,
    npc.walkFrame,
    npc.id
  );

  const state = getNPCQuestState(npc.id);

if (
  state === 'available' ||
  state === 'progress' ||
  state === 'report'
) {
  drawQuestMarker(ctx, npc, state);
}
}

// 업무 요청 표시
function drawQuestMarker(ctx, npc, state) {
  const time = performance.now() / 300;

  const bounce =
    state === 'progress'
      ? 0
      : Math.round(Math.sin(time) * 2);

  const x = Math.round(npc.x + 16);
  const y = Math.round(npc.y - 10 + bounce);

  const markers = {
    available: {
      text: '!',
      color: '#ffcf32'
    },

    progress: {
      text: '…',
      color: '#b0b8c4'
    },

    report: {
      text: '?',
      color: '#65df99'
    }
  };

  const marker = markers[state];

  if (!marker) return;

  ctx.save();

  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 4;
  ctx.strokeStyle = '#182334';

  ctx.strokeText(marker.text, x, y);

  ctx.fillStyle = marker.color;
  ctx.fillText(marker.text, x, y);

  ctx.restore();
}

// NPC 이동 시스템
export function updateNPCs(dt, player, obstacles) {
  npcs.forEach(npc => {
    npc.moving = false;
    npc.walkFrame = 0;

    // 플레이어와 거리 계산
    const distance = Math.hypot(
      player.x - npc.x,
      player.y - npc.y
    );

    // 플레이어가 가까우면 바라보기
    if (distance < 45) {
      const dx = player.x - npc.x;
      const dy = player.y - npc.y;

      if (Math.abs(dx) > Math.abs(dy)) {
        npc.direction = dx > 0 ? 'right' : 'left';
      } else {
        npc.direction = dy > 0 ? 'down' : 'up';
      }

      return;
    }

    // 목적지 도착 후 대기
    if (npc.waitTime > 0) {
      npc.waitTime -= dt;
      return;
    }

    const target = npc.route[npc.routeIndex];

    const dx = target.x - npc.x;
    const dy = target.y - npc.y;

    const length = Math.hypot(dx, dy);

    // 목적지 도착
    if (length < 0.5) {
      npc.routeIndex =
        (npc.routeIndex + 1) % npc.route.length;

      npc.waitTime = 2 + Math.random() * 4;
      npc.walkTime = 0;

      return;
    }

    // 이동 방향
    if (Math.abs(dx) > Math.abs(dy)) {
      npc.direction = dx > 0 ? 'right' : 'left';
    } else {
      npc.direction = dy > 0 ? 'down' : 'up';
    }

    const step = Math.min(npc.speed * dt, length);

    const nextX = npc.x + (dx / length) * step;
    const nextY = npc.y + (dy / length) * step;

    // 충돌 검사
    if (npcCollision(npc, nextX, nextY, player, obstacles)) {
      return;
    }

    npc.x = nextX;
    npc.y = nextY;
    npc.moving = true;

    // 걷기 애니메이션
    npc.walkTime += dt;
    npc.walkFrame = Math.floor(npc.walkTime / 0.17) % 4;
  });
}

function npcCollision(npc, x, y, player, obstacles) {
  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  function overlaps(obj) {
    return (
      feet.x < obj.x + obj.width &&
      feet.x + feet.width > obj.x &&
      feet.y < obj.y + obj.height &&
      feet.y + feet.height > obj.y
    );
  }

  // 가구 충돌
  if (obstacles.some(overlaps)) {
    return true;
  }

  // 플레이어 충돌
  if (overlaps({
    x: player.x + 8,
    y: player.y + 36,
    width: 16,
    height: 12
  })) {
    return true;
  }

  // 다른 NPC 충돌
  return npcs.some(other => {
    if (other === npc) return false;

    return overlaps({
      x: other.x + 8,
      y: other.y + 36,
      width: 16,
      height: 12
    });
  });
}