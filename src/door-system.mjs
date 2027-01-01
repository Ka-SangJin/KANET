import {HQ_DOORS} from './hq-campus.mjs';
import {
  RESEARCH_CITY_DOOR,RESEARCH_RETURN_DOOR,
  RESEARCH_FACILITY_ENTRANCES,RESEARCH_FACILITY_DOORS,
  isResearchFacility
} from './research-district.mjs';
import {COMMUNITY_DOORS,COMMUNITY_OUTSIDE_DOORS} from './community.mjs';
import {TOWER_DOORS,TOWER_OUTSIDE_DOOR} from './tower.mjs';

import {
  HOTEL_OUTSIDE_DOOR,HOTEL_DOORS,HOTEL_ROOM_DOORS
} from './hotel.mjs';
import {FINANCE_DOORS,FINANCE_OUTSIDE_DOOR} from './finance.mjs';
import {RESTAURANT_DOORS,RESTAURANT_OUTSIDE_DOOR} from './restaurant.mjs';
import {SHOP_OUTSIDE_DOORS,SHOP_DOORS} from './shop-world.mjs';
import {
  CAFE_DOORS,
  CAFE_OUTSIDE_DOOR
} from './cafe.mjs';

import { OUTSIDE_DOORS } from './outside.mjs';
import { CITY_BUILDINGS } from './city-world.mjs';
import {
  getActiveExteriorDoorGeometry
} from './city-art.mjs';
import { HOME_DOORS, HOME_OUTSIDE_DOOR } from './home.mjs';
import { LOBBY_DOORS } from './lobby.mjs';
import { CEO_OFFICE_DOORS } from './ceo-office.mjs';

import { CAFETERIA_DOORS } from './cafeteria.mjs';
import { RESTROOM_DOORS } from './restroom.mjs';

import {
  LOUNGE_DOORS
} from './lounge.mjs';

import {
  MEETING_ROOM_DOORS
} from './meeting-room.mjs';


import {
  SERVER_ROOM_DOORS
} from './server-room.mjs';


import {
  HALLWAY_DOORS
} from './hallway.mjs';

import {
  getMap,
  areMapsConnected
} from './map-manager.mjs';

export const DOOR_INTERACTION_RANGE = 42;

export const DOORS = Object.freeze({
  hallway: HALLWAY_DOORS,
  'server-room': SERVER_ROOM_DOORS,
  'meeting-room': MEETING_ROOM_DOORS,
  lounge: LOUNGE_DOORS,
  cafeteria: CAFETERIA_DOORS,
  restroom: RESTROOM_DOORS,
  lobby: LOBBY_DOORS,
  ...HQ_DOORS,
  outside: Object.freeze([
    ...OUTSIDE_DOORS,
    RESEARCH_CITY_DOOR,
    CAFE_OUTSIDE_DOOR,
    HOME_OUTSIDE_DOOR,
    ...SHOP_OUTSIDE_DOORS,
    RESTAURANT_OUTSIDE_DOOR,
    FINANCE_OUTSIDE_DOOR,
    HOTEL_OUTSIDE_DOOR,
    TOWER_OUTSIDE_DOOR,
    ...COMMUNITY_OUTSIDE_DOORS
  ]),
  'research-district': Object.freeze([
    RESEARCH_RETURN_DOOR,
    ...RESEARCH_FACILITY_ENTRANCES
  ]),
  ...RESEARCH_FACILITY_DOORS,
  cafe: CAFE_DOORS,
  home: HOME_DOORS,
  market: SHOP_DOORS.market,
  shops: SHOP_DOORS.shops,
  restaurant: RESTAURANT_DOORS,
  finance: FINANCE_DOORS,
  hotel: HOTEL_DOORS,
  'hotel-room': HOTEL_ROOM_DOORS,
  ...TOWER_DOORS,
  ...COMMUNITY_DOORS,
  'ceo-office': CEO_OFFICE_DOORS,
  office: Object.freeze([
    Object.freeze({
      id: 'office-hallway',
      mapId: 'office',
      destination: 'hallway',

      x: 288,
      y: 20,

      width: 64,
      height: 64,

      interactionX: 320,
      interactionY: 84,

      range: DOOR_INTERACTION_RANGE
    })
  ])
});

// Resolve the logical door against the artwork currently in use.
function resolveExteriorDoor(door){
  const building=CITY_BUILDINGS.find(
    b=>door.id==='outside-'+b.id
  );

  const geometry=getActiveExteriorDoorGeometry(building);

  if(!geometry)return door;

  return Object.freeze({
    ...door,
    ...geometry
  });
}

