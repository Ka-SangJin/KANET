import {HQ_MAP_IDS,HQ_MAP_INFO} from './hq-campus.mjs';
import {
  RESEARCH_FACILITY_MAP_IDS,RESEARCH_FACILITY_NAMES
} from './research-district.mjs';
export const MAP_VERSION = 1;

export const DEFAULT_MAP_ID = 'office';

export const MAP_IDS = Object.freeze({
  OFFICE: 'office',
  HALLWAY: 'hallway',
  SERVER_ROOM: 'server-room',
  MEETING_ROOM: 'meeting-room',
  LOUNGE: 'lounge',
  CAFETERIA: 'cafeteria',
  RESTROOM: 'restroom',
  LOBBY: 'lobby',
  HQ_ELEVATOR: 'hq-elevator',
  HQ_CLOUD: 'hq-cloud',
  HQ_DEVELOPMENT: 'hq-development',
  HQ_DATA: 'hq-data',
  HQ_SECURITY: 'hq-security',
  CEO_OFFICE: 'ceo-office',
  OUTSIDE: 'outside',
  RESEARCH_DISTRICT: 'research-district',
  RESEARCH_CENTER: 'research-center',
  EDUCATION_CENTER: 'education-center',
  TECH_LIBRARY: 'tech-library',
  CAFE: 'cafe',
  HOME: 'home',
  MARKET: 'market',
  SHOPS: 'shops',
  RESTAURANT: 'restaurant',
  FINANCE: 'finance',
  HOTEL: 'hotel',
  HOTEL_ROOM: 'hotel-room',
  TOWER_LOBBY: 'tower-lobby',
  TOWER_OFFICE: 'tower-office',
  TOWER_SERVER: 'tower-server',
  PLAZA: 'plaza',
  GALLERY: 'gallery'
});

function defineMap(id, name, englishName, connections) {
  return Object.freeze({
    id,
    name,
    englishName,
    connections: Object.freeze([...connections])
  });
}

export const MAPS = Object.freeze({
  office: defineMap(
    'office',
    '네트워크 사무실',
    'NETWORK OFFICE',
    ['hallway']
  ),

  hallway: defineMap(
    'hallway',
    '중앙 복도',
    'CENTRAL HALLWAY',
    [
      'office',
      'server-room',
      'meeting-room',
      'lounge',
      'cafeteria',
      'restroom',
      'lobby',
      'ceo-office'
    ]
  ),

  'server-room': defineMap(
    'server-room',
    '서버실',
    'SERVER ROOM',
    ['hallway']
  ),

  'meeting-room': defineMap(
    'meeting-room',
    '회의실',
    'MEETING ROOM',
    ['hallway']
  ),

  lounge: defineMap(
    'lounge',
    '휴게실',
    'STAFF LOUNGE',
    ['hallway']
  ),

  cafeteria: defineMap(
    'cafeteria',
    '구내식당',
    'CAFETERIA',
    ['hallway']
  ),

  restroom: defineMap(
    'restroom',
    '화장실',
    'RESTROOM',
    ['hallway']
  ),

  lobby: defineMap(
    'lobby',
    '회사 로비',
    'COMPANY LOBBY',
    ['hallway', 'outside','hq-elevator']
  ),

  'ceo-office': defineMap(
    'ceo-office',
    '사장실',
    'CEO OFFICE',
    ['hallway']
  ),

  ...Object.fromEntries(HQ_MAP_IDS.map(id=>[
    id,defineMap(id,HQ_MAP_INFO[id].name,
      HQ_MAP_INFO[id].englishName,HQ_MAP_INFO[id].connections)
  ])),

  outside: defineMap(
    'outside',
    '회사 외부',
    'OUTSIDE',
    ['lobby','cafe','home','market','shops','restaurant','finance','hotel','tower-lobby','plaza','gallery','research-district']
  ),

  'research-district': defineMap(
    'research-district','연구·교육 지구','RESEARCH DISTRICT',
    ['outside',...RESEARCH_FACILITY_MAP_IDS]
  ),

  ...Object.fromEntries(RESEARCH_FACILITY_MAP_IDS.map(id=>[
    id,defineMap(
      id,
      RESEARCH_FACILITY_NAMES[id],
      id.toUpperCase().replaceAll('-',' '),
      ['research-district']
    )
  ])),

  cafe: defineMap(
    'cafe',
    '아틀리에 커피',
    'ATELIER COFFEE',
    ['outside']
  ),

  home: defineMap(
    'home','우리 집','THE RESIDENCE',['outside']
  ),
  market: defineMap('market','편의점','URBAN MARKET',['outside']),
  shops: defineMap('shops','쇼핑센터','LIVING AVENUE',['outside']),
  restaurant: defineMap('restaurant','레스토랑','KANET BISTRO',['outside']),
  finance: defineMap('finance','은행','CENTRAL FINANCE',['outside']),
  hotel: defineMap('hotel','호텔 로비','THE GRAND',['outside','hotel-room']),
  'hotel-room': defineMap('hotel-room','호텔 객실','SUITE 201',['hotel']),
  'tower-lobby': defineMap('tower-lobby','스카이 타워 로비','SKY TOWER',['outside','tower-office']),
  'tower-office': defineMap('tower-office','고객사 사무실','CLIENT OFFICE',['tower-lobby','tower-server']),
  'tower-server': defineMap('tower-server','고객사 서버실','CLIENT SERVER ROOM',['tower-office']),
  plaza: defineMap('plaza','복합문화센터','METRO SQUARE',['outside']),
  gallery: defineMap('gallery','디자인 갤러리','DESIGN GALLERY',['outside'])
});

