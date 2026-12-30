
import {
  COMMUNITY_MAPS,COMMUNITY_SPAWN,
  isCommunityMap,checkCommunityCollision,
  getCommunityReturnSpawn,drawCommunity
} from './community.mjs';

import {
  TOWER_MAP_IDS,TOWER_SPAWN,
  isTowerMap,drawTower,
  checkTowerCollision,getTowerTravelSpawn,
  getTowerStation,canUseTowerTerminal,
  canReportTowerQuest
} from './tower.mjs';

import {
  getClientQuest,isTrainingCompleted as clientTrainingCompleted
} from './quest.mjs';

function nearbyTowerStation(){
  if(!canInteractWithDoor(getDoorInteractionState()))
    return null;

  return getTowerStation(
    officeMapManager.getCurrentMapId(),player
  );
}

function interactTower(){
  const station=nearbyTowerStation();

  if(!station)return false;

  if(station.id==='reception'){
    showDoorNotice('고객사 네트워크 담당자는 사무실에 있습니다.');
    return true;
  }

  if(station.id==='client'){
    if(!clientTrainingCompleted()){
      showDoorNotice('본사 교육 업무 6개를 먼저 완료해 주세요.');
      return true;
    }

    if(activeQuest){
      syncActiveQuest();

      if(activeQuest?.clientId==='sky-tower'){
        if(activeQuest.stage===1){
          reportQuest();
        }else{
          showDoorNotice('고객사 서버실에서 네트워크를 복구해 주세요.');
        }
      }else{
        showDoorNotice('현재 수행 중인 본사 업무를 먼저 완료해 주세요.');
      }

      return true;
    }

    const quest=getClientQuest();

    if(quest)showQuest(quest);
    else showDoorNotice('현재 받을 수 있는 고객사 업무가 없습니다.');

    return true;
  }

  if(station.id==='terminal'){
    if(canUseTowerTerminal(
      officeMapManager.getCurrentMapId(),player,activeQuest
    )){
      openComputer('tower');
    }else{
      showDoorNotice('고객사 업무를 수락한 후 콘솔을 사용해 주세요.');
    }

    return true;
  }

  return false;
}

import {
  HOTEL_SPAWN,HOTEL_ROOM_SPAWN,
  HOTEL_LOBBY_RETURN,drawHotel,
  getHotelReturnSpawn,checkHotelCollision,
  hasHotelBooking
} from './hotel.mjs';
import {
  FINANCE_SPAWN,drawFinance,
  getFinanceReturnSpawn,checkFinanceCollision
} from './finance.mjs';
import {
  RESTAURANT_SPAWN,
  createRestaurantSession,
  drawRestaurant,
  checkRestaurantCollision,
  getRestaurantReturnSpawn
} from './restaurant.mjs';
import {
  SHOP_SPAWN,
  drawShop,
  checkShopCollision,
  getShopReturnSpawn
} from './shop-world.mjs';
import {
  OFFICE_WIDTH,OFFICE_HEIGHT,OFFICE_ROOM,
  OFFICE_ENTRY,OFFICE_ZONES,OFFICE_DESKS,
  OFFICE_PLANTS,OFFICE_SERVERS,OFFICE_FIXTURES,
  getOfficeCamera,getOfficeObstacles,
  isOfficeBlocked,drawExpandedOfficeFloor,
  drawOfficeFixture,drawCompanyFurniture,drawCompanyWallDetails,drawDetailedWorkstation
} from './office-expansion.mjs';

function getWorldCamera() {
  if(isHomeMap()) return getHomeCamera(player);
  if(isOutdoorMap()) return getCityCamera(player);
  if(!isOutsideOfficeMap()) return getOfficeCamera(player);
  return {x:0,y:0};
}

function getMovementRoom() {
  if(isHomeMap()) return HOME_ROOM;
  return isOutsideOfficeMap()
    ?{x:32,y:20,width:576,height:320}
    :OFFICE_ROOM;
}

import {
  createWarpStore,
  findWarpSpawn
} from './warp-system.mjs';

import { installWarpUI } from './warp-ui.mjs';

const warpStore=createWarpStore();

const warpUI=installWarpUI({
  getDestinations:()=>warpStore.getDestinations(
    officeMapManager
  ),

  canOpen:()=>canOpenWarp(),

  onOpen(){
    keys.clear();
    player.moving=false;
    player.walkFrame=0;
  },

  onTravel:destination=>requestWarp(destination)
});

function canOpenWarp() {
  return Boolean(
    playerProfile &&
    titleScreen.hidden &&
    canOpenEconomy() &&
    !officeTransition.isActive() &&
    !officeMapManager.isTransitioning() &&
    !networkManual.isOpen() && !academyUI.isOpen() &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen &&
    minigamePanel.hidden
  );
}

function requestWarp(destination) {
  if(!canOpenWarp() ||
     !warpStore.canWarp(
       officeMapManager,destination
     )) return false;

  return startMapTravel(
    destination,
    ()=>{
      serverSignalCache.invalidate();

      const spawn=findWarpSpawn(
        getCurrentMapSafeSpawn(),
        checkCollision,
        destination==='outside'?CITY_WIDTH:destination==='office'?OFFICE_WIDTH:destination==='home'?HOME_WIDTH:640,
        destination==='outside'?CITY_HEIGHT:destination==='office'?OFFICE_HEIGHT:destination==='home'?HOME_HEIGHT:360
      );

      if(!spawn) return false;

      Object.assign(player,spawn);

      player.moving=false;
      player.walkFrame=0;
      player.walkTime=0;

      keys.clear();
      resetOutsideVehicleImpact(player);

      return true;
    },
    true
  );
}

import { installNetworkManual } from './network-manual-ui.mjs';

const networkManual = installNetworkManual();

import {installAcademy} from './academy-ui.mjs';
import {findAcademyDesk} from './office-expansion.mjs';

function nearbyAcademyDesk(){
  return findAcademyDesk(
    officeMapManager.getCurrentMapId(),
    player
  );
}

const academyUI=installAcademy({
  onCareerReward:()=>{
    loadCareer();
    drawHUD();
  },
  getMission:()=>activeQuest,
  atDesk:()=>Boolean(nearbyAcademyDesk())||
    getLifeStation(
      officeMapManager.getCurrentMapId(),player
    )==='study',

  canOpen:()=>canOpenWarp()&&
    !warpUI.isOpen()&&(
      !isOutsideOfficeMap()||
      getLifeStation(
        officeMapManager.getCurrentMapId(),player
      )==='study'
    ),

  onOpen(){
    keys.clear();
    player.moving=false;
    player.walkFrame=0;
  }
});


import {
  setCityHour,
  drawCityNightOverlay
} from './outside.mjs';

import {
  CAFE_MENU,
  isCafeOpen,
  createCafeStore,
  purchaseCafeItem
} from './cafe-system.mjs';

import {
  CAFE_SPAWN,
  CAFE_RETURN_SPAWN,
  checkCafeCollision,
  drawCafe
} from './cafe.mjs';

import {
  CITY_WIDTH,CITY_HEIGHT,getCityCamera
} from './city-world.mjs';

import {
  OUTSIDE_SPAWN,
  drawOutside,
  checkOutsideCollision,
  getSignalControlledVehicles,
  resetOutsideVehicleImpact,
  updateOutsideVehicleImpact,
  getLiveTrafficTime
} from './outside.mjs';

import { getNPCActivity } from './npc-activities.mjs';
import { findNearbyActivity } from './activity-stations.mjs';
import {
  drawDeskHD,
  drawComputerHD,
  drawChairHD,
  drawPlantHD,
  drawServerHD,
  drawCupHD,
  drawPaperHD
} from './furniture-hd.mjs';

import {
  createExecutiveAwardStore,
  getExecutiveRankDialogue,
  settleExecutiveAward
} from './executive-awards.mjs';

import {
  getExecutiveAwardProgress
} from './quest.mjs';

import {
  getExecutiveOffers,
  requestExecutiveQuest
} from './quest.mjs';

import { createSecurityController } from './minigame-security.mjs';
import { createHallwayController } from './minigame-hallway.mjs';
import { createDiagnosisController } from './minigame-diagnosis.mjs';
import { createCablingController } from './minigame-cabling.mjs';
import { createQuizController } from './minigame-quiz.mjs';
import { createHygieneController } from './minigame-hygiene.mjs';
import { createCoffeeController } from './minigame-coffee.mjs';
import { createMemoryController } from './minigame-memory.mjs';
import { createCafeteriaController } from './minigame-cafeteria.mjs';
import {
  createMinigameStore,
  getMinigamesByMap,
  settleMinigameResult
} from './minigame-system.mjs';

import { getCareerAccess, getPromotionDetails } from './career-permissions.mjs';
import { RANKS as CAREER_RANKS } from './career.mjs';
import { createEconomyStore, payDailySalary, ECONOMY_CATEGORIES } from './economy-system.mjs';
import { RESTROOM_ACTIONS, createRestroomStore, evaluateRestroomActivity, useRestroom } from './restroom-system.mjs';
import { createLoungeStore, useLounge, LOUNGE_ACTIONS, getGameMinute } from './lounge-system.mjs';
import { purchaseFood, CAFETERIA_MENU, isCafeteriaOpen, evaluateFoodPurchase } from './cafeteria-system.mjs';

import { createConditionStore } from './condition-system.mjs';

import {
  HOME_SPAWN,
  HOME_RETURN_SPAWN,
  HOME_WIDTH,HOME_HEIGHT,HOME_ROOM,HOME_LAYOUT_VERSION,
  getHomeCamera,restoreHomePosition,
  checkHomeCollision,
  drawHome,
  isNearHomeBed
} from './home.mjs';

import {
  installHomeSleepUI,
  sleepAtHome
} from './home-system.mjs';

import {
  createLifeStore,
  getMarketDepartment,
  getLifeStation,
  getLifeAvatar,
  getHomeDecor,
  performLifeAction
} from './life-system.mjs';

import {installLifeUI} from './life-ui.mjs';

import {
  createMeetingStore,
  getCurrentMeeting,
  getNextMeeting,
  createMeetingBriefing,
  grantMeetingXP
} from './meeting-system.mjs';

import {
  getDialogueChoices,
  resolveDialogueChoice
} from './npc-dialogue.mjs';

import { createAffinityStore } from './npc-affinity.mjs';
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
  CEO_OFFICE_SPAWN,
  drawCEOOffice,
  checkCEOOfficeCollision
} from './ceo-office.mjs';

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
    ...TOWER_MAP_IDS,
    ...COMMUNITY_MAPS,
    'office',
    'hallway',
    'server-room',
    'meeting-room',
    'lounge',
    'cafeteria',
    'restroom',
    'lobby',
    'ceo-office',
    'outside',
    'cafe',
    'home',
    'market',
    'shops' , 'restaurant', 'finance', 'hotel', 'hotel-room'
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
import {
  drawCharacter,
  avatars,
  getAvatarGender,
  getAvatarIds,
  cycleAvatar
} from './character.mjs';
import { npcs, drawNPC, updateNPCs, installDepartmentNPCs } from './npc.mjs';
import {getWorkspace,drawWorkspaceUpgrade} from './department-system.mjs';
import {enableDepartmentAssignments} from './quest.mjs';

installDepartmentNPCs();
enableDepartmentAssignments();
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

const WORLD_WIDTH = 640;
const WORLD_HEIGHT = 360;
const RENDER_SCALE = 3;

canvas.width = WORLD_WIDTH * RENDER_SCALE;
canvas.height = WORLD_HEIGHT * RENDER_SCALE;

ctx.setTransform(
  RENDER_SCALE, 0,
  0, RENDER_SCALE,
  0, 0
);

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

const room=OFFICE_ROOM;
const desks=OFFICE_DESKS;
const plants=OFFICE_PLANTS;
const servers=OFFICE_SERVERS;
const obstacles=getOfficeObstacles();

// 사각형 그리기
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// 바닥 타일
function drawFloor() {
  drawExpandedOfficeFloor(ctx);
}

// 사무실 벽
function drawWalls() {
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
  if(drawCompanyFurniture(ctx,'desk',x,y,96,48))return;
  drawDeskHD(ctx, x, y);
}

// 컴퓨터
function drawComputer(x, y) {
  drawComputerHD(ctx, x, y);
}

// 사무용 의자
function drawChair(x, y) {
  if(drawCompanyFurniture(ctx,'chair',x,y,28,26))return;
  drawChairHD(ctx, x, y);
}

// 커피잔
function drawCup(x, y) {
  drawCupHD(ctx, x, y);
}

// 서류
function drawPaper(x, y) {
  drawPaperHD(ctx, x, y);
}

// 화분
function drawPlant(x, y) {
  if(drawCompanyFurniture(ctx,'plant',x,y,22,29))return;
  drawPlantHD(ctx, x, y);
}

// 서버 랙
function drawServer(x, y) {
  if(drawCompanyFurniture(ctx,'server',x,y,32,44))return;
  drawServerHD(ctx, x, y);
}

