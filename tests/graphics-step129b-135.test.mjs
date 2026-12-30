import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {validateTilemap} from '../src/tilemap-schema.mjs';

import {
  renderHomeTiles,drawHomeTiles
} from '../src/home-tiles.mjs';

import {
  drawCachedCharacterRuns,drawCharacter,avatars
} from '../src/character.mjs';

import {
  HOME_SPAWN,HOME_DOORS,HOME_FURNITURE,
  checkHomeCollision,drawHome
} from '../src/home.mjs';

const map=JSON.parse(fs.readFileSync(
  new URL('../maps/houses/home-v1.json',import.meta.url),
  'utf8'
));

test('Home map and original PNG dimensions',()=>{
  assert.ok(validateTilemap(map));

  assert.deepEqual(
    [map.width,map.height,map.tileSize],
    [20,12,32]
  );

  const b=fs.readFileSync(new URL(
    '../assets/tilesets/home-v1.png',import.meta.url
  ));

  assert.equal(
    b.subarray(0,8).toString('hex'),
    '89504e470d0a1a0a'
  );

  assert.deepEqual(
    [b.readUInt32BE(16),b.readUInt32BE(20)],
    [160,32]
  );
});

test('Room clipping and tile culling',()=>{
  const clips=[];
  const calls=[];
  let depth=0;

  const ctx={
    save(){depth++;},
    restore(){depth--;},
    beginPath(){},
    rect(...a){clips.push(a);},
    clip(){},
    translate(){},
    drawImage(...a){calls.push(a);}
  };

  renderHomeTiles(ctx,map,{
    width:160,height:32
  });

  assert.deepEqual(clips,[
    [32,44,576,296],
    [32,182,242,158],
    [454,182,154,158],
    [32,20,576,24]
  ]);

  assert.equal(depth,0);
  assert.ok(calls.length>0&&calls.length<350);
});

test('Legacy home geometry and fallback',()=>{
  assert.equal(HOME_FURNITURE.length,18);

  assert.deepEqual(HOME_SPAWN,{
    x:624,y:612,direction:'up'
  });

  assert.equal(
    HOME_DOORS[0].destination,'outside'
  );

  assert.equal(
    checkHomeCollision(HOME_SPAWN.x,HOME_SPAWN.y),
    false
  );

  assert.equal(checkHomeCollision(120,140),true);

  let drawn=0;
  let actor=0;

  const ctx={
    save(){},
    restore(){},
    fillText(){},
    fillRect(){drawn++;}
  };

  assert.equal(drawHomeTiles(ctx),false);

  drawHome(
    ctx,
    {...HOME_SPAWN,height:48},
    ()=>actor++,
    {bed:'#826ca4'}
  );

  assert.ok(drawn>0);
  assert.equal(actor,1);
});

test('Bitmap reuse and four-direction animation',()=>{
  let created=0;
  let drawn=0;

  const doc={
    createElement(){
      created++;

      return {
        getContext(){
          return {fillRect(){}};
        }
      };
    }
  };

  const ctx={
    canvas:{ownerDocument:doc},
    globalAlpha:1,
    globalCompositeOperation:'source-over',
    save(){},
    restore(){},
    drawImage(){drawn++;},
    fillRect(){}
  };

  const runs=[
    {x:1,y:2,width:3,color:'#fff'}
  ];

  assert.ok(drawCachedCharacterRuns(
    ctx,runs,0,0,2,0
  ));

  assert.ok(drawCachedCharacterRuns(
    ctx,runs,1,1,2,-1
  ));

  assert.equal(created,1);

  assert.equal(drawCachedCharacterRuns(
    ctx,runs,0,0,3,0
  ),false);

  const directions=['up','down','left','right'];

  for(const d of directions){
    for(const frame of [0,1,2,3]){
      drawCharacter(ctx,0,0,avatars[0],2,d,frame);
    }
  }

  const count=created;

  for(const d of directions){
    for(const frame of [0,1,2,3]){
      drawCharacter(ctx,0,0,avatars[0],2,d,frame);
    }
  }

  assert.equal(created,count);
  assert.ok(count>1 && drawn===34);

  drawCharacter(
    ctx,0,0,
    {...avatars[0],shirt:'#abcdef'},
    2,'down',0
  );

  assert.equal(created,count+1);
});