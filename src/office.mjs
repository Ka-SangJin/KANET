import {
  createRoomNPCStore,
  getRoomNPCDialogue,
  drawRoomNPC
} from './room-npcs.mjs';

const roomNPCStore = createRoomNPCStore();

import {
  LOBBY_SPAWN,
  drawLobby,
  checkLobbyCollision
} from './lobby.mjs';

import {
  CAFETERIA_SPAWN,
  drawCafeteria,
  checkCafeteriaCollision
} from './cafeteria.mjs';

import {
  RESTROOM_SPAWN,
  drawRestroom,
  checkRestroomCollision
} from './restroom.mjs';

import { getDoors } from './door-system.mjs';

import {
  LOUNGE_SPAWN,
  drawLounge,
  checkLoungeCollision
} from './lounge.mjs';

import {
  MEETING_ROOM_SPAWN,
  drawMeetingRoom,
  checkMeetingRoomCollision
} from './meeting-room.mjs';

import {
  installMobileControls,
  getMobileControlState
} from './mobile-controls.mjs';


import {
  createServerSignalCache,
  attachServerSignal
} from './server-signals.mjs';

const serverSignalCache = createServerSignalCache({
  interval: 1000
});


import {
  getRoomReport
} from './device-live.mjs';


import {
  createDevicePanel
} from './device-panel.mjs';

const serverDevicePanel = createDevicePanel({
  canConnectCLI(report) {
    return canOpenRackCLI(report);
  },

  onConnectCLI(report) {
    if (!canOpenRackCLI(report)) {
      return false;
    }

    return openComputer('rack');
  },

  getReport(id) {
    const report = getRoomReport(
      id,
      activeQuest,
      dynamicMissionStore
    );

    if (!report?.liveAvailable) {
      return report;
    }

    const signal = serverSignalCache.read(
      activeQuest,
      dynamicMissionStore,
      true
    );

    return attachServerSignal(report, signal);
  },

  onOpen() {
    stopPlayerForTransition();

    document.documentElement.classList.remove(
      'kanet-quest-expanded'
    );
  },

  onClose() {
    keys.clear();

    player.moving = false;
    player.walkFrame = 0;
    player.walkTime = 0;
  }
});


import {
  SERVER_ROOM_SPAWN,
  drawServerRoom,
  checkServerRoomCollision,
  findNearbyServerDevice
} from './server-room.mjs';


import {
  HALLWAY_SPAWN,
  drawHallway,
  checkHallwayCollision
} from './hallway.mjs';

import {
  createMapTransition
} from './map-transition.mjs';

const reducedMapMotion =
  window.matchMedia?.(
    '(prefers-reduced-motion: reduce)'
  )?.matches ?? false;

const officeTransition = createMapTransition(
  reducedMapMotion
    ? { fadeOut: 0, hold: 0, fadeIn: 0 }
    : {}
);

import {
  createMapManager
} from './map-manager.mjs';

import {
  findNearestDoor,
  canInteractWithDoor,
  getDoorLabel,
  requestDoorTravel
} from './door-system.mjs';

const officeMapManager = createMapManager({
  availableMaps: [
    'office',
    'hallway',
    'server-room',
    'meeting-room',
    'lounge',
    'cafeteria',
    'restroom',
    'lobby'
  ]
});

import {
  renderRewardReview
} from './reward-review.mjs';

import {
  createMissionStore
} from './mission-store.mjs';
import {
  getRank,
  getNextRank,
  getRankProgress,
  getRequiredXP
} from './career.mjs';
import { drawCharacter, avatars } from './character.mjs';
import { npcs, drawNPC, updateNPCs } from './npc.mjs';
import { getDialogue } from './dialogue.mjs';
import { prepareDialogue } from './ai-dialogue.mjs';
import {
  getQuestByNPC,
  acceptQuest,
  activeQuest,
  advanceQuest,
  completeQuest,
  resetQuests,
  syncActiveQuest,
} from './quest.mjs';
const dynamicMissionStore = createMissionStore();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

ctx.imageSmoothingEnabled = false;

const TILE = 32;

const player = {
  x: 394,
  y: 185,
  width: 32,
  height: 48,
  speed: 100,
  direction: 'down',
  avatar: 0,
  moving: false,
walkTime: 0,
walkFrame: 0
};
// NPC 상호작용 상태
let nearbyNPC = null;
let isTalking = false;

const interactionUI =
  document.getElementById('npc-interaction');

const npcNameUI =
  document.getElementById('npc-name');
// 게임 시간
const gameTime = {
  day: 1,
  hour: 9,
  minute: 0,
  elapsed: 0,
  speed: 3
};

// NPC 직원
if (document.getElementById('title-screen').hidden) {
  npcs.forEach(npc => {
    objects.push({
      depth: npc.y + 48,
      draw: () => drawNPC(ctx, npc)
    });
  });
}

// 플레이어 경력 정보
const career = {
  xp: 0,
  rank: '인턴',
  money: 0
};

function loadCareer() {
  try {
    const data = JSON.parse(
      localStorage.getItem('router-academy-v1')
    );

    career.xp = data?.xp ?? 0;
  } catch {
    career.xp = 0;
  }

  const rank = getRank(career.xp);

  career.rank = rank.name;
  career.rankId = rank.id;
  career.rankColor = rank.color;
  career.difficulty = rank.difficulty;
  career.salary = rank.salary;
}

const room = {
  x: 32,
  y: 20,
  width: 576,
  height: 320
};
const desks = [
  { x: 96, y: 135 },
  { x: 272, y: 135 },
  { x: 448, y: 135 },
  { x: 96, y: 245 },
  { x: 272, y: 245 },
  { x: 448, y: 245 }
];

const plants = [
  { x: 45, y: 105 },
  { x: 575, y: 105 },
  { x: 45, y: 300 },
  { x: 575, y: 300 }
];

// 서버 위치
const servers = [
  { x: 205, y: 80 },
  { x: 242, y: 80 }
];

// 가구 충돌 영역
const obstacles = [
  ...desks.map(d => ({
    x: d.x,
    y: d.y + 12,
    width: 96,
    height: 36
  })),

  ...desks.map(d => ({
    x: d.x + 14,
    y: d.y + 55,
    width: 28,
    height: 19
  })),

  ...plants.map(p => ({
    x: p.x,
    y: p.y + 13,
    width: 22,
    height: 16
  })),

  ...servers.map(s => ({
    x: s.x,
    y: s.y + 20,
    width: 32,
    height: 24
  }))
];

// 사각형 그리기
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// 바닥 타일
function drawFloor() {
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 18; col++) {
      const x = room.x + col * TILE;
      const y = room.y + 64 + row * TILE;

      const color =
        (row + col) % 2 === 0
          ? '#78c4dc'
          : '#74bfd7';

      rect(x, y, TILE, TILE, color);

      // 타일 경계
      rect(x, y, TILE, 1, '#92d3e5');
      rect(x, y, 1, TILE, '#92d3e5');

      rect(x, y + 31, TILE, 1, '#60a9c5');
      rect(x + 31, y, 1, TILE, '#60a9c5');
    }
  }
}

