import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getExteriorDoorGeometry,
  getExteriorBuildingPlan,
  getActiveExteriorDoorGeometry
} from '../src/city-art.mjs';

import {
  CITY_BUILDINGS,
  CITY_WALKWAYS,
  getCityWalkways
} from '../src/city-world.mjs';

import {
  checkOutsideCollision,
  getOutsideSurface
} from '../src/outside.mjs';

import {
  getDoors,
  findNearestDoor,
  getExteriorReturnSpawn,
  isNearDoor
} from '../src/door-system.mjs';

const buildings=CITY_BUILDINGS.filter(
  b=>b.id!=='restaurant'
);

for(const b of buildings){

  test(b.id+': valid mapped entrance geometry',()=>{
    const g=getExteriorDoorGeometry(b);

    assert.ok(g);
    assert.ok(g.width>0);
    assert.ok(g.height>0);
    assert.ok(g.x>=b.x);
    assert.ok(g.x+g.width<=b.x+b.width+0.01);
    assert.ok(g.y>=b.y);
    assert.ok(g.visualBottom<=b.y+b.height+0.01);

    assert.ok(Number.isFinite(g.interactionX));
    assert.ok(Number.isFinite(g.interactionY));
  });

  test(b.id+': original facade plan remains available',()=>{
    const plan=getExteriorBuildingPlan(b);

    assert.ok(plan.parts.length>0);

    assert.equal(
      plan.entranceX,
      b.x+b.width/2
    );
  });

  test(b.id+': entrance approach is collision free',()=>{
    const g=getExteriorDoorGeometry(b);

    const x=Math.round(g.interactionX-16);
    const y=Math.round(g.interactionY+16-44);

    assert.equal(checkOutsideCollision(x,y),false);
  });
}

test('Asymmetric buildings use actual door coordinates',()=>{
  for(const id of ['finance','plaza','tower','home']){
    const b=CITY_BUILDINGS.find(b=>b.id===id);
    const g=getExteriorDoorGeometry(b);

    assert.ok(
      Math.abs(g.interactionX-(b.x+b.width/2))>20,
      id
    );
  }
});

test('Fallback graphics preserve original entrances',()=>{
  for(const b of buildings){
    assert.equal(
      getActiveExteriorDoorGeometry(b),
      null
    );

    const door=getDoors('outside').find(
      d=>d.id==='outside-'+b.id
    );

    assert.ok(door);

    assert.equal(
      door.interactionX,
      b.x+b.width/2
    );

    assert.equal(
      getExteriorReturnSpawn(
        door.destination,checkOutsideCollision
      ),
      null
    );
  }

  assert.deepEqual(getCityWalkways(),CITY_WALKWAYS);
});

test('Loaded artwork aligns doors, paths, and return spawns',()=>{
  const imageDescriptor=
    Object.getOwnPropertyDescriptor(globalThis,'Image');

  const locationDescriptor=
    Object.getOwnPropertyDescriptor(globalThis,'location');

  try{
    Object.defineProperty(globalThis,'Image',{
      configurable:true,
      value:class{
        complete=true;
        naturalWidth=512;
        naturalHeight=512;
      }
    });

    Object.defineProperty(globalThis,'location',{
      configurable:true,
      value:{hostname:'localhost'}
    });

    for(const building of buildings){
      const geometry=getExteriorDoorGeometry(building);

      const door=getDoors('outside').find(
        d=>d.id==='outside-'+building.id
      );

      assert.equal(
        door.interactionX,
        geometry.interactionX,
        building.id
      );

      const spawn=getExteriorReturnSpawn(
        door.destination,checkOutsideCollision
      );

      assert.ok(spawn,building.id);

      assert.equal(
        checkOutsideCollision(spawn.x,spawn.y),
        false,
        building.id
      );

      assert.equal(isNearDoor(spawn,door),true);

      assert.equal(
        findNearestDoor(spawn,'outside')?.id,
        door.id
      );

      const path=getCityWalkways().find(
        p=>p.id===building.id
      );

      assert.ok(
        geometry.interactionX>=path.x&&
        geometry.interactionX<path.x+path.width,
        building.id
      );

      assert.equal(
        getOutsideSurface(
          geometry.interactionX,path.y+12
        ),
        'sidewalk'
      );
    }

    assert.equal(
      getExteriorReturnSpawn('finance',()=>true),
      null
    );

    const hq=getDoors('outside').find(
      d=>d.destination==='lobby'
    );

    assert.equal(hq.interactionX,960);
    assert.equal(hq.interactionY,640);

  }finally{
    if(imageDescriptor){
      Object.defineProperty(
        globalThis,'Image',imageDescriptor
      );
    }else{
      delete globalThis.Image;
    }

    if(locationDescriptor){
      Object.defineProperty(
        globalThis,'location',locationDescriptor
      );
    }else{
      delete globalThis.location;
    }
  }
});

test('Public hostname does not enable private geometry',()=>{
  const imageDescriptor=
    Object.getOwnPropertyDescriptor(globalThis,'Image');

  const locationDescriptor=
    Object.getOwnPropertyDescriptor(globalThis,'location');

  try{
    Object.defineProperty(globalThis,'Image',{
      configurable:true,
      value:class{
        constructor(){
          throw new Error('Private asset request attempted');
        }
      }
    });

    Object.defineProperty(globalThis,'location',{
      configurable:true,
      value:{hostname:'kanet-pied.vercel.app'}
    });

    for(const b of buildings){
      assert.equal(getActiveExteriorDoorGeometry(b),null);
    }

    assert.deepEqual(getCityWalkways(),CITY_WALKWAYS);

  }finally{
    if(imageDescriptor){
      Object.defineProperty(
        globalThis,'Image',imageDescriptor
      );
    }else{
      delete globalThis.Image;
    }

    if(locationDescriptor){
      Object.defineProperty(
        globalThis,'location',locationDescriptor
      );
    }else{
      delete globalThis.location;
    }
  }
});