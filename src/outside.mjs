import {drawResearchGateway} from './research-district.mjs';
import {
  getSceneLighting,drawPixelGlow
} from './scene-polish.mjs';
import {getExteriorCollisionRects} from './city-art.mjs';
import {
  HQ_BUILDING,
  HQ_BOTTOM,
  HQ_ENTRANCE,
  HQ_LANDSCAPE_POSITIONS,
  isHQForecourt,
  drawHQForecourt,
  drawHQBuilding
} from './hq-world.mjs';
import {
    fillExteriorSurface,
    drawExteriorBuilding,
    drawExteriorProp
  } from './city-art.mjs';
import {
  getJunctionStops,
  createCityPedestrians,
  getCitizenLayers
} from './city-movement.mjs';

let cityPedestrians=null;
let citizenClock=0;

import {
  CITY_DECORATIONS,
  getExtendedSurface,
  drawCityRoadNetwork,
  getJunctionSignalLayers,
  getDecorationLayers,
  drawCityNight
} from './city-expansion.mjs';

let cityHour=12;

export function setCityHour(hour) {
  if(Number.isFinite(hour)) cityHour=hour;
}

import {
  CITY_WIDTH,CITY_HEIGHT,CITY_OBSTACLES,
  getCityCamera,drawCityGround,getCityLayers,getCityWalkways
} from './city-world.mjs';

export const HQ_OFFSET_X = 640;
export const HQ_OFFSET_Y = 477;

function shiftHQ(obj) {
  return Object.freeze({
    ...obj,
    x:obj.x+HQ_OFFSET_X,
    y:obj.y+HQ_OFFSET_Y
  });
}

export const OUTSIDE_SPAWN = Object.freeze({
  x: 304 + HQ_OFFSET_X,
  y: HQ_BOTTOM + 4,
  direction: 'down'
});

export const OUTSIDE_DOORS = Object.freeze([
  Object.freeze({
    id: 'outside-lobby',
    mapId: 'outside',
    destination: 'lobby',
    ...HQ_ENTRANCE,
    range: 42
  })
]);

export const OUTSIDE_OBSTACLES = Object.freeze([HQ_BUILDING]);

export const OUTSIDE_LANDSCAPE = Object.freeze([
  { id:'TREE-01', type:'tree', x:44, y:136, width:24, height:24 },
  { id:'TREE-02', type:'tree', x:44, y:196, width:24, height:24 },
  { id:'TREE-03', type:'tree', x:572, y:136, width:24, height:24 },
  { id:'TREE-04', type:'tree', x:572, y:196, width:24, height:24 },

  { id:'PLANTER-01', type:'planter', x:116, y:126, width:104, height:24 },
  { id:'PLANTER-02', type:'planter', x:420, y:126, width:104, height:24 },

  { id:'BENCH-01', type:'bench', x:116, y:174, width:72, height:18 },
  { id:'BENCH-02', type:'bench', x:452, y:174, width:72, height:18 },

  { id:'LIGHT-01', type:'light', x:244, y:216, width:10, height:10 },
  { id:'LIGHT-02', type:'light', x:386, y:216, width:10, height:10 },
  { id:'LIGHT-03', type:'light', x:104, y:326, width:10, height:10 },
  { id:'LIGHT-04', type:'light', x:526, y:326, width:10, height:10 },

  { id:'SIGN-01', type:'sign', x:206, y:174, width:52, height:18 },

  { id:'BIN-01', type:'bin', x:90, y:174, width:16, height:16 },
  { id:'BIN-02', type:'bin', x:534, y:174, width:16, height:16 }
].map(obj=>{
      const p=HQ_LANDSCAPE_POSITIONS[obj.id];

      if(!p)
        throw Error('Unknown HQ landscape object: '+obj.id);

      return Object.freeze({
        ...obj,x:p[0],y:p[1]
      });
    }));