// 사무실 벽
function drawWalls() {
  const { x, y, width, height } = room;

  // 상단 벽
  rect(x, y, width, 64, '#9bbfce');
  rect(x, y, width, 3, '#c6dce4');

  // 벽 하단 패널
  rect(x, y + 30, width, 34, '#628ca0');

  for (let i = 0; i < 18; i++) {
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
}

// 서버실 입구
function drawDoor() {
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

// 사무용 책상
function drawDesk(x, y) {
  // 그림자
  rect(x + 3, y + 6, 96, 49, '#579bb2');

  // 책상 다리
  rect(x + 3, y + 40, 6, 12, '#493e45');
  rect(x + 87, y + 40, 6, 12, '#493e45');

  // 책상 외곽선
  rect(x, y, 96, 46, '#3b3945');

  // 책상 앞면
  rect(x + 2, y + 35, 92, 9, '#a67c58');
  rect(x + 2, y + 36, 92, 3, '#c5986c');

  // 상판
  rect(x + 2, y + 2, 92, 33, '#e9e5dc');
  rect(x + 2, y + 2, 92, 2, '#ffffff');
  rect(x + 2, y + 33, 92, 2, '#c7c3bf');
}

// 컴퓨터
function drawComputer(x, y) {
  // 받침대
  rect(x + 11, y + 17, 6, 5, '#424954');
  rect(x + 6, y + 21, 16, 2, '#303843');

  // 모니터
  rect(x, y, 28, 19, '#252c38');
  rect(x + 2, y + 2, 24, 15, '#435867');
  rect(x + 3, y + 3, 22, 12, '#183746');

  // 화면 속 코드
  rect(x + 5, y + 5, 10, 1, '#55dbc0');
  rect(x + 5, y + 8, 14, 1, '#65afda');
  rect(x + 5, y + 11, 7, 1, '#55dbc0');

  // 전원 LED
  rect(x + 24, y + 16, 2, 1, '#67ff98');

  // 키보드
  rect(x + 1, y + 25, 26, 8, '#333943');
  rect(x + 2, y + 26, 24, 6, '#747e89');

  for (let i = 0; i < 7; i++) {
    rect(x + 3 + i * 3, y + 27, 2, 2, '#bdc5ce');
  }

  rect(x + 8, y + 30, 11, 1, '#bdc5ce');

  // 마우스
  rect(x + 32, y + 25, 6, 8, '#343a45');
  rect(x + 33, y + 26, 4, 6, '#a4adb8');
}

// 사무용 의자
function drawChair(x, y) {
  rect(x + 2, y + 5, 24, 23, '#579bb2');

  // 바퀴
  rect(x + 12, y + 18, 4, 8, '#30394a');
  rect(x + 4, y + 24, 20, 3, '#30394a');

  // 좌석
  rect(x, y, 28, 19, '#283447');
  rect(x + 2, y + 2, 24, 15, '#506786');
  rect(x + 4, y + 3, 20, 4, '#7189a8');

  // 등받이
  rect(x + 1, y + 12, 26, 11, '#263447');
  rect(x + 3, y + 14, 22, 7, '#425a78');
}

// 커피잔
function drawCup(x, y) {
  rect(x + 8, y + 2, 4, 6, '#50505a');
  rect(x + 9, y + 3, 2, 4, '#f5f1e7');

  rect(x, y, 10, 10, '#49454c');
  rect(x + 1, y + 1, 8, 8, '#ffffff');
  rect(x + 2, y + 2, 6, 4, '#835337');
}

// 서류
function drawPaper(x, y) {
  rect(x + 3, y + 3, 15, 19, '#8b929b');
  rect(x, y, 15, 19, '#666e7c');
  rect(x + 1, y + 1, 13, 17, '#ffffff');

  for (let i = 0; i < 4; i++) {
    rect(x + 3, y + 4 + i * 3, 9, 1, '#a5b4c5');
  }
}

// 화분
function drawPlant(x, y) {
  rect(x, y + 15, 22, 14, '#914c37');
  rect(x + 2, y + 17, 18, 10, '#c77d52');
  rect(x - 2, y + 13, 26, 5, '#e0a16d');

  // 잎사귀
  rect(x + 5, y - 7, 12, 22, '#287252');
  rect(x - 3, y, 12, 12, '#318c59');
  rect(x + 13, y, 12, 12, '#318c59');
  rect(x + 3, y - 3, 7, 9, '#57b873');
  rect(x + 12, y - 5, 6, 9, '#75cf82');
  rect(x + 7, y + 4, 8, 8, '#49a967');
}

// 서버 랙
function drawServer(x, y) {
  rect(x + 3, y + 4, 32, 44, '#579bb2');
  rect(x, y, 32, 44, '#202b39');
  rect(x + 2, y + 2, 28, 40, '#445365');

  for (let i = 0; i < 4; i++) {
    const sy = y + 4 + i * 9;

    rect(x + 4, sy, 24, 7, '#1d2935');
    rect(x + 6, sy + 2, 11, 1, '#66798a');
    rect(x + 6, sy + 4, 11, 1, '#66798a');

    rect(x + 21, sy + 2, 2, 2, '#54f399');
    rect(x + 25, sy + 2, 2, 2, '#ffc85a');
  }
}

// 가구 전체 출력
function drawFurniture() {
  const objects = [];

  desks.forEach((desk, i) => {
    const { x, y } = desk;

    // 책상
    objects.push({
      depth: y + 48,
      draw: () => {
        drawDesk(x, y);
        drawComputer(x + 12, y - 5);

        if (i % 2 === 0) {
          drawCup(x + 73, y + 15);
        } else {
          drawPaper(x + 65, y + 8);
        }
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
  if (document.getElementById('title-screen').hidden) {
    npcs.forEach(npc => {
      objects.push({
        depth: npc.y + 48,
        draw: () => drawNPC(ctx, npc)
      });
    });
  }

  // 플레이어
  if (document.getElementById('title-screen').hidden) {
    objects.push({
      depth: player.y + player.height,
      draw: () => {
        drawCharacter(
          ctx,
          Math.round(player.x),
          Math.round(player.y),
          player.avatar,
          2,
          player.direction,
          player.walkFrame
        );
      }
    });
  }

  // 화면 위쪽부터 순서대로 출력
  objects.sort((a, b) => a.depth - b.depth);

  objects.forEach(obj => obj.draw());
}
function drawHUD() {
  const weekdays = [
    '월요일', '화요일', '수요일',
    '목요일', '금요일', '토요일', '일요일'
  ];

  const dayName = weekdays[(gameTime.day - 1) % 7];

  const day = String(gameTime.day).padStart(2, '0');
  const hour = String(gameTime.hour).padStart(2, '0');
  const minute = String(gameTime.minute).padStart(2, '0');

  document.getElementById('hud-name').textContent =
    playerProfile.nickname;

  const rank = getRank(career.xp);
const nextRank = getNextRank(career.xp);

const rankElement =
  document.getElementById('hud-rank');

rankElement.textContent = rank.name;
rankElement.style.color = rank.color;

document.getElementById('hud-xp').textContent =
  nextRank
    ? `${career.xp} / ${nextRank.xp} XP`
    : `${career.xp} XP (MAX)`;

const expFill =
  document.getElementById('exp-fill');

expFill.style.width =
  `${getRankProgress(career.xp)}%`;

expFill.style.background = rank.color;

expFill.title = nextRank
  ? `다음 승진까지 ${getRequiredXP(career.xp)} XP`
  : '최고 직급 달성';

  document.getElementById('hud-money').textContent =
    '₩ ' + career.money.toLocaleString('ko-KR');

  document.getElementById('hud-day').textContent =
    `DAY ${day}  ${dayName}`;

  document.getElementById('hud-time').textContent =
    `${hour}:${minute}`;
}

// 화면 출력
function render() {
  if (
    titleScreen.hidden &&
    !isTalking &&
    !officeTransition.isActive()
  ) {
    roomNPCStore.syncLiveSchedule(
      gameTime.hour + gameTime.minute / 60,
      officeMapManager.getCurrentMapId(),
      player
    );
  }

  if (isOutsideOfficeMap()) {
    const drawCurrentRoom = isServerRoomMap()
      ? (context, character, drawPlayer) => {
          const signal = serverSignalCache.read(
            activeQuest,
            dynamicMissionStore
          );

          drawServerRoom(
            context,
            character,
            drawPlayer,
            performance.now(),
            signal
          );
        }
      : isMeetingRoomMap()
        ? drawMeetingRoom
        : isLoungeMap()
          ? drawLounge
          : isCafeteriaMap()
            ? drawCafeteria
            : isRestroomMap()
              ? drawRestroom
              : isLobbyMap()
                ? drawLobby
                : drawHallway;

    drawCurrentRoom(
      ctx,
      player,
      () => {
        drawRoomCharacters();
      }
    );

    return;
  }

  rect(0, 0, canvas.width, canvas.height, '#172332');

  drawFloor();
  drawWalls();
  drawDoor();
  drawFurniture();

}

render();

render();

// =============================
// 메인 메뉴 및 플레이어 프로필
// =============================

const PROFILE_KEY = 'router-academy-profile';

const titleScreen = document.getElementById('title-screen');
const mainMenu = document.getElementById('main-menu');
const profileScreen = document.getElementById('profile-screen');

const newGameBtn = document.getElementById('new-game');
const continueBtn = document.getElementById('continue-game');
const createBtn = document.getElementById('create-profile');
const backBtn = document.getElementById('back-menu');

const nicknameInput = document.getElementById('nickname');
const nicknameError = document.getElementById('nickname-error');

let playerProfile = null;

// 기존 프로필 불러오기
function loadProfile() {
  try {
    const data = JSON.parse(
      localStorage.getItem(PROFILE_KEY)
    );

    if (data && typeof data.nickname === 'string') {
      playerProfile = data;
      continueBtn.disabled = false;
    }
  } catch {
    console.warn('프로필을 불러올 수 없습니다.');
  }
}

// 게임 입장
function enterOffice() {
  requestAnimationFrame(() => {
    showMapLocation(
      officeMapManager.getCurrentMap()
    );
  });

  titleScreen.hidden = true;
  document.getElementById('game-hud').hidden = false;

  player.avatar = playerProfile.avatar ?? 0;

  loadCareer();

  career.money = playerProfile.money ?? 0;
  gameTime.day = playerProfile.day ?? 1;
  loadOffice();
resolvePlayerCollision();
updateQuestHUD();

for (const npc of npcs) {
  if (npc.hasQuest) {
    npc.hasQuest = !!getQuestByNPC(npc.id);
  }
}
  drawHUD();
  render();
}

// 새 게임
newGameBtn.addEventListener('click', () => {
  mainMenu.hidden = true;
  profileScreen.hidden = false;

  nicknameInput.value = '';
  nicknameError.textContent = '';

  nicknameInput.focus();
});

// 프로필 생성
createBtn.addEventListener('click', () => {
  const name = nicknameInput.value.trim();

  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]{2,12}$/.test(name)) {
    nicknameError.textContent =
      '한글, 영문, 숫자 2~12자로 입력하세요.';
    return;
  }

  if (
    playerProfile &&
    !confirm('기존 프로필을 교체하시겠습니까?')
  ) {
    return;
  }
  
  const profile = {
  nickname: name,
  day: 1,
  money: 0,
  avatar: selectedAvatar
};

  try {
    resetGameProgress();
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify(profile)
    );

    playerProfile = profile;
    enterOffice();
  } catch (error) {
  console.error('새 게임 생성 실패:', error);

  nicknameError.textContent =
    '게임 생성 실패: ' + error.message;
}
});

// 이어하기
continueBtn.addEventListener('click', () => {
  if (playerProfile) {
    enterOffice();
  }
});

// 돌아가기
backBtn.addEventListener('click', () => {
  profileScreen.hidden = true;
  mainMenu.hidden = false;
});

// Enter로 입사
nicknameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) {
    createBtn.click();
  }
});

loadProfile();

// =============================
// 캐릭터 선택 시스템
// =============================

let selectedAvatar = 0;

const previewCanvas =
  document.getElementById('avatar-preview');

const previewCtx = previewCanvas.getContext('2d');

previewCtx.imageSmoothingEnabled = false;

function updateAvatarPreview() {
  previewCtx.clearRect(
    0,
    0,
    previewCanvas.width,
    previewCanvas.height
  );

  drawCharacter(
    previewCtx,
    16,
    6,
    selectedAvatar,
    4
  );

  document.getElementById('avatar-name').textContent =
    avatars[selectedAvatar].name;
}

document.getElementById('prev-avatar')
  .addEventListener('click', () => {
    selectedAvatar =
      (selectedAvatar - 1 + avatars.length) % avatars.length;

    updateAvatarPreview();
  });

document.getElementById('next-avatar')
  .addEventListener('click', () => {
    selectedAvatar =
      (selectedAvatar + 1) % avatars.length;

    updateAvatarPreview();
  });

updateAvatarPreview();

// =============================
// 키보드 입력 시스템
// =============================

const keys = new Set();

const movementKeys = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown',
  'ArrowLeft', 'ArrowRight'
];

