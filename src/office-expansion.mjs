export const OFFICE_WIDTH=1280;
export const OFFICE_HEIGHT=720;

export const OFFICE_ROOM=Object.freeze({
  x:32,y:20,width:1216,height:672
});

export const OFFICE_ENTRY=Object.freeze({
  x:304,y:82,direction:'down'
});

export const OFFICE_ZONES=Object.freeze([
  {id:'operations',name:'NETWORK OPERATIONS',
   label:'네트워크 운영팀',x:64,y:112,width:496,height:254,color:'#477e9b'},

  {id:'infrastructure',name:'INFRASTRUCTURE',
   label:'인프라 관리팀',x:704,y:112,width:496,height:254,color:'#548f80'},

  {id:'security',name:'SECURITY OPERATIONS',
   label:'보안 관제팀',x:64,y:416,width:496,height:250,color:'#776c9d'},

  {id:'academy',name:'NETWORK ACADEMY',
   label:'사내 교육센터',x:704,y:416,width:496,height:250,color:'#aa8852'}
]);

export const OFFICE_DESKS=Object.freeze(
  OFFICE_ZONES.flatMap(zone=>
    [zone.y+38,zone.y+148].flatMap(y=>
      [zone.x+16,zone.x+184,zone.x+352]
        .map(x=>Object.freeze({x,y,zone:zone.id}))
    )
  )
);

export const OFFICE_PLANTS=Object.freeze([
  {x:44,y:90},{x:1200,y:90},
  {x:44,y:370},{x:1200,y:370},
  {x:44,y:650},{x:1200,y:650},
  {x:582,y:110},{x:658,y:650}
]);

export const OFFICE_SERVERS=Object.freeze([
  {x:810,y:86},{x:850,y:86},
  {x:890,y:86},{x:930,y:86}
]);

export const OFFICE_FIXTURES=Object.freeze([
  {id:'noc',x:80,y:86,width:168,height:32,type:'monitor'},
  {id:'soc',x:80,y:382,width:168,height:32,type:'monitor'},
  {id:'academy-board',x:750,y:382,width:210,height:32,type:'academy'},
  {id:'printer',x:580,y:260,width:36,height:28,type:'printer'},
  {id:'locker',x:660,y:490,width:28,height:70,type:'locker'}
]);

export function getOfficeCamera(player) {
  return {
    x:Math.round(Math.max(0,Math.min(
      OFFICE_WIDTH-640,(player?.x??304)+16-320
    ))),
    y:Math.round(Math.max(0,Math.min(
      OFFICE_HEIGHT-360,(player?.y??82)+24-180
    )))
  };
}

export function getOfficeObstacles() {
  return [
    ...OFFICE_DESKS.map(d=>({
      x:d.x,y:d.y+12,width:96,height:36
    })),
    ...OFFICE_DESKS.map(d=>({
      x:d.x+14,y:d.y+55,width:28,height:19
    })),
    ...OFFICE_PLANTS.map(p=>({
      x:p.x,y:p.y+13,width:22,height:16
    })),
    ...OFFICE_SERVERS.map(s=>({
      x:s.x,y:s.y+20,width:32,height:24
    })),
    ...OFFICE_FIXTURES
  ];
}