// 맵 존재 여부

export function isValidMap(id) {
  return (
    typeof id === 'string' &&
    Object.hasOwn(MAPS, id)
  );
}

// 맵 정보 조회

export function getMap(id) {
  return isValidMap(id)
    ? MAPS[id]
    : null;
}

// 전체 맵 조회

export function getAllMaps() {
  return Object.values(MAPS);
}

// 연결된 맵 조회

export function getConnectedMaps(id) {
  const map = getMap(id);

  if (!map) {
    return [];
  }

  return map.connections.map(getMap);
}

// 두 공간이 직접 연결되어 있는지 확인

export function areMapsConnected(from, to) {
  if (!isValidMap(from) || !isValidMap(to)) {
    return false;
  }

  return (
    MAPS[from].connections.includes(to) &&
    MAPS[to].connections.includes(from)
  );
}

// 맵 관리 시스템

export function createMapManager({
  initialMap = DEFAULT_MAP_ID,
  availableMaps = [DEFAULT_MAP_ID]
} = {}) {
  if (!Array.isArray(availableMaps)) {
    throw new TypeError(
      'availableMaps must be an array'
    );
  }

  const available = new Set([
    DEFAULT_MAP_ID
  ]);

  for (const id of availableMaps) {
    if (!isValidMap(id)) {
      throw new Error(
        `Unknown map: ${id}`
      );
    }

    available.add(id);
  }

  let currentMapId =
    available.has(initialMap)
      ? initialMap
      : DEFAULT_MAP_ID;

  let previousMapId = null;

  let transitioning = false;

  let pendingMapId = null;

  function getCurrentMap() {
    return getMap(currentMapId);
  }

  function getCurrentMapId() {
    return currentMapId;
  }

  function getPreviousMapId() {
    return previousMapId;
  }

  function getPendingMapId() {
    return pendingMapId;
  }

  function isAvailable(id) {
    return available.has(id);
  }

  function getAvailableMaps() {
    return [...available].map(getMap);
  }

  function enableMap(id) {
    if (!isValidMap(id)) {
      return false;
    }

    available.add(id);

    return true;
  }

  function canTravel(destination) {
    if (transitioning) {
      return false;
    }

    if (!isAvailable(destination)) {
      return false;
    }

    if (destination === currentMapId) {
      return false;
    }

    return areMapsConnected(
      currentMapId,
      destination
    );
  }

  function getDestinations() {
    return getConnectedMaps(currentMapId)
      .filter(map => isAvailable(map.id));
  }

  // 화면 전환 시작

  function beginTransition(destination) {
    if (!canTravel(destination)) {
      return false;
    }

    transitioning = true;
    pendingMapId = destination;

    return true;
  }

  // 화면 전환 완료

  function beginWarp(destination) {
    if(transitioning ||
       !isAvailable(destination) ||
       destination===currentMapId) {
      return false;
    }

    transitioning=true;
    pendingMapId=destination;
    return true;
  }

  function finishTransition() {
    if (!transitioning || !pendingMapId) {
      return false;
    }

    previousMapId = currentMapId;
    currentMapId = pendingMapId;

    transitioning = false;
    pendingMapId = null;

    return true;
  }

  // 화면 전환 취소

  function cancelTransition() {
    if (!transitioning) {
      return false;
    }

    transitioning = false;
    pendingMapId = null;

    return true;
  }

  function isTransitioning() {
    return transitioning;
  }

  // 즉시 이동

  function travel(destination) {
    if (!beginTransition(destination)) {
      return false;
    }

    return finishTransition();
  }

  // 저장 데이터 생성

  function serialize() {
    return {
      version: MAP_VERSION,
      mapId: currentMapId,
      previousMapId
    };
  }

  // 저장 데이터 복원

  function restore(data) {
    transitioning = false;
    pendingMapId = null;

    if (
      !data ||
      typeof data !== 'object' ||
      data.version !== MAP_VERSION ||
      !isAvailable(data.mapId)
    ) {
      currentMapId = DEFAULT_MAP_ID;
      previousMapId = null;

      return false;
    }

    currentMapId = data.mapId;

    previousMapId =
      isAvailable(data.previousMapId) &&
      areMapsConnected(
        data.previousMapId,
        currentMapId
      )
        ? data.previousMapId
        : null;

    return true;
  }

  // 새 게임 초기화

  function reset() {
    currentMapId = DEFAULT_MAP_ID;
    previousMapId = null;

    transitioning = false;
    pendingMapId = null;
  }

  return Object.freeze({
    getCurrentMap,
    getCurrentMapId,
    getPreviousMapId,
    getPendingMapId,
    getAvailableMaps,
    getDestinations,

    isAvailable,
    enableMap,
    canTravel,

    beginTransition,
    beginWarp,
    finishTransition,
    cancelTransition,
    isTransitioning,
    travel,

    serialize,
    restore,
    reset
  });
}