window.addEventListener('keydown', (e) => {
  if (!titleScreen.hidden) return;
if (
  isTalking ||
  isQuestOpen ||
  isComputerOpen
) return;

if (movementKeys.includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// 다른 창으로 전환했을 때 이동 중지
window.addEventListener('blur', () => {
  keys.clear();
});

// =============================
// 플레이어 이동
// =============================
function checkCollision(x, y) {
  if (
    isOutsideOfficeMap() &&
    roomNPCStore.collides(
      officeMapManager.getCurrentMapId(),
      x,
      y
    )
  ) {
    return true;
  }

  if (isLobbyMap()) {
    return checkLobbyCollision(x, y);
  }

  if (isCafeteriaMap()) {
    return checkCafeteriaCollision(x, y);
  }

  if (isRestroomMap()) {
    return checkRestroomCollision(x, y);
  }

  if (isLoungeMap()) {
    return checkLoungeCollision(x, y);
  }

  if (isMeetingRoomMap()) {
    return checkMeetingRoomCollision(x, y);
  }

  if (isServerRoomMap()) {
    return checkServerRoomCollision(x, y);
  }

  if (isOutsideOfficeMap()) {
    return checkHallwayCollision(x, y);
  }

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

function updatePlayer(dt) {
  resolvePlayerCollision();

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
if (!checkCollision(nextX, player.y)) {
  player.x = nextX;
}

// Y축 충돌 검사
if (!checkCollision(player.x, nextY)) {
  player.y = nextY;
}

  // 사무실 외곽 제한
  player.x = Math.max(
    room.x,
    Math.min(
      player.x,
      room.x + room.width - player.width
    )
  );

  player.y = Math.max(
  room.y + 64 - 40,
    Math.min(
      player.y,
      room.y + room.height - player.height
    )
  );
}

// =============================
// 게임 루프
// =============================

let lastTime = performance.now();

function updateGameTime(dt) {
  gameTime.elapsed += dt;

  if (gameTime.elapsed >= gameTime.speed) {
    gameTime.elapsed -= gameTime.speed;

    gameTime.minute++;

    if (gameTime.minute >= 60) {
      gameTime.minute = 0;
      gameTime.hour++;
    }

    if (gameTime.hour >= 24) {
      gameTime.hour = 0;
      gameTime.day++;
    }
    drawHUD();
  }
}

function updateInteraction() {
  if (isOutsideOfficeMap()) {
    updateRoomNPCInteraction();
    return;
  }

  if (updateDoorInteraction()) {
    nearbyNPC = null;
    interactionUI.hidden = true;
    return;
  }

  if (
  isTalking ||
  isQuestOpen ||
  isComputerOpen
  || isRewardOpen
) {
  interactionUI.hidden = true;
  return;
}

  let closestNPC = null;
  let closestDistance = 45;

  // 가장 가까운 NPC 검색
  for (const npc of npcs) {
    const distance = Math.hypot(
      player.x - npc.x,
      player.y - npc.y
    );

    if (distance < closestDistance) {
      closestDistance = distance;
      closestNPC = npc;
    }
  }

  nearbyNPC = closestNPC;

  // 주변에 NPC가 없는 경우
  if (!nearbyNPC) {
    interactionUI.hidden = true;
    return;
  }

  interactionUI.hidden = false;

  const name =
    `${nearbyNPC.name} ${nearbyNPC.rank}`;

  if (npcNameUI.textContent !== name) {
    npcNameUI.textContent = name;
  }

  // Canvas 좌표를 실제 브라우저 좌표로 변환
  const bounds = canvas.getBoundingClientRect();

  const scaleX = bounds.width / canvas.width;
  const scaleY = bounds.height / canvas.height;

  const screenX =
    bounds.left + (nearbyNPC.x + 16) * scaleX;

  const screenY =
    bounds.top + (nearbyNPC.y - 24) * scaleY;

  interactionUI.style.left = `${screenX}px`;
  interactionUI.style.top = `${Math.max(90, screenY)}px`;
}

function gameLoop(currentTime) {
  kanetMobileControls?.update();
  const dt = Math.min(
    (currentTime - lastTime) / 1000,
    0.05
  );

  lastTime = currentTime;

  if (serverDevicePanel.isOpen()) {
    render();

    requestAnimationFrame(gameLoop);
    return;
  }

  if (officeTransition.isActive()) {
    officeTransition.update(dt);

    updateMapTransitionOverlay();

    render();

    requestAnimationFrame(gameLoop);
    return;
  }

  if (titleScreen.hidden) {
  if (
  !isTalking &&
  !isQuestOpen &&
  !isComputerOpen &&
  !isRewardOpen && !isPromotionOpen
) {
    updatePlayer(dt);
    if (!isOutsideOfficeMap()) {
      updateNPCs(dt, player, obstacles);
    } else {
      roomNPCStore.updateMovement(
        dt,
        officeMapManager.getCurrentMapId(),
        player
      );
    }
    roomNPCStore.updateTravel(
      dt,
      officeMapManager.getCurrentMapId(),
      player
    );

    updateGameTime(dt);
  }

  updateInteraction();
updateComputerInteraction();
render();
}

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
// =============================
// RPG 대화 시스템
// =============================

const dialogueBox =
  document.getElementById('dialogue-box');

const dialogueName =
  document.getElementById('dialogue-name');

const dialogueDepartment =
  document.getElementById('dialogue-department');

const dialogueText =
  document.getElementById('dialogue-text');

const dialogueAvatar =
  document.getElementById('dialogue-avatar');

const dialogueCtx = dialogueAvatar.getContext('2d');

dialogueCtx.imageSmoothingEnabled = false;

let currentNPC = null;
let dialogueLines = [];
let dialogueIndex = 0;

let typingTimer = null;
let isTyping = false;
let isDialogueLoading = false;
let dialogueRequestId = 0;

const typingSpeed = 35;

// 대화 시작
async function startDialogue(npc) {
  if (isTalking || isDialogueLoading) {
    return;
  }

  const requestId = ++dialogueRequestId;
  isTalking = true;
  currentNPC = npc;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  interactionUI.hidden = true;
  dialogueBox.hidden = false;

  dialogueName.textContent =
    `${npc.name} ${npc.rank}`;

  dialogueDepartment.textContent =
    npc.department;

  // NPC 초상화
  dialogueCtx.clearRect(0, 0, 96, 112);

  drawCharacter(
    dialogueCtx,
    16,
    6,
    npc.avatar,
    4,
    'down',
    0
  );

  isDialogueLoading = true;

  dialogueLines = [];
  dialogueIndex = 0;

  const nickname = playerProfile.nickname;

  try {
    const roomLines = getRoomNPCDialogue(
      npc.id,
      nickname,
      {
        activity: npc.activity,
        hour: gameTime.hour + gameTime.minute / 60,
        day: gameTime.day
      }
    );

    const lines = roomLines ?? await prepareDialogue(
      npc.id,
      nickname,
      () => {
        if (
          requestId !== dialogueRequestId ||
          !isTalking
        ) {
          return;
        }

        dialogueText.textContent =
          '업무 요청 내용을 확인하고 있습니다...';

        dialogueBox.setAttribute(
          'aria-busy',
          'true'
        );
      }
    );

    if (
      requestId !== dialogueRequestId ||
      !isTalking
    ) {
      return;
    }

    dialogueLines = lines;

  } catch (error) {
    console.error(
      '[KANET AI] 대화 연결 오류:',
      error
    );

    if (
      requestId !== dialogueRequestId ||
      !isTalking
    ) {
      return;
    }

    dialogueLines = getDialogue(
      npc.id,
      nickname
    );

  } finally {
    if (requestId === dialogueRequestId) {
      isDialogueLoading = false;

      dialogueBox.removeAttribute(
        'aria-busy'
      );
    }
  }

  if (
    requestId !== dialogueRequestId ||
    !isTalking
  ) {
    return;
  }

  if (!dialogueLines.length) {
    dialogueLines = ['안녕하세요!'];
  }

  dialogueIndex = 0;

  typeDialogue();
}

// 타이핑 효과
function typeDialogue() {
  clearInterval(typingTimer);

  const text = dialogueLines[dialogueIndex];

  dialogueText.textContent = '';

  let index = 0;
  isTyping = true;

  typingTimer = setInterval(() => {
    dialogueText.textContent += text[index];
    index++;

    if (index >= text.length) {
      clearInterval(typingTimer);
      isTyping = false;
    }
  }, typingSpeed);
}

// 다음 대사
function nextDialogue() {
  if (!isTalking || isDialogueLoading) {
    return;
  }
  if (isTyping) {
    clearInterval(typingTimer);

    dialogueText.textContent =
      dialogueLines[dialogueIndex];

    isTyping = false;
    return;
  }

  dialogueIndex++;

  if (dialogueIndex >= dialogueLines.length) {
    const npc = currentNPC;

    const canReport =
      activeQuest &&
      activeQuest.stage === 1 &&
      npc?.id === activeQuest.npcId;

    const quest = npc && !activeQuest
      ? getQuestByNPC(npc.id)
      : null;

    endDialogue();

    if (canReport) {
      reportQuest();
      return;
    }

    if (quest) {
      showQuest(quest);
    }

    return;
  }

  typeDialogue();
}

// 대화 종료
function endDialogue() {
  dialogueRequestId++;
  isDialogueLoading = false;

  dialogueBox.removeAttribute(
    'aria-busy'
  );
  clearInterval(typingTimer);

  isTalking = false;
  isTyping = false;

  dialogueBox.hidden = true;

  dialogueText.textContent = '';

  currentNPC = null;
  dialogueIndex = 0;

  keys.clear();
}

// 키보드 상호작용
window.addEventListener('keydown', (e) => {
  if (!titleScreen.hidden) return;
  if (e.repeat) return;
  if (
  isQuestOpen ||
  isComputerOpen ||
  isRewardOpen
) return;

  if (isTalking) {
    if (e.code === 'Escape') {
      endDialogue();
      return;
    }

    if (e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      nextDialogue();
    }

    return;
  }

  if (e.code === 'KeyE') {
  e.preventDefault();

  if (nearbyNPC) {
    startDialogue(nearbyNPC);
    return;
  }

  if (nearbyComputer) {
    openComputer();
    return;
  }
}
});

// 마우스 클릭으로 다음 대사
dialogueBox.addEventListener('click', nextDialogue);

// =============================
// 업무 의뢰 시스템
// =============================

const questOverlay =
  document.getElementById('quest-overlay');

const questTitle =
  document.getElementById('quest-title');

const questRequester =
  document.getElementById('quest-requester');

const questDifficulty =
  document.getElementById('quest-difficulty');

const questReward =
  document.getElementById('quest-reward');

const questDescription =
  document.getElementById('quest-description');

const questAccept =
  document.getElementById('quest-accept');

const questDecline =
  document.getElementById('quest-decline');

let offeredQuest = null;
let isQuestOpen = false;

// 업무 의뢰창 열기
function showQuest(quest) {
  offeredQuest = quest;
  isQuestOpen = true;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  interactionUI.hidden = true;

  questTitle.textContent = quest.title;

  questRequester.textContent =
    quest.requester;

  questDifficulty.textContent =
    '★'.repeat(quest.difficulty) +
    '☆'.repeat(5 - quest.difficulty);

  questReward.textContent =
    `${quest.xp} XP / ₩${quest.money.toLocaleString()}`;

  questDescription.textContent =
    quest.description;

  questOverlay.hidden = false;
}

// 업무 의뢰창 닫기
function closeQuest() {
  questOverlay.hidden = true;

  offeredQuest = null;
  isQuestOpen = false;

  keys.clear();
}

// 업무 수락
questAccept.addEventListener('click', () => {
  if (!offeredQuest) return;

  if (acceptQuest(offeredQuest.id)) {
    const npc = npcs.find(
      n => n.id === offeredQuest.npcId
    );

    if (npc) {
      npc.hasQuest = false;
    }

    console.log('업무 수락:', activeQuest.title);

closeQuest();
updateQuestHUD();
  }
});

// 업무 거절
questDecline.addEventListener('click', () => {
  closeQuest();
});

// ESC로 업무창 닫기
window.addEventListener('keydown', (e) => {
  if (isQuestOpen && e.code === 'Escape') {
    e.preventDefault();
    closeQuest();
  }
});

// =============================
// 현재 업무 HUD
// =============================

function updateQuestHUD() {
  const hud =
    document.getElementById('quest-hud');

  if (!activeQuest) {
    hud.hidden = true;
    return;
  }

  hud.hidden = false;

  document.getElementById(
    'quest-hud-title'
  ).textContent = activeQuest.title;

  document.getElementById(
    'quest-hud-requester'
  ).textContent = `의뢰인: ${activeQuest.requester}`;

  document.getElementById(
    'quest-hud-reward'
  ).textContent =
    `${activeQuest.xp} XP / ₩${activeQuest.money.toLocaleString()}`;

  const objective1 =
    document.getElementById('quest-objective-1');

  const objective2 =
    document.getElementById('quest-objective-2');

  objective1.textContent =
    activeQuest.stage >= 1
      ? '✓ 네트워크 장애 해결 완료'
      : '□ 업무용 컴퓨터에서 장애 해결하기';

  objective2.textContent =
    activeQuest.stage >= 2
      ? '✓ 업무 완료 보고'
      : '□ 의뢰인에게 업무 완료 보고하기';

  objective1.classList.toggle(
    'completed',
    activeQuest.stage >= 1
  );

  objective2.classList.toggle(
    'completed',
    activeQuest.stage >= 2
  );
}

// =============================
// 업무용 컴퓨터 시스템
// =============================

const computerInteraction =
  document.getElementById('computer-interaction');

const computerOverlay =
  document.getElementById('computer-overlay');

const computerFrame =
  document.getElementById('computer-frame');

const computerClose =
  document.getElementById('computer-close');

let nearbyComputer = null;
let isComputerOpen = false;

function updateComputerInteraction() {
  if (isOutsideOfficeMap()) {
    computerInteraction.hidden = true;
    return;
  }

  if (getNearbyOfficeDoor()) {
    computerInteraction.hidden = true;
    return;
  }

  nearbyComputer = null;
  computerInteraction.hidden = true;

  if (
    isTalking ||
    isQuestOpen ||
    isComputerOpen ||
    nearbyNPC ||
    !activeQuest ||
    activeQuest.stage !== 0
    || isRewardOpen || isPromotionOpen
  ) {
    return;
  }

  let closestDistance = 65;

  for (const desk of desks) {
    const computerX = desk.x + 32;
    const computerY = desk.y + 30;

    const distance = Math.hypot(
      player.x + 16 - computerX,
      player.y + 24 - computerY
    );

    if (distance < closestDistance) {
      closestDistance = distance;
      nearbyComputer = desk;
    }
  }

  computerInteraction.hidden = !nearbyComputer;
}

function canOpenRackCLI(report) {
  if (
    report?.id !== 'RACK-01' ||
    !report.liveAvailable ||
    !activeQuest?.dynamic ||
    !activeQuest.missionId ||
    officeTransition.isActive() ||
    isComputerOpen
  ) {
    return false;
  }

  const record = dynamicMissionStore.get(
    activeQuest.missionId
  );

  return record?.status === 'active';
}

function openComputer(source = 'office') {
  const fromRack = source === 'rack';

  if (
    (!fromRack && isOutsideOfficeMap()) ||
    officeTransition.isActive() ||
    isComputerOpen
  ) {
    return false;
  }

  if (
    (!fromRack && !nearbyComputer) ||
    !activeQuest
  ) {
    return false;
  }

  if (fromRack) {
    const device = findNearbyServerDevice(player);

    if (
      device?.id !== 'RACK-01' ||
      !activeQuest.dynamic
    ) {
      return false;
    }
  }

  const missionId = activeQuest.missionId;

  if (!missionId) return;

  if (activeQuest.dynamic) {
    const record = dynamicMissionStore.get(missionId);

    if (!record || record.status !== 'active') {
      console.error('유효하지 않은 동적 미션');
      return;
    }
  }

  isComputerOpen = true;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  interactionUI.hidden = true;
  computerInteraction.hidden = true;

  const mobileQuery =
    document.documentElement.classList.contains(
      'kanet-mobile'
    )
      ? '&mobilePreview=1'
      : '';

  const missionUrl =
    `./lab.html?mission=${encodeURIComponent(missionId)}` +
    mobileQuery;

  computerFrame.setAttribute('src', missionUrl);

  computerOverlay.hidden = false;

  return true;
}

function closeComputer() {
  serverSignalCache.invalidate();

  isComputerOpen = false;

  computerOverlay.hidden = true;

  keys.clear();

  computerFrame.setAttribute('src', 'about:blank');

  checkMissionResult();

  window.focus();
}
computerClose.addEventListener(
  'click',
  closeComputer
);

// CLI 실습 완료 여부 확인
function checkMissionResult() {
  if (!activeQuest) {
    return false;
  }

  try {
    // 동적 미션 확인
    if (activeQuest.dynamic) {
      syncActiveQuest();

      updateQuestHUD();

      if (activeQuest?.stage === 1) {
        console.log('동적 네트워크 장애 해결 완료');
        return true;
      }

      return false;
    }

    // 기존 교육 미션 확인
    if (activeQuest.stage !== 0) {
      return false;
    }

    const progress = JSON.parse(
      localStorage.getItem('router-academy-v1')
    );

    if (
      progress?.completed?.includes(
        activeQuest.missionId
      )
    ) {
      advanceQuest();

      updateQuestHUD();

      console.log('네트워크 장애 해결 완료');

      return true;
    }

  } catch (error) {
    console.error('실습 결과 확인 실패', error);
  }

  return false;
}
function grantDynamicXP(quest) {
  const storageKey = 'router-academy-v1';

  const progress = JSON.parse(
    localStorage.getItem(storageKey)
  );

  if (
    !progress ||
    !Array.isArray(progress.completed)
  ) {
    throw new Error('경험치 저장 데이터가 없습니다.');
  }

  const record = dynamicMissionStore.get(quest.id);

  if (!record || record.status !== 'completed') {
    return false;
  }

  // 중복 경험치 지급 방지
  if (progress.completed.includes(quest.id)) {
    return false;
  }

  progress.completed.push(quest.id);

  progress.xp =
    (Number(progress.xp) || 0) + record.xp;

  localStorage.setItem(
    storageKey,
    JSON.stringify(progress)
  );

  return true;
}

function reportQuest() {
  if (!activeQuest) return;

  if (activeQuest.dynamic) {
    syncActiveQuest();
  }

  if (activeQuest?.stage !== 1) {
    return;
  }

  // 업무 보고 전 직급 확인
  const oldRank = getRank(career.xp);

  // 동적 미션의 보상 저장소 사전 확인
  if (activeQuest.dynamic) {
    try {
      const progress = JSON.parse(
        localStorage.getItem('router-academy-v1')
      );

      if (
        !progress ||
        !Array.isArray(progress.completed)
      ) {
        console.error('경험치 저장 데이터 오류');
        return;
      }
    } catch (error) {
      console.error(error);
      return;
    }
  }

  if (!advanceQuest()) {
    return;
  }

  const quest = completeQuest();

  if (!quest) return;

  // 동적 미션 경험치 지급
  if (quest.dynamic) {
    grantDynamicXP(quest);
  }

  // 최신 경험치 불러오기
  loadCareer();

  const newRank = getRank(career.xp);

  // 승진 여부 확인
  if (newRank.xp > oldRank.xp) {
    pendingPromotion = {
      oldRank,
      newRank
    };
  }

  // 업무 완료 금액 지급
  career.money += quest.money;

  playerProfile.money = career.money;

  localStorage.setItem(
    PROFILE_KEY,
    JSON.stringify(playerProfile)
  );

  updateQuestHUD();

  drawHUD();

  saveOffice();

  showReward(quest);

  console.log(
    '업무 완료:',
    quest.title,
    `+${quest.xp} XP`,
    `₩${quest.money.toLocaleString()} 지급`
  );
}
// =============================
// 사무실 자동 저장 시스템
// =============================

const OFFICE_SAVE_KEY =
  'router-academy-office-v1';

function saveOffice() {
  if (!playerProfile || !titleScreen.hidden) {
    return;
  }

  const data = {
    map: officeMapManager.serialize(),
    nickname: playerProfile.nickname,

    player: {
      x: player.x,
      y: player.y,
      direction: player.direction
    },

    gameTime: { ...gameTime },

    money: career.money
  };

  try {
    localStorage.setItem(
      OFFICE_SAVE_KEY,
      JSON.stringify(data)
    );

    playerProfile.money = career.money;
    playerProfile.day = gameTime.day;

    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify(playerProfile)
    );

  } catch (error) {
    console.error('게임 저장 실패:', error);
  }
}

function loadOffice() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(OFFICE_SAVE_KEY)
    );

    if (
      !saved ||
      typeof saved !== 'object' ||
      saved.nickname !== playerProfile?.nickname
    ) {
      return;
    }

    const restoredMap =
      officeMapManager.restore(saved.map ?? null);

    const spawn = getCurrentMapSafeSpawn();

    const validMap = restoredMap || saved.map == null;

    const position = validMap
      ? saved.player
      : null;

    player.x = Number.isFinite(position?.x)
      ? position.x
      : spawn.x;

    player.y = Number.isFinite(position?.y)
      ? position.y
      : spawn.y;

    player.direction = [
      'up', 'down', 'left', 'right'
    ].includes(position?.direction)
      ? position.direction
      : spawn.direction;

    if (checkCollision(player.x, player.y)) {
      Object.assign(player, spawn);

      if (!isOutsideOfficeMap()) {
        resolvePlayerCollision();
      }
    }

    player.moving = false;
    player.walkTime = 0;
    player.walkFrame = 0;

    keys.clear();

    if (
      saved.gameTime &&
      typeof saved.gameTime === 'object' &&
      !Array.isArray(saved.gameTime)
    ) {
      for (const key of Object.keys(gameTime)) {
        const value = saved.gameTime[key];

        if (Number.isFinite(value) && value >= 0) {
          gameTime[key] = value;
        }
      }
    }

    if (
      Number.isFinite(saved.money) &&
      saved.money >= 0
    ) {
      career.money = saved.money;
    }

    loadCareer();

  } catch (error) {
    console.error('게임 불러오기 실패:', error);
  }
}

function getCurrentMapSafeSpawn() {
  const spawns = {
    office: {
      x: 394,
      y: 185,
      direction: 'down'
    },
    hallway: HALLWAY_SPAWN,
    'server-room': SERVER_ROOM_SPAWN,
    'meeting-room': MEETING_ROOM_SPAWN,
    lounge: LOUNGE_SPAWN,
    cafeteria: CAFETERIA_SPAWN,
    restroom: RESTROOM_SPAWN,
    lobby: LOBBY_SPAWN
  };

  return {
    ...(spawns[officeMapManager.getCurrentMapId()] ??
      spawns.office)
  };
}

// 5초마다 자동 저장
setInterval(saveOffice, 5000);

// 새로고침 또는 페이지 종료 시 저장
window.addEventListener('pagehide', saveOffice);

// 다른 탭으로 이동할 때 저장
document.addEventListener(
  'visibilitychange',
  () => {
    if (document.hidden) {
      saveOffice();
    }
  }
);

// =============================
// 업무 완료 보상 시스템
// =============================

const rewardOverlay =
  document.getElementById('reward-overlay');

const rewardConfirm =
  document.getElementById('reward-confirm');

let isRewardOpen = false;

function showReward(quest) {
  isRewardOpen = true;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  interactionUI.hidden = true;
  computerInteraction.hidden = true;

  document.getElementById(
    'reward-title'
  ).textContent = quest.title;

  document.getElementById(
    'reward-xp'
  ).textContent = `+${quest.xp} XP`;

  document.getElementById(
    'reward-money'
  ).textContent =
    `₩${quest.money.toLocaleString()}`;

  try {
    renderRewardReview(quest);
  } catch (error) {
    console.warn('[KANET] 평가창 연동 실패:', error);
  }

  rewardOverlay.hidden = false;
}

function closeReward() {
  isRewardOpen = false;
  rewardOverlay.hidden = true;

  keys.clear();

  if (pendingPromotion) {
    const { oldRank, newRank } =
      pendingPromotion;

    pendingPromotion = null;

    showPromotion(oldRank, newRank);
  }
}

function resolvePlayerCollision() {
  if (!checkCollision(player.x, player.y)) {
    return;
  }

  const originX = player.x;
  const originY = player.y;

  const minX = room.x;
  const maxX = room.x + room.width - player.width;

  const minY = room.y + 64 - 40;
  const maxY = room.y + room.height - player.height;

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

const promotionOverlay =
  document.getElementById('promotion-overlay');

const promotionConfirm =
  document.getElementById('promotion-confirm');

let isPromotionOpen = false;
let pendingPromotion = null;

function showPromotion(oldRank, newRank) {
  isPromotionOpen = true;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  interactionUI.hidden = true;
  computerInteraction.hidden = true;

  document.getElementById(
    'promotion-old-rank'
  ).textContent = oldRank.name;

  const newRankElement =
    document.getElementById('promotion-new-rank');

  newRankElement.textContent = newRank.name;
  newRankElement.style.color = newRank.color;

  document.getElementById(
    'promotion-description'
  ).textContent =
    `새로운 일급: ₩${newRank.salary.toLocaleString()}\n` +
    `업무 난이도: ${'★'.repeat(newRank.difficulty)}${'☆'.repeat(5 - newRank.difficulty)}`;

  promotionOverlay.hidden = false;
}

function closePromotion() {
  isPromotionOpen = false;
  promotionOverlay.hidden = true;

  keys.clear();
}

promotionConfirm.addEventListener(
  'click',
  closePromotion
);

rewardConfirm.addEventListener(
  'click',
  closeReward
);

// =============================
// 새 게임 초기화 시스템
// =============================

function resetGameProgress() {
  serverSignalCache.invalidate();

  officeMapManager.reset();
  roomNPCStore.reset();
  officeTransition.reset();
  updateMapTransitionOverlay();

  // 기존 업무 및 저장 데이터 초기화
  localStorage.removeItem('router-academy-v1');
  localStorage.removeItem(OFFICE_SAVE_KEY);

  resetQuests();

  // 경력 초기화
  career.xp = 0;
  career.money = 0;

  loadCareer();

  // 플레이어 초기화
  Object.assign(player, {
    x: 394,
    y: 185,
    direction: 'down',
    moving: false,
    walkTime: 0,
    walkFrame: 0
  });

  // 게임 시간 초기화
  Object.assign(gameTime, {
    day: 1,
    hour: 9,
    minute: 0,
    elapsed: 0,
    speed: 3
  });

  // NPC 초기화
  for (const npc of npcs) {
    if (npc.route?.length > 0) {
      npc.x = npc.route[0].x;
      npc.y = npc.route[0].y;
      npc.routeIndex = 1;
    }

    npc.waitTime = Math.random() * 4;
    npc.moving = false;
    npc.walkTime = 0;
    npc.walkFrame = 0;
    npc.hasQuest = !!getQuestByNPC(npc.id);
  }

  pendingPromotion = null;
  nearbyNPC = null;
  nearbyComputer = null;

  keys.clear();

  console.log('새 게임 초기화 완료');
}

// ========================================
// STEP 44-3 출입문 상호작용 시스템
// ========================================

let doorNoticeTimer = null;

function getDoorInteractionState() {
  return {
    isTalking,
    isQuestOpen,
    isComputerOpen,
    isRewardOpen,
    isPromotionOpen,

    isTransitioning:
      officeMapManager.isTransitioning(),

    isTitleOpen:
      !document.getElementById('title-screen').hidden
  };
}

function getNearbyOfficeDoor() {
  if (
    !canInteractWithDoor(
      getDoorInteractionState()
    )
  ) {
    return null;
  }

  return findNearestDoor(
    player,
    officeMapManager.getCurrentMapId()
  );
}

function updateDoorInteraction() {
  const panel =
    document.getElementById('door-interaction');

  const label =
    document.getElementById('door-destination');

  if (!panel || !label) {
    return false;
  }

  const door = getNearbyOfficeDoor();

  if (!door) {
    if (
      isServerRoomMap() &&
      canInteractWithDoor(getDoorInteractionState())
    ) {
      const device = findNearbyServerDevice(player);

      if (device) {
        const bounds = canvas.getBoundingClientRect();

        const scaleX = bounds.width / canvas.width;
        const scaleY = bounds.height / canvas.height;

        const screenX =
          bounds.left + (player.x + 16) * scaleX;

        const screenY =
          bounds.top + (player.y - 8) * scaleY;

        const name = device.name + ' 점검';

        if (label.textContent !== name) {
          label.textContent = name;
        }

        panel.style.left =
          Math.max(
            100,
            Math.min(window.innerWidth - 100, screenX)
          ) + 'px';

        panel.style.top =
          Math.max(100, screenY) + 'px';

        panel.hidden = false;

        return true;
      }
    }

    panel.hidden = true;
    return false;
  }

  const destination = getDoorLabel(door);

  if (label.textContent !== destination) {
    label.textContent = destination;
  }

  const bounds = canvas.getBoundingClientRect();

  const scaleX = bounds.width / canvas.width;
  const scaleY = bounds.height / canvas.height;

  const screenX =
    bounds.left + door.interactionX * scaleX;

  const screenY =
    bounds.top + (door.y + 8) * scaleY;

  panel.style.left = `${screenX}px`;

  panel.style.top =
    `${Math.max(65, screenY)}px`;

  panel.hidden = false;

  return true;
}

function showDoorNotice(message) {
  const notice =
    document.getElementById('door-notice');

  if (!notice) {
    return;
  }

  clearTimeout(doorNoticeTimer);

  notice.textContent = message;
  notice.hidden = false;

  doorNoticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 1800);
}

function handleDoorInteraction(event) {
  if (serverDevicePanel.isOpen()) {
    return;
  }
  if (officeTransition.isActive()) {
    return;
  }

  if (
    event.code !== 'KeyE' &&
    event.key?.toLowerCase() !== 'e'
  ) {
    return;
  }

  if (
    event.isComposing ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    return;
  }

  if (
    event.target?.matches?.(
      'input, textarea, select, [contenteditable="true"]'
    )
  ) {
    return;
  }

  if (isTalking) return;

  const door = getNearbyOfficeDoor();

  if (!door) {
    if (isOutsideOfficeMap()) {
      event.preventDefault();
      event.stopImmediatePropagation();

      if (
        isServerRoomMap() &&
        !event.repeat &&
        canInteractWithDoor(getDoorInteractionState())
      ) {
        const device = findNearbyServerDevice(player);

        if (device) {
          serverDevicePanel.open(device.id);
          return;
        }
      }

      if (
        !event.repeat &&
        canInteractWithDoor(getDoorInteractionState())
      ) {
        const npc = roomNPCStore.getNearbyNPC(
          officeMapManager.getCurrentMapId(),
          player
        );

        if (npc) {
          roomNPCStore.facePlayer(npc, player);
          startDialogue(npc);
        }
      }
    }

    return;
  }

  event.preventDefault();
  event.stopImmediatePropagation();

  if (event.repeat) {
    return;
  }

  const result = requestDoorTravel({
    player,
    door,
    mapManager: officeMapManager,
    state: getDoorInteractionState()
  });

  if (!result.success) {
    if (result.reason === 'unavailable') {
      showDoorNotice(
        `${getDoorLabel(door)} 준비 중`
      );
    }

    return;
  }

  // 실제 화면 전환은 STEP 44-4에서 연결
  const started = startMapTravel(
    result.destination,
    enterHallwayMap
  );

  if (!started) {
    showDoorNotice('지금은 이동할 수 없습니다.');
  }
}

window.addEventListener(
  'keydown',
  handleDoorInteraction,
  true
);

// ========================================
// STEP 44-4 맵 화면 전환 시스템
// ========================================

let locationBannerTimer = null;

function showMapLocation(map) {
  if (!map) {
    return;
  }

  const banner =
    document.getElementById('map-location-banner');

  const name =
    document.getElementById('map-location-name');

  const english =
    document.getElementById('map-location-english');

  if (!banner || !name || !english) {
    return;
  }

  clearTimeout(locationBannerTimer);

  name.textContent = map.name;
  english.textContent = map.englishName;

  banner.classList.remove('location-visible');

  banner.hidden = false;

  void banner.offsetWidth;

  banner.classList.add('location-visible');

  locationBannerTimer = setTimeout(() => {
    banner.hidden = true;

    banner.classList.remove(
      'location-visible'
    );
  }, 2800);
}

function hideMapLocation() {
  clearTimeout(locationBannerTimer);

  const banner =
    document.getElementById('map-location-banner');

  if (banner) {
    banner.hidden = true;

    banner.classList.remove(
      'location-visible'
    );
  }
}

function updateMapTransitionOverlay() {
  const overlay =
    document.getElementById('map-transition-overlay');

  if (!overlay) {
    return;
  }

  overlay.hidden =
    !officeTransition.isActive();

  overlay.style.opacity =
    String(officeTransition.getOpacity());
}

function stopPlayerForTransition() {
  keys.clear();

  player.moving = false;
  player.walkTime = 0;
  player.walkFrame = 0;

  nearbyNPC = null;

  interactionUI.hidden = true;
  computerInteraction.hidden = true;

  for (const id of [
    'door-interaction',
    'door-notice'
  ]) {
    const element = document.getElementById(id);

    if (element) {
      element.hidden = true;
    }
  }

  hideMapLocation();
}

// 실제 공간의 렌더링과 진입 위치는
// STEP 44-5에서 연결한다.

function startMapTravel(destination, placePlayer) {
  if (
    officeTransition.isActive() ||
    !canInteractWithDoor(getDoorInteractionState()) ||
    typeof placePlayer !== 'function'
  ) {
    return false;
  }

  if (!officeMapManager.beginTransition(destination)) {
    return false;
  }

  const previous = officeMapManager.serialize();

  const originalPosition = {
    x: player.x,
    y: player.y,
    direction: player.direction
  };

  stopPlayerForTransition();

  const started = officeTransition.start({
    target: destination,

    switchMap(target) {
      if (!officeMapManager.finishTransition()) {
        return false;
      }

      const placed = placePlayer(
        target,
        previous.mapId
      );

      if (placed === false) {
        return false;
      }

      return true;
    },

    complete() {
      keys.clear();

      updateMapTransitionOverlay();

      showMapLocation(
        officeMapManager.getCurrentMap()
      );
    },

    error(error) {
      officeMapManager.restore(previous);

      Object.assign(
        player,
        originalPosition
      );

      keys.clear();

      updateMapTransitionOverlay();

      showDoorNotice(
        '공간 이동에 실패했습니다.'
      );

      console.error(
        '[KANET] Map transition failed:',
        error
      );
    }
  });

  if (!started) {
    officeMapManager.cancelTransition();
    return false;
  }

  updateMapTransitionOverlay();

  return true;
}

// 화면 전환 중 게임 조작 차단

window.addEventListener(
  'keydown',
  event => {
    if (!officeTransition.isActive()) {
      return;
    }

    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    ) {
      return;
    }

    if ([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyE',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'Enter',
      'Escape'
    ].includes(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();

      keys.clear();
    }
  },
  true
);

// ========================================
// STEP 44-5-2 실제 중앙 복도 이동
// ========================================

function isOutsideOfficeMap() {
  return (
    officeMapManager.getCurrentMapId() !== 'office'
  );
}

function enterHallwayMap(destination, previousMap) {
  serverSignalCache.invalidate();

  let spawn;

  if (
    destination === 'lobby' &&
    previousMap === 'hallway'
  ) {
    spawn = { ...LOBBY_SPAWN };
  } else if (
    destination === 'cafeteria' &&
    previousMap === 'hallway'
  ) {
    spawn = { ...CAFETERIA_SPAWN };
  } else if (
    destination === 'restroom' &&
    previousMap === 'hallway'
  ) {
    spawn = { ...RESTROOM_SPAWN };
  } else if (
    destination === 'hallway' &&
    ['cafeteria', 'restroom', 'lobby'].includes(previousMap)
  ) {
    spawn = getFacilityReturnSpawn(previousMap);
  } else if (
    destination === 'lounge' &&
    previousMap === 'hallway'
  ) {
    spawn = { ...LOUNGE_SPAWN };
  } else if (
    destination === 'hallway' &&
    previousMap === 'lounge'
  ) {
    spawn = getLoungeReturnSpawn();
  } else if (
    destination === 'meeting-room' &&
    previousMap === 'hallway'
  ) {
    spawn = {
      ...MEETING_ROOM_SPAWN
    };
  } else if (
    destination === 'hallway' &&
    previousMap === 'meeting-room'
  ) {
    spawn = {
      x: 192,
      y: 102,
      direction: 'down'
    };
  } else if (
    destination === 'server-room' &&
    previousMap === 'hallway'
  ) {
    spawn = {
      ...SERVER_ROOM_SPAWN
    };
  } else if (
    destination === 'hallway' &&
    previousMap === 'server-room'
  ) {
    spawn = {
      x: 80,
      y: 102,
      direction: 'down'
    };
  } else if (
    destination === 'hallway' &&
    previousMap === 'office'
  ) {
    spawn = {
      ...HALLWAY_SPAWN
    };
  } else if (
    destination === 'office' &&
    previousMap === 'hallway'
  ) {
    spawn = {
      x: 304,
      y: 82,
      direction: 'down'
    };
  } else {
    return false;
  }

  Object.assign(player, spawn);

  player.moving = false;
  player.walkTime = 0;
  player.walkFrame = 0;

  keys.clear();

  nearbyNPC = null;

  interactionUI.hidden = true;
  computerInteraction.hidden = true;

  if (
    destination !== 'office' &&
    checkCollision(player.x, player.y)
  ) {
    return false;
  }

  if (destination === 'office') {
    resolvePlayerCollision();

    if (checkCollision(player.x, player.y)) {
      return false;
    }
  }

  console.log(
    '[KANET MAP]',
    previousMap,
    '->',
    destination
  );

  return true;
}


// ========================================
// STEP 44-5-3 KANET Compact HUD
// ========================================

function initializeCompactHUD() {
  const get = id => document.getElementById(id);

  const root = document.documentElement;

  const originalHUD = get('game-hud');
  const questHUD = get('quest-hud');
  const title = get('title-screen');

  const bar = get('kanet-topbar');
  const showButton = get('compact-hud-show');
  const hideButton = get('compact-hud-hide');

  const questButton = get('compact-quest-button');
  const questLabel = get('compact-quest-label');
  const questDot = get('compact-quest-dot');

  const xpFill = get('compact-exp-fill');

  const locationName = get('compact-location');
  const locationEnglish = get('compact-location-en');

  if (
    !originalHUD ||
    !questHUD ||
    !title ||
    !bar ||
    !showButton ||
    !hideButton ||
    !questButton ||
    !questLabel ||
    !questDot ||
    !xpFill ||
    !locationName ||
    !locationEnglish
  ) {
    console.warn('[KANET HUD] Required elements missing');
    return;
  }

  const fields = [
    ['hud-name', 'compact-name'],
    ['hud-rank', 'compact-rank'],
    ['hud-xp', 'compact-xp'],
    ['hud-money', 'compact-money'],
    ['hud-day', 'compact-day'],
    ['hud-time', 'compact-time']
  ];

  let manuallyHidden = false;
  let questExpanded = false;
  let previousMap = null;

  function isPlaying() {
    return (
      title.hidden &&
      !originalHUD.hidden
    );
  }

  function isBusy() {
    if (serverDevicePanel.isOpen()) {
      return true;
    }

    return (
      isTalking ||
      isQuestOpen ||
      isComputerOpen ||
      isRewardOpen ||
      isPromotionOpen ||
      officeTransition.isActive()
    );
  }

  function updateText(element, value) {
    if (
      element &&
      element.textContent !== value
    ) {
      element.textContent = value;
    }
  }

  function syncPlayerInfo() {
    for (const [sourceId, targetId] of fields) {
      const source = get(sourceId);
      const target = get(targetId);

      if (!source || !target) {
        continue;
      }

      updateText(
        target,
        source.textContent.trim()
      );
    }

    const originalFill = get('exp-fill');

    if (originalFill) {
      const width = originalFill.style.width;

      if (width && xpFill.style.width !== width) {
        xpFill.style.width = width;
      }
    }

    const originalRank = get('hud-rank');
    const compactRank = get('compact-rank');

    if (originalRank && compactRank) {
      compactRank.style.color =
        originalRank.style.color || '';
    }
  }

  function syncLocation() {
    const map = officeMapManager.getCurrentMap();

    if (!map) {
      return;
    }

    if (map.id !== previousMap) {
      previousMap = map.id;

      questExpanded = false;

      updateText(locationName, map.name);
      updateText(locationEnglish, map.englishName);
    }
  }

  function syncVisibility() {
    const playing = isPlaying();

    const visible =
      playing && !manuallyHidden;

    const hasQuest =
      playing && !questHUD.hidden;

    if (
      !hasQuest ||
      !visible ||
      isBusy()
    ) {
      questExpanded = false;
    }

    root.classList.toggle(
      'kanet-playing',
      playing
    );

    root.classList.toggle(
      'kanet-hud-active',
      visible
    );

    root.classList.toggle(
      'kanet-quest-expanded',
      visible && hasQuest && questExpanded
    );

    bar.hidden = !visible;

    showButton.hidden =
      !playing || !manuallyHidden;

    questButton.disabled = !hasQuest;

    questButton.setAttribute(
      'aria-expanded',
      String(questExpanded)
    );

    questButton.title = hasQuest
      ? '현재 업무 확인'
      : '진행 중인 업무가 없습니다.';

    questDot.hidden =
      !hasQuest || questExpanded;

    updateText(
      questLabel,
      hasQuest ? '업무 1' : '업무 0'
    );
  }

  function refresh() {
    syncPlayerInfo();
    syncLocation();
    syncVisibility();
  }

  function setHUDHidden(hidden) {
    if (!isPlaying()) {
      return;
    }

    manuallyHidden = hidden;

    questExpanded = false;

    syncVisibility();
  }

  questButton.addEventListener('click', () => {
    if (
      !isPlaying() ||
      questHUD.hidden ||
      isBusy()
    ) {
      return;
    }

    questExpanded = !questExpanded;

    syncVisibility();

    questButton.blur();
  });

  hideButton.addEventListener('click', () => {
    setHUDHidden(true);

    hideButton.blur();
  });

  showButton.addEventListener('click', () => {
    setHUDHidden(false);

    showButton.blur();
  });

  // HUD 외부 클릭 시 업무창 닫기

  document.addEventListener('pointerdown', event => {
    if (!questExpanded) {
      return;
    }

    if (
      questHUD.contains(event.target) ||
      questButton.contains(event.target)
    ) {
      return;
    }

    questExpanded = false;

    syncVisibility();
  });

  // Tab HUD 표시 및 숨김

  window.addEventListener(
    'keydown',
    event => {
      if (!isPlaying() || isBusy()) {
        return;
      }

      if (
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      if (
        event.target?.matches?.(
          'input, textarea, select, [contenteditable="true"]'
        )
      ) {
        return;
      }

      if (event.code === 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();

        if (!event.repeat) {
          setHUDHidden(!manuallyHidden);
        }

        return;
      }

      if (
        event.code === 'Escape' &&
        questExpanded
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();

        questExpanded = false;

        syncVisibility();
      }
    },
    true
  );

  // 기존 HUD 변경 데이터 감지

  const playerObserver = new MutationObserver(() => {
    syncPlayerInfo();
    syncVisibility();
  });

  playerObserver.observe(originalHUD, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      'style',
      'hidden'
    ]
  });

  const visibilityObserver = new MutationObserver(() => {
    refresh();
  });

  for (const element of [
    title,
    questHUD,
    get('computer-overlay'),
    get('quest-overlay'),
    get('reward-overlay'),
    get('promotion-overlay'),
    get('dialogue-box'),
    get('map-transition-overlay')
  ]) {
    if (!element) {
      continue;
    }

    visibilityObserver.observe(element, {
      attributes: true,
      attributeFilter: ['hidden']
    });
  }

  const locationSource = get('map-location-name');

  if (locationSource) {
    const locationObserver = new MutationObserver(() => {
      syncLocation();
      syncVisibility();
    });

    locationObserver.observe(locationSource, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  refresh();

  root.classList.add('kanet-hud-ready');

  console.log('[KANET HUD] Compact HUD initialized');
}

initializeCompactHUD();

// STEP 44-6 서버실

function isServerRoomMap() {
  return (
    officeMapManager.getCurrentMapId() === 'server-room'
  );
}


// STEP 44-6-4 장비 데이터 변경 감지

window.addEventListener('storage', event => {
  if (
    event.key === 'router-academy-dynamic-missions-v1' ||
    event.key === null
  ) {
    serverSignalCache.invalidate();
  }
});


// ====================================
// KANET Mobile Controls
// ====================================

const kanetMobileControls = installMobileControls({
  keys,

  getState() {
    const blocked =
      !titleScreen.hidden ||
      isComputerOpen ||
      isQuestOpen ||
      isRewardOpen ||
      isPromotionOpen ||
      serverDevicePanel.isOpen() ||
      officeTransition.isActive();

    return getMobileControlState({
      blocked,
      talking: isTalking,

      questExpanded:
        document.documentElement.classList.contains(
          'kanet-quest-expanded'
        )
    });
  }
});


function isMeetingRoomMap() {
  return officeMapManager.getCurrentMapId() === 'meeting-room';
}

function isLoungeMap() {
  return officeMapManager.getCurrentMapId() === 'lounge';
}

function getLoungeReturnSpawn() {
  const door = getDoors('hallway').find(
    item => item.destination === 'lounge'
  );

  if (!door) return { ...HALLWAY_SPAWN };

  const preferred = {
    x: door.interactionX - 16,
    y: door.interactionY > 180
      ? door.interactionY - 90
      : door.interactionY + 18,
    direction: door.interactionY > 180 ? 'up' : 'down'
  };

  if (!checkHallwayCollision(preferred.x, preferred.y)) {
    return preferred;
  }

  return { ...HALLWAY_SPAWN };
}

function isCafeteriaMap() {
  return officeMapManager.getCurrentMapId() === 'cafeteria';
}

function isRestroomMap() {
  return officeMapManager.getCurrentMapId() === 'restroom';
}

function getFacilityReturnSpawn(mapId) {
  const door = getDoors('hallway').find(
    item => item.destination === mapId
  );

  if (!door) return { ...HALLWAY_SPAWN };

  const direction = door.interactionY > 180 ? 'up' : 'down';

  const preferred = {
    x: door.interactionX - 16,
    y: door.interactionY > 180
      ? door.interactionY - 90
      : door.interactionY + 18,
    direction
  };

  if (!checkHallwayCollision(preferred.x, preferred.y)) {
    return preferred;
  }

  return { ...HALLWAY_SPAWN };
}

function isLobbyMap() {
  return officeMapManager.getCurrentMapId() === 'lobby';
}

function drawRoomCharacters() {
  const characters = roomNPCStore
    .getNPCs(officeMapManager.getCurrentMapId())
    .map(npc => ({
      depth: npc.y + 48,
      draw: () => drawRoomNPC(ctx, npc)
    }));

  characters.push({
    depth: player.y + 48,
    draw: () => drawCharacter(
      ctx,
      Math.round(player.x),
      Math.round(player.y),
      player.avatar,
      2,
      player.direction,
      player.walkFrame
    )
  });

  characters.sort((a, b) => a.depth - b.depth);

  for (const character of characters) {
    character.draw();
  }
}

function updateRoomNPCInteraction() {
  nearbyNPC = null;
  nearbyComputer = null;
  interactionUI.hidden = true;

  // Doors and server equipment have priority.
  if (updateDoorInteraction()) return;

  if (
    serverDevicePanel.isOpen() ||
    officeTransition.isActive() ||
    !canInteractWithDoor(getDoorInteractionState())
  ) {
    return;
  }

  const npc = roomNPCStore.getNearbyNPC(
    officeMapManager.getCurrentMapId(),
    player
  );

  if (!npc) return;

  nearbyNPC = npc;

  roomNPCStore.facePlayer(npc, player);

  const name = npc.activityLabel
    ? `${npc.name} ${npc.rank} · ${npc.activityLabel}`
    : `${npc.name} ${npc.rank}`;

  if (npcNameUI.textContent !== name) {
    npcNameUI.textContent = name;
  }

  const bounds = canvas.getBoundingClientRect();

  const scaleX = bounds.width / canvas.width;
  const scaleY = bounds.height / canvas.height;

  const screenX =
    bounds.left + (npc.x + 16) * scaleX;

  const screenY =
    bounds.top + (npc.y - 24) * scaleY;

  interactionUI.style.left = `${screenX}px`;
  interactionUI.style.top =
    `${Math.max(90, screenY)}px`;

  interactionUI.hidden = false;
}