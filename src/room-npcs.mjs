import {HQ_STAFF} from './hq-staff.mjs';
import {
  RESEARCH_GUIDES,RESEARCH_MAP_ID,checkResearchCollision,
  RESEARCH_FACILITY_GUIDES,RESEARCH_FACILITY_MAP_IDS,
  checkResearchFacilityCollision
} from './research-district.mjs';
import {checkHQCollision,getHQMovementRoom} from './hq-campus.mjs';
import { checkCafeCollision } from './cafe.mjs';
import { checkOutsideCollision } from './outside.mjs';
import { createContextualDialogue } from './npc-dialogue.mjs';
import {
  getTravelLeg,
  findDoorApproach,getNPCNavigationBounds
} from './npc-travel.mjs';

import {
  findNPCPath,
  advanceNPCAlongPath
} from './npc-pathfinding.mjs';

import { getNPCSchedule } from './npc-schedule.mjs';
import { checkHallwayCollision } from './hallway.mjs';
import { getDoors } from './door-system.mjs';

import { drawCharacter } from './character.mjs';
import { checkServerRoomCollision } from './server-room.mjs';
import { checkMeetingRoomCollision } from './meeting-room.mjs';
import { checkLoungeCollision } from './lounge.mjs';
import { checkCafeteriaCollision } from './cafeteria.mjs';
import {
  checkLobbyCollision,
  LOBBY_RECEPTION_POSITION,
  getLobbyReceptionInteractionDistance
} from './lobby.mjs';
import { checkCEOOfficeCollision } from './ceo-office.mjs';

const definitions = [
  {
    id: 'barista',
    mapId: 'cafe',
    name: '서하린',
    rank: '바리스타',
    department: 'ATELIER COFFEE',
    avatar: 5,
    x: 320,
    y: 108,
    direction: 'down',
    dialogue: [
      '어서 오세요! 아틀리에 커피입니다.',
      '향긋한 커피와 디저트를 준비하고 있어요.',
      '메뉴를 확인하고 주문해 주세요.'
    ]
  },
  {
    id: 'ceo',
    mapId: 'ceo-office',
    name: '가상진',
    rank: '대표이사',
    department: '경영진',
    avatar: 0,
    x: 304,
    y: 160,
    direction: 'down',
    dialogue: [
      'KANET에 오신 것을 환영합니다. 대표이사 가상진입니다.',
      '우리 회사는 안정적인 네트워크 인프라를 가장 중요하게 생각합니다.',
      '실력 있는 네트워크 엔지니어로 성장하기를 기대하겠습니다.'
    ]
  },
  {
    id: 'infra_engineer',
    mapId: 'server-room',
    name: '최현우',
    rank: '과장',
    department: '인프라팀',
    avatar: 0,
    x: 304,
    y: 150,
    direction: 'down',
    dialogue: [
      '서버실에서는 장비 상태를 항상 확인해야 합니다.',
      '링크 상태와 인터페이스 설정부터 점검해 보세요.',
      '장애 원인을 확인하기 전에는 설정을 함부로 변경하지 마세요.'
    ]
  },
  {
    id: 'project_manager',
    mapId: 'meeting-room',
    name: '정유진',
    rank: '과장',
    department: '프로젝트관리팀',
    avatar: 2,
    x: 110,
    y: 120,
    direction: 'right',
    dialogue: [
      '프로젝트 일정과 업무 진행 상황을 관리하고 있어요.',
      '네트워크 변경 작업은 사전에 계획을 세워야 합니다.',
      '작업 결과와 변경 사항도 기록해 주세요.'
    ]
  },
  {
    id: 'colleague',
    mapId: 'lounge',
    name: '한지우',
    rank: '사원',
    department: '네트워크팀',
    avatar: 3,
    x: 250,
    y: 190,
    direction: 'left',
    dialogue: [
      '오늘도 네트워크 장애 처리하느라 바쁘네요.',
      '복잡한 문제는 잠깐 쉬고 다시 보면 해결될 때도 있어요.',
      '같이 힘내 봐요!'
    ]
  },
  {
    id: 'cafeteria_staff',
    mapId: 'cafeteria',
    name: '오미정',
    rank: '직원',
    department: '구내식당',
    avatar: 2,
    x: 260,
    y: 150,
    direction: 'down',
    dialogue: [
      '어서 오세요. 구내식당입니다.',
      '바쁘더라도 식사는 꼭 챙겨 드세요.',
      '오늘도 좋은 하루 보내세요.'
    ]
  },
  {
    id: 'receptionist',
    mapId: 'lobby',
    name: '윤서아',
    rank: '사원',
    department: '경영지원팀',
    avatar: 2,
    ...LOBBY_RECEPTION_POSITION,
    dialogue: [
      '안녕하세요. KANET 안내 데스크입니다.',
      '중앙 복도를 통해 각 부서로 이동할 수 있습니다.',
      '방문객 안내는 제가 담당하고 있어요.'
    ]
  },
  {
    id: 'security',
    mapId: 'lobby',
    name: '강태훈',
    rank: '직원',
    department: '보안팀',
    avatar: 3,
    x: 210,
    y: 260,
    direction: 'right',
    dialogue: [
      '회사 출입 보안을 담당하고 있습니다.',
      '서버실 출입과 장비 관리는 특히 주의해야 합니다.',
      '보안 문제가 발생하면 즉시 보고해 주세요.'
    ]
  }
];

