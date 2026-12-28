import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OFFICE_WIDTH,OFFICE_HEIGHT,OFFICE_ROOM,
  OFFICE_ENTRY,OFFICE_ZONES,OFFICE_DESKS,
  OFFICE_FIXTURES,getOfficeCamera,
  getOfficeObstacles,isOfficeBlocked
} from '../src/office-expansion.mjs';

const memoryStorage = new Map();

Object.defineProperty(globalThis,'localStorage',{
  configurable:true,
  value:{
    getItem(key){
      return memoryStorage.get(String(key)) ?? null;
    },
    setItem(key,value){
      memoryStorage.set(String(key),String(value));
    },
    removeItem(key){
      memoryStorage.delete(String(key));
    },
    clear(){
      memoryStorage.clear();
    },
    key(index){
      return [...memoryStorage.keys()][index] ?? null;
    },
    get length(){
      return memoryStorage.size;
    }
  }
});

const {npcs}=await import('../src/npc.mjs');
import {getDoors} from '../src/door-system.mjs';

test('Office expanded four times',()=>{
  assert.equal(OFFICE_WIDTH,1280);
  assert.equal(OFFICE_HEIGHT,720);
});

test('Four departments and 24 desks',()=>{
  assert.equal(OFFICE_ZONES.length,4);
  assert.equal(OFFICE_DESKS.length,24);

  for(const zone of OFFICE_ZONES) {
    assert.equal(
      OFFICE_DESKS.filter(d=>d.zone===zone.id).length,6
    );
  }
});

test('Unique desk positions',()=>{
  assert.equal(new Set(
    OFFICE_DESKS.map(d=>`${d.x},${d.y}`)
  ).size,24);
});

test('All furniture inside office',()=>{
  for(const o of getOfficeObstacles()) {
    assert.ok(o.x>=OFFICE_ROOM.x);
    assert.ok(o.y>=OFFICE_ROOM.y);
    assert.ok(o.x+o.width<=1248);
    assert.ok(o.y+o.height<=692);
  }
});

test('Entrance spawn is clear',()=>{
  assert.equal(
    isOfficeBlocked(OFFICE_ENTRY.x,OFFICE_ENTRY.y),
    false
  );
});

test('Entrance accessible from door',()=>{
  const door=getDoors('office')[0];

  for(let y=44;y<=82;y+=2) {
    assert.equal(
      isOfficeBlocked(door.interactionX-16,y),
      false
    );
  }
});

test('Office central aisle accessible',()=>{
  for(let y=100;y<=620;y+=4) {
    assert.equal(isOfficeBlocked(620,y),false);
  }
});

test('Camera clamps upper left',()=>{
  assert.deepEqual(
    getOfficeCamera({x:0,y:0}),
    {x:0,y:0}
  );
});

test('Camera clamps lower right',()=>{
  assert.deepEqual(
    getOfficeCamera({x:1280,y:720}),
    {x:640,y:360}
  );
});

test('Camera follows player',()=>{
  assert.deepEqual(
    getOfficeCamera({x:700,y:400}),
    {x:396,y:244}
  );
});

test('Desk collision',()=>{
  for(const desk of OFFICE_DESKS) {
    assert.equal(
      isOfficeBlocked(desk.x+10,desk.y-15),
      true
    );
  }
});

test('Office boundaries',()=>{
  assert.equal(isOfficeBlocked(-1,100),true);
  assert.equal(isOfficeBlocked(1250,100),true);
  assert.equal(isOfficeBlocked(100,700),true);
});

test('Original mission NPCs preserved',()=>{
  for(const id of ['sales','developer','manager']) {
    assert.ok(npcs.some(n=>n.id===id));
  }
});

test('NPC spawn and patrol routes are clear',()=>{
  for(const npc of npcs) {
    for(let i=0;i<npc.route.length;i++) {
      const a=npc.route[i];
      const b=npc.route[(i+1)%npc.route.length];

      for(let t=0;t<=1;t+=.025) {
        const x=a.x+(b.x-a.x)*t;
        const y=a.y+(b.y-a.y)*t;

        assert.equal(
          isOfficeBlocked(x,y),false,
          `${npc.id}: ${x},${y}`
        );
      }
    }
  }
});

test('Academy interior exists',()=>{
  assert.ok(OFFICE_ZONES.some(z=>z.id==='academy'));
  assert.ok(OFFICE_FIXTURES.some(f=>f.type==='academy'));
});

test('Operations and security monitors',()=>{
  assert.equal(
    OFFICE_FIXTURES.filter(f=>f.type==='monitor').length,2
  );
});