// 가구 전체 출력
function drawFurniture() {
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
          getLifeAvatar(avatars[player.avatar]||avatars[0],lifeStore.serialize()),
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
rankElement.title='개인 업무 공간: '+getWorkspace(career.xp).name;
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
  homeSleepUI.update();
  lifeUI.update();
  updateMeetingAccess();
  updateConditionHUD();
  updateCafeteriaAccess();
  updateLoungeAccess();
  updateRestroomAccess();
  updateEconomyAccess();
  updateCareerAccess();
  updateMinigameAccess();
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

  if(isCommunityMap(officeMapManager.getCurrentMapId())){
    drawCommunity(
      ctx,officeMapManager.getCurrentMapId(),
      player,()=>drawRoomCharacters(),gameTime
    );
    return;
  }

  if(isTowerMap(officeMapManager.getCurrentMapId())){
    drawTower(
      ctx,officeMapManager.getCurrentMapId(),
      player,()=>drawRoomCharacters(),activeQuest
    );
    return;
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
                : isCEOOfficeMap()
                  ? drawCEOOffice
                  : isOutdoorMap()
                    ? drawOutside
                    : isHomeMap()
                      ? (context,character,drawPlayer)=>
                        drawHome(
                          context,
                          character,
                          drawPlayer,
                          getHomeDecor(lifeStore.serialize())
                        )
                      : ['hotel','hotel-room'].includes(officeMapManager.getCurrentMapId())
                      ? (context,character,drawPlayer)=>
                        drawHotel(
                          context,officeMapManager.getCurrentMapId(),
                          character,drawPlayer,
                          hasHotelBooking(lifeStore.serialize(),gameTime)
                        )
                      : officeMapManager.getCurrentMapId()==='finance'
                      ? (context,character,drawPlayer)=>
                        drawFinance(context,character,drawPlayer,gameTime.hour)
                      : officeMapManager.getCurrentMapId()==='restaurant'
                      ? (context,character,drawPlayer)=>
                        drawRestaurant(
                          context,character,drawPlayer,
                          restaurantSession.view(
                            'restaurant',character,gameTime,
                            performance.now(),
                            getLifeAvatar(
                              avatars[player.avatar]||avatars[0],
                              lifeStore.serialize()
                            )
                          )
                        )
                      : isCafeMap()
                      ? drawCafe
                      : ['market','shops'].includes(officeMapManager.getCurrentMapId())
                      ? (context,character,drawPlayer)=>drawShop(
                          context,officeMapManager.getCurrentMapId(),
                          character,drawPlayer
                        )
                      : drawHallway;

    if (isOutdoorMap()) {
      const camera = getCityCamera(player);

      ctx.save();

      try {
        ctx.translate(-camera.x,-camera.y);

        setCityHour(gameTime.hour + gameTime.minute / 60);
        drawOutside(
          ctx,player,drawRoomCharacters
        );
        drawCityNightOverlay(ctx,player);
      } finally {
        ctx.restore();
      }

      return;
    }

    if(isHomeMap()){
      const camera=getHomeCamera(player);
      ctx.save();

      try{
        ctx.translate(-camera.x,-camera.y);
        drawCurrentRoom(ctx,player,()=>drawRoomCharacters());
      }finally{
        ctx.restore();
      }

      return;
    }

    if (isCafeteriaMap() || isRestroomMap()) {
      drawCurrentRoom(
        ctx,
        player,
        null,
        drawRoomCharacters(true)
      );

      return;
    }

    drawCurrentRoom(
      ctx,
      player,
      () => {
        drawRoomCharacters();
      }
    );

    return;
  }

  rect(0,0,WORLD_WIDTH,WORLD_HEIGHT,'#172332');

  const camera=getOfficeCamera(player);

  ctx.save();

  try {
    ctx.translate(-camera.x,-camera.y);
    drawFloor();
    drawWalls();
    drawDoor();
    drawFurniture();
  } finally {
    ctx.restore();
  }

}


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

  player.avatar =
    Number.isInteger(playerProfile.avatar) &&
    avatars[playerProfile.avatar]
      ? playerProfile.avatar
      : 0;

  loadCareer();

  career.money = playerProfile.money ?? 0;
  gameTime.day = playerProfile.day ?? 1;
  loadOffice();
  lifeStore.start(gameTime.day);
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
  avatar: selectedAvatar,
  gender: getAvatarGender(selectedAvatar)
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
let selectedGender = 'male';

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

  for (const gender of ['male', 'female']) {
    const button =
      document.getElementById(`avatar-${gender}`);

    button.setAttribute(
      'aria-pressed',
      String(gender === selectedGender)
    );
  }
}

document.getElementById('prev-avatar')
  .addEventListener('click', () => {
    selectedAvatar =
      cycleAvatar(selectedAvatar, selectedGender, -1);

    updateAvatarPreview();
  });

document.getElementById('next-avatar')
  .addEventListener('click', () => {
    selectedAvatar =
      cycleAvatar(selectedAvatar, selectedGender, 1);

    updateAvatarPreview();
  });

const rememberedAvatars = {
  male: 0,
  female: 4
};

for (const gender of ['male', 'female']) {
  document
    .getElementById(`avatar-${gender}`)
    .addEventListener('click', () => {
      rememberedAvatars[selectedGender] =
        selectedAvatar;

      selectedGender = gender;

      const ids = getAvatarIds(gender);

      selectedAvatar =
        ids.includes(rememberedAvatars[gender])
          ? rememberedAvatars[gender]
          : ids[0];

      updateAvatarPreview();
    });
}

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
function checkMovementCollision(x,y) {
  return checkCollision(x,y);
}


