import test from 'node:test';
import assert from 'node:assert/strict';

import {
  avatars,
  getAvatarHairSprite
} from '../src/character.mjs';

const femaleIds=avatars
  .map((a,i)=>a.gender==='female'?i:null)
  .filter(i=>i!==null);

test('Four female avatars preserved',()=>{
  assert.equal(femaleIds.length,4);
});

for(const id of femaleIds){
  const style=avatars[id].hairstyle;

  for(const direction of [
    'down','up','left','right'
  ]){
    test(`${style}: ${direction} sprite dimensions`,()=>{
      const sprite=getAvatarHairSprite(id,direction);

      assert.equal(sprite.length,24);

      assert.ok(
        sprite.every(row=>row.length===16)
      );
    });
  }

  test(`${style}: front eyes preserved`,()=>{
    const sprite=getAvatarHairSprite(id,'down');

    for(const y of [8,9]){
      assert.equal(sprite[y][5],'O');
      assert.equal(sprite[y][10],'O');
    }
  });

  test(`${style}: cheeks remain visible`,()=>{
    const sprite=getAvatarHairSprite(id,'down');

    assert.equal(sprite[10][4],'R');
    assert.equal(sprite[10][11],'R');
  });

  test(`${style}: mouth remains visible`,()=>{
    const sprite=getAvatarHairSprite(id,'down');

    assert.equal(sprite[11][7],'M');
    assert.equal(sprite[11][8],'M');
  });

  test(`${style}: mirrored side hairstyles`,()=>{
    const right=getAvatarHairSprite(id,'right');
    const left=getAvatarHairSprite(id,'left');

    for(let y=0;y<=13;y++){
      assert.equal(
        left[y],
        [...right[y]].reverse().join('')
      );
    }
  });

  test(`${style}: hair never obscures the side eye`,()=>{
    const right=getAvatarHairSprite(id,'right');
    const left=getAvatarHairSprite(id,'left');

    assert.equal(right[8][11],'O');
    assert.equal(left[8][4],'O');
  });
}