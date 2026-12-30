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

const companyArtCache=new Map();
const companyFloorCache=new WeakMap();

function companyImage(name){
  if(typeof Image==='undefined'||
     typeof location==='undefined'||
     !['localhost','127.0.0.1'].includes(location.hostname)){
    return null;
  }

  if(!companyArtCache.has(name)){
    const image=new Image();

    companyArtCache.set(name,image);

    image.src='./private-art/limezu/shops/'+name+'.png';
  }

  const image=companyArtCache.get(name);

  return image.complete&&image.naturalWidth>0
    ?image:null;
}

function companyRect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

export function drawCompanyFloor(ctx,x,y,w,h,col,row){
  const image=companyImage('interior-floors');

  if(!image||
     typeof document==='undefined'||
     typeof ctx.createPattern!=='function'){
    return false;
  }

  let patterns=companyFloorCache.get(ctx);

  if(!patterns){
    patterns=new Map();
    companyFloorCache.set(ctx,patterns);
  }

  const key=col+':'+row;

  if(!patterns.has(key)){
    const tile=document.createElement('canvas');

    tile.width=96;
    tile.height=64;

    const c=tile.getContext('2d');

    if(!c)return false;

    c.imageSmoothingEnabled=false;

    for(let yy=0;yy<2;yy++){
      for(let xx=0;xx<3;xx++){
        c.drawImage(
          image,
          (col+xx)*16,(row+yy)*16,
          16,16,
          xx*32,yy*32,32,32
        );
      }
    }

    const pattern=ctx.createPattern(tile,'repeat');

    if(!pattern)return false;

    patterns.set(key,pattern);
  }

  ctx.fillStyle=patterns.get(key);
  ctx.fillRect(x,y,w,h);

  return true;
}

const COMPANY_ART=Object.freeze({
  chair:['company-chair',1,2,14,23],
  locker:['company-locker',0,1,15,31],
  printer:['company-printer',5,10,22,38],
  server:['company-server',0,10,16,35],
  plant:['cafe-plant',7,9,18,31]
});

export function drawCompanyFurniture(ctx,type,x,y,w,h){
  if(type==='desk'){
    const left=companyImage('company-desk-left');
    const middle=companyImage('company-desk-middle');
    const right=companyImage('company-desk-right');

    if(!left||!middle||!right)return false;

    ctx.imageSmoothingEnabled=false;

    companyRect(
      ctx,x+2,y+h-3,w,6,
      'rgba(37,45,50,.18)'
    );

    const a=Math.round(w*.30);
    const b=Math.round(w*.38);

    ctx.drawImage(left,11,11,21,34,x,y,a,h);
    ctx.drawImage(middle,0,11,16,34,x+a,y,b,h);
    ctx.drawImage(right,0,11,23,37,
      x+a+b,y,w-a-b,h);

    return true;
  }

  const p=COMPANY_ART[type];

  if(!p)return false;

  const image=companyImage(p[0]);

  if(!image)return false;

  let dw=w;
  let dh=h;

  if(type==='chair')dh=44;
  if(type==='server')dh=70;
  if(type==='printer')dh=54;

  if(type==='plant'){
    dw=32;
    dh=54;
  }

  ctx.imageSmoothingEnabled=false;

  companyRect(
    ctx,x+2,y+h-3,w-2,5,
    'rgba(37,45,50,.18)'
  );

  ctx.drawImage(
    image,p[1],p[2],p[3],p[4],
    Math.round(x+(w-dw)/2),
    Math.round(y+h-dh),
    dw,dh
  );

  return true;
}

export function drawCompanyWallDetails(ctx){
  const r=(x,y,w,h,color)=>
    companyRect(ctx,x,y,w,h,color);

  // Windows stay away from the hallway entrance.
  for(const x of [76,478,698,1010]){
    r(x,25,156,48,'#344d5c');
    r(x+3,28,150,42,'#bdcbd0');
    r(x+6,31,144,36,'#a9c8d7');
    r(x+6,31,144,9,'#d2e7ec');

    // City skyline beyond the glass.
    for(let i=0;i<7;i++){
      const height=8+(i*7)%20;

      r(x+8+i*20,67-height,17,height,'#89a9ba');
    }

    for(let i=1;i<3;i++){
      r(x+6+i*48,31,3,36,'#627f8e');
    }

    r(x+6,48,144,2,'#d2e3e8');
    r(x-3,70,162,5,'#456372');
  }

  drawOfficeWallAccessories(ctx);

  // Wall-mounted light strips.
  for(const x of [244,444,668,970,1190]){
    r(x,29,20,6,'#405b69');
    r(x+2,31,16,2,'#f7f3dc');
  }
}