function checkCollision(x,y) {
  if(isCommunityMap(officeMapManager.getCurrentMapId())){
    return checkCommunityCollision(
      officeMapManager.getCurrentMapId(),x,y
    );
  }

  if(isTowerMap(officeMapManager.getCurrentMapId())){
    return checkTowerCollision(
      officeMapManager.getCurrentMapId(),x,y
    );
  }

  if(['hotel','hotel-room'].includes(officeMapManager.getCurrentMapId())){
    return checkHotelCollision(officeMapManager.getCurrentMapId(),x,y);
  }
  if(officeMapManager.getCurrentMapId()==='finance'){
    return checkFinanceCollision(x,y);
  }
  if(officeMapManager.getCurrentMapId()==='restaurant'){
    return checkRestaurantCollision(x,y);
  }
  if(['market','shops'].includes(officeMapManager.getCurrentMapId())){
    return checkShopCollision(officeMapManager.getCurrentMapId(),x,y);
  }
  if(isHomeMap()) return checkHomeCollision(x,y);
  if(!isOutsideOfficeMap()&&isOfficeBlocked(x,y)) {
    return true;
  }
  if (isCafeMap()) {
    return checkCafeCollision(x,y) ||
      roomNPCStore.collides('cafe',x,y);
  }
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

  if (isOutdoorMap()) {
    return checkOutsideCollision(x, y);
  }

  if (isCEOOfficeMap()) {
    return checkCEOOfficeCollision(x, y);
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

function updatePlayer(dt, impactDt = dt) {
  restaurantSession.sync(
    titleScreen.hidden
      ?officeMapManager.getCurrentMapId()
      :'office',
    player
  );
  if(titleScreen.hidden) {
    warpStore.visit(
      officeMapManager.getCurrentMapId()
    );
  }

  warpUI.update();
  academyUI.update();

  if(warpUI.isOpen()||academyUI.isOpen()) {
    keys.clear();
    player.moving=false;
    player.walkFrame=0;
    return;
  }

  networkManual.setAvailable(
    titleScreen.hidden &&
    officeMapManager.getCurrentMapId()==='office' &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen &&
    !officeTransition.isActive()
  );

  if(networkManual.isOpen()) {
    player.moving=false;
    player.walkFrame=0;
    return;
  }

  resolvePlayerCollision();

  if (isOutdoorMap()) {
    const vehicles = getSignalControlledVehicles(
      getLiveTrafficTime()
    );

    if (
      updateOutsideVehicleImpact(
        player,
        impactDt,
        vehicles,
        checkCollision
      )
    ) {
      player.moving = false;
      player.walkTime = 0;
      player.walkFrame = 0;
      return;
    }
  } else {
    resetOutsideVehicleImpact(player);
  }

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

// =============================
// 게임 루프
// =============================

let lastTime = performance.now();

function processDailySalary() {
  if (
    !playerProfile ||
    !titleScreen.hidden ||
    gameTime.hour < 9 ||
    !economyStore.canReceiveSalary(gameTime.day)
  ) return null;

  const result = payDailySalary({
    career,
    economyStore,
    salary: career.salary,
    day: gameTime.day,
    save: saveOffice
  });

  if (result.success) {
    drawHUD();

    console.info(
      `[KANET] DAY ${gameTime.day} 급여 지급: ${result.amount.toLocaleString('ko-KR')}원`
    );
  } else if (result.reason === 'save-failed') {
    console.warn(
      '[KANET] 급여 저장 실패',
      result.rollbackSaved
    );
  }

  return result;
}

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

    processDailySalary();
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

  const scaleX = bounds.width / WORLD_WIDTH;
  const scaleY = bounds.height / WORLD_HEIGHT;

  const screenX =
    bounds.left + (nearbyNPC.x + 16 - getWorldCamera().x) * scaleX;

  const screenY =
    bounds.top + (nearbyNPC.y - 24 - getWorldCamera().y) * scaleY;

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

  if(homeSleepUI.isOpen()||lifeUI.isOpen()){

    keys.clear();

    player.moving=false;
    player.walkFrame=0;

    render();

    requestAnimationFrame(gameLoop);

    return;
  }

  if (!cafeteriaPanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!meetingPanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;

    render();

    requestAnimationFrame(gameLoop);
    return;
  }

  if (!minigamePanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!careerPanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!economyPanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!restroomPanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!loungePanel.hidden) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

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
    const previousX = player.x;
    const previousY = player.y;

    const condition = conditionStore.getState();

    updatePlayer(dt * condition.movementMultiplier, dt);

    const distance = Math.hypot(
      player.x - previousX,
      player.y - previousY
    );

    if (distance > 0.001) {
      conditionStore.apply('walk', dt);
    }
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

const npcAffinityStore = createAffinityStore();
const meetingStore = createMeetingStore();
const conditionStore = createConditionStore();
const loungeStore = createLoungeStore();
const cafeStore = createCafeStore();
const restroomStore = createRestroomStore();
const economyStore = createEconomyStore();

const lifeStore=createLifeStore();
const restaurantSession=createRestaurantSession();

const lifeUI=installLifeUI({

  getStation:()=>getLifeStation(
    officeMapManager.getCurrentMapId(),player,{allowOutdoor:false}
  )??restaurantSession.station(
    officeMapManager.getCurrentMapId(),player,gameTime
  ),

  getRestaurantSeating:()=>restaurantSession.view(
    officeMapManager.getCurrentMapId(),player,
    gameTime,performance.now()
  ),

  canOpen:()=>canOpenWarp()&&
    !warpUI.isOpen()&&
    !networkManual.isOpen()&&
    !academyUI.isOpen()&&
    economyPanel.hidden&&
    careerPanel.hidden&&
    !getNearbyOfficeDoor(),

  getState:()=>lifeStore.serialize(),
  getDepartment:()=>getMarketDepartment(
    officeMapManager.getCurrentMapId(),player
  ),
  getAvatar:()=>avatars[player.avatar]||avatars[0],

  getTime:()=>gameTime,

  getMoney:()=>career.money,

  onOpen(){
    keys.clear();
    player.moving=false;
    player.walkFrame=0;
    networkManual.setAvailable(false);
  },

  onStudy:()=>academyUI.open(),

  onAction(action,id){

    const mapId=officeMapManager.getCurrentMapId();

    if(action==='restaurantSit'){
      if(restaurantSession.station(mapId,player,gameTime)!=='restaurant-seat')
        return {success:false,reason:'seat-unavailable'};

      return restaurantSession.sit(
        mapId,player,gameTime,performance.now()
      );
    }

    if(action==='restaurantStand'){
      if(mapId!=='restaurant')
        return {success:false,reason:'wrong-location'};

      return restaurantSession.stand();
    }

    const result=performLifeAction({
      allowOutdoor:false,

      action,
      id,
      mapId:officeMapManager.getCurrentMapId(),
      player,
      time:gameTime,
      career,
      lifeStore,
      economyStore,
      conditionStore,
      save:saveOffice
    });

    if(action==='dine'&&result.success&&mapId==='restaurant'){
      restaurantSession.recordMeal(result.item.id);
    }

    drawHUD();
    updateConditionHUD();

    return result;
  }
});

const homeSleepUI=installHomeSleepUI({

  canOpen:()=>
    isNearHomeBed(
      officeMapManager.getCurrentMapId(),
      player
    )&&
    canOpenWarp()&&
    !warpUI.isOpen()&&
    economyPanel.hidden&&
    careerPanel.hidden,

  onOpen(){
    keys.clear();
    player.moving=false;
    player.walkFrame=0;
  },

  getTime:()=>({...gameTime}),

  onSleep(id){

    const result=sleepAtHome({
      id,

      mapId:officeMapManager.getCurrentMapId(),

      nearBed:isNearHomeBed(
        officeMapManager.getCurrentMapId(),
        player
      ),

      time:gameTime,
      conditionStore,
      career,
      economyStore,
      save:saveOffice
    });

    drawHUD();
    updateConditionHUD();

    return result;
  }
});
const minigameStore = createMinigameStore();
const executiveAwardStore = createExecutiveAwardStore();

let executiveAwardDataValid = true;

const minigamePanel =
  document.getElementById('minigame-panel');

const minigameOpenButton =
  document.getElementById('minigame-open');

const minigameCloseButton =
  document.getElementById('minigame-close');

const minigameMenu =
  document.getElementById('minigame-menu');

const minigamePlayArea =
  document.getElementById('minigame-play-area');

const minigameFeedback =
  document.getElementById('minigame-feedback');

const minigameControllers = new Map();
registerMinigameController('cafeteria-order', createCafeteriaController);
registerMinigameController('lounge-memory', createMemoryController);
registerMinigameController('lounge-coffee', createCoffeeController);
registerMinigameController('lobby-security', createSecurityController);
registerMinigameController('hallway-event', createHallwayController);
registerMinigameController('server-diagnosis', createDiagnosisController);
registerMinigameController('server-cabling', createCablingController);
registerMinigameController('meeting-quiz', createQuizController);
registerMinigameController('restroom-hygiene', createHygieneController);

let currentMinigameController = null;
let currentMinigameToken = null;

function registerMinigameController(id, factory) {
  if (
    typeof id !== 'string' ||
    typeof factory !== 'function' ||
    minigameControllers.has(id)
  ) return false;

  minigameControllers.set(id, factory);

  return true;
}

function canOpenMinigamePanel() {
  return canOpenEconomy() &&
    economyPanel.hidden &&
    careerPanel.hidden &&
    getCurrentMinigames().length > 0;
}

function setMinigameFeedback(message, state = 'info') {
  minigameFeedback.textContent = message;
  minigameFeedback.dataset.state = state;
}

function renderMinigameMenu() {
  const games = getCurrentMinigames();
  const summary = minigameStore.getSummary();

  document.getElementById(
    'minigame-total-attempts'
  ).textContent = `${summary.attempts}회`;

  document.getElementById(
    'minigame-total-successes'
  ).textContent = `${summary.successes}회`;

  document.getElementById(
    'minigame-total-reward'
  ).textContent = formatEconomyMoney(
    summary.totalReward
  );

  document.getElementById(
    'minigame-total-played'
  ).textContent =
    `${summary.playedGames} / ${summary.totalGames}`;

  minigameMenu.replaceChildren();

  for (const game of games) {
    const stats = minigameStore.getStats(
      game.id,
      gameTime.day
    );

    const implemented =
      minigameControllers.has(game.id);

    const remaining = Math.max(
      0,
      game.dailyLimit - stats.rewardedToday
    );

    const card = document.createElement('article');
    card.className = 'minigame-card';

    const title = document.createElement('h3');
    title.textContent = game.name;

    const description = document.createElement('p');
    description.textContent = game.description;

    const record = document.createElement('div');
    record.className = 'minigame-record';

    for (const [label, value] of [
      ['최고 점수', `${stats.bestScore}점`],
      ['평균 점수', `${stats.averageScore}점`],
      ['성공 횟수', `${stats.successes}회`],
      ['플레이 횟수', `${stats.attempts}회`]
    ]) {
      const item = document.createElement('div');

      const caption = document.createElement('span');
      caption.textContent = label;

      const number = document.createElement('strong');
      number.textContent = value;

      item.append(caption, number);
      record.appendChild(item);
    }

    const reward = document.createElement('p');
    reward.className = 'minigame-reward';

    reward.textContent =
      `최대 보상 ${formatEconomyMoney(game.reward)}` +
      ` · 통과 기준 ${game.passingScore}점`;

    const quota = document.createElement('p');
    quota.className = 'minigame-quota';

    quota.textContent = remaining > 0
      ? `오늘 남은 보상: ${remaining} / ${game.dailyLimit}회`
      : '오늘의 보상 소진 · 연습 플레이 가능';

    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'minigame-start-button';
    button.disabled = !implemented;

    button.textContent = !implemented
      ? '준비 중'
      : remaining > 0
        ? '플레이'
        : '연습하기';

    button.addEventListener('click', () => {
      launchMinigame(game.id);
    });

    card.append(
      title,
      description,
      record,
      reward,
      quota,
      button
    );

    const utilityLabels = {
      'restroom-hygiene': '일반 세면대 이용',
      'lounge-coffee': '커피 구매 및 휴식',
      'cafeteria-order': '식사 구매',
      'server-cabling': '스위치 장비 점검',
      'server-diagnosis': '관제 콘솔 점검'
    };

    if (
      selectedActivityGameId === game.id &&
      Object.hasOwn(utilityLabels, game.id)
    ) {
      const utility = document.createElement('button');

      utility.type = 'button';
      utility.className = 'minigame-utility-button';
      utility.textContent = utilityLabels[game.id];

      utility.addEventListener('click', () => {
        openActivityUtility(game.id);
      });

      card.appendChild(utility);
    }

    minigameMenu.appendChild(card);
  }
}

function disposeCurrentMinigame() {
  const controller = currentMinigameController;
  const token = currentMinigameToken;

  currentMinigameController = null;
  currentMinigameToken = null;

  if (token) {
    cancelOfficeMinigame(token);
  }

  try {
    controller?.dispose?.();
  } catch (error) {
    console.warn(
      '[KANET] Minigame cleanup failed',
      error
    );
  }

  minigamePlayArea.replaceChildren();
  minigamePlayArea.hidden = true;
  minigameMenu.hidden = false;
}

function showMinigameResult(result) {
  if (!result.success) {
    setMinigameFeedback(
      result.sessionClosed && !result.rollbackSaved
        ? '저장 및 복구 실패. 저장 상태를 확인하세요.'
        : '결과를 저장하지 못했습니다. 다시 도전하세요.',
      'error'
    );

    return;
  }

  const message = [
    `${result.score}점 · ${result.grade} 등급`,
    result.passed ? '성공!' : '실패',
    result.newRecord ? '신기록 달성!' : '',
    result.reward > 0
      ? `보상 +${formatEconomyMoney(result.reward)}`
      : '금전 보상 없음'
  ].filter(Boolean).join(' · ');

  setMinigameFeedback(
    message,
    result.passed ? 'success' : 'info'
  );
}

function launchMinigame(id) {
  if (
    minigamePanel.hidden ||
    currentMinigameToken ||
    !canOpenMinigamePanel()
  ) return false;

  if (!getCurrentMinigames().some(game => game.id === id)) {
    return false;
  }

  const factory = minigameControllers.get(id);

  if (!factory) return false;

  const started = startOfficeMinigame(id);

  if (!started.success) {
    setMinigameFeedback(
      '현재 게임을 시작할 수 없습니다.',
      'error'
    );

    return false;
  }

  const token = started.session.token;

  currentMinigameToken = token;

  minigameMenu.hidden = true;
  minigamePlayArea.hidden = false;
  minigamePlayArea.replaceChildren();

  setMinigameFeedback(
    started.game.name,
    'info'
  );

  function complete(score) {
    if (
      currentMinigameToken !== token ||
      minigamePanel.hidden
    ) return false;

    const result = finishOfficeMinigame(
      token,
      score
    );

    disposeCurrentMinigame();
    renderMinigameMenu();
    showMinigameResult(result);

    return result.success;
  }

  function cancel() {
    if (currentMinigameToken !== token) {
      return false;
    }

    disposeCurrentMinigame();
    renderMinigameMenu();

    setMinigameFeedback(
      '게임을 취소했습니다.',
      'info'
    );

    return true;
  }

  try {
    const controller = factory({
      container: minigamePlayArea,
      game: started.game,
      session: started.session,
      complete,
      cancel
    });

    if (currentMinigameToken === token) {
      currentMinigameController =
        controller ?? null;
    } else {
      controller?.dispose?.();
    }

    return true;
  } catch (error) {
    console.error(
      '[KANET] Minigame launch failed',
      error
    );

    disposeCurrentMinigame();
    renderMinigameMenu();

    setMinigameFeedback(
      '게임 실행 중 오류가 발생했습니다.',
      'error'
    );

    return false;
  }
}

function openMinigamePanel() {
  if (
    !canOpenMinigamePanel() ||
    !minigamePanel.hidden
  ) return;

  keys.clear();

  player.moving = false;
  player.walkFrame = 0;

  minigameMenu.hidden = false;
  minigamePlayArea.hidden = true;

  renderMinigameMenu();

  setMinigameFeedback(
    '활동 내용을 확인하고 시작하세요.'
  );

  minigamePanel.hidden = false;
  minigameOpenButton.hidden = true;

  economyOpenButton.hidden = true;
  careerOpenButton.hidden = true;

  minigameCloseButton.focus();
}

function closeMinigamePanel() {
  disposeCurrentMinigame();

  selectedActivityGameId = null;

  minigamePanel.hidden = true;

  keys.clear();

  updateEconomyAccess();
  updateCareerAccess();

  minigameOpenButton.hidden = true;
}

function updateMinigameAccess() {
  const available = canOpenMinigamePanel();

  minigameOpenButton.hidden = true;

  if (!available && !minigamePanel.hidden) {
    closeMinigamePanel();
  }
}

minigameOpenButton.hidden = true;

minigameCloseButton.addEventListener(
  'click',
  closeMinigamePanel
);

window.addEventListener('keydown', event => {
  if (minigamePanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();

    closeMinigamePanel();

    return;
  }

  if (event.code === 'Tab') {
    const focusable = [
      ...minigamePanel.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]'
      )
    ].filter(element =>
      element.getClientRects().length > 0
    );

    event.preventDefault();
    event.stopImmediatePropagation();

    if (!focusable.length) return;

    const current = focusable.indexOf(
      document.activeElement
    );

    const next = event.shiftKey
      ? current <= 0
        ? focusable.length - 1
        : current - 1
      : (current + 1) % focusable.length;

    focusable[next].focus();

    return;
  }

  event.stopImmediatePropagation();

  const target = event.target;

  if (
    target instanceof HTMLElement &&
    minigamePanel.contains(target) &&
    target.matches('button, input, select')
  ) return;

  if (
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE',
     'ArrowUp', 'ArrowDown', 'ArrowLeft',
     'ArrowRight', 'Space', 'Enter']
      .includes(event.code)
  ) {
    event.preventDefault();
  }
}, true);


const economyPanel = document.getElementById('economy-panel');
const economyOpenButton = document.getElementById('economy-open');
const economyCloseButton = document.getElementById('economy-close');
const economyHistory = document.getElementById('economy-history');
const economyFilter = document.getElementById('economy-filter');

const careerPanel = document.getElementById('career-panel');
const careerOpenButton = document.getElementById('career-open');
const careerCloseButton = document.getElementById('career-close');
const careerRankList = document.getElementById('career-rank-list');
const careerPermissionList = document.getElementById('career-permission-list');

function canOpenCareer() {
  return canOpenEconomy() && economyPanel.hidden;
}

function renderCareerPanel() {
  const access = getCareerAccess(career.xp);

  if (!access) return false;

  const next = getNextRank(career.xp);

  document.getElementById('career-current-rank').textContent =
    access.rankName;

  document.getElementById('career-current-xp').textContent =
    `${access.xp.toLocaleString('ko-KR')} XP`;

  document.getElementById('career-current-salary').textContent =
    formatEconomyMoney(access.salary);

  document.getElementById('career-current-difficulty').textContent =
    '★'.repeat(access.maxDifficulty) +
    '☆'.repeat(5 - access.maxDifficulty);

  document.getElementById('career-next-rank').textContent =
    next ? next.name : '최고 직급 달성';

  document.getElementById('career-next-xp').textContent =
    next
      ? `승진까지 ${(next.xp - access.xp).toLocaleString('ko-KR')} XP`
      : '모든 직급 해금 완료';

  document.getElementById('career-progress').value =
    getRankProgress(career.xp);

  document.getElementById('career-permission-count').textContent =
    `${access.unlockedCount} / ${access.totalCount}`;

  careerRankList.replaceChildren();

  for (const rank of CAREER_RANKS) {
    const row = document.createElement('article');

    row.className = 'career-rank-row';

    const current = rank.id === access.rankId;
    const unlocked = access.xp >= rank.xp;

    row.dataset.state =
      current ? 'current' : unlocked ? 'completed' : 'locked';

    const info = document.createElement('div');
    const name = document.createElement('strong');
    const details = document.createElement('small');

    name.textContent = rank.name;
    name.style.color = rank.color;

    details.textContent =
      `${rank.xp.toLocaleString('ko-KR')} XP · 일급 ${formatEconomyMoney(rank.salary)}`;

    info.append(name, details);

    const status = document.createElement('span');

    status.className = 'career-status';

    status.textContent =
      current ? '현재 직급' : unlocked ? '달성' : '미달성';

    row.append(info, status);
    careerRankList.appendChild(row);
  }

  careerPermissionList.replaceChildren();

  for (const permission of access.permissions) {
    const row = document.createElement('article');

    row.className = 'career-permission-row';

    row.dataset.state =
      permission.unlocked ? 'unlocked' : 'locked';

    const info = document.createElement('div');
    const title = document.createElement('strong');
    const detail = document.createElement('small');

    title.textContent = permission.label;

    detail.textContent =
      `${permission.rankName} · ${permission.requiredXP.toLocaleString('ko-KR')} XP`;

    info.append(title, detail);

    const status = document.createElement('span');

    status.className = 'career-status';

    status.textContent =
      permission.unlocked ? '해금' : '잠김';

    row.append(info, status);
    careerPermissionList.appendChild(row);
  }

  return true;
}

