import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

import {
  chooseWorldCamera,
  drawOfficeWalls,
  drawOfficeEntrance,
  drawDepthSorted,
  drawOfficeDepthLayer
} from '../src/office-rendering.mjs';

const source=readFileSync(
  new URL('../src/office.mjs',import.meta.url),'utf8'
);

function cameraOptions(overrides={}){
  const player={x:100,y:200};

  return {
    player,
    isHomeMap:()=>false,
    isOutdoorMap:()=>false,
    isOutsideOfficeMap:()=>false,
    getHomeCamera:p=>({x:p.x+1,y:p.y+1}),
    getCityCamera:p=>({x:p.x+2,y:p.y+2}),
    getOfficeCamera:p=>({x:p.x+3,y:p.y+3}),
    ...overrides
  };
}

test('Home camera selection',()=>{
  assert.deepEqual(
    chooseWorldCamera(cameraOptions({isHomeMap:()=>true})),
    {x:101,y:201}
  );
});

test('Outdoor camera selection',()=>{
  assert.deepEqual(
    chooseWorldCamera(cameraOptions({isOutdoorMap:()=>true})),
    {x:102,y:202}
  );
});

test('Office camera selection',()=>{
  assert.deepEqual(
    chooseWorldCamera(cameraOptions()),
    {x:103,y:203}
  );
});

test('Small rooms use origin camera',()=>{
  assert.deepEqual(
    chooseWorldCamera(cameraOptions({
      isOutsideOfficeMap:()=>true
    })),
    {x:0,y:0}
  );
});

test('Camera priority preserved',()=>{
  assert.deepEqual(
    chooseWorldCamera(cameraOptions({
      isHomeMap:()=>true,
      isOutdoorMap:()=>{
        throw Error('Unexpected camera check');
      }
    })),
    {x:101,y:201}
  );
});

test('Depth sorting is stable for equal depth',()=>{
  const calls=[];

  drawDepthSorted([
    {depth:100,draw:()=>calls.push('A')},
    {depth:50,draw:()=>calls.push('B')},
    {depth:100,draw:()=>calls.push('C')},
    {depth:10,draw:()=>calls.push('D')}
  ]);

  assert.deepEqual(calls,['D','B','A','C']);
});

function renderingEnvironment({
  visible=true,
  detailed=true
}={}){
  const calls=[];

  const ctx={
    fillStyle:'',
    font:'',
    fillText(...args){
      calls.push(['text',...args]);
    }
  };

  const fn=name=>(...args)=>{
    calls.push([name,...args.filter(x=>x!==ctx)]);
  };

  const env={
    calls,
    ctx,
    room:{x:32,y:20,width:1216,height:672},
    TILE:32,
    rect:fn('rect'),
    drawCompanyWallDetails:fn('wall-details'),
    OFFICE_FIXTURES:[
      {x:100,y:20,width:30,height:30}
    ],
    desks:[{x:100,y:100},{x:200,y:100}],
    plants:[{x:30,y:10}],
    servers:[{x:40,y:30}],
    npcs:[{x:100,y:100}],
    player:{
      x:120.4,y:130.6,width:32,height:48,
      avatar:0,direction:'down',walkFrame:1
    },
    career:{xp:300},
    avatars:[{id:'avatar'}],
    lifeStore:{serialize:()=>({outfit:'default'})},
    drawOfficeFixture:fn('fixture'),
    drawDetailedWorkstation(context,desk,index){
      calls.push(['workstation',desk,index]);
      return detailed;
    },
    drawWorkspaceUpgrade:fn('upgrade'),
    drawDesk:fn('desk'),
    drawComputer:fn('computer'),
    drawCup:fn('cup'),
    drawPaper:fn('paper'),
    drawChair:fn('chair'),
    drawPlant:fn('plant'),
    drawServer:fn('server'),
    drawNPC:fn('npc'),
    drawCharacter:fn('player'),
    getLifeAvatar:(avatar,life)=>({...avatar,...life}),
    isGameVisible:()=>visible,
    document:{
      getElementById:()=>({hidden:visible})
    }
  };

  return env;
}

test('Wall details remain visible',()=>{
  const env=renderingEnvironment();

  drawOfficeWalls(env);

  assert.ok(env.calls.length>30);

  assert.deepEqual(
    env.calls.at(-1),
    ['wall-details']
  );
});

test('Hallway entrance label preserved',()=>{
  const env=renderingEnvironment();

  drawOfficeEntrance(env);

  assert.ok(env.calls.some(c=>
    c[0]==='text'&&c[1]==='HALLWAY'
  ));
});

