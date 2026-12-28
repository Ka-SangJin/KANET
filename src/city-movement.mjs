import {
  CITY_JUNCTIONS,
  getJunctionSignal
} from './city-expansion.mjs';

import { drawCharacter } from './character.mjs';

export function getJunctionStops(car,time) {
  const stops=[];

  for(const j of CITY_JUNCTIONS) {
    const signal=getJunctionSignal(j.id,time);

    if(signal.horizontal==='green') continue;

    const stop=car.lane===0
      ? 1980-(j.x+j.width+30)
      : j.x-30+80-car.width;

    stops.push(stop);
  }

  return stops;
}

const WALK_ROUTES=Object.freeze([
  [[48,664],[320,664]],
  [[430,664],[650,664]],
  [[1400,664],[1790,664]],
  [[700,910],[1210,910]],
  [[70,400],[330,400]],
  [[720,405],[1160,405]],
  [[1400,350],[1790,350]],
  [[450,450],[640,450]],
  [[60,754],[340,754]],
  [[1400,754],[1790,754]]
]);

export function createCityPedestrians(blocked) {
  const citizens=[];

  for(let i=0;i<WALK_ROUTES.length;i++) {
    const [a,b]=WALK_ROUTES[i];

    const points=[];

    for(let t=0;t<=1.001;t+=.025) {
      const x=a[0]+(b[0]-a[0])*t;
      const y=a[1]+(b[1]-a[1])*t;

      points.push({x,y});
    }

    let segments=[];
    let current=[];

    for(const p of points) {
      if(blocked(p.x,p.y)) {
        if(current.length>=5) segments.push(current);
        current=[];
      } else {
        current.push(p);
      }
    }

    if(current.length>=5) segments.push(current);

    segments.sort((a,b)=>b.length-a.length);

    if(!segments.length) continue;

    const route=segments[0];
    const start=route[0];
    const end=route[route.length-1];

    // Validate the complete walking corridor.
    let valid=true;

    const length=Math.hypot(
      end.x-start.x,end.y-start.y
    );

    for(let d=0;d<=length;d+=2) {
      const t=d/Math.max(1,length);

      if(blocked(
        start.x+(end.x-start.x)*t,
        start.y+(end.y-start.y)*t
      )) {
        valid=false;
        break;
      }
    }

    if(!valid||length<30) continue;

    citizens.push({
      id:`citizen-${i}`,
      avatar:i%8,
      start,end,length,
      speed:20+(i%4)*4,
      offset:i*41
    });
  }

  function getPositions(time=0) {
    const seconds=Number.isFinite(time)
      ?Math.max(0,time)/1000:0;

    return citizens.map(c=>{
      const phase=(
        seconds*c.speed+c.offset
      )%(c.length*2);

      const forward=phase<c.length;

      const t=(
        forward?phase:c.length*2-phase
      )/c.length;

      return {
        id:c.id,
        avatar:c.avatar,
        x:c.start.x+(c.end.x-c.start.x)*t,
        y:c.start.y+(c.end.y-c.start.y)*t,
        direction:forward?'right':'left',
        walkFrame:Math.floor(seconds*6)%4
      };
    });
  }

  return Object.freeze({getPositions});
}

export function getCitizenLayers(
  ctx,camera,citizens,time
) {
  return citizens.getPositions(time)
    .filter(c=>
      c.x>=camera.x-40 &&
      c.x<=camera.x+680 &&
      c.y>=camera.y-60 &&
      c.y<=camera.y+400
    )
    .map(c=>({
      depth:c.y+48,

      draw(){
        drawCharacter(
          ctx,c.x,c.y,c.avatar,
          2,c.direction,c.walkFrame
        );
      }
    }));
}