import { getDoors } from './door-system.mjs';
import {HQ_MAP_IDS,getHQMovementRoom} from './hq-campus.mjs';
import {
  RESEARCH_MAP_ID,RESEARCH_WIDTH,RESEARCH_HEIGHT
} from './research-district.mjs';

export const NPC_TRAVEL_MAPS = Object.freeze([
  'hallway',
  'server-room',
  'meeting-room',
  'lounge',
  'cafeteria',
  'restroom',
  'lobby',
  'ceo-office'
]);

export function getNPCNavigationBounds(mapId){
  const room=getHQMovementRoom(mapId);

  if(room){
    return {
      minX:room.x,
      maxX:room.x+room.width-32,
      minY:room.y+24,
      maxY:room.y+room.height-48,
      maxNodes:12000
    };
  }

  if(mapId===RESEARCH_MAP_ID){
    return {
      minX:0,maxX:RESEARCH_WIDTH-32,
      minY:0,maxY:RESEARCH_HEIGHT-48,
      maxNodes:12000
    };
  }

  return {
    minX:32,maxX:576,
    minY:44,maxY:292,
    maxNodes:6000
  };
}

export function findMapRoute(from, to, includeHQ=false) {
  const maps=includeHQ
    ?[...NPC_TRAVEL_MAPS,...HQ_MAP_IDS]
    :NPC_TRAVEL_MAPS;

  if (!maps.includes(from)||!maps.includes(to))return [];

  if (from === to) return [from];

  const queue = [[from]];
  const visited = new Set([from]);

  while (queue.length) {
    const route = queue.shift();
    const current = route.at(-1);

    for (const door of getDoors(current)) {
      const next = door.destination;

      if (
        !maps.includes(next) ||
        visited.has(next)
      ) continue;

      const nextRoute = [...route, next];

      if (next === to) return nextRoute;

      visited.add(next);
      queue.push(nextRoute);
    }
  }

  return [];
}

export function getTravelLeg(from, to, includeHQ=false) {
  const route = findMapRoute(from, to, includeHQ);

  if (route.length < 2) return null;

  const nextMap = route[1];

  const exit = getDoors(from).find(
    door => door.destination === nextMap
  );

  const entrance = getDoors(nextMap).find(
    door => door.destination === from
  );

  if (!exit || !entrance) return null;

  return {
    from,
    nextMap,
    destination: to,
    exit,
    entrance,
    remaining: route.slice(1)
  };
}

export function findDoorApproach(
  door,
  collision,
  occupied = () => false,
  reachable = () => true,
  bounds = getNPCNavigationBounds(null)
) {
  if (
    !door ||
    !Number.isFinite(door.interactionX) ||
    !Number.isFinite(door.interactionY) ||
    typeof collision !== 'function'
  ) return null;

  for (const radius of [68, 76, 84, 96, 112]) {
    const candidates = [];

    for (let angle = 0; angle < 360; angle += 15) {
      const rad = angle * Math.PI / 180;

      const x = Math.round(
        door.interactionX - 16 +
        Math.cos(rad) * radius
      );

      const y = Math.round(
        door.interactionY - 44 +
        Math.sin(rad) * radius
      );

      if (
        x < bounds.minX || x > bounds.maxX ||
        y < bounds.minY || y > bounds.maxY ||
        collision(x, y) ||
        occupied(x, y)
      ) continue;

      const distance = Math.hypot(
        x + 16 - door.interactionX,
        y + 44 - door.interactionY
      );

      if (distance < 64) continue;

      candidates.push({ x, y, distance });
    }

    if (candidates.length) {
      candidates.sort(
        (a, b) => a.distance - b.distance
      );

      for (const { x, y } of candidates) {
        if (reachable(x, y)) {
          return { x, y };
        }
      }
    }
  }

  return null;
}

export function createNPCTravelState(from, destination,includeHQ=false) {
  const route = findMapRoute(from, destination,includeHQ);

  if (route.length < 2) return null;

  return {
    destination,
    route,
    phase: 'approach',
    path: [],
    blockedTime: 0
  };
}