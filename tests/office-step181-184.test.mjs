import test from 'node:test';
import assert from 'node:assert/strict';

import {
  OFFICE_DESKS,
  OFFICE_ZONES,
  OFFICE_ENTRY,
  OFFICE_FIXTURES,
  WORKSTATION_STYLES,
  isOfficeBlocked,
  getOfficeObstacles,
  findAcademyDesk,
  drawDetailedWorkstation,
  drawDetailedControlPanel,
  drawOfficeWallAccessories
} from '../src/office-expansion.mjs';

function mockContext(){
  const rectangles=[];

  return {
    rectangles,
    fillStyle:'',
    fillRect(...a){
      rectangles.push(a);
    },
    fillText(){},
    save(){},
    restore(){}
  };
}

test('All original 24 desks preserved',()=>{
  assert.equal(OFFICE_DESKS.length,24);

  for(const zone of OFFICE_ZONES){
    const desks=OFFICE_DESKS.filter(
      d=>d.zone===zone.id
    );

    assert.equal(desks.length,6);
  }
});

test('Four department-specific workstation styles',()=>{
  assert.equal(Object.keys(WORKSTATION_STYLES).length,4);

  assert.equal(WORKSTATION_STYLES.operations.screens,2);
  assert.equal(WORKSTATION_STYLES.infrastructure.screens,2);
  assert.equal(WORKSTATION_STYLES.security.screens,2);
  assert.equal(WORKSTATION_STYLES.academy.screens,1);
});

test('Original desk furniture geometry maintained',()=>{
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

for(const desk of OFFICE_DESKS){
  test(`${desk.zone} ${desk.x},${desk.y}: detailed rendering`,()=>{
    const ctx=mockContext();
    let baseDraws=0;

    assert.equal(
      drawDetailedWorkstation(
        ctx,desk,1,()=>baseDraws++
      ),
      true
    );

    assert.equal(baseDraws,1);
    assert.ok(ctx.rectangles.length>60);
  });
}

test('Unknown workstation type uses the fallback',()=>{
  assert.equal(
    drawDetailedWorkstation(
      mockContext(),
      {zone:'unknown',x:0,y:0}
    ),
    false
  );
});

test('Entrance remains clear',()=>{
  assert.equal(
    isOfficeBlocked(OFFICE_ENTRY.x,OFFICE_ENTRY.y),
    false
  );
});

test('Central aisle remains clear',()=>{
  for(let y=128;y<=600;y+=8){
    assert.equal(isOfficeBlocked(624,y),false);
  }
});

test('Academy desk interaction preserved',()=>{
  for(const desk of OFFICE_DESKS.filter(
    d=>d.zone==='academy'
  )){
    const player={
      x:desk.x+48,
      y:desk.y+16
    };

    assert.equal(
      isOfficeBlocked(player.x,player.y),
      false
    );

    assert.equal(
      findAcademyDesk('office',player),
      desk
    );
  }
});

test('NOC and SOC display rendering',()=>{
  const panels=OFFICE_FIXTURES.filter(
    o=>o.type==='monitor'
  );

  assert.equal(panels.length,2);

  for(const panel of panels){
    const ctx=mockContext();

    drawDetailedControlPanel(ctx,panel);

    assert.ok(ctx.rectangles.length>30);
  }
});

test('Wall accessories render safely',()=>{
  const ctx=mockContext();

  assert.doesNotThrow(()=>{
    drawOfficeWallAccessories(ctx);
  });

  assert.ok(ctx.rectangles.length>30);
});