function openCareer() {
  if (!minigamePanel.hidden) return;
  if (!canOpenCareer() || !careerPanel.hidden) return;
  if (!renderCareerPanel()) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  careerPanel.hidden = false;
  careerOpenButton.hidden = true;
  economyOpenButton.hidden = true;

  careerCloseButton.focus();
}

function closeCareer() {
  careerPanel.hidden = true;

  keys.clear();

  updateEconomyAccess();

  careerOpenButton.hidden = !canOpenCareer();

  if (!careerOpenButton.hidden) {
    careerOpenButton.focus();
  }
}

function updateCareerAccess() {
  const available = canOpenCareer();

  careerOpenButton.hidden =
    !available || !careerPanel.hidden;

  if (!available && !careerPanel.hidden) {
    closeCareer();
  }
  if (!minigamePanel.hidden) {
    careerOpenButton.hidden = true;
  }
}

careerOpenButton.addEventListener('click', openCareer);
careerCloseButton.addEventListener('click', closeCareer);

window.addEventListener('keydown', event => {
  if (careerPanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeCareer();
    return;
  }

  if (event.code === 'Tab') {
    event.preventDefault();
    event.stopImmediatePropagation();
    careerCloseButton.focus();
    return;
  }

  event.stopImmediatePropagation();

  if (
    event.target !== careerCloseButton ||
    !['Space', 'Enter'].includes(event.code)
  ) {
    event.preventDefault();
  }
}, true);


function formatEconomyMoney(amount) {
  return `${amount.toLocaleString('ko-KR')}원`;
}

function canOpenEconomy() {
  if(homeSleepUI.isOpen()||lifeUI.isOpen()) return false;
  return (
    titleScreen.hidden &&
    !officeTransition.isActive() &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen &&
    meetingPanel.hidden &&
    cafeteriaPanel.hidden &&
    loungePanel.hidden &&
    restroomPanel.hidden &&
    !serverDevicePanel.isOpen()
  );
}

function renderEconomyPanel() {
  const summary = economyStore.getSummary();

  document.getElementById('economy-balance').textContent =
    formatEconomyMoney(career.money);

  document.getElementById('economy-salary').textContent =
    formatEconomyMoney(career.salary);

  document.getElementById('economy-income').textContent =
    formatEconomyMoney(summary.totalIncome);

  document.getElementById('economy-expense').textContent =
    formatEconomyMoney(summary.totalExpense);

  document.getElementById('economy-net').textContent =
    formatEconomyMoney(summary.netIncome);

  document.getElementById('economy-salary-status').textContent =
    summary.lastSalaryDay === gameTime.day
      ? '오늘 급여 지급 완료'
      : '오늘 급여 지급 대기 중';

  const filter = economyFilter.value;

  const history = economyStore.getHistory().filter(
    record => filter === 'all' || record.type === filter
  );

  economyHistory.replaceChildren();

  if (history.length === 0) {
    const empty = document.createElement('p');

    empty.className = 'economy-empty';
    empty.textContent = '거래 내역이 없습니다.';

    economyHistory.appendChild(empty);
    return;
  }

  for (const record of history) {
    const row = document.createElement('article');

    row.className = 'economy-record';
    row.dataset.type = record.type;

    const info = document.createElement('div');

    const title = document.createElement('strong');

    title.textContent =
      record.description ||
      ECONOMY_CATEGORIES[record.category] ||
      '기타';

    const detail = document.createElement('small');

    detail.textContent =
      `DAY ${record.day} · ${ECONOMY_CATEGORIES[record.category] ?? '기타'}`;

    info.append(title, detail);

    const amounts = document.createElement('div');
    amounts.className = 'economy-amounts';

    const amount = document.createElement('strong');

    amount.className = 'economy-amount';

    amount.textContent =
      `${record.type === 'income' ? '+' : '-'}${formatEconomyMoney(record.amount)}`;

    const balance = document.createElement('small');

    balance.textContent =
      `잔액 ${formatEconomyMoney(record.balance)}`;

    amounts.append(amount, balance);
    row.append(info, amounts);

    economyHistory.appendChild(row);
  }
}

function openEconomy() {
  if (!minigamePanel.hidden) return;
  if (!canOpenEconomy() || !careerPanel.hidden) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  economyFilter.value = 'all';

  renderEconomyPanel();

  economyPanel.hidden = false;
  economyOpenButton.hidden = true;
  economyCloseButton.focus();
}

function closeEconomy() {
  economyPanel.hidden = true;
  keys.clear();

  if (canOpenEconomy()) {
    economyOpenButton.hidden = false;
    economyOpenButton.focus();
  }
}

function updateEconomyAccess() {
  const available = canOpenEconomy();

  economyOpenButton.hidden =
    !available || !economyPanel.hidden || !careerPanel.hidden;

  if (!available && !economyPanel.hidden) {
    closeEconomy();
  }
  if (!minigamePanel.hidden) {
    economyOpenButton.hidden = true;
  }
}

economyOpenButton.addEventListener('click', openEconomy);
economyCloseButton.addEventListener('click', closeEconomy);
economyFilter.addEventListener('change', renderEconomyPanel);

window.addEventListener('keydown', event => {
  if (economyPanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeEconomy();
    return;
  }

  if (event.code === 'Tab') {
    const controls = [...economyPanel.querySelectorAll(
      'button:not(:disabled), select:not(:disabled)'
    )];

    const first = controls[0];
    const last = controls[controls.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }

    event.stopImmediatePropagation();
    return;
  }

  event.stopImmediatePropagation();

  const nativeControl =
    economyPanel.contains(event.target) &&
    (
      event.target instanceof HTMLButtonElement ||
      event.target instanceof HTMLSelectElement
    );

  if (!nativeControl) {
    event.preventDefault();
  }
}, true);


const restroomPanel = document.getElementById('restroom-panel');
const restroomOpenButton = document.getElementById('restroom-open');
const restroomCloseButton = document.getElementById('restroom-close');
const restroomMenu = document.getElementById('restroom-menu');
const restroomFeedback = document.getElementById('restroom-feedback');

const restroomReasons = Object.freeze({
  'cooldown': '아직 재사용할 수 없습니다.',
  'fully-restored': '추가 회복이 필요하지 않습니다.',
  'wrong-location': '화장실에서만 이용할 수 있습니다.',
  'invalid-time': '시간 정보 오류',
  'save-failed': '저장에 실패했습니다.',
  'busy': '다른 업무를 진행하고 있습니다.'
});

function canOpenRestroom() {
  if (!minigamePanel.hidden) return false;
  return (
    titleScreen.hidden &&
    careerPanel.hidden &&
    economyPanel.hidden &&
    officeMapManager.getCurrentMapId() === 'restroom' &&
    !officeTransition.isActive() &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen
  );
}

function getRestroomOptions(id) {
  return {
    id,
    conditionStore,
    restroomStore,
    mapId: officeMapManager.getCurrentMapId(),
    day: gameTime.day,
    hour: gameTime.hour,
    minute: gameTime.minute,
    save: saveOffice
  };
}

function useRestroomActivity(id) {
  if (!canOpenRestroom() || restroomPanel.hidden) {
    return { success: false, reason: 'busy' };
  }

  const result = useRestroom(getRestroomOptions(id));

  drawHUD();
  updateConditionHUD();

  return result;
}

function closeRestroom() {
  restroomPanel.hidden = true;
  keys.clear();

  if (canOpenRestroom()) {
    restroomOpenButton.hidden = false;
    restroomOpenButton.focus();
  }
}

function renderRestroomMenu() {
  restroomMenu.replaceChildren();

  for (const action of RESTROOM_ACTIONS) {
    const row = document.createElement('article');
    row.className = 'restroom-action';

    const info = document.createElement('div');

    const name = document.createElement('strong');
    name.textContent = action.name;

    const effect = document.createElement('p');
    effect.textContent =
      `체력 +${action.energy} · 피로도 ${action.fatigue}`;

    const status = document.createElement('small');

    const check = evaluateRestroomActivity(
      getRestroomOptions(action.id)
    );

    status.textContent = check.success
      ? `재사용 대기시간 ${action.cooldown}분`
      : check.reason === 'cooldown'
        ? `재사용까지 ${check.remaining}분`
        : restroomReasons[check.reason] ?? '이용 불가';

    info.append(name, effect, status);

    const button = document.createElement('button');

    button.type = 'button';
    button.dataset.action = action.id;
    button.textContent = '이용하기';
    button.disabled = !check.success;

    button.addEventListener('click', () => {
      if (
        restroomPanel.hidden ||
        button.disabled ||
        !canOpenRestroom()
      ) return;

      button.disabled = true;

      const result = useRestroomActivity(action.id);

      restroomFeedback.textContent = result.success
        ? `${action.name} 완료! 체력 +${Number(result.energyRecovered.toFixed(1))}, 피로도 -${Number(result.fatigueReduced.toFixed(1))}`
        : restroomReasons[result.reason] ?? '이용 실패';

      if (
        result.reason === 'save-failed' &&
        !result.rollbackSaved
      ) {
        restroomFeedback.textContent +=
          ' 저장 상태를 확인해 주세요.';
      }

      renderRestroomMenu();
      restroomCloseButton.focus();
    });

    row.append(info, button);
    restroomMenu.appendChild(row);
  }
}

function openRestroom() {
  if (!canOpenRestroom()) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  restroomFeedback.textContent = '';
  renderRestroomMenu();

  restroomPanel.hidden = false;
  restroomCloseButton.focus();
}

function updateRestroomAccess() {
  const available = canOpenRestroom();

  restroomOpenButton.hidden =
    !available || !restroomPanel.hidden;

  if (!available && !restroomPanel.hidden) {
    closeRestroom();
  }
}

restroomOpenButton.addEventListener('click', openRestroom);
restroomCloseButton.addEventListener('click', closeRestroom);

window.addEventListener('keydown', event => {
  if (restroomPanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeRestroom();
    return;
  }

  if (event.code === 'Tab') {
    const buttons = [...restroomPanel.querySelectorAll(
      'button:not(:disabled)'
    )];

    const first = buttons[0];
    const last = buttons[buttons.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }

    event.stopImmediatePropagation();
    return;
  }

  if (
    event.code === 'KeyE' ||
    event.code.startsWith('Arrow') ||
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Enter']
      .includes(event.code)
  ) {
    event.stopImmediatePropagation();

    const nativeButton =
      ['Space', 'Enter'].includes(event.code) &&
      restroomPanel.contains(event.target) &&
      event.target instanceof HTMLButtonElement;

    if (!nativeButton) {
      event.preventDefault();
    }
  }
}, true);


const loungePanel = document.getElementById('lounge-panel');
const loungeOpenButton = document.getElementById('lounge-open');
const loungeCloseButton = document.getElementById('lounge-close');
const loungeMenu = document.getElementById('lounge-menu');
const loungeBalance = document.getElementById('lounge-balance');
const loungeFeedback = document.getElementById('lounge-feedback');

const loungeReasons = Object.freeze({
  'cooldown': '아직 재사용할 수 없습니다.',
  'fully-restored': '이미 컨디션이 충분합니다.',
  'insufficient-money': '소지금이 부족합니다.',
  'wrong-location': '휴게실에서만 이용할 수 있습니다.',
  'invalid-state': '캐릭터 상태를 확인해 주세요.',
  'save-failed': '저장에 실패했습니다.',
  'busy': '다른 업무를 진행하고 있습니다.'
});

function canOpenLounge() {
  if (!minigamePanel.hidden) return false;
  return (
    titleScreen.hidden &&
    careerPanel.hidden &&
    economyPanel.hidden &&
    officeMapManager.getCurrentMapId() === 'lounge' &&
    !officeTransition.isActive() &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen
  );
}

function closeLounge() {
  loungePanel.hidden = true;
  keys.clear();

  if (canOpenLounge()) {
    loungeOpenButton.hidden = false;
    loungeOpenButton.focus();
  }
}