export const WORKSTATION_STYLES=Object.freeze({
  operations:Object.freeze({
    screens:2,
    mode:'network',
    accent:'#7193a4',
    surface:'#b7b6aa'
  }),

  infrastructure:Object.freeze({
    screens:2,
    mode:'equipment',
    accent:'#77988c',
    surface:'#b7bbae'
  }),

  security:Object.freeze({
    screens:2,
    mode:'security',
    accent:'#858399',
    surface:'#b4b2be'
  }),

  academy:Object.freeze({
    screens:1,
    mode:'training',
    accent:'#b29b73',
    surface:'#c6b99f'
  })
});

function detailRect(ctx,x,y,w,h,color){
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function drawWorkstationScreen(ctx,x,y,w,h,mode,index){
  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  // Monitor frame and stand.
  r(0,0,w,h,'#333946');
  r(2,2,w-4,h-5,'#233d56');
  r(3,3,w-6,2,'#6a91ad');

  const sw=w-8;

  if(mode==='network'){
    r(5,8,5,4,'#91cbdc');
    r(w-10,8,5,4,'#91cbdc');
    r(w/2-2,13,5,4,'#7fc9a4');

    r(10,9,w-20,1,'#81aab9');
    r(w/2,10,1,4,'#81aab9');

  }else if(mode==='equipment'){
    for(let i=0;i<3;i++){
      r(4,7+i*4,w-8,3,'#526778');
      r(6,8+i*4,2,1,'#81db9c');
      r(10,8+i*4,2,1,'#e1be72');
    }

  }else if(mode==='security'){
    for(let i=0;i<6;i++){
      const height=3+(i*3+index)%9;

      r(
        4+i*4,h-6-height,
        3,height,
        i===4?'#d8a467':'#70c3a8'
      );
    }

  }else{
    for(let i=0;i<4;i++){
      r(
        4,7+i*3,
        Math.max(4,sw-(i%3)*5),
        1,'#91cdb3'
      );
    }
  }

  r(w/2-2,h,4,4,'#414955');
  r(w/2-7,h+4,14,2,'#535b65');

  r(w-4,h-3,1,1,'#90d6a1');
}

function drawDeskPhone(ctx,x,y){
  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  r(0,3,15,12,'#3e4650');
  r(2,4,11,4,'#748690');

  // Handset.
  r(0,0,15,4,'#303844');
  r(0,2,4,7,'#303844');
  r(11,2,4,7,'#303844');

  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++){
      r(5+i*3,9+j*2,2,1,'#b3bdc4');
    }
  }
}

function drawDeskFiles(ctx,x,y,index){
  const colors=[
    '#7193ac',
    '#ad8b63',
    '#7d9e84',
    '#9c839a'
  ];

  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  for(let i=0;i<3;i++){
    r(i*5,0,4,13,colors[(index+i)%4]);
    r(i*5,2,4,2,'#dddacb');
    r(i*5+1,9,2,2,'#535961');
  }
}

function drawDeskPaperStack(ctx,x,y){
  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  r(1,3,14,11,'#777e81');
  r(0,1,14,11,'#eeeeE5');
  r(2,0,13,10,'#faf5e8');

  for(let i=0;i<3;i++){
    r(4,3+i*2,8,1,'#a2a5a1');
  }
}

