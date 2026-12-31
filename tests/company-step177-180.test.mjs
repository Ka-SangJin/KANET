import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

import {
  OFFICE_WIDTH,
  OFFICE_HEIGHT,
  OFFICE_DESKS,
  OFFICE_ZONES,
  OFFICE_ENTRY,
  OFFICE_SERVERS,
  getOfficeObstacles,
  isOfficeBlocked,
  drawExpandedOfficeFloor,
  drawCompanyFurniture,
  drawCompanyWallDetails
} from '../src/office-expansion.mjs';

import {
  LOBBY_SPAWN,
  LOBBY_FURNITURE,
  checkLobbyCollision,
  drawLobby
} from '../src/lobby.mjs';

test('Original office size preserved',()=>{
  assert.equal(OFFICE_WIDTH,1280);
  assert.equal(OFFICE_HEIGHT,720);
});

test('Four departments and twenty-four desks',()=>{
  assert.equal(OFFICE_ZONES.length,4);
  assert.equal(OFFICE_DESKS.length,24);

  for(const zone of OFFICE_ZONES){
    assert.equal(
      OFFICE_DESKS.filter(d=>d.zone===zone.id).length,
      6
    );
  }
});

test('Four network server racks maintained',()=>{
  assert.equal(OFFICE_SERVERS.length,4);
});

test('Desk collision geometry preserved',()=>{
  const obstacles=getOfficeObstacles();

  for(const desk of OFFICE_DESKS){
    assert.ok(obstacles.some(o=>
      o.x===desk.x&&
      o.y===desk.y+12&&
      o.width===96&&
      o.height===36
    ));
  }
});

test('Office entrance clear',()=>{
  assert.equal(
    isOfficeBlocked(OFFICE_ENTRY.x,OFFICE_ENTRY.y),
    false
  );
});

test('Central office aisle remains accessible',()=>{
  for(let y=128;y<=600;y+=8){
    assert.equal(isOfficeBlocked(624,y),false);
  }
});

test('Lobby furniture preserved',()=>{
  assert.equal(LOBBY_FURNITURE.length,9);

  assert.ok(
    LOBBY_FURNITURE.some(o=>o.id==='RECEPTION-01')
  );
});

test('Lobby spawn and entrance clear',()=>{
  assert.equal(
    checkLobbyCollision(
      LOBBY_SPAWN.x,LOBBY_SPAWN.y
    ),
    false
  );

  assert.equal(checkLobbyCollision(304,282),false);
});

test('Original rendering available without private art',()=>{
  const ctx=new Proxy({},{
    get(target,key){
      return target[key]??(()=>{});
    }
  });

  assert.doesNotThrow(()=>{
    drawExpandedOfficeFloor(ctx);
    drawCompanyWallDetails(ctx);
  });

  assert.equal(
    drawCompanyFurniture(ctx,'desk',80,150,96,48),
    false
  );

  let draws=0;

  drawLobby(
    ctx,
    {...LOBBY_SPAWN,height:48},
    ()=>draws++
  );

  assert.equal(draws,1);
});

test('Company private artwork installation and public exclusion policy',()=>{
  const privateRoot=new URL('../private-art/',import.meta.url);

  // Purchased artwork is intentionally excluded from public builds.
  assert.equal(
    existsSync(new URL('../dist/private-art/',import.meta.url)),
    false,
    'Private artwork must not be included in dist'
  );

  const publicCheckout=
    process.env.CI==='true'||!existsSync(privateRoot);

  if(publicCheckout){
    assert.equal(
      existsSync(privateRoot),
      false,
      'Public checkout must not contain private artwork'
    );
    return;
  }

  // Local development: verify every required purchased asset.
  for(const key of [
    'company-desk-left',
    'company-desk-middle',
    'company-desk-right',
    'company-chair',
    'company-locker',
    'company-printer',
    'company-server'
  ]){
    assert.ok(
      existsSync(new URL('limezu/shops/'+key+'.png',privateRoot)),
      key
    );
  }
});