function renderLoungeMenu() {
  const state = conditionStore.getState();

  const now = getGameMinute(
    gameTime.day,
    gameTime.hour,
    gameTime.minute
  );

  loungeBalance.textContent =
    `소지금: ${career.money.toLocaleString('ko-KR')}원`;

  loungeMenu.replaceChildren();

  for (const action of LOUNGE_ACTIONS) {
    const row = document.createElement('article');
    row.className = 'lounge-action';

    const info = document.createElement('div');

    const name = document.createElement('strong');
    name.textContent = action.name;

    const effect = document.createElement('p');
    effect.textContent =
      `체력 +${action.energy} · 피로도 ${action.fatigue}`;

    const status = document.createElement('small');

    const remaining = loungeStore.getRemaining(
      action.id,
      now
    );

    const fullyRestored =
      state.energy >= 100 && state.fatigue <= 0;

    let unavailable = '';

    if (remaining === null) {
      unavailable = '시간 정보 오류';
    } else if (remaining > 0) {
      unavailable = `재사용까지 ${remaining}분`;
    } else if (fullyRestored) {
      unavailable = '컨디션 충분';
    } else if (career.money < action.price) {
      unavailable = '소지금 부족';
    }

    status.textContent =
      unavailable || `재사용 대기시간 ${action.cooldown}분`;

    info.append(name, effect, status);

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = action.id;

    button.textContent = action.price === 0
      ? '무료 휴식'
      : `${action.price.toLocaleString('ko-KR')}원`;

    button.disabled = Boolean(unavailable);

    button.addEventListener('click', () => {
      if (
        loungePanel.hidden ||
        button.disabled ||
        !canOpenLounge()
      ) return;

      button.disabled = true;

      const result = useLoungeActivity(action.id);

      loungeFeedback.textContent = result.success
        ? `${action.name} 완료! 체력 +${Number(result.energyRecovered.toFixed(1))}, 피로도 -${Number(result.fatigueReduced.toFixed(1))}`
        : loungeReasons[result.reason] ?? '이용에 실패했습니다.';

      if (
        result.reason === 'save-failed' &&
        !result.rollbackSaved
      ) {
        loungeFeedback.textContent +=
          ' 저장 상태를 확인해 주세요.';
      }

      renderLoungeMenu();
      loungeCloseButton.focus();
    });

    row.append(info, button);
    loungeMenu.appendChild(row);
  }
}

function openLounge() {
  if (!canOpenLounge()) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  loungeFeedback.textContent = '';
  renderLoungeMenu();

  loungePanel.hidden = false;
  loungeCloseButton.focus();
}

function updateLoungeAccess() {
  const available = canOpenLounge();

  loungeOpenButton.hidden =
    !available || !loungePanel.hidden;

  if (!available && !loungePanel.hidden) {
    closeLounge();
  }
}

loungeOpenButton.addEventListener('click', openLounge);
loungeCloseButton.addEventListener('click', closeLounge);

window.addEventListener('keydown', event => {
  if (loungePanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeLounge();
    return;
  }

  if (event.code === 'Tab') {
    const buttons = [...loungePanel.querySelectorAll(
      'button:not(:disabled)'
    )];

    const first = buttons[0];
    const last = buttons[buttons.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }

    event.stopImmediatePropagation();
    return;
  }

  if (
    event.code === 'KeyE' ||
    event.code.startsWith('Arrow') ||
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Enter']
      .includes(event.code)
  ) {
    event.stopImmediatePropagation();

    const nativeButton =
      ['Space', 'Enter'].includes(event.code) &&
      loungePanel.contains(event.target) &&
      event.target instanceof HTMLButtonElement;

    if (!nativeButton) {
      event.preventDefault();
    }
  }
}, true);


const cafeteriaPanel =
  document.getElementById('cafeteria-panel');

const cafeteriaOpenButton =
  document.getElementById('cafeteria-open');

const cafeteriaMenu =
  document.getElementById('cafeteria-menu');

const cafeteriaBalance =
  document.getElementById('cafeteria-balance');

const cafeteriaFeedback =
  document.getElementById('cafeteria-feedback');

const cafeteriaReasons = Object.freeze({
  'unknown-food': '존재하지 않는 메뉴입니다.',
  'wrong-location': '식당에서만 주문할 수 있습니다.',
  'closed': '식당 운영시간이 아닙니다.',
  'invalid-state': '캐릭터 상태를 확인해 주세요.',
  'fully-restored': '이미 컨디션이 충분합니다.',
  'insufficient-money': '소지금이 부족합니다.',
  'save-failed': '저장에 실패했습니다.',
  'busy': '다른 업무를 진행하고 있습니다.'
});

function canOpenCafeteria() {
  if (!minigamePanel.hidden) return false;
  return (
    titleScreen.hidden &&
    careerPanel.hidden &&
    economyPanel.hidden &&
    officeMapManager.getCurrentMapId() === 'cafeteria' &&
    !officeTransition.isActive() &&
    !isTalking &&
    !isComputerOpen &&
    !isQuestOpen &&
    !isRewardOpen &&
    !isPromotionOpen
  );
}

function closeCafeteria() {
  cafeteriaPanel.hidden = true;
  keys.clear();
}

function renderCafeteriaMenu() {
  const state = conditionStore.getState();

  cafeteriaBalance.textContent =
    `소지금: ${career.money.toLocaleString('ko-KR')}원`;

  cafeteriaMenu.replaceChildren();

  if (!isCafeteriaOpen(gameTime.hour, gameTime.minute)) {
    const message = document.createElement('p');
    message.textContent = '운영시간: 09:00 ~ 18:00';
    cafeteriaMenu.appendChild(message);
    return;
  }

  for (const food of CAFETERIA_MENU) {
    const row = document.createElement('article');
    row.className = 'cafeteria-food';

    const info = document.createElement('div');

    const name = document.createElement('strong');
    name.textContent = food.name;

    const description = document.createElement('p');
    description.textContent = food.description;

    const effect = document.createElement('small');

    const energy = food.action === 'meal' ? 35 : 15;
    const fatigue = food.action === 'meal' ? 10 : 3;

    effect.textContent =
      `체력 +${energy * food.amount} · 피로도 -${fatigue * food.amount}`;

    info.append(name, description, effect);

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.food = food.id;

    button.textContent =
      `${food.price.toLocaleString('ko-KR')}원`;

    const check = evaluateFoodPurchase({
      id: food.id,
      money: career.money,
      energy: state.energy,
      fatigue: state.fatigue,
      mapId: officeMapManager.getCurrentMapId(),
      hour: gameTime.hour,
      minute: gameTime.minute
    });

    button.disabled = !check.success;

    if (!check.success) {
      button.title = cafeteriaReasons[check.reason] ?? '';
    }

    button.addEventListener('click', () => {
      if (
        cafeteriaPanel.hidden ||
        button.disabled ||
        !canOpenCafeteria()
      ) return;

      button.disabled = true;

      const result = buyCafeteriaFood(food.id);

      cafeteriaFeedback.textContent = result.success
        ? `${food.name} 식사 완료! 체력 +${Number(result.energyRecovered.toFixed(1))}, 피로도 -${Number(result.fatigueReduced.toFixed(1))}`
        : cafeteriaReasons[result.reason] ?? '주문에 실패했습니다.';

      if (
        result.reason === 'save-failed' &&
        !result.rollbackSaved
      ) {
        cafeteriaFeedback.textContent +=
          ' 저장 상태를 확인해 주세요.';
      }

      renderCafeteriaMenu();
    });

    row.append(info, button);
    cafeteriaMenu.appendChild(row);
  }
}

function openCafeteria() {
  if (!canOpenCafeteria()) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  cafeteriaFeedback.textContent = '';
  renderCafeteriaMenu();

  cafeteriaPanel.hidden = false;
}

function updateCafeteriaAccess() {
  const available = canOpenCafeteria();

  cafeteriaOpenButton.hidden =
    !available || !cafeteriaPanel.hidden;

  if (!available && !cafeteriaPanel.hidden) {
    closeCafeteria();
  }
}

cafeteriaOpenButton.addEventListener(
  'click',
  openCafeteria
);

document.getElementById('cafeteria-close')
  .addEventListener('click', closeCafeteria);

window.addEventListener('keydown', event => {
  if (cafeteriaPanel.hidden) return;

  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeCafeteria();
    return;
  }

  if (
    event.code === 'KeyE' ||
    event.code.startsWith('Arrow') ||
    ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code) ||
    event.code === 'Space'
  ) {
    event.stopImmediatePropagation();

    if (
      event.code !== 'Space' ||
      !cafeteriaPanel.contains(event.target)
    ) {
      event.preventDefault();
    }
  }
}, true);


const conditionHUD =
  document.getElementById('condition-hud');

const energyBar =
  document.getElementById('condition-energy-bar');

const fatigueBar =
  document.getElementById('condition-fatigue-bar');

const energyText =
  document.getElementById('condition-energy-value');

const fatigueText =
  document.getElementById('condition-fatigue-value');

const conditionLabel =
  document.getElementById('condition-label');

const conditionLabels = Object.freeze({
  good: '양호',
  normal: '보통',
  tired: '피곤',
  exhausted: '탈진'
});

let lastConditionHUDKey = '';

function updateConditionHUD() {
  conditionHUD.hidden =
    !titleScreen.hidden ||
    document.getElementById('kanet-topbar').hidden;

  if (conditionHUD.hidden) return;

  const state = conditionStore.getState();

  const energy = Math.round(state.energy);
  const fatigue = Math.round(state.fatigue);

  const key = `${energy}:${fatigue}:${state.level}`;

  if (key === lastConditionHUDKey) return;

  lastConditionHUDKey = key;

  energyBar.value = energy;
  fatigueBar.value = fatigue;

  energyText.textContent = `${energy}/100`;
  fatigueText.textContent = `${fatigue}/100`;

  conditionLabel.textContent =
    conditionLabels[state.level];

  conditionHUD.dataset.level = state.level;
}


const meetingPanel =
  document.getElementById('meeting-panel');

const meetingTitle =
  document.getElementById('meeting-title');

const meetingContent =
  document.getElementById('meeting-content');

const meetingAttendButton =
  document.getElementById('meeting-attend');

const meetingOpenButton =
  document.getElementById('meeting-open');

let selectedMeeting = null;

function formatMeetingTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function closeMeetingBriefing() {
  meetingPanel.hidden = true;
  selectedMeeting = null;
  keys.clear();
}

function openMeetingBriefing() {
  if (isPromotionOpen || officeTransition.isActive()) return;
  if (
    !titleScreen.hidden ||
    isTalking ||
    isQuestOpen ||
    isComputerOpen ||
    isRewardOpen ||
    officeMapManager.getCurrentMapId() !== 'meeting-room'
  ) return;

  keys.clear();
  player.moving = false;
  player.walkFrame = 0;

  meetingContent.replaceChildren();
  meetingAttendButton.hidden = true;
  selectedMeeting = null;

  const meeting = getCurrentMeeting(
    gameTime.hour,
    gameTime.minute
  );

  if (!meeting) {
    const next = getNextMeeting(
      gameTime.hour,
      gameTime.minute
    );

    meetingTitle.textContent = '회의 일정';

    meetingContent.textContent = next
      ? `다음 회의: ${next.tomorrow ? '내일' : '오늘'} ${formatMeetingTime(next.start)} · ${next.title}`
      : '예정된 회의가 없습니다.';

    meetingPanel.hidden = false;
    return;
  }

  const briefing = createMeetingBriefing({
    meetingId: meeting.id,
    day: gameTime.day,
    nickname: playerProfile.nickname,
    rank: career.rank,
    activeQuest
  });

  if (!briefing) return;

  meetingTitle.textContent = briefing.title;

  for (const line of briefing.lines) {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    meetingContent.appendChild(paragraph);
  }

  selectedMeeting = meeting.id;

  const attended = meetingStore.hasAttended(
    gameTime.day,
    meeting.id
  );

  meetingAttendButton.hidden = false;
  meetingAttendButton.disabled = attended;

  meetingAttendButton.textContent = attended
    ? '참석 완료'
    : `회의 참석 완료 (+${meeting.xp} XP)`;

  meetingPanel.hidden = false;
}

meetingOpenButton.addEventListener(
  'click',
  openMeetingBriefing
);

document.getElementById('meeting-close')
  .addEventListener('click', closeMeetingBriefing);