export function drawOutsideLandscape(ctx, player, drawPlayer) {
  ctx.save();

  try {
    function rect(x,y,w,h,color) {
      ctx.fillStyle = color;
      ctx.fillRect(x,y,w,h);
    }

    function text(value,x,y,size,color) {
      ctx.font = `bold ${size}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(value,x,y);
    }

    function oval(cx,cy,rx,ry,color) {
      for (let dy = -ry; dy < ry; dy += 0.5) {
        const dx = rx * Math.sqrt(
          Math.max(0,1 - (dy / ry) ** 2)
        );

        rect(cx-dx,cy+dy,dx*2,0.5,color);
      }
    }

    function stone(x,y,w,h) {
      rect(x,y,w,h,'#59666d');
      rect(x+1,y+1,w-2,h-2,'#a4adb0');
      rect(x+2,y+2,w-4,1,'#e1e5e5');
      rect(x+2,y+h-4,w-4,3,'#79868c');

      for (let i=0;i<Math.floor(w/8);i++) {
        rect(
          x+3+i*8,
          y+4+(i*7)%Math.max(1,h-8),
          4,0.5,'#d1d7d780'
        );
      }
    }

    function shrub(cx,cy,size) {
      oval(cx,cy,size,size*0.65,'#315c42');
      oval(cx-2,cy-3,size-2,size*0.58,'#467a50');
      oval(cx-3,cy-5,size*0.65,size*0.4,'#67935d');

      for (let i=0;i<8;i++) {
        const dx = (i*7)%Math.floor(size*1.4)-size*0.7;
        const dy = (i*3)%5-4;

        rect(cx+dx,cy+dy,2,1,'#87ac72');
      }
    }

    // HQ pavement is drawn by drawHQForecourt.

    const layers = OUTSIDE_LANDSCAPE.map(obj => ({
      depth:obj.y+obj.height,

      draw() {
        const {x,y,width:w,height:h} = obj;
        if(drawExteriorProp(ctx,obj,obj.type))return;

        oval(x+w/2,y+h,w/2+5,5,'#00000020');

        switch(obj.type) {
          case 'tree': {
            // Granite tree pit
            stone(x,y,w,h);
            rect(x+3,y+3,w-6,h-6,'#655e4d');

            for(let i=0;i<5;i++) {
              rect(x+4+i*3,y+5+i%3*4,2,2,'#8c8065');
            }

            // Trunk
            rect(x+9,y-34,7,48,'#655343');
            rect(x+10,y-32,2,44,'#a28a6d');
            rect(x+14,y-30,2,43,'#493e34');

            // Layered foliage
            const cx=x+12;
            const cy=y-34;

            oval(cx,cy+5,23,18,'#31533d');
            oval(cx-12,cy,16,17,'#3e704a');
            oval(cx+12,cy-3,17,18,'#477d50');
            oval(cx,cy-14,19,18,'#548959');
            oval(cx-8,cy-17,12,12,'#73a269');
            oval(cx+8,cy-12,12,12,'#65985f');
            oval(cx-15,cy-5,9,10,'#62945b');

            for(let i=0;i<28;i++) {
              const dx=(i*17)%34-17;
              const dy=(i*11)%26-25;

              rect(cx+dx,cy+dy,2.5,1,
                i%2?'#91b77b80':'#315f4380');
            }

            break;
          }

          case 'planter':
            stone(x,y,w,h);
            rect(x+4,y+4,w-8,h-10,'#514f40');

            for(let i=0;i<6;i++) {
              shrub(x+12+i*16,y+8,10);
            }

            // Small decorative flowers
            for(let i=0;i<8;i++) {
              const px=x+8+i*12;
              const py=y+5+(i*3)%8;

              rect(px,py,2,2,'#e5d7b0');
              rect(px+1,py-1,1,4,'#f0e5cd');
            }

            break;

          case 'bench':
            // Metal legs
            for(const px of [x+7,x+w-12]) {
              rect(px,y+9,5,13,'#34434c');
              rect(px+1,y+10,1,10,'#899aa3');
            }

            // Wooden backrest
            rect(x,y-9,w,10,'#49565d');
            rect(x+2,y-8,w-4,8,'#987b5b');
            rect(x+3,y-7,w-6,1,'#cbb090');
            rect(x+3,y-3,w-6,1,'#705a45');

            // Wooden seat
            rect(x,y+1,w,h-2,'#584d41');

            for(let i=0;i<3;i++) {
              rect(x+2,y+2+i*5,w-4,4,'#ad8b65');
              rect(x+3,y+2+i*5,w-6,0.7,'#dfc3a1');
            }

            rect(x,y,4,h,'#42535d');
            rect(x+w-4,y,4,h,'#42535d');

            break;

          case 'light':
            // Brushed steel base
            stone(x,y,w,h);
            rect(x+3,y-49,4,52,'#344955');
            rect(x+3,y-48,1,50,'#b6c5ce');

            // Modern LED lamp
            rect(x+3,y-51,18,4,'#405664');
            rect(x+16,y-50,5,6,'#536a78');
            rect(x+8,y-47,12,2,'#e5edf0');
            rect(x+10,y-46,8,1,'#ffffff');

            break;

          case 'sign':
            // Polished granite monument
            stone(x,y,w,h);
            rect(x,y-17,w,20,'#263743');
            rect(x+2,y-15,w-4,16,'#3e505c');
            rect(x+3,y-14,w-6,1,'#899ca8');

            text('KANET',x+w/2,y-8,9,'#edf4f8');
            text('HQ',x+w/2,y-1,5,'#a9c6d5');

            break;

          case 'bin':
            rect(x,y-8,w,h+8,'#3d505b');
            rect(x+2,y-6,w-4,h+4,'#83939d');
            rect(x+3,y-5,2,h+2,'#c0ccd2');
            rect(x-1,y-10,w+2,5,'#344752');
            rect(x+3,y-9,w-6,2,'#182a34');
            rect(x+5,y+3,6,5,'#4d7568');

            break;
        }
      }
    }));

    layers.push(...getCityLayers(ctx,getCityCamera(player),cityHour));

    if(!cityPedestrians) {
      cityPedestrians=createCityPedestrians(
        checkOutsideCollision
      );
    }

    layers.push(
      ...getCitizenLayers(
        ctx,
        getCityCamera(player),
        cityPedestrians,
        citizenClock
      )
    );
    layers.push(
      ...getDecorationLayers(ctx,getCityCamera(player),cityHour)
    );

    if(player && typeof drawPlayer==='function') {
      layers.push({
        depth:player.y+(player.height??48),
        draw:drawPlayer
      });
    }

    layers.push(
      ...getTrafficSignalLayers(ctx,citizenClock),
      ...getJunctionSignalLayers(ctx,citizenClock)
    );

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers) {
      layer.draw();
    }

  } finally {
    ctx.restore();
  }
}

export function checkOutsideCollision(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    x + 32 > CITY_WIDTH ||
    y < 0 ||
    y + 48 > CITY_HEIGHT
  ) return true;

  const feet = {
    x: x + 8,
    y: y + 40,
    width: 16,
    height: 8
  };

  return [...OUTSIDE_OBSTACLES, ...OUTSIDE_LANDSCAPE, ...TRAFFIC_SIGNAL_OBSTACLES, ...CITY_OBSTACLES.flatMap(getExteriorCollisionRects), ...CITY_DECORATIONS].some(obj =>
    feet.x < obj.x + obj.width &&
    feet.x + feet.width > obj.x &&
    feet.y < obj.y + obj.height &&
    feet.y + feet.height > obj.y
  );
}

export const OUTSIDE_ROAD = Object.freeze({
  x: 0,
  y: 238 + HQ_OFFSET_Y,
  width: CITY_WIDTH,
  height: 76
});

export const OUTSIDE_CROSSWALK = Object.freeze({
  x: 288 + HQ_OFFSET_X,
  y: 238 + HQ_OFFSET_Y,
  width: 64,
  height: 76
});

export function getOutsideSurface(x, y) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 || x >= CITY_WIDTH ||
    y < 0 || y >= CITY_HEIGHT
  ) return null;

  const extended=getExtendedSurface(x,y);

  if(extended) return extended;

  if(getCityWalkways().some(p=>
    x>=p.x&&x<p.x+p.width&&
    y>=p.y&&y<p.y+p.height
  )) return 'sidewalk';

  if(isHQForecourt(x,y))return 'sidewalk';

  y -= HQ_OFFSET_Y;
  if (y >= 238 && y < 314) {
    return x >= 288+HQ_OFFSET_X && x < 352+HQ_OFFSET_X
      ? 'crosswalk'
      : 'road';
  }

  if (
    (y >= 206 && y < 238) ||
    (y >= 314 && y < 346)
  ) return 'sidewalk';

  return 'ground';
}

export function drawOutsideStreet(ctx,camera) {
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y+HQ_OFFSET_Y, w, h);
  }

  ctx.save();

  try {
    // Upper and lower sidewalks
    for (const y of [206, 314]) {
      rect(0, y, CITY_WIDTH, 32, '#aeb7bb');

      for (let x = 0; x < CITY_WIDTH; x += 16) {
        for (let row = 0; row < 2; row++) {
          rect(
            x + 0.5,
            y + row * 16 + 0.5,
            15,
            15,
            (x / 16 + row) % 2
              ? '#c5ccce'
              : '#bac3c6'
          );

          rect(
            x + 1,
            y + row * 16 + 1,
            14,
            0.5,
            '#e0e4e5'
          );
        }
      }
    }

    for(const y of [206,314]){
      fillExteriorSurface(
        ctx,'pavement',0,y+HQ_OFFSET_Y,CITY_WIDTH,32,camera
      );
    }

    // Asphalt road
    rect(0, 238, CITY_WIDTH, 76, '#454c52');
    fillExteriorSurface(
      ctx,'road',0,238+HQ_OFFSET_Y,CITY_WIDTH,76,camera
    );

    // Asphalt texture
    for (let i = 0; i < 540; i++) {
      const x = (i * 137 + 17) % CITY_WIDTH;
      const y = 240 + (i * 31) % 72;

      rect(x, y, 1.5, 0.7,
        i % 2 ? '#535b61' : '#3e454b'
      );
    }

    // Curbs
    for (const y of [234, 314]) {
      rect(0, y, CITY_WIDTH, 4, '#858e94');
      rect(0, y, CITY_WIDTH, 1, '#e2e6e7');

      for (let x = 0; x < CITY_WIDTH; x += 20) {
        rect(x, y, 1, 4, '#737d83');
      }
    }

    // Road edge markings
    rect(0, 242, CITY_WIDTH, 1.5, '#cbd0d2');
    rect(0, 308, CITY_WIDTH, 1.5, '#cbd0d2');

    // Yellow center lines
    for (let x = 0; x < CITY_WIDTH; x += 32) {
      if (x + 20 > 282+HQ_OFFSET_X && x < 358+HQ_OFFSET_X) continue;

      rect(x, 273, 20, 2, '#d9bd66');
      rect(x, 277, 20, 2, '#d9bd66');
    }

    // Crosswalk
    rect(286+HQ_OFFSET_X, 238, 68, 76, '#454c52');
    fillExteriorSurface(
      ctx,'road',286+HQ_OFFSET_X,238+HQ_OFFSET_Y,68,76,camera
    );

    for (let y = 243; y < 306; y += 9) {
      rect(290+HQ_OFFSET_X, y, 60, 5, '#e0e3df');
      rect(290+HQ_OFFSET_X, y, 60, 0.7, '#f1f3ef');
    }

    // Vehicle stop lines
    rect(359+HQ_OFFSET_X, 242, 3, 32, '#d9dfdf');
    rect(278+HQ_OFFSET_X, 279, 3, 29, '#d9dfdf');

    // Tactile paving
    for (const y of [226, 318]) {
      rect(288+HQ_OFFSET_X, y, 64, 12, '#bfa14d');

      for (let x = 290+HQ_OFFSET_X; x < 352+HQ_OFFSET_X; x += 4) {
        for (let dy = 2; dy < 11; dy += 4) {
          rect(x, y + dy, 2, 2, '#e9cd76');
          rect(x, y + dy + 2, 2, 0.5, '#917a3b');
        }
      }
    }

    // Drainage grates
    for (const x of [72, 184, 440, 552]) {
      rect(x, 239, 20, 5, '#293238');

      for (let i = 2; i < 19; i += 3) {
        rect(x + i, 240, 1, 3, '#768187');
      }
    }

    // Manhole covers
    for (const [x,y] of [[156,257],[478,290]]) {
      rect(x, y, 14, 10, '#343d43');
      rect(x + 2, y + 1, 10, 8, '#687177');

      for (let i = 3; i < 12; i += 3) {
        rect(x + i, y + 2, 1, 6, '#444e54');
      }
    }

  } finally {
    ctx.restore();
  }
}

export const OUTSIDE_VEHICLES = Object.freeze([
  { id:'CAR-01', type:'sedan', color:'#d5dce1', lane:0, speed:42, offset:1280 },
  { id:'CAR-02', type:'suv', color:'#344c65', lane:0, speed:42, offset:1550 },
  { id:'CAR-03', type:'sedan', color:'#202b35', lane:0, speed:42, offset:1820 },

  { id:'CAR-04', type:'taxi', color:'#e5b34e', lane:1, speed:36, offset:80 },
  { id:'CAR-05', type:'sedan', color:'#9daab4', lane:1, speed:36, offset:350 },
  { id:'CAR-06', type:'suv', color:'#e1e4e3', lane:1, speed:36, offset:620 },
  { id:'CAR-07', type:'suv', color:'#a2a9b1', lane:0, speed:42, offset:0 },
  { id:'CAR-08', type:'sedan', color:'#38414c', lane:0, speed:42, offset:410 },
  { id:'CAR-09', type:'taxi', color:'#e3ae51', lane:0, speed:42, offset:820 },
  { id:'CAR-10', type:'sedan', color:'#e8e9e4', lane:1, speed:36, offset:970 },
  { id:'CAR-11', type:'suv', color:'#364956', lane:1, speed:36, offset:1340 },
  { id:'CAR-12', type:'sedan', color:'#697984', lane:1, speed:36, offset:1710 }
].map(Object.freeze));

export function getOutsideVehicles(time=0) {
  const seconds=Number.isFinite(time)
    ? Math.max(0,time)/1000
    : 0;

  const routeLength=CITY_WIDTH+170;

  return OUTSIDE_VEHICLES.map(vehicle=>{
    const distance=(
      vehicle.offset+
      seconds*vehicle.speed
    )%routeLength;

    const width=vehicle.type==='suv'?58:52;
    const height=vehicle.type==='suv'?23:20;

    return {
      ...vehicle,
      x:vehicle.lane===0
        ? CITY_WIDTH+60-distance
        : distance-80,
      y:vehicle.lane===0
        ? 257+HQ_OFFSET_Y-height/2
        : 293+HQ_OFFSET_Y-height/2,
      width,
      height,
      direction:vehicle.lane===0?-1:1
    };
  });
}

export function drawOutsideVehicle(ctx,vehicle) {
  ctx.save();

  try {
    const {x,y,width:w,height:h,color,direction,type}=vehicle;

    function rect(dx,dy,rw,rh,fill) {
      ctx.fillStyle=fill;

      ctx.fillRect(
        direction===1?x+dx:x+w-dx-rw,
        y+dy,rw,rh
      );
    }

    // Road shadow
    rect(-2,3,w+4,h,'#10182035');
    rect(0,5,w,h,'#10182035');

    // Tires
    for(const wx of [9,w-17]) {
      rect(wx,-1,8,4,'#20262c');
      rect(wx,h-3,8,4,'#20262c');

      rect(wx+2,-0.5,4,1,'#606a72');
      rect(wx+2,h-0.5,4,1,'#606a72');
    }

    // Vehicle body
    rect(2,0,w-4,h,'#26343d');
    rect(0,3,w,h-6,'#26343d');

    rect(3,1,w-6,h-2,color);
    rect(1,4,w-2,h-8,color);

    rect(5,1,w-10,1,'#ffffff65');
    rect(4,h-2,w-8,1,'#00000045');

    // Hood and trunk seams
    rect(w-12,3,1,h-6,'#00000035');
    rect(8,3,1,h-6,'#00000035');

    // Cabin
    const cabinX=type==='suv'?9:12;
    const cabinW=w-cabinX-13;

    rect(cabinX,2,cabinW,h-4,'#263b49');

    // Rear window
    rect(cabinX+1,4,6,h-8,'#638397');
    rect(cabinX+2,4,1,h-8,'#b0c9d6');

    // Front windshield
    rect(
      cabinX+cabinW-8,3,
      7,h-6,'#52788e'
    );

    rect(
      cabinX+cabinW-7,4,
      5,1,'#b9d3df'
    );

    // Roof
    rect(cabinX+8,3,cabinW-16,h-6,color);
    rect(cabinX+9,4,cabinW-18,1,'#ffffff55');

    // Panoramic sunroof
    if(type!=='taxi') {
      rect(cabinX+10,6,cabinW-20,h-12,'#344f61');
      rect(cabinX+11,7,cabinW-22,1,'#8aaaba');
    }

    // Side windows
    rect(cabinX+8,2,cabinW-16,2,'#38566a');
    rect(cabinX+8,h-4,cabinW-16,2,'#38566a');

    // Side mirrors
    rect(w-19,-2,5,3,color);
    rect(w-19,h-1,5,3,color);

    // Front grille
    rect(w-2,6,2,h-12,'#283640');

    for(let dy=7;dy<h-6;dy+=2) {
      rect(w-2,dy,1,0.7,'#899aa5');
    }

    // LED headlights
    rect(w-4,2,3,4,'#dcecf3');
    rect(w-4,h-6,3,4,'#dcecf3');
    rect(w-2,3,1,2,'#ffffff');
    rect(w-2,h-5,1,2,'#ffffff');

    // Rear lights
    rect(1,2,3,4,'#b53d42');
    rect(1,h-6,3,4,'#b53d42');
    rect(1,3,2,1,'#f18b84');
    rect(1,h-5,2,1,'#f18b84');

    // License plate
    rect(0,h/2-2,2,4,'#dce1df');

    if(type==='taxi') {
      rect(w/2-5,h/2-4,10,8,'#786b4b');
      rect(w/2-4,h/2-3,8,6,'#f2ead4');
      rect(w/2-3,h/2-2,6,1,'#ffffff');
      rect(w/2-2,h/2,4,2,'#53534c');
    }

    if(type==='suv') {
      rect(10,2,w-24,1,'#b5c0c8');
      rect(10,h-3,w-24,1,'#b5c0c8');
    }

  } finally {
    ctx.restore();
  }
}

export const TRAFFIC_CYCLE = 29000;

export function getTrafficSignal(time=0) {
  const safeTime=Number.isFinite(time)
    ? Math.max(0,time)
    : 0;

  const phase=safeTime%TRAFFIC_CYCLE;

  let vehicle='red';
  let pedestrian='red';
  let end=TRAFFIC_CYCLE;

  if(phase<12000) {
    vehicle='green';
    end=12000;
  } else if(phase<15000) {
    vehicle='yellow';
    end=15000;
  } else if(phase<17000) {
    end=17000;
  } else if(phase<27000) {
    pedestrian='green';
    end=27000;
  }

  return {
    vehicle,
    pedestrian,
    remaining:Math.ceil((end-phase)/1000)
  };
}

export function getTrafficMovementTime(time=0) {
  const safeTime=Number.isFinite(time)
    ? Math.max(0,time)
    : 0;

  const cycles=Math.floor(safeTime/TRAFFIC_CYCLE);
  const phase=safeTime%TRAFFIC_CYCLE;

  // Gradual braking during yellow
  const yellow=Math.max(
    0,Math.min(3000,phase-12000)
  );

  return cycles*13500+
    Math.min(phase,12000)+
    yellow-yellow*yellow/6000;
}

const TRAFFIC_STEP = 50;
const TRAFFIC_ROUTE = CITY_WIDTH+170;
const TRAFFIC_GAP = 14;

export const TRAFFIC_SIGNAL_OBSTACLES = Object.freeze([
  {x:362,y:226,width:12,height:6},
  {x:260,y:328,width:12,height:6},
  {x:273,y:226,width:10,height:5},
  {x:361,y:332,width:10,height:5}
].map(shiftHQ));

function normalizeTrafficPosition(value) {
  return ((value%TRAFFIC_ROUTE)+TRAFFIC_ROUTE)%TRAFFIC_ROUTE;
}

export function createOutsideTraffic() {
  let clock=0;

  let cars=OUTSIDE_VEHICLES.map(v=>({
    ...v,
    progress:v.offset,
    width:v.type==='suv'?58:52,
    height:v.type==='suv'?23:20,
    velocity:v.speed
  }));

  function step(dt) {
    const signal=getTrafficSignal(clock);
    const seconds=dt/1000;

    const next=cars.map(car=>{
      const p=car.progress;

      const left=OUTSIDE_CROSSWALK.x-2;
      const right=OUTSIDE_CROSSWALK.x+
        OUTSIDE_CROSSWALK.width+2;

      const stop=car.lane===0
        ? CITY_WIDTH+60-right
        : left+80-car.width;

      const exit=car.lane===0
        ? CITY_WIDTH+60+car.width-left
        : right+80;

      const stops=getJunctionStops(car,clock);

      if(signal.vehicle!=='green') {
        stops.push(stop);
      }

      let distance=stops
        .filter(value=>value>=p)
        .reduce(
          (nearest,value)=>Math.min(nearest,value-p),
          Infinity
        );

      let target=car.speed;

      if(Number.isFinite(distance)) {
        target=Math.min(
          target,
          Math.sqrt(2*90*distance)
        );
      }

      let clearance=Infinity;

      for(const other of cars) {
        if(other.id===car.id || other.lane!==car.lane) {
          continue;
        }

        const gap=normalizeTrafficPosition(
          other.progress-p
        )-(car.lane===0?other.width:car.width)-TRAFFIC_GAP;

        clearance=Math.min(clearance,Math.max(0,gap));
      }

      // Do not enter a crossing without exit clearance.
      if(p<=stop && clearance<exit-p){
        distance=Math.min(distance,stop-p);
      }

      target=Math.min(
        target,
        Math.sqrt(2*90*clearance),
        Math.sqrt(2*90*distance)
      );

      const velocity=target>car.velocity
        ? Math.min(target,car.velocity+65*seconds)
        : Math.max(target,car.velocity-90*seconds);

      let movement=Math.min(
        velocity*seconds,
        clearance
      );

      if(Number.isFinite(distance)) {
        movement=Math.min(movement,distance);
      }

      return {
        ...car,
        progress:normalizeTrafficPosition(p+movement),
        velocity:movement===0?0:velocity
      };
    });

    cars=next;
    clock+=dt;
  }

  function reset() {
    clock=0;

    cars=OUTSIDE_VEHICLES.map(v=>({
      ...v,
      progress:v.offset,
      width:v.type==='suv'?58:52,
      height:v.type==='suv'?23:20,
      velocity:v.speed
    }));
  }

  function advance(time) {
    const target=Number.isFinite(time)
      ? Math.max(0,time)
      : 0;

    if(target<clock) reset();

    while(clock+TRAFFIC_STEP<=target) {
      step(TRAFFIC_STEP);
    }

    return cars.map(car=>({
      ...car,
      x:car.lane===0
        ? CITY_WIDTH+60-car.progress
        : car.progress-80,
      y:car.lane===0
        ? 257+HQ_OFFSET_Y-car.height/2
        : 293+HQ_OFFSET_Y-car.height/2,
      direction:car.lane===0?-1:1
    }));
  }

  return Object.freeze({advance,reset});
}

let trafficOrigin=null;
const liveTraffic=createOutsideTraffic();

export function getLiveTrafficTime(time=performance.now()) {
  if(!Number.isFinite(time)) time=0;

  if(trafficOrigin===null || time<trafficOrigin) {
    trafficOrigin=time;
    liveTraffic.reset();
  }

  return time-trafficOrigin;
}

export function getSignalControlledVehicles(time=0) {
  return liveTraffic.advance(time);
}

export function checkOutsideVehicleCollision(x,y,vehicles) {
  if(!Number.isFinite(x) || !Number.isFinite(y)) {
    return true;
  }

  if(!Array.isArray(vehicles)) return false;

  const feet={
    x:x+8,
    y:y+40,
    width:16,
    height:8
  };

  return vehicles.some(v=>
    feet.x<v.x+v.width &&
    feet.x+feet.width>v.x &&
    feet.y<v.y+v.height &&
    feet.y+feet.height>v.y
  );
}

export function canOutsidePedestrianMove(
  fromX,fromY,toX,toY,time
) {
  return !checkOutsideCollision(toX,toY);
}

const outsideImpacts = new WeakMap();

export function resetOutsideVehicleImpact(player) {
  outsideImpacts.delete(player);
}

function findImpactTarget(player, hit, vehicles, blocked) {
  const forward = hit.direction < 0 ? -1 : 1;

  const away = hit.y + hit.height / 2 <
    OUTSIDE_ROAD.y + OUTSIDE_ROAD.height / 2
    ? -1
    : 1;

  const directions = [
    [forward, away],
    [0, away],
    [forward, 0],
    [forward, -away],
    [0, -away],
    [-forward, away],
    [-forward, 0],
    [-forward, -away]
  ];

  let fallback = null;

  for (const [dx,dy] of directions) {
    const length = Math.hypot(dx,dy);

    for (
      let distance = 2;
      distance <= 84;
      distance += 2
    ) {
      const x = player.x + dx / length * distance;
      const y = player.y + dy / length * distance;

      if (blocked(x,y)) break;

      if (
        checkOutsideVehicleCollision(x,y,vehicles)
      ) continue;

      const point = {x,y};

      if (distance >= 36) return point;

      if (
        !fallback ||
        distance > fallback.distance
      ) {
        fallback = {...point,distance};
      }
    }
  }

  return fallback;
}

export function updateOutsideVehicleImpact(
  player,
  dt,
  vehicles,
  blocked = checkOutsideCollision
) {
  if (
    !player ||
    !Number.isFinite(player.x) ||
    !Number.isFinite(player.y) ||
    !Number.isFinite(dt) ||
    dt <= 0 ||
    !Array.isArray(vehicles)
  ) return false;

  let impact = outsideImpacts.get(player);

  // 저장 데이터 복원 및 순간이동 대응
  if (
    impact &&
    (
      impact.lastX !== player.x ||
      impact.lastY !== player.y
    )
  ) {
    outsideImpacts.delete(player);
    impact = null;
  }

  if (!impact) {
    const hit = vehicles.find(v =>
      checkOutsideVehicleCollision(
        player.x,
        player.y,
        [v]
      )
    );

    if (!hit) return false;

    const target = findImpactTarget(
      player,
      hit,
      vehicles,
      blocked
    );

    if (!target) return false;

    impact = {
      target,
      speed: 230,
      lastX: player.x,
      lastY: player.y
    };

    outsideImpacts.set(player,impact);
  }

  const dx = impact.target.x - player.x;
  const dy = impact.target.y - player.y;

  const distance = Math.hypot(dx,dy);

  let remaining = Math.min(
    distance,
    impact.speed * Math.min(dt,0.1)
  );

  // 장애물을 통과하지 않는 연속 밀림
  while (remaining > 0.00001) {
    const step = Math.min(2,remaining);

    const x =
      player.x + dx / distance * step;

    const y =
      player.y + dy / distance * step;

    if (blocked(x,y)) {
      outsideImpacts.delete(player);
      return true;
    }

    player.x = x;
    player.y = y;

    remaining -= step;
  }

  impact.lastX = player.x;
  impact.lastY = player.y;

  if (
    Math.hypot(
      impact.target.x-player.x,
      impact.target.y-player.y
    ) < 0.001
  ) {
    outsideImpacts.delete(player);
  }

  return true;
}


export function drawTrafficSignals(ctx,time=0,only=null) {
  const signal=getTrafficSignal(time);

  ctx.save();

  try {
    function rect(x,y,w,h,color) {
      ctx.fillStyle=color;
      ctx.fillRect(x+HQ_OFFSET_X,y+HQ_OFFSET_Y,w,h);
    }

    function text(value,x,y,size,color) {
      ctx.font=`bold ${size}px monospace`;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle=color;
      ctx.fillText(value,x+HQ_OFFSET_X,y+HQ_OFFSET_Y);
    }

    function lamp(x,y,color,active) {
      rect(x-1,y-1,8,8,'#101c23');
      rect(x,y,6,6,active?color:'#344048');

      if(active) {
        rect(x+1,y+1,4,4,'#ffffff30');
        rect(x+1,y+1,2,1,'#ffffff90');
      }
    }

    // Vehicle traffic lights
    for(const [x,y] of [[366,228],[264,330]]) {
      if(only&&(only.x!==x||only.y!==y))continue;
      rect(x-4,y-2,12,6,'#687983');
      rect(x-2,y-36,4,38,'#435660');
      rect(x-2,y-35,1,35,'#a5b5bf');

      rect(x-7,y-58,14,30,'#1b2933');
      rect(x-6,y-57,12,28,'#344650');

      lamp(x-3,y-55,'#ef5454',signal.vehicle==='red');
      lamp(x-3,y-46,'#f1c64f',signal.vehicle==='yellow');
      lamp(x-3,y-37,'#58df8b',signal.vehicle==='green');
    }

    // Pedestrian signals
    for(const [x,y] of [[276,228],[364,334]]) {
      if(only&&(only.x!==x||only.y!==y))continue;
      rect(x-3,y-2,10,5,'#788991');
      rect(x,y-28,3,30,'#526771');
      rect(x,y-27,1,27,'#a9bac3');

      rect(x-6,y-45,16,22,'#1b2933');
      rect(x-5,y-44,14,20,'#30424e');

      const green=signal.pedestrian==='green';
      const color=green?'#6ee8a0':'#f06b6b';

      // Pedestrian symbol
      rect(x,y-42,4,4,color);
      rect(x+1,y-37,2,5,color);
      rect(x-2,y-36,8,2,color);

      if(green) {
        rect(x-1,y-32,2,4,color);
        rect(x+3,y-32,2,4,color);
      } else {
        rect(x,y-32,2,4,color);
        rect(x+3,y-32,2,4,color);
      }

      // Countdown display
      rect(x-6,y-24,16,10,'#16252e');

      text(
        String(signal.remaining).padStart(2,'0'),
        x+2,y-19,7,color
      );
    }

  } finally {
    ctx.restore();
  }
}

export function drawOutsideTraffic(ctx,time=0) {
  for(const vehicle of getSignalControlledVehicles(time)) {
    if(vehicle.x+vehicle.width<0 || vehicle.x>CITY_WIDTH) {
      continue;
    }

    drawOutsideVehicle(ctx,vehicle);
  }
}

export function drawOutside(ctx, player, drawPlayer, time=performance.now()) {
  time=getLiveTrafficTime(time);
  citizenClock=time;
  ctx.save();

  try {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x+HQ_OFFSET_X,y+HQ_OFFSET_Y,w,h);
    }

    function text(value, x, y, size, color) {
      ctx.font = `bold ${size}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(value,x+HQ_OFFSET_X,y+HQ_OFFSET_Y);
    }

    // Outdoor ground
    drawCityGround(ctx,getCityCamera(player));
    rect(0, 0, 640, 360, '#77936a');
    fillExteriorSurface(
      ctx,'grass',HQ_OFFSET_X,HQ_OFFSET_Y,640,360,getCityCamera(player)
    );

    drawHQForecourt(ctx);

    // Grass details
    for (let y = 8; y < 360; y += 16) {
      for (const x of [12, 36, 60, 570, 594, 618]) {
        rect(x, y, 3, 2, '#638458');
        rect(x + 3, y + 2, 2, 3, '#8ba47a');
      }
    }

    drawOutsideStreet(ctx,getCityCamera(player));
    drawCityRoadNetwork(ctx,getCityCamera(player));
    drawOutsideTraffic(ctx,time);


    drawHQBuilding(ctx,cityHour);



    drawResearchGateway(ctx,'outside');
    drawOutsideLandscape(ctx, player, drawPlayer);

  } finally {
    ctx.restore();
  }
}

export function drawCityNightOverlay(ctx,player) {
  drawCityNight(ctx,getCityCamera(player),cityHour);

  const camera=getCityCamera(player);
  const light=getSceneLighting(cityHour);

  if(light.lamp>0){
    ctx.save();

    try{
      for(const object of OUTSIDE_LANDSCAPE){
        if(object.type!=='light')continue;

        const x=object.x+13;
        const y=object.y-46;

        if(x<camera.x-40||x>camera.x+680||
          y<camera.y-40||y>camera.y+400)continue;

        if(object.type==='light'){
          const overlapsSign=OUTSIDE_LANDSCAPE.some(s=>
            s.type==='sign'&&
            x>=s.x-19&&x<=s.x+s.width+19&&
            y>=s.y-36&&y<=s.y+s.height+19
          );

          if(!overlapsSign){
            drawPixelGlow(ctx,x,y,light.lamp);
          }
        }
      }
    }finally{
      ctx.restore();
    }
  }
}

export function getTrafficSignalLayers(ctx,time=0){
  return [
    [366,228],[264,330],
    [276,228],[364,334]
  ].map(([x,y])=>({
    depth:y+HQ_OFFSET_Y+6,
    draw:()=>drawTrafficSignals(ctx,time,{x,y})
  }));
}