// Quick travel works for both default and private exterior artwork.
export function getExteriorWarpSpawn(destination,blocked){
  if(typeof blocked!=='function')return null;

  const exteriorMap=isResearchFacility(destination)
    ?'research-district':'outside';

  const door=getDoors(exteriorMap).find(
    item=>item.destination===destination
  );

  if(!door)return null;

  for(const dy of [28,24,20,16,12,8,36,4,0]){
    for(const dx of [0,-8,8,-16,16,-24,24]){
      const player={
        x:Math.round(door.interactionX-16+dx),
        y:Math.round(door.interactionY+dy-44),
        direction:'up'
      };

      if(isNearDoor(player,door)&&!blocked(player.x,player.y)){
        return player;
      }
    }
  }

  return null;
}

export function getExteriorReturnSpawn(
  destination,
  blocked=()=>false
){
  const original=DOORS.outside.find(
    door=>door.destination===destination
  );

  if(!original)return null;

  const door=resolveExteriorDoor(original);

  // Preserve existing return spawn logic in fallback graphics.
  if(door===original)return null;

  for(const dy of [16,12,20,24,28,8,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(door.interactionX-16+dx);
      const y=Math.round(door.interactionY+dy-44);

      const player={x,y,direction:'down'};

      if(!blocked(x,y)&&isNearDoor(player,door)){
        return player;
      }
    }
  }

  return null;
}

// 현재 공간의 출입문 목록
export function getDoors(mapId) {
  if (!Object.hasOwn(DOORS, mapId)) {
    return [];
  }

  if(mapId==='outside'){
    return DOORS.outside.map(resolveExteriorDoor);
  }

  return [...DOORS[mapId]];
}

// 출입문 정보 확인

export function isValidDoor(door) {
  if (!door || typeof door !== 'object') {
    return false;
  }

  return (
    typeof door.id === 'string' &&
    door.id.length > 0 &&

    areMapsConnected(
      door.mapId,
      door.destination
    ) &&

    Number.isFinite(door.interactionX) &&
    Number.isFinite(door.interactionY) &&

    Number.isFinite(door.range) &&
    door.range > 0
  );
}

// 플레이어 발 위치 기준 거리 계산

export function getDoorDistance(player, door) {
  if (
    !player ||
    !Number.isFinite(player.x) ||
    !Number.isFinite(player.y) ||
    !isValidDoor(door)
  ) {
    return Infinity;
  }

  const width = player.width ?? 32;
  const height = player.height ?? 48;

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return Infinity;
  }

  const feetX = player.x + width / 2;
  const feetY = player.y + height - 4;

  return Math.hypot(
    feetX - door.interactionX,
    feetY - door.interactionY
  );
}

// 출입문 감지

export function isNearDoor(player, door) {
  if (!isValidDoor(door)) {
    return false;
  }

  return getDoorDistance(player, door) <= door.range;
}

// 가장 가까운 출입문 선택

export function findNearestDoor(
  player,
  mapId,
  doors = getDoors(mapId)
) {
  if (!Array.isArray(doors)) {
    return null;
  }

  let nearest = null;
  let nearestDistance = Infinity;

  for (const door of doors) {
    if (
      !isValidDoor(door) ||
      door.mapId !== mapId
    ) {
      continue;
    }

    const distance = getDoorDistance(
      player,
      door
    );

    if (
      distance <= door.range &&
      distance < nearestDistance
    ) {
      nearest = door;
      nearestDistance = distance;
    }
  }

  return nearest;
}

// 상호작용 가능 여부

export function canInteractWithDoor(state = {}) {
  return !(
    state.isTalking ||
    state.isQuestOpen ||
    state.isComputerOpen ||
    state.isRewardOpen ||
    state.isPromotionOpen ||
    state.isTransitioning ||
    state.isTitleOpen
  );
}

// 목적지 이름

export function getDoorLabel(door) {
  if (!isValidDoor(door)) {
    return '';
  }

  return getMap(door.destination)?.name ?? '';
}

// 출입문 이용 요청

export function requestDoorTravel({
  player,
  door,
  mapManager,
  state = {}
} = {}) {
  function denied(reason) {
    return {
      success: false,
      reason,
      destination: null
    };
  }

  if (!mapManager || !isValidDoor(door)) {
    return denied('invalid-door');
  }

  if (
    !canInteractWithDoor(state) ||
    mapManager.isTransitioning()
  ) {
    return denied('busy');
  }

  if (mapManager.getCurrentMapId() !== door.mapId) {
    return denied('wrong-map');
  }

  if (!isNearDoor(player, door)) {
    return denied('too-far');
  }

  if (!mapManager.isAvailable(door.destination)) {
    return denied('unavailable');
  }

  if (!mapManager.canTravel(door.destination)) {
    return denied('blocked');
  }

  return {
    success: true,
    reason: null,
    destination: door.destination
  };
}