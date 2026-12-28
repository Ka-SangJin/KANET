import { HALLWAY_ACTIVITY_BOARD } from './hallway.mjs';
import { RESTROOM_FURNITURE } from './restroom.mjs';
import { LOUNGE_FURNITURE } from './lounge.mjs';
import { CAFETERIA_FURNITURE } from './cafeteria.mjs';
import { MEETING_TABLE } from './meeting-room.mjs';
import { SERVER_DEVICES } from './server-room.mjs';

function station(mapId, object, gameId, label) {
  if (!object) {
    throw new Error(`Missing activity object: ${gameId}`);
  }

  return Object.freeze({
    mapId,
    objectId: object.id ?? 'MEETING-TABLE',
    gameId,
    label,
    x: object.x,
    width: object.width,
    bottom: object.bottom ?? object.y + object.height,
    range: 30
  });
}

export const ACTIVITY_STATIONS = Object.freeze([
  ...RESTROOM_FURNITURE
    .filter(item => item.type === 'sink')
    .map(item => station(
      'restroom',
      item,
      'restroom-hygiene',
      '세면대 사용'
    )),

  station(
    'lounge',
    LOUNGE_FURNITURE.find(item => item.id === 'COFFEE-01'),
    'lounge-coffee',
    '커피 머신 사용'
  ),

  station(
    'lounge',
    LOUNGE_FURNITURE.find(item => item.id === 'TABLE-01'),
    'lounge-memory',
    '테이블 활동'
  ),

  station(
    'cafeteria',
    CAFETERIA_FURNITURE.find(item => item.id === 'FOOD-01'),
    'cafeteria-order',
    '배식대 이용'
  ),

  station(
    'meeting-room',
    MEETING_TABLE,
    'meeting-quiz',
    '네트워크 지식 퀴즈'
  ),

  station(
    'server-room',
    SERVER_DEVICES.find(item => item.id === 'RACK-02'),
    'server-cabling',
    '케이블 연결 실습'
  ),

  station(
    'server-room',
    SERVER_DEVICES.find(item => item.id === 'NOC-01'),
    'server-diagnosis',
    '네트워크 장애 진단'
  ),

  station(
    'hallway',
    HALLWAY_ACTIVITY_BOARD,
    'hallway-event',
    '업무 상황 게시판'
  )
]);

export function getActivityStations(mapId) {
  return ACTIVITY_STATIONS.filter(
    item => item.mapId === mapId
  );
}

export function findNearbyActivity(mapId, player) {
  if (
    !player ||
    !Number.isFinite(player.x) ||
    !Number.isFinite(player.y)
  ) {
    return null;
  }

  const px = player.x + 16;
  const py = player.y + 44;

  let nearest = null;
  let bestDistance = Infinity;

  for (const item of getActivityStations(mapId)) {
    if (py < item.bottom) continue;

    const targetX = Math.max(
      item.x,
      Math.min(px, item.x + item.width)
    );

    const distance = Math.hypot(
      px - targetX,
      py - item.bottom
    );

    if (
      distance <= item.range &&
      distance < bestDistance
    ) {
      nearest = item;
      bestDistance = distance;
    }
  }

  return nearest;
}