const collisionChecks = {
  'hq-elevator':(x,y)=>checkHQCollision('hq-elevator',x,y),
  [RESEARCH_MAP_ID]:checkResearchCollision,
  ...Object.fromEntries(RESEARCH_FACILITY_MAP_IDS.map(id=>[
    id,(x,y)=>checkResearchFacilityCollision(id,x,y)
  ])),
  ...Object.fromEntries(HQ_STAFF.map(staff=>[
    staff.mapId,(x,y)=>checkHQCollision(staff.mapId,x,y)
  ])),
  hallway: checkHallwayCollision,
  'server-room': checkServerRoomCollision,
  'meeting-room': checkMeetingRoomCollision,
  lounge: checkLoungeCollision,
  cafeteria: checkCafeteriaCollision,
  lobby: checkLobbyCollision,
  'ceo-office': checkCEOOfficeCollision,
  cafe: checkCafeCollision,
  outside: checkOutsideCollision
};

function findSafePosition(npc) {
  const collision = collisionChecks[npc.mapId];

  if (!collision) {
    throw new Error(`Unknown NPC map: ${npc.mapId}`);
  }

  if (!collision(npc.x, npc.y)) {
    return { x: npc.x, y: npc.y };
  }

  for (let radius = 4; radius <= 240; radius += 4) {
    for (let angle = 0; angle < 360; angle += 15) {
      const rad = angle * Math.PI / 180;

      const x = Math.round(npc.x + Math.cos(rad) * radius);
      const y = Math.round(npc.y + Math.sin(rad) * radius);

      if (!collision(x, y)) {
        return { x, y };
      }
    }
  }

  throw new Error(`No safe NPC position: ${npc.id}`);
}

export const ROOM_NPC_DEFINITIONS = Object.freeze(
  definitions.map(npc => Object.freeze({
    ...npc,
    dialogue: Object.freeze([...npc.dialogue])
  }))
);