export function drawDetailedWorkstation(
  ctx,desk,index=0,drawBase=()=>{}
){
  const style=WORKSTATION_STYLES[desk?.zone];

  if(!style)return false;

  const {x,y}=desk;

  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  // Keep purchased desk body.
  drawBase();

  // Back partition with a metal supporting frame.
  r(0,-7,96,22,'#505b64');
  r(2,-5,92,18,style.accent);
  r(3,-4,90,2,'#d7dddc');
  r(4,10,88,2,'#697881');

  r(0,-7,3,56,'#424d57');
  r(93,-7,3,56,'#424d57');

  // Fabric panel texture.
  for(let i=7;i<90;i+=5){
    r(i,-1,1,9,'rgba(42,52,59,.12)');
  }

  // Desktop finish.
  r(4,14,88,23,'#777f80');
  r(5,14,86,21,style.surface);
  r(5,14,86,2,'#e0ded2');

  // Desktop front edge.
  r(4,35,88,4,'#92958c');
  r(5,35,86,1,'#d2d1c5');

  // Left and right cubicle wings.
  r(0,12,4,36,'#58666e');
  r(1,13,2,32,'#d1d8d9');

  r(92,12,4,36,'#58666e');
  r(93,13,2,32,'#d1d8d9');

  // Primary display.
  drawWorkstationScreen(
    ctx,x+10,y+1,32,21,
    style.mode,index
  );

  if(style.screens===2){
    drawWorkstationScreen(
      ctx,x+45,y+1,28,20,
      style.mode,index+1
    );
  }else{
    // Training handbook.
    r(48,14,20,14,'#526e81');
    r(50,15,16,11,'#e4e7df');
    r(57,15,1,11,'#a4afad');

    for(let i=0;i<3;i++){
      r(52,17+i*3,4,1,'#819399');
      r(59,17+i*3,5,1,'#819399');
    }
  }

  // Keyboard.
  r(12,29,34,9,'#444b55');
  r(13,30,32,7,'#69727b');

  for(let i=0;i<10;i++){
    r(15+i*3,31,2,2,'#bec7ca');
    r(15+i*3,34,2,1,'#bec7ca');
  }

  // Mouse and mouse pad.
  r(50,28,14,10,'#7e9294');
  r(54,29,6,8,'#e0e5df');
  r(56,30,1,3,'#7d8b8e');

  // Department-specific filing and equipment.
  if(desk.zone==='infrastructure'){
    r(77,11,13,13,'#3c4852');
    r(79,13,9,8,'#667c88');

    for(let i=0;i<3;i++){
      r(79+i*3,15,2,2,'#8cda9d');
      r(79+i*3,19,2,1,'#c6cfd1');
    }

  }else if(desk.zone==='security'){
    drawDeskFiles(ctx,x+77,y+10,index);

  }else if(desk.zone==='academy'){
    drawDeskPaperStack(ctx,x+76,y+12);

  }else{
    drawDeskPhone(ctx,x+76,y+10);
  }

  // Personal desk items.
  if(index%2===0){
    r(77,28,9,8,'#ece5d9');
    r(79,29,5,2,'#836348');
    r(86,30,3,4,'#d1d8d7');
    r(87,31,1,2,'#777e80');
  }else{
    drawDeskPaperStack(ctx,x+75,y+27);
  }

  // Small personal notice attached to the divider.
  r(77,-3,10,8,'#e3d6a5');
  r(79,-1,6,1,'#9d967a');
  r(79,1,5,1,'#9d967a');

  return true;
}

// Shared floor treatment connects a bank of cubicles.
export function drawOfficeWorkstationBays(ctx,zone){
  const x=zone.x+8;
  const w=zone.width-16;

  for(const y of [zone.y+31,zone.y+141]){
    detailRect(ctx,x,y,w,88,'rgba(42,58,66,.14)');

    detailRect(ctx,x+2,y+2,w-4,84,
      'rgba(225,230,224,.13)');

    detailRect(ctx,x,y,w,2,zone.color);

    detailRect(ctx,x,y+86,w,2,zone.color);
  }
}

// STEP 183: Department monitoring displays.

