import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  avatars,
  getAvatarGender,
  getAvatarIds,
  cycleAvatar,
  drawCharacter,
  NPC_APPEARANCES
} from '../src/character.mjs';

function capture(
  id,
  direction='down',
  frame=0,
  scale=2,
  npcId=null
) {
  const calls=[];

  const ctx={
    fillStyle:'',
    fillRect(x,y,w,h) {
      calls.push({
        x,y,w,h,
        color:this.fillStyle
      });
    }
  };

  drawCharacter(
    ctx,0,0,id,scale,
    direction,frame,npcId
  );

  return calls;
}

function silhouette(calls) {
  const pixels=new Set();

  for(const p of calls.slice(1)) {
    for(let y=p.y;y<p.y+p.h;y++) {
      for(let x=p.x;x<p.x+p.w;x++) {
        pixels.add(`${x},${y}`);
      }
    }
  }

  return [...pixels].sort().join(';');
}

test('Eight selectable avatars',()=>{
  assert.equal(avatars.length,8);
});

test('Legacy avatar IDs preserved',()=>{
  assert.deepEqual(
    avatars.slice(0,4).map(a=>a.name),
    ['블루','그린','퍼플','오렌지']
  );
});

test('Male avatar IDs',()=>{
  assert.deepEqual(
    getAvatarIds('male'),
    [0,1,2,3]
  );
});

test('Female avatar IDs',()=>{
  assert.deepEqual(
    getAvatarIds('female'),
    [4,5,6,7]
  );
});

test('Invalid gender returns no avatars',()=>{
  assert.deepEqual(getAvatarIds('invalid'),[]);
});

test('Legacy profile gender defaults to male',()=>{
  assert.equal(getAvatarGender(undefined),'male');
  assert.equal(getAvatarGender(0),'male');
});

test('Female gender inferred from avatar ID',()=>{
  for(let id=4;id<8;id++) {
    assert.equal(getAvatarGender(id),'female');
  }
});

test('Male selection wraps independently',()=>{
  assert.equal(cycleAvatar(3,'male',1),0);
  assert.equal(cycleAvatar(0,'male',-1),3);
});

test('Female selection wraps independently',()=>{
  assert.equal(cycleAvatar(7,'female',1),4);
  assert.equal(cycleAvatar(4,'female',-1),7);
});

test('Cross-group selection recovers safely',()=>{
  assert.equal(cycleAvatar(0,'female',1),4);
  assert.equal(cycleAvatar(7,'male',1),0);
});

test('Four unique female hairstyles',()=>{
  assert.equal(
    new Set(
      avatars.slice(4).map(a=>a.hairstyle)
    ).size,
    4
  );
});

for(let id=4;id<8;id++) {
  for(const direction of [
    'down','up','left','right'
  ]) {
    for(let frame=0;frame<4;frame++) {
      test(`Female ${id} ${direction} ${frame}`,()=>{
        const calls=capture(id,direction,frame);

        assert.ok(calls.length>40);

        for(const p of calls.slice(1)) {
          assert.ok(p.x>=0);
          assert.ok(p.y>=-1);
          assert.ok(p.x+p.w<=32);
          assert.ok(p.y+p.h<=48);
          assert.ok(p.w>0);
          assert.equal(p.h,1);
          assert.ok(/^#[0-9a-f]{6}$/i.test(p.color));
        }
      });
    }
  }

  test(`Female ${id}: distinct silhouette`,()=>{
    assert.notEqual(
      silhouette(capture(id)),
      silhouette(capture(0))
    );
  });

  test(`Female ${id}: preview scaling`,()=>{
    for(const p of capture(id,'down',0,4).slice(1)) {
      assert.ok(p.x+p.w<=64);
      assert.ok(p.y+p.h<=96);
      assert.equal(p.h,2);
    }
  });

  test(`Female ${id}: walking animation`,()=>{
    assert.notDeepEqual(
      capture(id,'down',0),
      capture(id,'down',1)
    );

    assert.notDeepEqual(
      capture(id,'down',1),
      capture(id,'down',3)
    );
  });
}

test('Female silhouettes are distinct',()=>{
  const shapes=[4,5,6,7].map(id=>
    silhouette(capture(id))
  );

  assert.equal(new Set(shapes).size,4);
});

for(const npcId of Object.keys(NPC_APPEARANCES)) {
  test(`NPC ${npcId} unaffected by player gender`,()=>{
    assert.deepEqual(
      capture(0,'down',0,2,npcId),
      capture(4,'down',0,2,npcId)
    );
  });
}

const html=readOfficeHTMLForTest();

const office=readFileSync(
  new URL('../src/office.mjs',import.meta.url),
  'utf8'
);

test('Gender selection buttons exist',()=>{
  assert.ok(html.includes('id="avatar-male"'));
  assert.ok(html.includes('id="avatar-female"'));
});

test('Profile saves selected avatar and gender',()=>{
  assert.ok(
    office.includes('avatar: selectedAvatar')
  );

  assert.ok(
    office.includes(
      'gender: getAvatarGender(selectedAvatar)'
    )
  );
});

test('Avatar selection stays within gender group',()=>{
  assert.ok(
    office.includes(
      'cycleAvatar(selectedAvatar, selectedGender, -1)'
    )
  );

  assert.ok(
    office.includes(
      'cycleAvatar(selectedAvatar, selectedGender, 1)'
    )
  );
});

test('Legacy profile key preserved',()=>{
  assert.ok(
    office.includes(
      "const PROFILE_KEY = 'router-academy-profile'"
    )
  );
});