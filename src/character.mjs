import {
  drawCharacterShadowDetail,getPixelWalkBob
} from './scene-polish.mjs';

// 캐릭터 색상 프리셋
export const avatars = [
  {
    name: '블루',
    hair: '#493329',
    highlight: '#805541',
    shirt: '#427bd1',
    pants: '#334565'
  },
  {
    name: '그린',
    hair: '#242638',
    highlight: '#484c67',
    shirt: '#329879',
    pants: '#303c50'
  },
  {
    name: '퍼플',
    hair: '#67438a',
    highlight: '#976ac1',
    shirt: '#9562c8',
    pants: '#42395d'
  },
  {
    name: '오렌지',
    hair: '#b36832',
    highlight: '#e9a653',
    shirt: '#df7545',
    pants: '#46465c'
  }
];

avatars.push(
  {
    name: '단발 · 네이비',
    gender: 'female',
    hairstyle: 'bob',
    hair: '#49312d',
    highlight: '#916b50',
    shirt: '#597ba9',
    pants: '#35435d'
  },
  {
    name: '긴 머리 · 아이보리',
    gender: 'female',
    hairstyle: 'long',
    hair: '#302b38',
    highlight: '#65566c',
    shirt: '#d9cbb5',
    pants: '#5b5368'
  },
  {
    name: '포니테일 · 민트',
    gender: 'female',
    hairstyle: 'ponytail',
    hair: '#795034',
    highlight: '#b88a5e',
    shirt: '#559e91',
    pants: '#374c59'
  },
  {
    name: '웨이브 · 로즈',
    gender: 'female',
    hairstyle: 'wave',
    hair: '#65404a',
    highlight: '#ac7580',
    shirt: '#b77d91',
    pants: '#4c4058'
  }
);

export function getAvatarGender(id) {
  return avatars[id]?.gender === 'female'
    ? 'female'
    : 'male';
}

export function getAvatarIds(gender) {
  return avatars
    .map((avatar, id) => id)
    .filter(id => getAvatarGender(id) === gender);
}

export function cycleAvatar(id, gender, step) {
  const ids = getAvatarIds(gender);

  if (!ids.length) return 0;

  const current = ids.indexOf(id);

  if (current < 0) return ids[0];

  const next =
    ((current + step) % ids.length + ids.length)
    % ids.length;

  return ids[next];
}

// 정면 캐릭터 픽셀 데이터
const frontSprite = [
  '.....OOOOOO.....',
  '...OOHHHHHHOO...',
  '..OHLLLLHHHHHO..',
  '.OHLLHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHSSHHSSSHHO.',
  '.OHSSSSSSSSSSHO.',
  '.OSSSOSSSSOSSSO.',
  '.OSSSOSSSSOSSSO.',
  '..OSRSSSSSSRSO..',
  '..OSSSSMMSSSSO..',
  '...OOSSSSSSOO...',
  '....OOWSSWOO....',
  '...OBBWOOWBBO...',
  '..OBBBWTTWBBBO..',
  '..OBBBBTBBBBBO..',
  '..OSBBBTBWWBSO..',
  '..OSBBBBBBBBSo..',
  '...OOPPPPPPOO...',
  '....OPPPOPPPO...',
  '....OPPPOPPPO...',
  '....OKKKOKKKO...',
  '....OOOOOOOOO...'
];

// 뒷모습
const backSprite = [
  '.....OOOOOO.....',
  '...OOHHHHHHOO...',
  '..OHLLLLHHHHHO..',
  '.OHLLHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '..OHHHHHHHHHHO..',
  '..OHHHHHHHHHHO..',
  '...OOHHHHHHOO...',
  '....OOSSSSOO....',
  '...OBBBBBBBBO...',
  '..OBBBBBBBBBBO..',
  '..OBBBBBBBBBBO..',
  '..OSBBBBBBBBSO..',
  '..OSBBBBBBBBSO..',
  '...OOPPPPPPOO...',
  '....OPPPOPPPO...',
  '....OPPPOPPPO...',
  '....OKKKOKKKO...',
  '....OOOOOOOOO...'
];

