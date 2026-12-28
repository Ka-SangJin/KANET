import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createWarpStore,
  findWarpSpawn
} from '../src/warp-system.mjs';

import {
  createMapManager,
  getAllMaps
} from '../src/map-manager.mjs';

function setup() {
  return {
    store:createWarpStore(),
    manager:createMapManager({
      availableMaps:getAllMaps().map(m=>m.id)
    })
  };
}

test('Office unlocked initially',()=>{
  const {store}=setup();

  assert.equal(store.has('office'),true);
  assert.equal(store.has('cafe'),false);
});

test('Visited destination unlocks',()=>{
  const {store,manager}=setup();

  assert.equal(store.canWarp(manager,'cafe'),false);

  store.visit('cafe');

  assert.equal(store.canWarp(manager,'cafe'),true);
});

test('Invalid map rejected',()=>{
  const {store}=setup();
  assert.equal(store.visit('invalid'),false);
});

test('Current destination rejected',()=>{
  const {store,manager}=setup();
  assert.equal(store.canWarp(manager,'office'),false);
});

test('Normal door restrictions preserved',()=>{
  const {manager}=setup();

  assert.equal(manager.beginTransition('cafe'),false);
  assert.equal(manager.beginTransition('hallway'),true);
});

test('Nonadjacent warp',()=>{
  const {manager}=setup();

  assert.equal(manager.beginWarp('cafe'),true);
  assert.equal(manager.finishTransition(),true);
  assert.equal(manager.getCurrentMapId(),'cafe');
});

test('Unavailable destination rejected',()=>{
  const manager=createMapManager();

  assert.equal(manager.beginWarp('cafe'),false);
});

test('Concurrent transition rejected',()=>{
  const {manager}=setup();

  manager.beginWarp('cafe');

  assert.equal(manager.beginWarp('lobby'),false);
});

test('Warp cancellation',()=>{
  const {manager}=setup();

  manager.beginWarp('cafe');
  manager.cancelTransition();

  assert.equal(manager.getCurrentMapId(),'office');
  assert.equal(manager.isTransitioning(),false);
});

test('Visited destinations persist',()=>{
  const {store}=setup();

  store.visit('cafe');
  store.visit('lobby');

  const restored=createWarpStore();

  assert.equal(restored.restore(store.serialize()),true);
  assert.equal(restored.has('cafe'),true);
  assert.equal(restored.has('lobby'),true);
});

test('New game resets destinations',()=>{
  const {store}=setup();

  store.visit('cafe');
  store.reset();

  assert.equal(store.has('office'),true);
  assert.equal(store.has('cafe'),false);
});

test('Invalid save handled',()=>{
  const {store}=setup();

  assert.equal(store.restore(null),false);
  assert.equal(store.has('office'),true);
});

test('Destination list follows available maps',()=>{
  const {store,manager}=setup();

  assert.equal(
    store.getDestinations(manager).length,
    getAllMaps().length
  );
});

test('Safe spawn retained',()=>{
  const spawn={x:100,y:100,direction:'down'};

  assert.deepEqual(
    findWarpSpawn(spawn,()=>false),
    spawn
  );
});

test('Blocked spawn relocated',()=>{
  const spawn={x:100,y:100,direction:'down'};

  const blocked=(x,y)=>
    Math.hypot(x-100,y-100)<20;

  const result=findWarpSpawn(spawn,blocked);

  assert.ok(result);
  assert.equal(blocked(result.x,result.y),false);
});

test('Completely blocked destination rejected',()=>{
  assert.equal(
    findWarpSpawn(
      {x:100,y:100,direction:'down'},
      ()=>true
    ),
    null
  );
});

test('Warp destination save restores current map',()=>{
  const {manager}=setup();

  manager.beginWarp('cafe');
  manager.finishTransition();

  const saved=manager.serialize();
  const restored=setup().manager;

  assert.equal(restored.restore(saved),true);
  assert.equal(restored.getCurrentMapId(),'cafe');
});