function attendCurrentMeeting() {
  if (
    meetingPanel.hidden ||
    !selectedMeeting ||
    meetingAttendButton.disabled ||
    officeMapManager.getCurrentMapId() !== 'meeting-room'
  ) return;

  const meeting = getCurrentMeeting(
    gameTime.hour,
    gameTime.minute
  );

  if (!meeting || meeting.id !== selectedMeeting) {
    openMeetingBriefing();
    return;
  }

  if (meetingStore.hasAttended(gameTime.day, meeting.id)) {
    meetingAttendButton.disabled = saveOffice();

    meetingAttendButton.textContent =
      meetingAttendButton.disabled
        ? '참석 완료'
        : '저장 오류 · 다시 시도';

    return;
  }

  meetingAttendButton.disabled = true;

  const oldRank = getRank(career.xp);

  try {
    const reward = grantMeetingXP(localStorage, {
      day: gameTime.day,
      id: meeting.id
    });

    if (!reward) {
      throw new Error('Invalid meeting reward');
    }

    const record = meetingStore.attend({
      day: gameTime.day,
      hour: gameTime.hour,
      minute: gameTime.minute,
      mapId: officeMapManager.getCurrentMapId(),
      meetingId: meeting.id
    });

    if (!record) {
      throw new Error('Attendance recording failed');
    }

    conditionStore.apply('meeting');

    loadCareer();

    if (!saveOffice()) {
      throw new Error('Attendance save failed');
    }

    meetingAttendButton.textContent = reward.granted
      ? `참석 완료 · +${reward.xp} XP`
      : '참석 완료 · 이미 지급된 보상';

    const newRank = getRank(career.xp);

    if (newRank.id !== oldRank.id) {
      closeMeetingBriefing();
      showPromotion(oldRank, newRank);
    }
  } catch (error) {
    console.error('[KANET Meeting]', error);

    loadCareer();

    meetingAttendButton.disabled = false;
    meetingAttendButton.textContent =
      '저장 오류 · 다시 시도';
  }
}

meetingAttendButton.addEventListener(
  'click',
  attendCurrentMeeting
);

function updateMeetingAccess() {
  const available =
    titleScreen.hidden &&
    officeMapManager.getCurrentMapId() === 'meeting-room' &&
    !isTalking &&
    !isQuestOpen &&
    !isComputerOpen &&
    !isRewardOpen &&
    !isPromotionOpen &&
    !officeTransition.isActive();

  meetingOpenButton.hidden =
    !available || !meetingPanel.hidden;

  if (!available && !meetingPanel.hidden) {
    closeMeetingBriefing();
  }
}

window.addEventListener('keydown', event => {
  if (meetingPanel.hidden) return;

  if (event.code === 'Escape') {
    closeMeetingBriefing();
  }

  if (
    event.code === 'Escape' ||
    event.code === 'KeyE' ||
    event.code === 'Space' ||
    event.code.startsWith('Arrow') ||
    ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)
  ) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);


const dialogueChoices =
  document.getElementById('dialogue-choices');

const dialogueAffinity =
  document.getElementById('dialogue-affinity');

let dialogueChoiceOpen = false;
let currentNPC = null;
let dialogueLines = [];
let dialogueIndex = 0;

let typingTimer = null;
let isTyping = false;
let isDialogueLoading = false;
let dialogueRequestId = 0;

const typingSpeed = 35;

// 대화 시작
function updateDialogueAffinity() {
  const available = getDialogueChoices(currentNPC);

  dialogueAffinity.hidden = !available.length;

  if (!available.length) return;

  const affinity = npcAffinityStore.get(currentNPC.id);

  dialogueAffinity.textContent =
    `${affinity.level} · 친밀도 ${affinity.score}/100`;
}

function hideDialogueChoices() {
  dialogueChoiceOpen = false;
  dialogueChoices.hidden = true;
  dialogueChoices.replaceChildren();
}

function canUseCafeMenu() {
  return (
    isTalking &&
    currentNPC?.id === 'barista' &&
    officeMapManager.getCurrentMapId() === 'cafe' &&
    titleScreen.hidden &&
    !officeTransition.isActive() &&
    !isQuestOpen &&
    !isComputerOpen &&
    !isRewardOpen &&
    !isPromotionOpen
  );
}

const cafePurchaseReasons = Object.freeze({
  'closed': '현재 영업시간이 아닙니다.',
  'cooldown': '잠시 후 다시 주문해 주세요.',
  'fully-restored': '현재 컨디션이 충분합니다.',
  'insufficient-money': '소지금이 부족합니다.',
  'wrong-location': '카페에서만 주문할 수 있습니다.',
  'invalid-state': '캐릭터 상태를 확인해 주세요.',
  'save-failed': '구매 저장에 실패했습니다.',
  'unknown-item': '존재하지 않는 메뉴입니다.'
});

let cafePurchaseBusy = false;

function showCafeMenu(message = '') {
  if (!canUseCafeMenu()) return;

  dialogueChoiceOpen = true;
  dialogueChoices.replaceChildren();

  const balance = career.money.toLocaleString('ko-KR');

  dialogueText.textContent = message
    ? `${message} | 소지금: ${balance}원`
    : `ATELIER COFFEE | 소지금: ${balance}원`;

  function addButton(label, choice, disabled = false) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'npc-dialogue-choice';
    button.textContent = label;
    button.dataset.choice = choice;
    button.disabled = disabled;

    button.addEventListener('click', event => {
      event.stopPropagation();

      if (!button.disabled) {
        selectDialogueChoice(choice);
      }
    });

    dialogueChoices.appendChild(button);
  }

  if (!isCafeOpen(gameTime.hour, gameTime.minute)) {
    dialogueText.textContent =
      '영업시간: 08:00 ~ 22:00';

    addButton('나가기', 'close');
    dialogueChoices.hidden = false;
    return;
  }

  const now = getGameMinute(
    gameTime.day,
    gameTime.hour,
    gameTime.minute
  );

  const state = conditionStore.getState();

  for (const item of CAFE_MENU) {
    const remaining = cafeStore.getRemaining(
      item.id, now
    );

    let reason = '';

    if (remaining === null) {
      reason = '시간 정보 오류';
    } else if (remaining > 0) {
      reason = `재주문까지 ${remaining}분`;
    } else if (career.money < item.price) {
      reason = '소지금 부족';
    } else if (
      state.energy >= 100 &&
      state.fatigue <= 0
    ) {
      reason = '컨디션 충분';
    }

    const label =
      `${item.name} · ${item.price.toLocaleString('ko-KR')}원` +
      ` · 체력 +${item.energy}` +
      ` · 피로도 ${item.fatigue}` +
      (reason ? ` (${reason})` : '');

    addButton(
      label,
      `cafe-buy:${item.id}`,
      Boolean(reason)
    );
  }

  addButton('주문 종료', 'close');

  dialogueChoices.hidden = false;
}

function buyCafeMenuItem(id) {
  if (!canUseCafeMenu() || cafePurchaseBusy) return;

  cafePurchaseBusy = true;

  try {
    const result = purchaseCafeItem({
      id,
      career,
      economyStore,
      conditionStore,
      cafeStore,
      mapId: officeMapManager.getCurrentMapId(),
      day: gameTime.day,
      hour: gameTime.hour,
      minute: gameTime.minute,
      save: saveOffice
    });

    drawHUD();
    updateConditionHUD();

    if (result.success) {
      const energy = Number(
        result.energyRecovered.toFixed(1)
      );

      const fatigue = Number(
        result.fatigueReduced.toFixed(1)
      );

      showCafeMenu(
        `${result.item.name} 주문 완료! ` +
        `체력 +${energy}, 피로도 -${fatigue}`
      );

    } else {
      let message =
        cafePurchaseReasons[result.reason] ??
        '주문에 실패했습니다.';

      if (
        result.reason === 'save-failed' &&
        !result.rollbackSaved
      ) {
        message += ' 저장 상태를 확인해 주세요.';
      }

      showCafeMenu(message);
    }
  } finally {
    cafePurchaseBusy = false;
  }
}

function showDialogueChoices() {
  const choices = [...getDialogueChoices(currentNPC)];

  if (
    currentNPC?.id === 'barista' &&
    officeMapManager.getCurrentMapId() === 'cafe'
  ) {
    choices.unshift({
      id: 'cafe-menu',
      label: '음료 및 디저트 주문하기'
    });
  }

  const activity = getNPCActivity(
    officeMapManager.getCurrentMapId(),
    currentNPC
  );

  if (activity) {
    choices.unshift({
      id: `activity:${activity.gameId}`,
      label: activity.label
    });
  }

  if (
    currentNPC?.id === 'ceo' &&
    currentNPC.activity !== 'travel' &&
    currentNPC.activity !== 'meeting'
  ) {
    const affinity = npcAffinityStore.get('ceo').score;

    choices.unshift({
      id: 'executive-list',
      label: '대표이사 특별 업무'
    });

    choices.unshift({
      id: 'executive-awards',
      label: '우수 직원 포상'
    });

    choices.unshift({
      id: 'executive-career',
      label: '나의 경력에 대한 평가'
    });

    if (affinity >= 60) {
      choices.unshift({
        id: 'executive-advice',
        label: '대표이사의 특별 조언'
      });
    }
  }

  if (!choices.length) return false;

  dialogueChoiceOpen = true;
  dialogueChoices.replaceChildren();
  dialogueText.textContent = '어떤 이야기를 나눌까요?';

  for (const choice of choices) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'npc-dialogue-choice';
    button.textContent = choice.label;
    button.dataset.choice = choice.id;

    button.addEventListener('click', event => {
      event.stopPropagation();
      selectDialogueChoice(choice.id);
    });

    dialogueChoices.appendChild(button);
  }

  dialogueChoices.hidden = false;
  return true;
}

function getExecutiveAwardContext() {
  return {
    ...getExecutiveAwardProgress(),
    xp: career.xp,
    affinity: npcAffinityStore.get('ceo').score
  };
}

function showExecutiveAwards(message = '') {
  if (
    !isTalking ||
    currentNPC?.id !== 'ceo' ||
    currentNPC.activity === 'travel' ||
    currentNPC.activity === 'meeting'
  ) return;

  dialogueChoiceOpen = true;
  dialogueChoices.replaceChildren();

  dialogueText.textContent = message ||
    '회사의 발전에 기여한 직원에게 포상을 지급합니다.';

  const offers = executiveAwardStore.getOffers(
    getExecutiveAwardContext()
  );

  for (const offer of offers) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'npc-dialogue-choice';

    button.disabled =
      !offer.allowed || !executiveAwardDataValid;

    let detail = `${offer.money.toLocaleString('ko-KR')}원 수령`;

    if (!executiveAwardDataValid) {
      detail = '포상 저장 데이터 확인 필요';
    } else if (offer.claimed) {
      detail = '수령 완료';
    } else if (offer.reason === 'rank-required') {
      detail = `${offer.requiredXP} XP 필요`;
    } else if (offer.reason === 'affinity-required') {
      detail = `친밀도 ${offer.requiredAffinity} 필요`;
    } else if (offer.reason === 'missions-required') {
      detail = `특별 업무 ${offer.requiredMissions}개 완료 필요`;
    } else if (offer.reason === 'training-required') {
      detail = '기본 교육 완료 필요';
    } else if (!offer.allowed) {
      detail = '수령 불가';
    }

    button.textContent = `${offer.title} · ${detail}`;

    button.addEventListener('click', event => {
      event.stopPropagation();

      selectDialogueChoice(
        `executive-claim:${offer.id}`
      );
    });

    dialogueChoices.appendChild(button);
  }

  const back = document.createElement('button');

  back.type = 'button';
  back.className = 'npc-dialogue-choice';
  back.textContent = '돌아가기';

  back.addEventListener('click', event => {
    event.stopPropagation();
    selectDialogueChoice('executive-back');
  });

  dialogueChoices.appendChild(back);
  dialogueChoices.hidden = false;
}

function claimExecutiveAward(id) {
  if (
    !isTalking ||
    !dialogueChoiceOpen ||
    currentNPC?.id !== 'ceo' ||
    currentNPC.activity === 'travel' ||
    currentNPC.activity === 'meeting' ||
    !executiveAwardDataValid
  ) return;

  const result = settleExecutiveAward({
    awardStore: executiveAwardStore,
    economyStore,
    career,
    id,
    context: getExecutiveAwardContext(),
    day: gameTime.day,
    save: saveOffice
  });

  if (!result.success) {
    if (result.rollbackSaved === false) {
      executiveAwardDataValid = false;
    }

    showExecutiveAwards(
      result.rollbackSaved === false
        ? '저장 오류가 발생했습니다. 포상 지급을 중단합니다.'
        : '포상을 지급할 수 없습니다. 수령 조건을 확인하세요.'
    );

    return;
  }

  drawHUD();

  showExecutiveAwards(
    `${result.title} 수상을 축하합니다! ` +
    `${result.amount.toLocaleString('ko-KR')}원을 지급했습니다.`
  );
}

function showExecutiveOffers() {
  if (
    !isTalking ||
    currentNPC?.id !== 'ceo'
  ) {
    return;
  }

  const offers = getExecutiveOffers(
    npcAffinityStore.get('ceo').score
  );

  dialogueChoiceOpen = true;
  dialogueChoices.replaceChildren();
  dialogueText.textContent = '특별 업무 목록입니다.';

  const reasons = {
    'training-required': '기본 교육 완료 필요',
    'active-quest': '진행 중인 업무 있음',
    'completed': '완료한 업무'
  };

  for (const offer of offers) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'npc-dialogue-choice';
    button.disabled = !offer.allowed;

    let detail = `${offer.routers}대 라우터`;

    if (offer.reason === 'rank-required') {
      detail = `${offer.requiredXP} XP 필요`;
    } else if (offer.reason === 'affinity-required') {
      detail = `친밀도 ${offer.requiredAffinity} 필요`;
    } else if (offer.reason) {
      detail = reasons[offer.reason] ?? '수락 불가';
    }

    button.textContent = `${offer.title} · ${detail}`;

    button.addEventListener('click', event => {
      event.stopPropagation();
      selectDialogueChoice(
        `executive-mission:${offer.id}`
      );
    });

    dialogueChoices.appendChild(button);
  }

  const back = document.createElement('button');

  back.type = 'button';
  back.className = 'npc-dialogue-choice';
  back.textContent = '돌아가기';

  back.addEventListener('click', event => {
    event.stopPropagation();
    selectDialogueChoice('executive-back');
  });

  dialogueChoices.appendChild(back);
  dialogueChoices.hidden = false;
}

