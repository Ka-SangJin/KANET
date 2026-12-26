import { createFacilityRoom } from './facility-room.mjs';

const furniture = [
  { id: 'FOOD-01', type: 'counter', x: 48, y: 98, width: 210, height: 42 },
  { id: 'KITCHEN-01', type: 'kitchen', x: 400, y: 98, width: 184, height: 42 }
];

for (const [index, x, y] of [
  [1, 92, 186],
  [2, 92, 274],
  [3, 430, 186],
  [4, 430, 274]
]) {
  furniture.push(
    { id: `TABLE-${index}`, type: 'table', x, y, width: 112, height: 36 },
    { id: `CHAIR-${index}A`, type: 'chair', x: x + 16, y: y - 24, width: 28, height: 20 },
    { id: `CHAIR-${index}B`, type: 'chair', x: x + 68, y: y - 24, width: 28, height: 20 }
  );
}

const room = createFacilityRoom({
  id: 'cafeteria',
  title: 'CAFETERIA',
  subtitle: 'STAFF DINING',
  palette: {
    wall: '#c7c5b3',
    trim: '#8a8f79',
    floor: '#d4c6ad',
    tile: '#e2d5bf'
  },
  furniture
});

export const CAFETERIA_SPAWN = room.spawn;
export const CAFETERIA_DOORS = room.doors;
export const CAFETERIA_FURNITURE = room.furniture;
export const checkCafeteriaCollision = room.collision;
export const drawCafeteria = room.draw;