// 오른쪽 모습
const rightSprite = [
  '.....OOOOOO.....',
  '...OOHHHHHHOO...',
  '..OHLLLLHHHHHO..',
  '.OHLLHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHHHHHO.',
  '.OHHHHHHHHSSSO..',
  '.OHHHHHHSSSSSO..',
  '.OHHHSSSSSSOSO..',
  '.OHHHSSSSSSOSSO.',
  '..OHHHSSSRSSSO..',
  '..OHHHSSSSSMO...',
  '...OOHSSSSSO....',
  '....OOSSSOO.....',
  '....OBBBBBOO....',
  '...OBBBBBBBO....',
  '...OBBBBBBBO....',
  '...OBBSSBBBO....',
  '...OBBSSBBBO....',
  '....OPPPPPPO....',
  '....OPPPPPPO....',
  '....OPPPOPOO....',
  '....OKKKKKKO....',
  '....OOOOOOOO....'
];

// 왼쪽은 오른쪽 모습 반전
const leftSprite = rightSprite.map(row =>
  [...row].reverse().join('')
);

const sprites = {
  down: frontSprite,
  up: backSprite,
  left: leftSprite,
  right: rightSprite
};
// 걷기 전용 하체 스프라이트
const walkLegs = {
  front1: [
    '...OOPPPPPPOO...',
    '....OPPPOPPPO...',
    '....OPPPOKKKO...',
    '....OKKKOOOOO...',
    '....OOOOO.......'
  ],

  front2: [
    '...OOPPPPPPOO...',
    '....OPPPOPPPO...',
    '....OKKKOPPPO...',
    '....OOOOOKKKO...',
    '........OOOOO...'
  ],

  side1: [
    '....OPPPPPPO....',
    '...OPPPPPPPO....',
    '..OPPPOOPPPPO...',
    '..OKKKO.OKKKO...',
    '..OOOOO.OOOOO...'
  ],

  side2: [
    '....OPPPPPPO....',
    '....OPPPPPO.....',
    '....OPPPPOO.....',
    '....OKKKKKO.....',
    '....OOOOOOO.....'
  ]
};

function shadeColor(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);

  const channels = [
    (value >> 16) & 255,
    (value >> 8) & 255,
    value & 255
  ];

  return '#' + channels.map(channel =>
    Math.max(0, Math.min(255, channel + amount))
      .toString(16)
      .padStart(2, '0')
  ).join('');
}

const spriteCache = new Map();

function buildDetailedSprite(sprite, colors, direction) {
  const key = JSON.stringify([sprite, colors, direction]);

  if (spriteCache.has(key)) {
    return spriteCache.get(key);
  }

  const pixels = [];

  const at = (x, y) => sprite[y]?.[x] || '.';

  function material(symbol) {
    if (symbol === 'O' || symbol === 'o') return 'outline';
    if (symbol === 'H' || symbol === 'L') return 'hair';
    if (symbol === 'S' || symbol === 'R' || symbol === 'M') return 'skin';
    if (symbol === 'B' || symbol === 'J') return 'shirt';
    if (symbol === 'P') return 'pants';
    if (symbol === 'K') return 'shoes';

    return symbol;
  }

  const palette = {};

  for (const [symbol, color] of Object.entries(colors)) {
    palette[symbol] = {
      base: color,
      light: shadeColor(color, 12),
      dark: shadeColor(color, -14),
      deep: shadeColor(color, -24)
    };
  }

  sprite.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol === '.') return;

      const tone = palette[symbol];

      if (!tone) return;

      const group = material(symbol);

      const left = material(at(x - 1, y));
      const right = material(at(x + 1, y));
      const above = material(at(x, y - 1));
      const below = material(at(x, y + 1));

      const shades = [
        tone.base,
        tone.base,
        tone.base,
        tone.base
      ];

      const edge = neighbor =>
        neighbor === 'outline' || neighbor === '.';

      if (group === 'hair') {
        if (edge(above)) {
          shades[0] = tone.light;
          shades[1] = tone.light;
        }

        if (edge(left)) {
          shades[0] = tone.light;
          shades[2] = tone.light;
        }

        if (edge(right)) {
          shades[1] = tone.dark;
          shades[3] = tone.dark;
        }

        if (below !== group) {
          shades[2] = tone.dark;
          shades[3] = tone.dark;
        }
      }

      if (symbol === 'S') {
        if (edge(left)) {
          shades[0] = tone.light;
          shades[2] = tone.light;
        }

        if (edge(right)) {
          shades[1] = tone.dark;
          shades[3] = tone.dark;
        }

        if (below === 'outline') {
          shades[2] = tone.dark;
          shades[3] = tone.dark;
        }
      }

      if (
        group === 'shirt' ||
        group === 'pants' ||
        group === 'shoes'
      ) {
        if (edge(above)) {
          shades[0] = tone.light;
          shades[1] = tone.light;
        }

        if (edge(left)) {
          shades[0] = tone.light;
          shades[2] = tone.light;
        }

        if (edge(right)) {
          shades[1] = tone.dark;
          shades[3] = tone.dark;
        }

        if (below !== group) {
          shades[2] = tone.dark;
          shades[3] = edge(right)
            ? tone.deep
            : tone.dark;
        }
      }

      for (let i = 0; i < 4; i++) {
        pixels.push({
          x: x * 2 + i % 2,
          y: y * 2 + Math.floor(i / 2),
          color: shades[i]
        });
      }
    });
  });

  pixels.sort((a, b) => a.y - b.y || a.x - b.x);

  const runs = [];

  for (const pixel of pixels) {
    const last = runs[runs.length - 1];

    if (
      last &&
      last.y === pixel.y &&
      last.color === pixel.color &&
      last.x + last.width === pixel.x
    ) {
      last.width++;
    } else {
      runs.push({
        ...pixel,
        width: 1
      });
    }
  }

  if (spriteCache.size >= 256) {
    spriteCache.delete(
      spriteCache.keys().next().value
    );
  }

  spriteCache.set(key, runs);

  return runs;
}