export function drawDetailedControlPanel(ctx,item){
  const {x,y,width:w,height:h}=item;

  const r=(a,b,c,d,color)=>
    detailRect(ctx,x+a,y+b,c,d,color);

  r(2,3,w,h,'rgba(30,40,47,.24)');
  r(0,0,w,h,'#303b45');
  r(2,2,w-4,h-4,'#79909e');

  const panelWidth=Math.floor((w-10)/3);

  for(let p=0;p<3;p++){
    const left=4+p*panelWidth;

    r(left,4,panelWidth-3,h-8,'#1c3347');

    r(left+2,6,panelWidth-7,2,'#52768e');

    if(p===0){
      for(let i=0;i<7;i++){
        const bar=4+(i*7)%13;

        r(left+4+i*6,h-7-bar,4,bar,'#68bdab');
      }

    }else if(p===1){
      for(let i=0;i<4;i++){
        r(left+4,11+i*4,3,2,
          i===3&&item.id==='soc'
            ?'#e8a463'
            :'#86d1a4');

        r(left+10,11+i*4,25-i*2,1,'#89aab9');
      }

    }else{
      for(const [dx,dy] of [
        [7,12],[21,12],[14,21],[35,19]
      ]){
        r(left+dx,dy,5,4,'#9bc3d1');
      }

      r(left+12,13,9,1,'#7ba6b6');
      r(left+16,14,1,7,'#7ba6b6');
      r(left+19,22,16,1,'#7ba6b6');
    }
  }

  r(w-5,h-5,2,2,'#a2e2af');
}

// STEP 184: Wall-mounted architectural details.

