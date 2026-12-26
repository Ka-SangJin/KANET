import { createFacilityRoom } from './facility-room.mjs';

const furniture = [];

for (let i = 0; i < 3; i++) {
  furniture.push(
    {
      id: `SINK-${i + 1}`,
      type: 'sink',
      x: 54 + i * 72,
      y: 106,
      width: 56,
      height: 34
    },
    {
      id: `STALL-${i + 1}`,
      type: 'stall',
      x: 382 + i * 70,
      y: 174,
      width: 64,
      height: 112
    }
  );
}

furniture.push(
  { id: 'DRYER-01', type: 'dryer', x: 54, y: 208, width: 34, height: 30 },
  { id: 'PLANT-01', type: 'plant', x: 54, y: 294, width: 28, height: 24 }
);

const room = createFacilityRoom({
  id: 'restroom',
  title: 'RESTROOM',
  subtitle: 'WASH YOUR HANDS',
  palette: {
    wall: '#c0d4d7',
    trim: '#78969e',
    floor: '#c6d7d9',
    tile: '#e0e9e8'
  },
  furniture
});

export const RESTROOM_SPAWN = room.spawn;
export const RESTROOM_DOORS = room.doors;
export const RESTROOM_FURNITURE = room.furniture;
export const checkRestroomCollision = room.collision;
export const drawRestroom = room.draw;