export const NPC_APPEARANCES = Object.freeze({
  ceo: Object.freeze({
    hair: '#30343d',
    highlight: '#626875',
    shirt: '#252d3c',
    pants: '#202735',
    accent: '#9d3546',
    style: 'suit'
  }),

  manager: Object.freeze({
    hair: '#44352c',
    highlight: '#80664c',
    shirt: '#c4d7e8',
    pants: '#35445a',
    accent: '#315d91',
    style: 'tie'
  }),

  sales: Object.freeze({
    hair: '#65432c',
    highlight: '#b18152',
    shirt: '#8299ad',
    pants: '#38475c',
    accent: '#e2b575',
    style: 'business'
  }),

  developer: Object.freeze({
    hair: '#302b40',
    highlight: '#625475',
    shirt: '#76639d',
    pants: '#35384a',
    accent: '#b6a2db',
    style: 'hoodie'
  }),

  infra_engineer: Object.freeze({
    hair: '#39342e',
    highlight: '#776553',
    shirt: '#405c70',
    pants: '#303d4c',
    accent: '#d4ad43',
    style: 'vest'
  }),

  project_manager: Object.freeze({
    hair: '#593b35',
    highlight: '#a77763',
    shirt: '#85616d',
    pants: '#443b4c',
    accent: '#e9d9c8',
    style: 'jacket'
  }),

  colleague: Object.freeze({
    hair: '#795337',
    highlight: '#b98c58',
    shirt: '#488d79',
    pants: '#354b56',
    accent: '#a4d9bc',
    style: 'casual'
  }),

  cafeteria_staff: Object.freeze({
    hair: '#4b3830',
    highlight: '#87664e',
    shirt: '#83ad9c',
    pants: '#43594f',
    accent: '#eae7d9',
    style: 'apron'
  }),

  receptionist: Object.freeze({
    hair: '#3f3040',
    highlight: '#80647d',
    shirt: '#536c98',
    pants: '#35445e',
    accent: '#d8b879',
    style: 'uniform'
  }),

  security: Object.freeze({
    hair: '#302e29',
    highlight: '#615b50',
    shirt: '#263e59',
    pants: '#202e43',
    accent: '#dfb952',
    style: 'security'
  })
});

