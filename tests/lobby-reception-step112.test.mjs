import {HQ_ELEVATOR_ID as elevatorMapId} from '../src/hq-campus.mjs';
import {findNearbyHQWork as findLobbyHQWork} from '../src/hq-work-system.mjs';
import {getNPCDisplayName} from '../src/office-npc-interaction.mjs';
import * as towerRegression302 from '../src/tower.mjs';
import * as communityRegression302 from '../src/community.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  LOBBY_FURNITURE, LOBBY_RECEPTION_POSITION,
  checkLobbyCollision, getLobbyReceptionInteractionDistance
} from '../src/lobby.mjs';
import { createRoomNPCStore } from '../src/room-npcs.mjs';

const counter = LOBBY_FURNITURE.find(item => item.id === 'RECEPTION-01');
const station = LOBBY_RECEPTION_POSITION;
const visitor = { x: station.x, y: counter.y + counter.height - 40 + 6 };
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

test('Receptionist stands safely immediately behind reception', () => {
  const npc = createRoomNPCStore().getNPC('receptionist');
  assert.equal(npc.x, station.x);
  assert.equal(npc.y, station.y);
  assert.equal(npc.direction, 'down');
  assert.equal(checkLobbyCollision(npc.x, npc.y), false);
  assert.ok(counter.y - (npc.y + 48) >= 0);
  assert.ok(counter.y - (npc.y + 48) <= 4);
});

test('Front counter conversation does not require crossing furniture', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('receptionist');
  assert.ok(distance(npc,visitor)>48);
  assert.equal(checkLobbyCollision(visitor.x,visitor.y),false);
  assert.equal(store.getNearbyNPC('lobby',visitor)?.id,'receptionist');
  assert.equal(store.getNearbyNPC('lobby',{...visitor,x:visitor.x+28})?.id,'receptionist');
  assert.equal(store.getNearbyNPC('lobby',visitor,5),null);
});

test('Counter collision remains unchanged', () => {
  assert.equal(checkLobbyCollision(station.x,counter.y-20),true);
  assert.equal(checkLobbyCollision(visitor.x,visitor.y),false);
});

test('Extended conversation stays local and rejects distant or invalid positions', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('receptionist');
  const far = { ...visitor, y: visitor.y+60 };
  assert.equal(store.getNearbyNPC('lobby',far),null);
  assert.equal(store.getNearbyNPC('lobby',{x:NaN,y:visitor.y}),null);
  assert.equal(getLobbyReceptionInteractionDistance(npc,{x:330,y:visitor.y}),Infinity);
  assert.equal(getLobbyReceptionInteractionDistance({...npc,id:'security'},visitor),Infinity);
  assert.equal(getLobbyReceptionInteractionDistance({...npc,activity:'travel'},visitor),Infinity);
  assert.notEqual(store.getNearbyNPC('cafeteria',visitor)?.id,'receptionist');
});

test('No counter conversation when receptionist is away', () => {
  const store = createRoomNPCStore();
  const npc = store.getNPC('receptionist');
  Object.assign(npc,{x:320,y:200});
  assert.equal(getLobbyReceptionInteractionDistance(npc,visitor),Infinity);
  assert.equal(store.getNearbyNPC('lobby',visitor),null);
  store.reset();
  assert.equal(store.getNearbyNPC('lobby',visitor)?.id,'receptionist');
});

test('Reception schedule leaves for lunch and returns to safe desk', () => {
  const store = createRoomNPCStore();
  assert.equal(store.syncSchedule(9),true);
  assert.equal(store.getNPC('receptionist').mapId,'lobby');
  assert.equal(store.getNPC('receptionist').activity,'reception');
  assert.equal(store.syncSchedule(12),true);
  assert.equal(store.getNPC('receptionist').mapId,'cafeteria');
  assert.notEqual(store.getNearbyNPC('lobby',visitor)?.id,'receptionist');
  assert.equal(store.syncSchedule(13),true);
  const npc = store.getNPC('receptionist');
  assert.equal(npc.mapId,'lobby');
  assert.equal(npc.x,station.x);
  assert.equal(npc.y,station.y);
  assert.equal(store.getNearbyNPC('lobby',visitor)?.id,'receptionist');
});