test('Detailed workstation artwork preserved',()=>{
  const env=renderingEnvironment();

  drawOfficeDepthLayer(env);

  assert.equal(
    env.calls.filter(c=>c[0]==='workstation').length,2
  );

  assert.equal(
    env.calls.filter(c=>c[0]==='computer').length,0
  );
});

test('Fallback artwork remains available',()=>{
  const env=renderingEnvironment({detailed:false});

  drawOfficeDepthLayer(env);

  assert.equal(
    env.calls.filter(c=>c[0]==='desk').length,2
  );

  assert.equal(
    env.calls.filter(c=>c[0]==='computer').length,2
  );

  assert.equal(env.calls.filter(c=>c[0]==='cup').length,1);
  assert.equal(env.calls.filter(c=>c[0]==='paper').length,1);
});

test('Career upgrades remain attached to desks',()=>{
  const env=renderingEnvironment();

  drawOfficeDepthLayer(env);

  const upgrades=env.calls.filter(c=>c[0]==='upgrade');

  assert.equal(upgrades.length,2);
  assert.ok(upgrades.every(c=>c.at(-1)===300));
});

test('NPC and player rendered once',()=>{
  const env=renderingEnvironment();

  drawOfficeDepthLayer(env);

  assert.equal(env.calls.filter(c=>c[0]==='npc').length,1);
  assert.equal(env.calls.filter(c=>c[0]==='player').length,1);
});

test('Title screen hides characters',()=>{
  const env=renderingEnvironment({visible:false});

  drawOfficeDepthLayer(env);

  assert.equal(env.calls.filter(c=>c[0]==='npc').length,0);
  assert.equal(env.calls.filter(c=>c[0]==='player').length,0);
});

test('Player position rounded and outfit preserved',()=>{
  const env=renderingEnvironment();

  drawOfficeDepthLayer(env);

  const p=env.calls.find(c=>c[0]==='player');

  assert.equal(p[1],120);
  assert.equal(p[2],131);
  assert.equal(p[3].outfit,'default');
  assert.equal(p[3].id,'avatar');
});

test('Player and NPC depth order',()=>{
  const env=renderingEnvironment();

  drawOfficeDepthLayer(env);

  const order=env.calls.map(c=>c[0]);

  assert.ok(order.indexOf('npc')<order.indexOf('player'));
});

test('Rendering does not mutate furniture geometry',()=>{
  const env=renderingEnvironment();

  const before=JSON.stringify([
    env.desks,env.plants,env.servers,
    env.OFFICE_FIXTURES,env.player
  ]);

  drawOfficeDepthLayer(env);

  assert.equal(JSON.stringify([
    env.desks,env.plants,env.servers,
    env.OFFICE_FIXTURES,env.player
  ]),before);
});

test('Existing office rendering interfaces preserved',()=>{
  for(const name of [
    'getWorldCamera','drawFloor','drawWalls',
    'drawDoor','drawFurniture','drawRoomCharacters','render'
  ]){
    assert.match(source,new RegExp('function '+name+'\\('));
  }

  assert.match(source, /from '\.\/office-rendering\.mjs'/);
});

test('Extracted functions remain equivalent to original source',()=>{
  const originalPath=process.env.KANET_301_ORIGINAL;

  // The comparison is enabled by the migration verification command.
  if(!originalPath)return;

  const original=readFileSync(originalPath,'utf8')
    .replace(/\r\n/g,'\n');

  function oldFunction(name){
    const regex=new RegExp(
      '^function '+name+'\\(\\) \\{[\\s\\S]*?^\\}',
      'm'
    );

    const match=original.match(regex);

    assert.ok(match,'Original function: '+name);

    return match[0];
  }

  for(const [name,modern] of [
    ['drawWalls',drawOfficeWalls],
    ['drawDoor',drawOfficeEntrance],
    ['drawFurniture',drawOfficeDepthLayer]
  ]){
    for(const options of [
      {visible:true,detailed:true},
      {visible:true,detailed:false},
      {visible:false,detailed:false}
    ]){
      const before=renderingEnvironment(options);
      const after=renderingEnvironment(options);

      vm.runInNewContext(
        oldFunction(name)+'\n'+name+'();',
        before
      );

      modern(after);

      assert.equal(
        JSON.stringify(after.calls),
        JSON.stringify(before.calls),
        name+' must preserve render order'
      );

      assert.equal(after.ctx.fillStyle,before.ctx.fillStyle);
      assert.equal(after.ctx.font,before.ctx.font);
    }
  }
});
