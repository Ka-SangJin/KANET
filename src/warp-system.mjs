import { isValidMap } from './map-manager.mjs';
import {isResearchFacility} from './research-district.mjs';

export const EXTERIOR_WARP_DESTINATIONS=Object.freeze([
  'cafe','home','market','shops','restaurant',
  'finance','hotel','tower-lobby','plaza','gallery'
]);

export function isExteriorWarpDestination(id){
  return EXTERIOR_WARP_DESTINATIONS.includes(id)||isResearchFacility(id);
}

export function getQuickTravelTarget(id){
  if(isResearchFacility(id))return 'research-district';
  return isExteriorWarpDestination(id)?'outside':id;
}

export function createWarpStore() {
  const visited=new Set(['office']);

  function visit(id) {
    if(!isValidMap(id)) return false;
    visited.add(id);
    return true;
  }

  function reset() {
    visited.clear();
    visited.add('office');
  }

  function restore(data) {
    reset();

    if(data?.version!==1 ||
       !Array.isArray(data.visited)) {
      return false;
    }

    for(const id of data.visited) visit(id);

    return true;
  }

  return Object.freeze({
    visit,
    reset,
    restore,
    has:id=>visited.has(id),
    serialize:()=>({
      version:1,
      visited:[...visited]
    }),

    getDestinations(manager) {
      const current=manager.getCurrentMapId();

      return manager.getAvailableMaps().map(map=>({
        ...map,
        exterior:isExteriorWarpDestination(map.id),
        current:map.id===current&&!isExteriorWarpDestination(map.id),
        unlocked:visited.has(map.id)&&
          manager.isAvailable(getQuickTravelTarget(map.id))
      }));
    },

    canWarp(manager,id) {
      return visited.has(id) &&
        manager.isAvailable(id) &&
        manager.isAvailable(getQuickTravelTarget(id)) &&
        (isExteriorWarpDestination(id)||
          manager.getCurrentMapId()!==id) &&
        !manager.isTransitioning();
    }
  });
}

export function findWarpSpawn(
  spawn,blocked,width=640,height=360
) {
  if(!spawn||typeof blocked!=='function') return null;

  function valid(x,y) {
    return Number.isFinite(x)&&
      Number.isFinite(y)&&
      x>=0&&y>=0&&
      x+32<=width&&y+48<=height&&
      !blocked(x,y);
  }

  if(valid(spawn.x,spawn.y)) return {...spawn};

  for(let r=8;r<=160;r+=8) {
    for(let angle=0;angle<360;angle+=15) {
      const rad=angle*Math.PI/180;
      const x=Math.round(spawn.x+Math.cos(rad)*r);
      const y=Math.round(spawn.y+Math.sin(rad)*r);

      if(valid(x,y)) {
        return {x,y,direction:spawn.direction};
      }
    }
  }

  return null;
}