test('Receptionist walks from lobby arrival to assigned desk using pathfinding', () => {
  const store = createRoomNPCStore();
  assert.equal(store.syncSchedule(13),true);
  const npc = store.getNPC('receptionist');
  Object.assign(npc,{x:260,y:112});
  assert.equal(checkLobbyCollision(npc.x,npc.y),false);
  for(let i=0;i<1200 && distance(npc,station)>0.1;i++){
    store.updateMovement(0.1,'lobby',null,()=>0.5);
    assert.equal(checkLobbyCollision(npc.x,npc.y),false);
  }
  assert.ok(distance(npc,station)<=0.1, 'Receptionist must walk back to counter');
  store.updateMovement(0.1,'lobby',null,()=>0.5);
  assert.equal(npc.moving,false);
  assert.equal(npc.direction,'down');
});

const source=fs.readFileSync(new URL('../src/office.mjs',import.meta.url),'utf8');
function extract(name) {
  const match=source.match(new RegExp(`^function ${name}\\(.*?^}`,'ms'));
  assert.ok(match,`Missing ${name}`);
  return match[0];
}
function interactionFixture() {
  const store=createRoomNPCStore();
  const called=[];
  const interactionUI={hidden:true,style:{}};
  const context=vm.createContext({
    roomNPCStore:store,
    HQ_ELEVATOR_ID:elevatorMapId,
    hqLiftUI:{isOpen:()=>false,open:()=>assert.fail("Unexpected elevator UI")},
    hqWorkUI:{isOpen:()=>false,open:()=>assert.fail("Unexpected work UI")},
    getNearbyHQWorkStation:()=>findLobbyHQWork("lobby",visitor),
    officeMapManager:{getCurrentMapId:()=> 'lobby'},
    player:{...visitor},
    nearbyNPC:null, nearbyComputer:null, interactionUI,
    npcNameUI:{textContent:''},
    getNPCDisplayName,
    getWorldCamera:()=>({x:0,y:0}),
    WORLD_WIDTH:640,WORLD_HEIGHT:360,
    canvas:{getBoundingClientRect:()=>({left:0,top:0,width:640,height:360})},
    updateDoorInteraction:()=>false,
    serverDevicePanel:{isOpen:()=>false},
    officeTransition:{isActive:()=>false},
    canInteractWithDoor:()=>true,
    getDoorInteractionState:()=>({}),
    isTalking:false,
    getNearbyOfficeDoor:()=>null,
    lifeUI:{open:()=>false},
    homeSleepUI:{open:()=>false},
    isOutsideOfficeMap:()=>true,
    isServerRoomMap:()=>false,
    openNearbyActivity:()=>false,
    startDialogue:npc=>called.push(npc.id),
    event:{code:'KeyE',key:'e',repeat:false,preventDefault(){},stopImmediatePropagation(){}}
  });
  Object.assign(context, {
    isTowerMap: towerRegression302.isTowerMap,
    isCommunityMap: communityRegression302.isCommunityMap
  });

vm.runInContext(extract('updateRoomNPCInteraction')+'\n'+extract('handleDoorInteraction'),context);
  return {context,called,interactionUI};
}

test('Actual office interaction prompt appears across reception counter', () => {
  const {context,interactionUI}=interactionFixture();
  vm.runInContext('updateRoomNPCInteraction()',context);
  assert.equal(interactionUI.hidden,false);
  assert.equal(context.nearbyNPC?.id,'receptionist');
});

test('Actual E-key handler opens receptionist conversation from visitor side', () => {
  const {context,called}=interactionFixture();
  vm.runInContext('handleDoorInteraction(event)',context);
  assert.deepEqual(called,['receptionist']);
});

test('Open elevator UI blocks receptionist interaction',()=>{
  const {context,called}=interactionFixture();

  context.hqLiftUI={isOpen:()=>true};

  vm.runInContext('handleDoorInteraction(event)',context);

  assert.deepEqual(called,[]);
});