export function drawOfficeWallAccessories(ctx){
  const r=(x,y,w,h,color)=>
    detailRect(ctx,x,y,w,h,color);

  // Office clock.
  r(251,37,24,24,'#3d505b');
  r(253,39,20,20,'#e0e4df');
  r(255,41,16,16,'#f2f0e6');

  r(262,42,2,3,'#75838a');
  r(262,53,2,3,'#75838a');
  r(256,48,3,2,'#75838a');
  r(268,48,3,2,'#75838a');

  r(262,45,2,5,'#4d5a61');
  r(263,49,6,1,'#4d5a61');

  // Air conditioner above the server area.
  r(875,25,78,17,'#7b909a');
  r(877,26,74,13,'#e3e6df');
  r(880,36,68,3,'#a6b2b6');

  for(let i=0;i<15;i++){
    r(881+i*4,36,2,2,'#667b84');
  }

  r(944,28,3,2,'#80b9a0');

  // Small bulletin board.
  r(653,39,38,29,'#5c6971');
  r(655,41,34,25,'#b4a381');

  for(let i=0;i<3;i++){
    const x=658+i*10;
    const y=45+(i%2)*3;

    r(x,y,7,12,'#eae4cd');
    r(x+1,y+2,5,1,'#919888');
    r(x+1,y+5,4,1,'#919888');
    r(x+3,y,1,2,'#98796b');
  }

  // Company information plaque.
  r(1176,40,56,27,'#46616f');
  r(1178,42,52,23,'#d1d9d6');
  r(1182,46,44,4,'#698b9b');

  for(let i=0;i<3;i++){
    r(1182,53+i*3,40-i*4,1,'#8f9c9d');
  }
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

  drawCompanyFloor(ctx,32,84,1216,608,0,4);

  const materials={
    operations:[4,4],
    infrastructure:[12,8],
    security:[12,14],
    academy:[0,12]
  };

  for(const zone of OFFICE_ZONES) {
    const material=materials[zone.id];

    if(material){
      drawCompanyFloor(
        ctx,zone.x,zone.y,
        zone.width,zone.height,
        material[0],material[1]
      );
    }
    drawOfficeWorkstationBays(ctx,zone);

    ctx.globalAlpha=.15;
    rect(zone.x,zone.y,zone.width,zone.height,zone.color);
    ctx.globalAlpha=1;

    rect(zone.x,zone.y,zone.width,3,zone.color);

    rect(zone.x,zone.y,3,zone.height,zone.color);

    rect(
      zone.x+zone.width-3,zone.y,
      3,zone.height,zone.color
    );
    rect(zone.x,zone.y+zone.height-3,
      zone.width,3,zone.color);

    const positions={
      operations:{x:384,y:115,w:166},
      infrastructure:{x:980,y:115,w:210},
      security:{x:280,y:419,w:270},
      academy:{x:980,y:419,w:210}
    };

    const p=positions[zone.id];

    rect(p.x,p.y,p.w,24,'#263e50');

    ctx.fillStyle='#e3edf5';
    ctx.textAlign='center';

    ctx.font='bold 10px sans-serif';
    ctx.fillText(zone.name,p.x+p.w/2,p.y+11,p.w-12);

    ctx.font='bold 10px sans-serif';
    ctx.fillText(zone.label,p.x+p.w/2,p.y+20,p.w-12);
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

  if(type==='monitor'){
    drawDetailedControlPanel(ctx,item);
    return;
  }

  if(
    (type==='printer'||type==='locker')&&
    drawCompanyFurniture(ctx,type,x,y,w,h)
  ){
    return;
  }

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


// STEP 185-192: shared company interior artwork

const ROOM_PRIVATE_IMAGES=new Map();

const ROOM_ART=Object.freeze({
  plant:['shops','cafe-plant',7,9,18,31],
  appliance:['shops','cafe-appliance',0,11,21,18],
  sink:['home','sink',1,7,31,34],
  toilet:['home','toilet',1,7,14,35],
  drawers:['home','counter-drawers',2,6,29,14]
});

function getRoomImage(folder,name){
  if(typeof Image==='undefined'||
     typeof location==='undefined'||
     !['localhost','127.0.0.1'].includes(location.hostname)){
    return null;
  }

  if(folder==='shops'){
    return companyImage(name);
  }

  const key=folder+'/'+name;

  if(!ROOM_PRIVATE_IMAGES.has(key)){
    const image=new Image();
    ROOM_PRIVATE_IMAGES.set(key,image);
    image.src='./private-art/limezu/'+key+'.png';
  }

  const image=ROOM_PRIVATE_IMAGES.get(key);

  return image.complete&&image.naturalWidth>0
    ?image:null;
}

export function drawCompanyRoomSprite(ctx,type,x,y,w,h){
  const plan=ROOM_ART[type];

  if(!plan||w<=0||h<=0)return false;

  const [folder,name,sx,sy,sw,sh]=plan;
  const image=getRoomImage(folder,name);

  if(!image||
     sx+sw>image.naturalWidth||
     sy+sh>image.naturalHeight){
    return false;
  }

  const scale=Math.min(w/sw,h/sh);
  const dw=Math.max(1,Math.round(sw*scale));
  const dh=Math.max(1,Math.round(sh*scale));

  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    ctx.drawImage(
      image,sx,sy,sw,sh,
      Math.round(x+(w-dw)/2),
      Math.round(y+h-dh),
      dw,dh
    );

    return true;
  }finally{
    ctx.restore();
  }
}

export function drawCompanyRoomMat(
  ctx,x,y,w,h,
  edge='#506775',
  base='#8b9ca2'
){
  if(w<12||h<12)return;

  const r=(a,b,c,d,color)=>
    companyRect(ctx,a,b,c,d,color);

  r(x+2,y+h,w,3,'#00000018');
  r(x,y,w,h,edge);
  r(x+2,y+2,w-4,h-4,base);
  r(x+5,y+5,w-10,h-10,base);

  r(x+3,y+3,w-6,1,'#ffffff45');
  r(x+3,y+h-4,w-6,1,'#00000030');

  for(let yy=y+6;yy<y+h-5;yy+=3){
    r(x+5,yy,w-10,1,'#0000000b');
  }

  for(let xx=x+7;xx<x+w-6;xx+=6){
    r(xx,y+5,1,h-10,'#ffffff0a');
  }
}

export function drawCompanyServiceZone(
  ctx,x,y,w,h,col,row,color
){
  companyRect(ctx,x,y,w,h,color);

  drawCompanyFloor(ctx,x,y,w,h,col,row);

  companyRect(ctx,x,y,w,2,'#ffffff65');
  companyRect(ctx,x,y+h-2,w,2,'#40545c60');
  companyRect(ctx,x,y,2,h,'#40545c40');
  companyRect(ctx,x+w-2,y,2,h,'#40545c40');
}

export function drawCompanyRoomPanel(
  ctx,x,y,w,h,
  color='#637c88'
){
  companyRect(ctx,x,y,w,h,'#354751');
  companyRect(ctx,x+2,y+2,w-4,h-4,color);
  companyRect(ctx,x+3,y+3,w-6,1,'#ffffff50');
  companyRect(ctx,x+3,y+h-4,w-6,1,'#00000025');

  for(let xx=x+8;xx<x+w-5;xx+=12){
    companyRect(ctx,xx,y+5,1,h-10,'#00000018');
  }
}