function selectDialogueChoice(choice) {
  if (!isTalking || !dialogueChoiceOpen || !currentNPC) {
    return;
  }

  if (choice === 'cafe-menu') {
    if (canUseCafeMenu()) showCafeMenu();
    return;
  }

  if (choice.startsWith('cafe-buy:')) {
    if (canUseCafeMenu()) {
      buyCafeMenuItem(choice.slice(9));
    }
    return;
  }

  if (choice.startsWith('activity:')) {
    const activity = getNPCActivity(
      officeMapManager.getCurrentMapId(),
      currentNPC
    );

    if (
      !activity ||
      choice !== `activity:${activity.gameId}`
    ) return;

    endDialogue();
    openActivityGame(activity.gameId);
    return;
  }

  if (currentNPC.id === 'ceo') {
    if (
      currentNPC.activity === 'travel' ||
      currentNPC.activity === 'meeting'
    ) {
      if (choice.startsWith('executive-')) return;
    }

    if (choice === 'executive-awards') {
      showExecutiveAwards();
      return;
    }

    if (choice === 'executive-career') {
      hideDialogueChoices();

      dialogueLines = [
        getExecutiveRankDialogue(career.xp)
      ];

      dialogueIndex = 0;
      typeDialogue();
      return;
    }

    if (choice.startsWith('executive-claim:')) {
      claimExecutiveAward(
        choice.slice('executive-claim:'.length)
      );
      return;
    }

    if (choice === 'executive-list') {
      showExecutiveOffers();
      return;
    }

    if (choice === 'executive-advice') {
      if (npcAffinityStore.get('ceo').score < 60) {
        return;
      }

      hideDialogueChoices();

      dialogueLines = [
        '좋은 엔지니어는 장애를 복구하는 데서 멈추지 않습니다.',
        '장애 원인을 기록하고 재발 방지 대책까지 설계해야 합니다.',
        '기술뿐 아니라 책임감과 판단력을 갖춘 엔지니어가 되세요.'
      ];

      dialogueIndex = 0;
      typeDialogue();
      return;
    }

    if (choice.startsWith('executive-mission:')) {
      const id = choice.slice('executive-mission:'.length);

      const quest = requestExecutiveQuest(
        id,
        npcAffinityStore.get('ceo').score
      );

      if (quest) {
        endDialogue();
        showQuest(quest);
      } else {
        showExecutiveOffers();
      }

      return;
    }

    if (choice === 'executive-back') {
      showDialogueChoices();
      return;
    }
  }

  const result = resolveDialogueChoice({
    npc: currentNPC,
    choice,
    affinity: npcAffinityStore.get(currentNPC.id).score,
    day: gameTime.day,
    hour: gameTime.hour + gameTime.minute / 60
  });

  if (!result) return;

  hideDialogueChoices();

  if (result.close) {
    endDialogue();
    return;
  }

  const gained = npcAffinityStore.gain(
    currentNPC.id,
    result.reward,
    gameTime.day
  );

  updateDialogueAffinity();

  if (gained > 0) {
    dialogueAffinity.textContent += ` (+${gained})`;
    saveOffice();
  }

  dialogueLines = result.lines;
  dialogueIndex = 0;
  typeDialogue();
}

async function startDialogue(npc) {
  if (isTalking || isDialogueLoading) {
    return;
  }

  const requestId = ++dialogueRequestId;
  isTalking = true;
  currentNPC = npc;
  hideDialogueChoices();
  updateDialogueAffinity();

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
    0,
    npc.id
  );

  if (npc.id === 'barista') {
    dialogueAffinity.hidden = true;
    isDialogueLoading = false;
    showCafeMenu();
    return;
  }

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
  if (dialogueChoiceOpen) return;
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

    if (activeQuest?.dynamic) {
      syncActiveQuest();
    }

    const canReport =
      activeQuest &&
      activeQuest.stage === 1 &&
      npc?.id === activeQuest.npcId;

    const quest = npc && !activeQuest
      ? getQuestByNPC(npc.id)
      : null;

    if (!canReport && !quest && showDialogueChoices()) {
      return;
    }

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
  hideDialogueChoices();
  dialogueAffinity.hidden = true;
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

  if (!e.repeat &&
      !getNearbyOfficeDoor() &&
      nearbyAcademyDesk() &&
      academyUI.open()) {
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

  const affinity = offeredQuest.executive
    ? npcAffinityStore.get('ceo').score
    : 0;

  if (acceptQuest(offeredQuest.id, affinity)) {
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
  if(activeQuest?.clientId==='sky-tower'){
    nearbyComputer=null;
    computerInteraction.hidden=true;
    return;
  }

  if(academyUI.isOpen()){
    nearbyComputer=null;
    computerInteraction.hidden=true;
    return;
  }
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
  if(activeQuest?.clientId==='sky-tower')return false;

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
  const fromTower=source==='tower';

  if(fromTower){
    if(!canUseTowerTerminal(
      officeMapManager.getCurrentMapId(),player,activeQuest
    ))return false;
  }else if(activeQuest?.clientId==='sky-tower'){
    showDoorNotice('고객사 서버실에서 작업해야 합니다.');
    return false;
  }

  const fromRack = source === 'rack';

  if (
    (!fromRack && !fromTower && isOutsideOfficeMap()) ||
    officeTransition.isActive() ||
    isComputerOpen
  ) {
    return false;
  }

  if (
    (!fromRack && !fromTower && !nearbyComputer) ||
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
  if(activeQuest?.clientId==='sky-tower'){
    syncActiveQuest();

    if(!canReportTowerQuest(
      officeMapManager.getCurrentMapId(),player,activeQuest
    ))return;
  }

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

  if (quest.money > 0) {
    const recorded = economyStore.record({
      type: 'income',
      category: 'mission',
      amount: quest.money,
      day: gameTime.day,
      description: quest.title,
      balance: career.money
    });

    if (!recorded) {
      console.warn('[KANET] 업무 보상 기록 실패');
    }
  }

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

function useLoungeActivity(id) {
  if (
    !titleScreen.hidden ||
    officeTransition.isActive() ||
    isTalking ||
    isComputerOpen ||
    isQuestOpen ||
    isRewardOpen ||
    isPromotionOpen
  ) {
    return {
      success: false,
      reason: 'busy'
    };
  }

  const result = useLounge({
    id,
    career,
    conditionStore,
    loungeStore,
    mapId: officeMapManager.getCurrentMapId(),
    day: gameTime.day,
    hour: gameTime.hour,
    minute: gameTime.minute,
    save: createExpenseSave('coffee', LOUNGE_ACTIONS.find(action => action.id === id)?.name ?? id)
  });

  drawHUD();
  updateConditionHUD();

  return result;
}

function createExpenseSave(category, description) {
  const previousMoney = career.money;
  const previousEconomy = economyStore.serialize();

  return function saveExpense() {
    economyStore.restore(previousEconomy);

    const amount = previousMoney - career.money;

    if (amount === 0) {
      return saveOffice();
    }

    if (!Number.isSafeInteger(amount) || amount < 0) {
      return false;
    }

    const recorded = economyStore.record({
      type: 'expense',
      category,
      amount,
      day: gameTime.day,
      description,
      balance: career.money
    });

    if (!recorded) return false;

    try {
      if (saveOffice() === true) {
        return true;
      }
    } catch (error) {
      console.warn('[KANET] 지출 저장 실패:', error);
    }

    economyStore.restore(previousEconomy);

    return false;
  };
}

function buyCafeteriaFood(id) {
  if (
    !titleScreen.hidden ||
    officeTransition.isActive() ||
    isComputerOpen ||
    isRewardOpen ||
    isPromotionOpen ||
    isQuestOpen
  ) {
    return {
      success: false,
      reason: 'busy'
    };
  }

  const result = purchaseFood({
    id,
    career,
    conditionStore,
    mapId: officeMapManager.getCurrentMapId(),
    hour: gameTime.hour,
    minute: gameTime.minute,
    save: createExpenseSave('cafeteria', CAFETERIA_MENU.find(food => food.id === id)?.name ?? id)
  });

  drawHUD();
  updateConditionHUD();

  return result;
}

let selectedActivityGameId = null;

function getCurrentMinigames() {
  const games = getMinigamesByMap(
    officeMapManager.getCurrentMap().id
  );

  return selectedActivityGameId
    ? games.filter(game => game.id === selectedActivityGameId)
    : games;
}

function openActivityUtility(id) {
  const station = findNearbyActivity(
    officeMapManager.getCurrentMapId(),
    player
  );

  if (
    !station ||
    station.gameId !== id ||
    selectedActivityGameId !== id
  ) return false;

  const device = station.mapId === 'server-room'
    ? findNearbyServerDevice(player)
    : null;

  if (
    station.mapId === 'server-room' &&
    device?.id !== station.objectId
  ) return false;

  closeMinigamePanel();

  switch (id) {
    case 'restroom-hygiene':
      openRestroom();
      return true;

    case 'lounge-coffee':
      openLounge();
      return true;

    case 'cafeteria-order':
      openCafeteria();
      return true;

    case 'server-cabling':
    case 'server-diagnosis':
      serverDevicePanel.open(device.id);
      return true;

    default:
      return false;
  }
}

function openNearbyActivity() {
  if (
    !canOpenMinigamePanel() ||
    !minigamePanel.hidden
  ) return false;

  const station = findNearbyActivity(
    officeMapManager.getCurrentMapId(),
    player
  );

  if (!station) return false;

  return openActivityGame(station.gameId);
}

function openActivityGame(id) {
  if (
    !canOpenMinigamePanel() ||
    !minigamePanel.hidden ||
    !getCurrentMinigames().some(game => game.id === id)
  ) return false;

  selectedActivityGameId = id;

  openMinigamePanel();

  if (minigamePanel.hidden) {
    selectedActivityGameId = null;
    return false;
  }

  return true;
}

function startOfficeMinigame(id) {
  if (!canOpenEconomy() || !careerPanel.hidden) {
    return {
      success: false,
      reason: 'gameplay-blocked'
    };
  }

  if (!economyPanel.hidden) {
    return {
      success: false,
      reason: 'gameplay-blocked'
    };
  }

  const available = getCurrentMinigames();

  const game = available.find(
    item => item.id === id
  );

  if (!game) {
    return {
      success: false,
      reason: 'wrong-map'
    };
  }

  const result = minigameStore.start({
    id,
    mapId: game.mapId,
    day: gameTime.day
  });

  if (result.success) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
  }

  return result;
}

function cancelOfficeMinigame(token) {
  const cancelled = minigameStore.cancel(token);

  if (cancelled) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;
  }

  return cancelled;
}

function finishOfficeMinigame(token, score) {
  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token,
    score,
    mapId: officeMapManager.getCurrentMap().id,
    day: gameTime.day,
    save: saveOffice
  });

  if (result.success || result.sessionClosed) {
    keys.clear();
    player.moving = false;
    player.walkFrame = 0;

    drawHUD();
  }

  if (result.success) {
    return result;
  }

  if (
    result.sessionClosed &&
    !result.rollbackSaved
  ) {
    console.warn(
      '[KANET] 미니게임 저장 복구 실패'
    );
  }

  return result;
}