function applyNPCOutfit(sprite, appearance, direction) {
  if (!appearance) return;

  const rows = sprite.map(row => [...row]);

  const facingFront = direction === 'down';
  const facingBack = direction === 'up';
  const facingLeft = direction === 'left';
  const facingSide = facingLeft || direction === 'right';

  const style = appearance.style;

  function paint(x, y, symbol, allowed = 'BWTO') {
    if (rows[y] && allowed.includes(rows[y][x])) {
      rows[y][x] = symbol;
    }
  }

  // Remove the default tie and pocket.
  for (let y = 14; y <= 18; y++) {
    rows[y] = rows[y].map(pixel =>
      pixel === 'W' || pixel === 'T'
        ? 'B'
        : pixel
    );
  }

  if (['suit', 'tie', 'jacket', 'business', 'uniform'].includes(style)) {
    if (facingFront) {
      paint(6, 14, 'W');
      paint(7, 14, 'W');
      paint(8, 14, 'W');
      paint(9, 14, 'W');

      paint(6, 15, 'J');
      paint(9, 15, 'J');
      paint(7, 15, 'W');
      paint(8, 15, 'W');

      paint(7, 16, 'A');
      paint(7, 17, 'A');

      if (style === 'suit' || style === 'tie') {
        paint(7, 18, 'A');
        paint(8, 16, 'A');
      }

      paint(10, 16, 'G');
      paint(10, 17, 'J');
    }

    if (facingBack) {
      for (let y = 14; y <= 18; y++) {
        paint(7, y, 'J');
      }
    }

    if (facingSide) {
      const x = facingLeft ? 5 : 10;

      paint(x, 14, 'W');
      paint(x, 15, 'A');
      paint(x, 16, 'J');
    }
  }

  if (style === 'hoodie') {
    for (let x = 5; x <= 10; x++) {
      paint(x, 14, 'J');
    }

    if (facingFront) {
      paint(6, 15, 'A');
      paint(9, 15, 'A');
      paint(6, 16, 'A');
      paint(9, 16, 'A');

      for (let x = 5; x <= 10; x++) {
        paint(x, 18, 'J');
      }
    }

    if (facingBack) {
      for (let x = 5; x <= 10; x++) {
        paint(x, 15, 'A');
        paint(x, 16, 'J');
      }
    }
  }

  if (style === 'vest') {
    for (let y = 14; y <= 18; y++) {
      for (let x = 4; x <= 11; x++) {
        paint(x, y, 'J', 'B');
      }
    }

    for (let x = 4; x <= 11; x++) {
      paint(x, 16, 'A', 'BJ');
    }

    if (facingFront) {
      paint(7, 15, 'B', 'J');
      paint(7, 17, 'B', 'J');
      paint(7, 18, 'B', 'J');
      paint(10, 15, 'G', 'J');
    }
  }

  if (style === 'casual') {
    for (let x = 4; x <= 11; x++) {
      paint(x, 16, 'A', 'B');
    }

    if (facingFront) {
      paint(6, 14, 'J');
      paint(9, 14, 'J');
    }
  }

  if (style === 'apron') {
    for (let y = 1; y <= 5; y++) {
      rows[y] = rows[y].map(pixel =>
        pixel === 'H' || pixel === 'L'
          ? 'W'
          : pixel
      );
    }

    if (!facingBack) {
      for (let y = 15; y <= 18; y++) {
        for (let x = 5; x <= 10; x++) {
          paint(x, y, 'A', 'B');
        }
      }

      paint(6, 17, 'J', 'A');
      paint(7, 17, 'J', 'A');
    } else {
      for (let x = 4; x <= 11; x++) {
        paint(x, 17, 'A', 'B');
      }
    }
  }

  if (style === 'security') {
    for (let y = 1; y <= 5; y++) {
      rows[y] = rows[y].map(pixel =>
        pixel === 'H' || pixel === 'L'
          ? 'B'
          : pixel
      );
    }

    for (let x = 2; x <= 13; x++) {
      paint(x, 5, 'J', 'B');
    }

    if (facingFront) {
      paint(7, 3, 'G', 'B');
      paint(8, 3, 'G', 'B');

      paint(4, 15, 'A', 'B');
      paint(11, 15, 'A', 'B');
      paint(10, 16, 'G', 'B');
    }

    for (let x = 4; x <= 11; x++) {
      paint(x, 18, 'J', 'B');
    }
  }

  for (let y = 0; y < rows.length; y++) {
    sprite[y] = rows[y].join('');
  }
}