export function isOfficeBlocked(x,y) {
  if(!Number.isFinite(x)||!Number.isFinite(y)||
     x<32||x+32>1248||y<44||y+48>692) {
    return true;
  }

  return getOfficeObstacles().some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

export function drawExpandedOfficeFloor(ctx) {
  function rect(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }

  rect(0,0,1280,720,'#172332');

  for(let y=84;y<692;y+=32) {
    for(let x=32;x<1248;x+=32) {
      const alternate=((x-32)/32+(y-84)/32)%2;
      rect(x,y,32,32,alternate?'#a8bec7':'#b5c9d1');
      rect(x,y,32,1,'#c9d9df');
      rect(x,y,1,32,'#c9d9df');
      rect(x+31,y,1,32,'#91aab6');
      rect(x,y+31,32,1,'#91aab6');
    }
  }

  for(const zone of OFFICE_ZONES) {
    ctx.globalAlpha=.15;
    rect(zone.x,zone.y,zone.width,zone.height,zone.color);
    ctx.globalAlpha=1;

    rect(zone.x,zone.y,zone.width,3,zone.color);
    rect(zone.x,zone.y+zone.height-3,
      zone.width,3,zone.color);

    const positions={
      operations:{x:384,y:119,w:166},
      infrastructure:{x:980,y:119,w:210},
      security:{x:280,y:423,w:270},
      academy:{x:980,y:423,w:210}
    };

    const p=positions[zone.id];

    rect(p.x,p.y,p.w,28,'#263e50');

    ctx.fillStyle='#e3edf5';
    ctx.textAlign='center';

    ctx.font='bold 10px sans-serif';
    ctx.fillText(zone.name,p.x+p.w/2,p.y+11,p.w-12);

    ctx.font='bold 10px sans-serif';
    ctx.fillText(zone.label,p.x+p.w/2,p.y+23,p.w-12);
  }

  rect(620,84,36,608,'#91a9b7');
  rect(32,368,1216,12,'#91a9b7');

  for(let y=96;y<680;y+=28) {
    rect(636,y,4,12,'#d6e3e9');
  }

  // Keep the entrance landing clear.
  rect(264,84,112,56,'#b9d1da');
  rect(264,84,3,56,'#658b9d');
  rect(373,84,3,56,'#658b9d');

  ctx.textAlign='left';
}

export function drawOfficeFixture(ctx,item) {
  const {x,y,width:w,height:h,type}=item;

  function r(a,b,c,d,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x+a,y+b,c,d);
  }

  r(3,4,w,h,'#526d7d');
  r(0,0,w,h,'#243746');
  r(3,3,w-6,h-6,'#476274');

  if(type==='monitor'||type==='academy') {
    r(5,5,w-10,h-10,'#102637');

    if(type==='monitor') {
      for(let i=0;i<8;i++) {
        const px=10+i*18;
        const bar=4+(i*7)%13;

        r(px,22-bar,12,bar,'#63c5a5');
        r(px,24,12,2,'#6a879b');
      }

      r(w-15,8,5,5,'#75df9e');
    } else {
      ctx.fillStyle='#e6d4a1';
      ctx.font='bold 10px monospace';
      ctx.fillText('CLI TRAINING CENTER',x+12,y+14);

      ctx.fillStyle='#91cdb3';
      ctx.font='9px monospace';
      ctx.fillText('> enable / configure terminal',x+12,y+25);
    }
  }

  if(type==='printer') {
    r(4,3,w-8,12,'#c1cdd4');
    r(7,7,w-14,3,'#364955');
    r(8,17,w-16,8,'#edf1f3');
    r(w-8,5,3,3,'#76d9a3');
  }

  if(type==='locker') {
    for(let i=0;i<3;i++) {
      r(3,3+i*22,w-6,20,'#8ca3b1');
      r(w-9,11+i*22,4,2,'#dce7ed');
    }
  }
}
export const ACADEMY_DESKS=Object.freeze(
  OFFICE_DESKS.filter(d=>d.zone==='academy')
);

export function findAcademyDesk(mapId,player) {
  if(mapId!=='office'||!player||
     !Number.isFinite(player.x)||
     !Number.isFinite(player.y)) return null;

  if(isOfficeBlocked(player.x,player.y)) return null;

  const px=player.x+16;
  const py=player.y+44;

  let nearest=null;
  let best=38;

  for(const desk of ACADEMY_DESKS){
    const targetX=Math.max(
      desk.x,
      Math.min(px,desk.x+96)
    );

    const bottom=desk.y+48;

    if(py<bottom) continue;

    const distance=Math.hypot(
      px-targetX,py-bottom
    );

    if(distance<=best){
      best=distance;
      nearest=desk;
    }
  }

  return nearest;
}
