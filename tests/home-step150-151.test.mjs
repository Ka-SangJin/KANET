import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HOME_WIDTH,HOME_HEIGHT,HOME_ROOM,
  HOME_SPAWN,HOME_DOORS,HOME_FURNITURE,
  HOME_LAYOUT_VERSION,getHomeCamera,
  checkHomeCollision,restoreHomePosition,
  isNearHomeBed,drawHome
} from '../src/home.mjs';

import {HOME_WALLS} from '../src/home-layout.mjs';

import {
  getHomeArtParts
} from '../src/home-art.mjs';

import {
  getLifeStation
} from '../src/life-system.mjs';

test('Expanded home dimensions',()=>{
  assert.equal(HOME_WIDTH,1280);
  assert.equal(HOME_HEIGHT,720);
});

test('Eighteen furniture objects',()=>{
  assert.equal(HOME_FURNITURE.length,18);
});

test('Original furniture preserved',()=>{
  const ids=HOME_FURNITURE.map(o=>o.id);

  for(const id of [
    'bed','wardrobe','desk','sofa','coffee-table',
    'tv','kitchen','fridge','dining-table',
    'sink','shower','toilet'
  ]){
    assert.ok(ids.includes(id),id);
  }
});

test('All furniture has artwork',()=>{
  for(const item of HOME_FURNITURE){
    assert.ok(getHomeArtParts(item.id).length,item.id);
  }
});

test('Camera upper left clamp',()=>{
  assert.deepEqual(getHomeCamera({x:0,y:0}),{x:0,y:0});
});

test('Camera lower right clamp',()=>{
  assert.deepEqual(
    getHomeCamera({x:1280,y:720}),
    {x:640,y:360}
  );
});

test('Camera follows player',()=>{
  assert.deepEqual(
    getHomeCamera({x:500,y:300}),
    {x:196,y:144}
  );
});

test('Spawn is safe',()=>{
  assert.equal(checkHomeCollision(HOME_SPAWN.x,HOME_SPAWN.y),false);
});

test('Exit moved to new entrance',()=>{
  assert.equal(HOME_DOORS[0].destination,'outside');
  assert.equal(HOME_DOORS[0].interactionX,640);
});

test('Old save migrates to safe entrance',()=>{
  assert.deepEqual(
    restoreHomePosition({x:304,y:236},undefined),
    HOME_SPAWN
  );
});

test('New save position preserved',()=>{
  const p={x:640,y:520,direction:'up'};

  assert.deepEqual(
    restoreHomePosition(p,HOME_LAYOUT_VERSION),
    p
  );
});

test('Invalid save position recovered',()=>{
  assert.deepEqual(
    restoreHomePosition({x:9999,y:9999},HOME_LAYOUT_VERSION),
    HOME_SPAWN
  );
});

test('House bounds block movement',()=>{
  for(const [x,y] of [
    [0,100],[32,0],[1250,200],[600,700]
  ]){
    assert.equal(checkHomeCollision(x,y),true);
  }
});

test('Furniture footprints block player',()=>{
  for(const o of HOME_FURNITURE){
    assert.equal(
      checkHomeCollision(
        o.x+o.width/2-16,
        o.y+o.height/2-44
      ),
      true,
      o.id
    );
  }
});

test('Partition walls block player',()=>{
  for(const w of HOME_WALLS){
    assert.equal(
      checkHomeCollision(
        w.x+w.width/2-16,
        w.y+w.height/2-44
      ),true
    );
  }
});

test('Furniture stays within house',()=>{
  for(const o of HOME_FURNITURE){
    assert.ok(o.x>=HOME_ROOM.x);
    assert.ok(o.x+o.width<=HOME_ROOM.x+HOME_ROOM.width);
    assert.ok(o.y+o.height<=HOME_ROOM.y+HOME_ROOM.height);
  }
});

test('Every interactive station reachable',()=>{
  const queue=[[HOME_SPAWN.x,HOME_SPAWN.y]];
  const seen=new Set();
  const stations=new Set();

  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i];
    const key=x+','+y;

    if(seen.has(key)||checkHomeCollision(x,y)) continue;

    seen.add(key);

    if(isNearHomeBed('home',{x,y})) stations.add('bed');

    const station=getLifeStation('home',{x,y});

    if(station) stations.add(station);

    queue.push(
      [x+8,y],[x-8,y],
      [x,y+8],[x,y-8]
    );
  }

  for(const id of [
    'bed','study','wardrobe',
    'fridge','decor','bills'
  ]){
    assert.ok(stations.has(id),'Unreachable station: '+id);
  }
});

test('Fallback renderer remains functional',()=>{
  let actors=0;

  const ctx={
    save(){},
    restore(){},
    fillRect(){},
    fillText(){}
  };

  drawHome(ctx,HOME_SPAWN,()=>actors++);

  assert.equal(actors,1);
});