function applyFemaleAppearance(sprite, avatar, direction) {
  if (avatar.gender !== 'female') return;

  const rows = sprite.map(row => [...row]);

  const side =
    direction === 'left' ||
    direction === 'right';

  const back = direction === 'up';

  const mirror = direction === 'left';

  function paint(x, y, symbol) {
    const px = mirror ? 15 - x : x;

    if (
      rows[y] &&
      px >= 0 &&
      px < 16
    ) {
      rows[y][px] = symbol;
    }
  }


  function hairOutline(y,x,width,side,shine=false){
    for(let i=0;i<width;i++){
      const outer=
        (side==='left'&&i===0)||
        (side==='right'&&i===width-1);

      const highlight=
        shine&&(
          side==='left'
            ?i===1
            :i===width-2
        );

      paint(
        x+i,y,
        outer?'O':highlight?'L':'H'
      );
    }
  }

  function frontLocks(y,width=3,offset=1,shine=false){
    hairOutline(
      y,offset,width,'left',shine
    );

    hairOutline(
      y,16-offset-width,width,'right',shine
    );
  }

  function backHair(y,left,right,shine=false){
    for(let x=left;x<=right;x++){
      const edge=x===left||x===right;

      paint(
        x,y,
        edge?'O':
        shine&&(x===left+2||x===right-2)
          ?'L':'H'
      );
    }
  }

  // Smooth fringe and open central face.
  if(!back&&!side){
    for(let x=2;x<=13;x++){
      paint(
        x,6,
        x<=6||x>=11?'H':'S'
      );

      paint(
        x,7,
        x<=3||x>=12?'H':'S'
      );
    }

    paint(4,3,'L');
    paint(5,3,'L');
    paint(6,4,'L');
  }

  // Bob hairstyle.
  if(avatar.hairstyle==='bob'){
    if(side){
      for(let y=8;y<=11;y++){
        hairOutline(y,1,4,'left',y===9);
      }

      hairOutline(12,2,3,'left');
      hairOutline(13,2,2,'left');

    }else if(back){
      for(let y=9;y<=12;y++){
        backHair(y,1,14,y===10);
      }

      backHair(13,2,13);

    }else{
      for(let y=8;y<=11;y++){
        frontLocks(y,3,1,y===9);
      }

      frontLocks(12,3,1);
      frontLocks(13,2,2);
    }
  }

  // Long hair.
  if(avatar.hairstyle==='long'){
    if(side){
      for(let y=8;y<=15;y++){
        hairOutline(
          y,1,4,'left',
          y>=10&&y<=12
        );
      }

      hairOutline(16,2,3,'left');
      hairOutline(17,2,2,'left');

    }else if(back){
      for(let y=9;y<=15;y++){
        backHair(
          y,1,14,
          y>=10&&y<=14
        );
      }

      backHair(16,2,13);
      backHair(17,3,12);

    }else{
      // No inner outline crossing the cheeks.
      for(let y=8;y<=15;y++){
        frontLocks(
          y,3,1,
          y>=10&&y<=13
        );
      }

      frontLocks(16,3,1);
      frontLocks(17,2,2);
    }
  }

  // Ponytail.
  if(avatar.hairstyle==='ponytail'){
    if(side){
      for(let y=5;y<=11;y++){
        hairOutline(
          y,0,4,'left',
          y===7||y===8
        );
      }

      hairOutline(12,1,3,'left');
      hairOutline(13,1,3,'left');
      hairOutline(14,2,2,'left');

      paint(2,5,'A');

    }else if(back){
      backHair(8,5,10);

      for(let y=9;y<=14;y++){
        backHair(y,5,10,y===11);
      }

      backHair(15,6,9);
      backHair(16,6,9);

      paint(7,8,'A');
      paint(8,8,'A');

    }else{
      frontLocks(8,2,1);
      frontLocks(9,2,1);

      for(let y=7;y<=12;y++){
        hairOutline(
          y,13,3,'right',
          y===9||y===10
        );
      }

      hairOutline(13,13,2,'right');

      paint(13,7,'A');
    }
  }

  // Wavy hairstyle.
  if(avatar.hairstyle==='wave'){
    if(side){
      for(let y=8;y<=16;y++){
        const offset=
          [10,11,14,15].includes(y)?0:1;

        hairOutline(
          y,offset,5-offset,'left',
          y%3===1
        );
      }

      hairOutline(17,2,2,'left');

    }else if(back){
      for(let y=9;y<=16;y++){
        const offset=
          [10,11,14,15].includes(y)?0:1;

        backHair(
          y,offset,15-offset,
          y%3===1
        );
      }

      backHair(17,3,12);

    }else{
      for(let y=8;y<=16;y++){
        const offset=
          [10,11,14,15].includes(y)?0:1;

        frontLocks(
          y,4-offset,offset,
          y%3===1
        );
      }

      frontLocks(17,2,2);
    }
  }

  // Alternative office clothing without the default tie.
  for (let y=14;y<=18;y++) {
    rows[y] = rows[y].map(pixel =>
      pixel === 'T' || pixel === 'W'
        ? 'B'
        : pixel
    );
  }

  if (!back && !side) {
    paint(7,14,'W');
    paint(8,14,'W');
    paint(6,15,'J');
    paint(9,15,'J');
    paint(7,15,'W');
    paint(8,15,'W');
    paint(7,16,'J');
    paint(10,16,'A');
  }

  if (side) {
    paint(9,14,'W');
    paint(9,15,'J');
  }

  for (let y=0;y<rows.length;y++) {
    sprite[y] = rows[y].join('');
  }
}