export function createRoomNPCStore({
  includeHQ=false,campusLife=false
}={}) {
  const availableDefinitions=[
    ...ROOM_NPC_DEFINITIONS,
    ...(includeHQ?HQ_STAFF:[]),
    ...(campusLife?[...RESEARCH_GUIDES,...RESEARCH_FACILITY_GUIDES]:[])
  ];

  const records = availableDefinitions.map(npc => ({
    ...npc,
    campusSchedule:campusLife&&(
      HQ_STAFF.some(s=>s.id===npc.id)||
      [...RESEARCH_GUIDES,...RESEARCH_FACILITY_GUIDES].some(s=>s.id===npc.id)
    ),
    ...findSafePosition(npc),
    width: 32,
    height: 48,
    moving: false,
    walkFrame: 0,
    walkTime: 0,
    hasQuest: false
  }));

  let lastScheduleKey = null;

  const movement = new Map();
  const traveling = new Map();

  let liveScheduleKey = null;

  function syncLiveSchedule(hour, playerMapId, player) {
    if (!Number.isFinite(hour)) return false;

    const plans = records.map(npc => ({
      npc,
      schedule: getNPCSchedule(npc.id, hour, campusLife)
    }));

    const key = plans.map(({ npc, schedule }) =>
      `${npc.id}:${schedule.mapId}:${schedule.activity}`
    ).join('|');

    if (key === liveScheduleKey) return false;

    if (liveScheduleKey === null) {
      if (!syncSchedule(hour, playerMapId, player)) {
        return false;
      }

      liveScheduleKey = key;
      return true;
    }

    for (const { npc, schedule } of plans) {
      const existing=traveling.get(npc.id);

      if(campusLife&&npc.campusSchedule&&existing&&
         existing.destination===schedule.mapId&&
         existing.activity===schedule.activity){
        continue;
      }

      movement.delete(npc.id);

      if (npc.mapId === schedule.mapId) {
        traveling.delete(npc.id);

        npc.activity = schedule.activity;
        npc.activityLabel = schedule.label;

        stopNPC(npc);
        continue;
      }

      traveling.set(npc.id, {
        destination: schedule.mapId,
        activity: schedule.activity,
        label: schedule.label,
        path: [],
        goal: null,
        retry: 0,
        blocked: 0
      });

      npc.activity = 'travel';
      npc.activityLabel = '이동 중';
    }

    liveScheduleKey = key;
    return true;
  }

  function isTraveling(id) {
    return traveling.has(id);
  }

  function updateTravel(dt, playerMapId, player) {
    if (!Number.isFinite(dt) || dt <= 0) return;

    dt = Math.min(dt, 0.1);

    function staticCollision(mapId, x, y) {
      return collisionChecks[mapId](x, y) ||
        getDoors(mapId).some(door =>
          Math.hypot(
            x + 16 - door.interactionX,
            y + 44 - door.interactionY
          ) < 64
        );
    }

    function occupied(npc, mapId, x, y) {
      if (
        playerMapId === mapId &&
        player &&
        Math.hypot(x - player.x, y - player.y) < 36
      ) return true;

      return getNPCs(mapId).some(other =>
        other !== npc &&
        Math.hypot(x - other.x, y - other.y) < 36
      );
    }

    for (const [id, state] of traveling) {
      const npc = getNPC(id);

      stopNPC(npc);

      if (npc.mapId === state.destination) {
        npc.activity = state.activity;
        npc.activityLabel = state.label;

        traveling.delete(id);
        continue;
      }

      if (
        playerMapId === npc.mapId &&
        player &&
        Math.hypot(
          player.x - npc.x,
          player.y - npc.y
        ) < 52
      ) {
        facePlayer(npc, player);
        continue;
      }

      if (state.retry > 0) {
        state.retry -= dt;
        continue;
      }

      const leg = getTravelLeg(
        npc.mapId,
        state.destination,
        campusLife
      );

      if (!leg) {
        state.retry = 2;
        continue;
      }

      const bounds=getNPCNavigationBounds(npc.mapId);

      const collision = (x, y) =>
        staticCollision(npc.mapId, x, y);

      const dynamicCollision = (x, y) =>
        collision(x, y) ||
        occupied(npc, npc.mapId, x, y);

      if (!state.goal) {
        let selectedPath = [];

        state.goal = findDoorApproach(
          leg.exit,
          collision,
          (x, y) => occupied(
            npc, npc.mapId, x, y
          ),
          (x, y) => {
            const goal = { x, y };

            if (
              Math.hypot(
                npc.x - x,
                npc.y - y
              ) <= 0.1
            ) {
              selectedPath = [];
              return true;
            }

            selectedPath = findNPCPath(
              npc,
              goal,
              dynamicCollision,
              bounds
            );

            if (!selectedPath.length) {
              selectedPath = findNPCPath(
                npc,
                goal,
                dynamicCollision,
                {...bounds,grid:4}
              );
            }

            return selectedPath.length > 0;
          },
          bounds
        );

        state.path = selectedPath;

        if (!state.goal) {
          state.retry = 1;
          continue;
        }
      }

      const distance = Math.hypot(
        npc.x - state.goal.x,
        npc.y - state.goal.y
      );

      if (distance > 0.1) {
        if (!state.path.length) {
          state.path = findNPCPath(
            npc,
            state.goal,
            dynamicCollision,
            bounds
          );

          if (!state.path.length) {
            state.path = findNPCPath(
              npc,
              state.goal,
              dynamicCollision,
              {...bounds,grid:4}
            );
          }
        }

        if (!state.path.length) {
          state.goal = null;
          state.retry = 1;
          continue;
        }

        const moved = advanceNPCAlongPath(
          npc,
          state.path,
          dt,
          dynamicCollision,
          48
        );

        if (!moved) {
          state.blocked += dt;

          if (state.blocked >= 1.5) {
            state.path = [];
            state.goal = null;
            state.blocked = 0;
            state.retry = 1;
          }
        } else {
          state.blocked = 0;
        }

        continue;
      }

      const arrival = findDoorApproach(
        leg.entrance,
        (x, y) =>
          staticCollision(leg.nextMap, x, y),
        (x, y) =>
          occupied(npc, leg.nextMap, x, y),
        ()=>true,
        getNPCNavigationBounds(leg.nextMap)
      );

      if (!arrival) {
        state.retry = 1;
        continue;
      }

      Object.assign(npc, {
        ...arrival,
        mapId: leg.nextMap,
        moving: false,
        walkFrame: 0
      });

      state.path = [];
      state.goal = null;
      state.blocked = 0;
      state.retry = leg.nextMap==='hq-elevator'?1.5:0.3;

      if (npc.mapId === state.destination) {
        npc.activity = state.activity;
        npc.activityLabel = state.label;

        traveling.delete(id);
      }
    }
  }

  function stopNPC(npc) {
    npc.moving = false;
    npc.walkFrame = 0;
  }

  function updateMovement(dt, mapId, player, random = Math.random) {
    if (!Number.isFinite(dt) || dt <= 0) return;

    dt = Math.min(dt, 0.1);

    const active = getNPCs(mapId);

    for (const npc of active) {
      if (traveling.has(npc.id)) continue;

      const deskDuty = npc.id === 'receptionist' && mapId === 'lobby' &&
        (npc.activity === 'reception' || npc.activity === 'standby' || npc.activity == null);

      let state = movement.get(npc.id);

      if (!state) {
        state = {
          path: [],
          wait: deskDuty ? 0 : 2 + random() * 4,
          blocked: 0
        };

        movement.set(npc.id, state);
      }

      stopNPC(npc);

      if (
        player &&
        Math.hypot(
          player.x - npc.x,
          player.y - npc.y
        ) < 52
      ) {
        facePlayer(npc, player);
        continue;
      }

      const stationary = [
        'standby',
        'executive',
        'lunch',
        'break',
        'meeting',
        'reception',
        'serving',
        'research-guidance'
      ].includes(npc.activity);

      const atDesk = deskDuty && Math.hypot(
        npc.x - LOBBY_RECEPTION_POSITION.x,
        npc.y - LOBBY_RECEPTION_POSITION.y
      ) <= 0.1;

      if (atDesk || (stationary && !deskDuty)) {
        state.path = [];
        if (atDesk) npc.direction = 'down';
        continue;
      }

      function staticCollision(x, y) {
        if (collisionChecks[mapId](x, y)) return true;

        return getDoors(mapId).some(door =>
          Math.hypot(
            x + 16 - door.interactionX,
            y + 44 - door.interactionY
          ) < 64
        );
      }

      function collision(x, y) {
        if (staticCollision(x, y)) return true;

        if (player && Math.hypot(
          x - player.x,
          y - player.y
        ) < 36) return true;

        return active.some(other =>
          other !== npc &&
          Math.hypot(
            x - other.x,
            y - other.y
          ) < 36
        );
      }

      if (state.wait > 0) {
        state.wait -= dt;
        continue;
      }

      if (!state.path.length && deskDuty) {
        // Walk back to the counter after lunch instead of staying at the doorway.
        const goal = LOBBY_RECEPTION_POSITION;
        if (!collision(goal.x, goal.y)) {
          state.path = findNPCPath(npc, goal, collision, { grid: 4 });
        }
        if (!state.path.length) {
          state.wait = 1;
          continue;
        }
      } else if (!state.path.length) {
        const radius = npc.activity === 'patrol'
          ? 180
          : 90;

        for (let attempt = 0; attempt < 8; attempt++) {
          const goal = {
            x: Math.round(
              npc.x + (random() * 2 - 1) * radius
            ),
            y: Math.round(
              npc.y + (random() * 2 - 1) * radius
            )
          };

          if (
            collision(goal.x, goal.y) ||
            Math.hypot(
              goal.x - npc.x,
              goal.y - npc.y
            ) < 32
          ) continue;

          const room=getHQMovementRoom(mapId);

          const options=room?{
            minX:room.x,
            maxX:room.x+room.width-32,
            minY:room.y+24,
            maxY:room.y+room.height-48,
            maxNodes:12000
          }:{};

          state.path = findNPCPath(
            npc,
            goal,
            staticCollision,
            options
          );

          if (state.path.length) break;
        }

        if (!state.path.length) {
          state.wait = 2;
          continue;
        }
      }

      const speed = npc.activity === 'patrol'
        ? 45
        : 32;

      const moved = advanceNPCAlongPath(
        npc,
        state.path,
        dt,
        collision,
        speed
      );

      if (!moved && state.path.length) {
        state.blocked += dt;

        if (state.blocked >= 1.5) {
          state.path = [];
          state.blocked = 0;
          state.wait = 1;
        }
      } else {
        state.blocked = 0;
      }

      if (!state.path.length) {
        state.wait = 2 + random() * 5;
      }
    }
  }

  function syncSchedule(hour, playerMapId = null, player = null) {
    if (!Number.isFinite(hour)) return false;

    const plans = records.map(npc => ({
      npc,
      schedule: getNPCSchedule(npc.id, hour, campusLife)
    }));

    const key = plans.map(({ npc, schedule }) =>
      `${npc.id}:${schedule.mapId}:${schedule.activity}`
    ).join('|');

    if (key === lastScheduleKey) return false;

    const occupied = [];
    const placements = [];

    function safe(mapId, x, y) {
      const collision = collisionChecks[mapId];

      if (!collision || collision(x, y)) return false;

      if (getDoors(mapId).some(door =>
        Math.hypot(
          x + 16 - door.interactionX,
          y + 44 - door.interactionY
        ) < 64
      )) return false;

      if (occupied.some(other =>
        other.mapId === mapId &&
        Math.hypot(x - other.x, y - other.y) < 48
      )) return false;

      if (
        playerMapId === mapId &&
        player &&
        Math.hypot(x - player.x, y - player.y) < 48
      ) return false;

      return true;
    }

    for (const { npc, schedule } of plans) {
      const original = availableDefinitions.find(
        item => item.id === npc.id
      );

      const mapId = schedule.mapId;

      const preferred = npc.mapId === mapId
        ? { x: npc.x, y: npc.y }
        : original.mapId === mapId
          ? { x: original.x, y: original.y }
          : { x: 304, y: 160 };

      let position = null;

      if (safe(mapId, preferred.x, preferred.y)) {
        position = preferred;
      } else {
        const bounds=campusLife
          ?getNPCNavigationBounds(mapId)
          :{minX:48,maxX:560,minY:60,maxY:292};

        if(campusLife&&npc.campusSchedule){
          for(let radius=16;radius<=144&&!position;radius+=16){
            for(let angle=0;angle<360;angle+=30){
              const rad=angle*Math.PI/180;
              const x=Math.round(preferred.x+Math.cos(rad)*radius);
              const y=Math.round(preferred.y+Math.sin(rad)*radius);

              if(safe(mapId,x,y)){
                position={x,y};
                break;
              }
            }
          }
        }

        for (let y = Math.max(60,bounds.minY); y <= bounds.maxY && !position; y += 16) {
          for (let x = Math.max(48,bounds.minX); x <= bounds.maxX; x += 16) {
            if (safe(mapId, x, y)) {
              position = { x, y };
              break;
            }
          }
        }
      }

      if (!position) return false;

      occupied.push({ mapId, ...position });

      placements.push({
        npc,
        mapId,
        ...position,
        activity: schedule.activity,
        activityLabel: schedule.label
      });
    }

    for (const { npc, ...placement } of placements) {
      Object.assign(npc, placement, {
        moving: false,
        walkFrame: 0,
        walkTime: 0
      });
    }

    movement.clear();
    lastScheduleKey = key;
    return true;
  }

  function getNPCs(mapId) {
    return records.filter(npc => npc.mapId === mapId);
  }

  function getNPC(id) {
    return records.find(npc => npc.id === id) ?? null;
  }

  function getNearbyNPC(mapId, player, range = 48) {
    if (
      !Number.isFinite(player?.x) ||
      !Number.isFinite(player?.y) ||
      !Number.isFinite(range) ||
      range <= 0
    ) return null;

    let nearest = null;
    let distance = range;

    for (const npc of getNPCs(mapId)) {
      const direct = Math.hypot(player.x - npc.x, player.y - npc.y);
      const counter = mapId === 'lobby'
        ? getLobbyReceptionInteractionDistance(npc, player)
        : Infinity;
      const current = Math.min(direct, counter);

      if (current < distance) {
        nearest = npc;
        distance = current;
      }
    }

    return nearest;
  }

  function collides(mapId, x, y) {
    const feet = {
      x: x + 8,
      y: y + 40,
      width: 16,
      height: 8
    };

    return getNPCs(mapId).some(npc =>
      feet.x < npc.x + 24 &&
      feet.x + feet.width > npc.x + 8 &&
      feet.y < npc.y + 48 &&
      feet.y + feet.height > npc.y + 36
    );
  }

  function facePlayer(npc, player) {
    if (!npc || !player) return;

    const dx = player.x - npc.x;
    const dy = player.y - npc.y;

    npc.direction = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'right' : 'left')
      : (dy > 0 ? 'down' : 'up');
  }

  function reset() {
    lastScheduleKey = null;
    liveScheduleKey = null;

    movement.clear();
    traveling.clear();

    for (const npc of records) {
      const original = availableDefinitions.find(
        item => item.id === npc.id
      );

      Object.assign(npc, {
        ...findSafePosition(original),
        mapId: original.mapId,
        activity: null,
        activityLabel: null,
        direction: original.direction,
        moving: false,
        walkFrame: 0,
        walkTime: 0
      });
    }
  }

  return Object.freeze({
    getNPCs,
    getNPC,
    getNearbyNPC,
    collides,
    facePlayer,
    syncSchedule,
    syncLiveSchedule,
    updateMovement,
    updateTravel,
    isTraveling,
    reset
  });
}

export function getRoomNPCDialogue(id, nickname, context = null) {
  const npc = [...ROOM_NPC_DEFINITIONS,...HQ_STAFF,...RESEARCH_GUIDES,...RESEARCH_FACILITY_GUIDES].find(
    item => item.id === id
  );

  if (!npc) return null;

  if (context) {
    return createContextualDialogue({
      npc: {
        ...npc,
        activity: context.activity
      },
      nickname,
      hour: context.hour,
      day: context.day,
      fallback: npc.dialogue
    });
  }

  return [
    `${nickname || '엔지니어'} 씨, 안녕하세요.`,
    ...npc.dialogue
  ];
}

export function drawRoomNPC(ctx, npc) {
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
}