function saveOffice() {
  if (!playerProfile || !titleScreen.hidden) {
    return false;
  }

  lifeStore.start(gameTime.day);

  const data = {
    map: officeMapManager.serialize(),
    homeLayoutVersion: HOME_LAYOUT_VERSION,
    warp: warpStore.serialize(),
    nickname: playerProfile.nickname,

    player: {
      x: player.x,
      y: player.y,
      direction: player.direction
    },

    gameTime: { ...gameTime },
    npcAffinity: npcAffinityStore.serialize(),
    meetings: meetingStore.serialize(),
    condition: conditionStore.serialize(),
    lounge: loungeStore.serialize(),
    cafe: cafeStore.serialize(),
    life: lifeStore.serialize(),
    restroom: restroomStore.serialize(),
    economy: economyStore.serialize(),
    minigames: minigameStore.serialize(),
    executiveAwards: executiveAwardStore.serialize(),
    executiveAwardDataValid,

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

    return true;
  } catch (error) {
    console.error('게임 저장 실패:', error);
    return false;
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

    warpStore.restore(saved.warp ?? null);
    warpStore.visit(saved.map?.mapId);
    npcAffinityStore.restore(saved.npcAffinity ?? null);
    meetingStore.restore(saved.meetings ?? null);
    conditionStore.restore(saved.condition ?? null);
    loungeStore.restore(saved.lounge ?? null);
    cafeStore.restore(saved.cafe ?? null);
    lifeStore.restore(saved.life ?? null);
    restroomStore.restore(saved.restroom ?? null);
    economyStore.restore(saved.economy ?? null);
    minigameStore.restore(saved.minigames ?? null);

    executiveAwardDataValid =
      executiveAwardStore.restore(
        saved.executiveAwards ?? null
      ) && saved.executiveAwardDataValid !== false;

    const restoredMap =
      officeMapManager.restore(saved.map ?? null);

    const spawn = getCurrentMapSafeSpawn();

    const validMap = restoredMap || saved.map == null;

    const position = validMap
      ? (isHomeMap()
          ? restoreHomePosition(saved.player,saved.homeLayoutVersion)
          : saved.player)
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
  if(isCommunityMap(officeMapManager.getCurrentMapId()))
    return {...COMMUNITY_SPAWN};

  if(isTowerMap(officeMapManager.getCurrentMapId())){
    return {...TOWER_SPAWN};
  }

  if(['market','shops'].includes(officeMapManager.getCurrentMapId())){
    return {...SHOP_SPAWN};
  }
  const spawns = {
    office: OFFICE_ENTRY,
    hallway: HALLWAY_SPAWN,
    'server-room': SERVER_ROOM_SPAWN,
    'meeting-room': MEETING_ROOM_SPAWN,
    lounge: LOUNGE_SPAWN,
    cafeteria: CAFETERIA_SPAWN,
    restroom: RESTROOM_SPAWN,
    lobby: LOBBY_SPAWN,
    'ceo-office': CEO_OFFICE_SPAWN,
    cafe: CAFE_SPAWN,
    restaurant: RESTAURANT_SPAWN,
    finance: FINANCE_SPAWN,
    hotel: HOTEL_SPAWN,
    'hotel-room': HOTEL_ROOM_SPAWN,
    home: HOME_SPAWN,
    outside: OUTSIDE_SPAWN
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
  if (isRewardOpen) return;

  isRewardOpen = true;

  conditionStore.apply('work');
  saveOffice();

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

const promotionOverlay =
  document.getElementById('promotion-overlay');

const promotionConfirm =
  document.getElementById('promotion-confirm');

let isPromotionOpen = false;
let pendingPromotion = null;

function renderPromotionDetails(oldRank, newRank) {
  const section = document.getElementById(
    'promotion-details'
  );

  const list = document.getElementById(
    'promotion-unlocks'
  );

  list.replaceChildren();

  const details = getPromotionDetails(
    oldRank.id,
    newRank.id,
    career.xp
  );

  section.hidden = !details;

  if (!details) return false;

  document.getElementById(
    'promotion-levels'
  ).textContent =
    details.levelsGained > 1
      ? `${details.levelsGained}단계 특별 승진`
      : '새로운 직급 달성';

  document.getElementById(
    'promotion-salary-change'
  ).textContent =
    `+${formatEconomyMoney(details.salaryIncrease)}`;

  document.getElementById(
    'promotion-difficulty-change'
  ).textContent =
    details.difficultyIncrease > 0
      ? `★ ${details.oldDifficulty} → ${details.newDifficulty}`
      : `★ ${details.newDifficulty} 유지`;

  document.getElementById(
    'promotion-current-xp'
  ).textContent =
    `${details.currentXP.toLocaleString('ko-KR')} XP`;

  for (const permission of details.unlockedPermissions) {
    const row = document.createElement('li');

    row.className = 'promotion-unlock-item';

    const mark = document.createElement('span');
    mark.className = 'promotion-unlock-mark';
    mark.textContent = '✓';

    const label = document.createElement('span');
    label.textContent = permission.label;

    row.append(mark, label);
    list.appendChild(row);
  }

  if (details.unlockedPermissions.length === 0) {
    const empty = document.createElement('li');

    empty.textContent = '기존 업무 권한 유지';
    list.appendChild(empty);
  }

  document.getElementById(
    'promotion-unlock-count'
  ).textContent =
    `${details.unlockedPermissions.length}개 해금`;

  document.getElementById(
    'promotion-next-rank'
  ).textContent =
    details.isMaxRank
      ? '최고 직급 달성'
      : details.nextRank;

  document.getElementById(
    'promotion-next-xp'
  ).textContent =
    details.isMaxRank
      ? '모든 직급 및 업무 권한 해금 완료'
      : `다음 승진까지 ${details.remainingXP.toLocaleString('ko-KR')} XP`;

  return true;
}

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

  renderPromotionDetails(oldRank, newRank);

  promotionOverlay.hidden = false;

  document.getElementById(
    'promotion-window'
  ).scrollTop = 0;

  promotionConfirm.focus();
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
  npcAffinityStore.reset();
    meetingStore.reset();
    conditionStore.reset();
    loungeStore.reset();
    cafeStore.reset();
    lifeStore.reset();
  warpStore.reset();
  warpUI.close();
    restroomStore.reset();
    economyStore.reset();
    minigameStore.reset();
    executiveAwardStore.reset();
    executiveAwardDataValid = true;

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
  if(homeSleepUI.isOpen()||lifeUI.isOpen()) return {isTalking:true};
  if(warpUI.isOpen()||networkManual.isOpen()||academyUI.isOpen()) {
    return {isTalking:true};
  }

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

function getNearbyActivityStation() {
  if (
    !canOpenMinigamePanel() ||
    !minigamePanel.hidden
  ) return null;

  return findNearbyActivity(
    officeMapManager.getCurrentMapId(),
    player
  );
}

function renderActivityPrompt(panel, label, station) {
  const bounds = canvas.getBoundingClientRect();

  const camera=getWorldCamera();

  const screenX =
    bounds.left +
    (player.x+16-camera.x) * bounds.width / WORLD_WIDTH;

  const screenY =
    bounds.top +
    (player.y-8-camera.y) * bounds.height / WORLD_HEIGHT;

  label.textContent = station.label;

  panel.style.left =
    Math.max(
      100,
      Math.min(window.innerWidth - 100, screenX)
    ) + 'px';

  panel.style.top =
    Math.max(90, screenY) + 'px';

  panel.hidden = false;

  return true;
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
    const towerStation=nearbyTowerStation();

    if(towerStation){
      return renderActivityPrompt(panel,label,towerStation);
    }

    const station = getNearbyActivityStation();

    if (station) {
      return renderActivityPrompt(
        panel,
        label,
        station
      );
    }

    if (
      isServerRoomMap() &&
      canInteractWithDoor(getDoorInteractionState())
    ) {
      const device = findNearbyServerDevice(player);

      if (device) {
        const bounds = canvas.getBoundingClientRect();

        const scaleX = bounds.width / WORLD_WIDTH;
        const scaleY = bounds.height / WORLD_HEIGHT;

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

  const scaleX = bounds.width / WORLD_WIDTH;
  const scaleY = bounds.height / WORLD_HEIGHT;

  const camera=getWorldCamera();

  const screenX =
    bounds.left +
    (door.interactionX-camera.x) * scaleX;

  const screenY =
    bounds.top +
    (door.y+8-camera.y) * scaleY;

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
    if(isTowerMap(officeMapManager.getCurrentMapId())){
      event.preventDefault();
      event.stopImmediatePropagation();

      if(!event.repeat)interactTower();

      return;
    }


    if(!event.repeat&&lifeUI.open()){

      event.preventDefault();
      event.stopImmediatePropagation();

      return;
    }

    if(!event.repeat&&homeSleepUI.open()){

      event.preventDefault();
      event.stopImmediatePropagation();

      return;
    }

    if (isOutsideOfficeMap()) {
      event.preventDefault();
      event.stopImmediatePropagation();

      if (
        !event.repeat &&
        openNearbyActivity()
      ) {
        return;
      }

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

function startMapTravel(destination, placePlayer, warp=false) {
  if(
    destination==='hotel-room'&&
    !hasHotelBooking(lifeStore.serialize(),gameTime)
  ){
    showDoorNotice('프런트 데스크에서 먼저 객실을 예약해 주세요.');
    return false;
  }

  if (
    officeTransition.isActive() ||
    !canInteractWithDoor(getDoorInteractionState()) ||
    typeof placePlayer !== 'function'
  ) {
    return false;
  }

  if(warp&&!warpStore.canWarp(
    officeMapManager,destination
  )) return false;

  const accepted=warp
    ?officeMapManager.beginWarp(destination)
    :officeMapManager.beginTransition(destination);

  if (!accepted) {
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

      warpStore.visit(
        officeMapManager.getCurrentMapId()
      );

      saveOffice();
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

  if(isCommunityMap(destination)){
    spawn={...COMMUNITY_SPAWN};

  }else if(destination==='outside'&&isCommunityMap(previousMap)){
    spawn=getCommunityReturnSpawn(
      previousMap,checkOutsideCollision
    );

    if(!spawn)return false;

  }else if(isTowerMap(destination)||isTowerMap(previousMap)){
    spawn=getTowerTravelSpawn(
      destination,previousMap,checkOutsideCollision
    );

    if(!spawn)return false;

  }else if(destination==='home'&&previousMap==='outside'){

    spawn={...HOME_SPAWN};

  }else if(destination==='outside'&&previousMap==='home'){

    spawn={...HOME_RETURN_SPAWN};

  }else if (
    ['market','shops'].includes(destination)&&previousMap==='outside'
  ){
    spawn={...SHOP_SPAWN};

  }else if(
    destination==='outside'&&['market','shops'].includes(previousMap)
  ){
    spawn=getShopReturnSpawn(previousMap,checkOutsideCollision);
    if(!spawn)return false;

  }else if(destination==='hotel'&&previousMap==='outside'){
    spawn={...HOTEL_SPAWN};

  }else if(destination==='outside'&&previousMap==='hotel'){
    spawn=getHotelReturnSpawn(checkOutsideCollision);
    if(!spawn)return false;

  }else if(destination==='hotel-room'&&previousMap==='hotel'){
    spawn={...HOTEL_ROOM_SPAWN};

  }else if(destination==='hotel'&&previousMap==='hotel-room'){
    spawn={...HOTEL_LOBBY_RETURN};

  }else if(destination==='finance'&&previousMap==='outside'){
    spawn={...FINANCE_SPAWN};

  }else if(destination==='outside'&&previousMap==='finance'){
    spawn=getFinanceReturnSpawn(checkOutsideCollision);
    if(!spawn)return false;

  }else if(destination==='restaurant'&&previousMap==='outside'){
    spawn={...RESTAURANT_SPAWN};

  }else if(destination==='outside'&&previousMap==='restaurant'){
    spawn=getRestaurantReturnSpawn(checkOutsideCollision);
    if(!spawn)return false;

  }else if (
    destination === 'cafe' &&
    previousMap === 'outside'
  ) {
    spawn = {...CAFE_SPAWN};
  } else if (
    destination === 'outside' &&
    previousMap === 'cafe'
  ) {
    spawn = {...CAFE_RETURN_SPAWN};
  } else if (
    destination === 'outside' &&
    previousMap === 'lobby'
  ) {
    spawn = { ...OUTSIDE_SPAWN };
  } else if (
    destination === 'lobby' &&
    previousMap === 'outside'
  ) {
    spawn = {
      x: 304,
      y: 236,
      direction: 'up'
    };
  } else if (
    destination === 'ceo-office' &&
    previousMap === 'hallway'
  ) {
    spawn = { ...CEO_OFFICE_SPAWN };
  } else if (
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
    ['cafeteria', 'restroom', 'lobby', 'ceo-office'].includes(previousMap)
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
    spawn={...OFFICE_ENTRY};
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

function isHomeMap(){
  return officeMapManager.getCurrentMapId()==='home';
}

function isCafeMap() {
  return officeMapManager.getCurrentMapId() === 'cafe';
}

function isOutdoorMap() {
  return officeMapManager.getCurrentMapId() === 'outside';
}

function isCEOOfficeMap() {
  return officeMapManager.getCurrentMapId() === 'ceo-office';
}

function isLobbyMap() {
  return officeMapManager.getCurrentMapId() === 'lobby';
}

function drawRoomCharacters(collectOnly = false) {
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
      getLifeAvatar(avatars[player.avatar]||avatars[0],lifeStore.serialize()),
      2,
      player.direction,
      player.walkFrame
    )
  });

  if (collectOnly === true) return characters;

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

  const scaleX = bounds.width / WORLD_WIDTH;
  const scaleY = bounds.height / WORLD_HEIGHT;

  const camera=getWorldCamera();

  const screenX =
    bounds.left +
    (npc.x+16-camera.x) * scaleX;

  const screenY =
    bounds.top +
    (npc.y-24-camera.y) * scaleY;

  interactionUI.style.left = `${screenX}px`;
  interactionUI.style.top =
    `${Math.max(90, screenY)}px`;

  interactionUI.hidden = false;
}