const bitmapCache = new WeakMap();

export function drawCachedCharacterRuns(ctx,runs,x,y,scale,bob) {
  const doc=ctx.canvas?.ownerDocument;

  if (
    !doc ||
    typeof ctx.drawImage!=='function' ||
    scale!==2 ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    ctx.globalCompositeOperation!=='source-over' ||
    ctx.globalAlpha!==1 ||
    !runs.length
  ) return false;

  try{
    let image=bitmapCache.get(runs);

    if(!image){
      image=doc.createElement('canvas');

      image.width=Math.max(
        ...runs.map(r=>r.x+r.width)
      );

      image.height=Math.max(
        ...runs.map(r=>r.y+1)
      );

      const c=image.getContext('2d');

      if(!c) return false;

      for(const run of runs){
        c.fillStyle=run.color;
        c.fillRect(run.x,run.y,run.width,1);
      }

      bitmapCache.set(runs,image);
    }

    ctx.save();

    try{
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(image,x,y+bob);
    }finally{
      ctx.restore();
    }

    ctx.fillStyle=runs[runs.length-1].color;
    return true;

  }catch{
    return false;
  }
}

export function getAvatarHairSprite(
  avatarId=0,
  direction='down'
){
  const avatar=avatars[avatarId]||avatars[0];

  const facing=
    Object.hasOwn(sprites,direction)
      ?direction
      :'down';

  const sprite=[...sprites[facing]];

  applyFemaleAppearance(
    sprite,avatar,facing
  );

  return sprite;
}

export function drawCharacter(
  ctx,
  x,
  y,
  avatarId = 0,
  scale = 2,
  direction = 'down',
  walkFrame = 0,
  npcId = null
) {
  const appearance = Object.hasOwn(NPC_APPEARANCES, npcId)
    ? NPC_APPEARANCES[npcId]
    : null;

  const avatar = appearance ||
    (avatarId&&typeof avatarId==='object'?avatarId:avatars[avatarId]) ||
    avatars[0];

  const colors = {
    O: '#272334',
    o: '#272334',
    H: avatar.hair,
    L: avatar.highlight,
    S: '#ffdbb5',
    R: '#efa18c',
    M: '#a85e54',
    B: avatar.shirt,
    P: avatar.pants,
    W: '#f1f5f9',
    T: '#263e58',
    K: '#353443',
    A: appearance?.accent || '#d5dce6',
    J: shadeColor(avatar.shirt, -32),
    G: '#e8c66a'
  };

  // 그림자
  drawCharacterShadowDetail(ctx,x,y,scale,walkFrame);

  // 캐릭터 출력
      const baseSprite = sprites[direction] || frontSprite;

  const sprite = [...baseSprite];

  if (!appearance) {
    applyFemaleAppearance(
      sprite,
      avatar,
      Object.hasOwn(sprites, direction)
        ? direction
        : 'down'
    );
  }

  applyNPCOutfit(
    sprite,
    appearance,
    direction
  );

  const isWalking =
    walkFrame === 1 || walkFrame === 3;

  const sideView =
    direction === 'left' || direction === 'right';

  if (isWalking) {
    let legs;

    if (sideView) {
      legs = walkFrame === 1
        ? walkLegs.side1
        : walkLegs.side2;

      if (direction === 'left') {
        legs = legs.map(row =>
          [...row].reverse().join('')
        );
      }
    } else {
      legs = walkFrame === 1
        ? walkLegs.front1
        : walkLegs.front2;
    }

    sprite.splice(19, 5, ...legs);
  }

  // 캐릭터 전체를 함께 이동
  const bob = getPixelWalkBob(walkFrame,scale);

  const detailScale = scale / 2;

  const runs = buildDetailedSprite(
    sprite,
    colors,
    direction
  );

  if (drawCachedCharacterRuns(ctx,runs,x,y,scale,bob)) return;

  for (const run of runs) {
    ctx.fillStyle = run.color;

    ctx.fillRect(
      x + run.x * detailScale,
      y + run.y * detailScale + bob,
      run.width * detailScale,
      detailScale
    );
  }
}