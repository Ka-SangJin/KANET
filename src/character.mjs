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

  const palette = {};

  for (const [symbol, color] of Object.entries(colors)) {
    palette[symbol] = {
      base: color,
      light: shadeColor(color, 15),
      dark: shadeColor(color, -20),
      deep: shadeColor(color, -32)
    };
  }

  sprite.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol === '.') return;

      const tone = palette[symbol];
      if (!tone) return;

      const left = at(x - 1, y);
      const right = at(x + 1, y);
      const above = at(x, y - 1);
      const below = at(x, y + 1);

      let shades = [
        tone.base,
        tone.base,
        tone.base,
        tone.base
      ];

      if (symbol === 'O' || symbol === 'o') {
        shades = [
          tone.light,
          tone.base,
          tone.base,
          tone.dark
        ];
      }

      if (symbol === 'H' || symbol === 'L') {
        shades[0] = (x + y) % 3 === 0
          ? tone.light
          : tone.base;

        shades[3] = tone.dark;

        if (above === 'O' || above === '.') {
          shades[0] = tone.light;
          shades[1] = tone.light;
        }
      }

      if (symbol === 'S') {
        shades[0] = tone.light;

        if (
          right === 'O' ||
          right === 'o' ||
          below === 'O' ||
          below === 'o'
        ) {
          shades[3] = tone.dark;
        }
      }

      if (symbol === 'B' || symbol === 'P') {
        if (left !== symbol) {
          shades[0] = tone.light;
          shades[2] = tone.light;
        }

        if (right !== symbol) {
          shades[1] = tone.dark;
          shades[3] = tone.dark;
        }

        if (below !== symbol) {
          shades[2] = tone.dark;
          shades[3] = tone.deep;
        }

        if ((x * 3 + y) % 7 === 0) {
          shades[3] = tone.dark;
        }
      }

      if (symbol === 'K') {
        shades[0] = tone.light;
        shades[2] = tone.dark;
        shades[3] = tone.deep;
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

  // Combine adjacent pixels into horizontal runs.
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

  if (spriteCache.size >= 128) {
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
    avatars[avatarId] ||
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
  ctx.fillStyle = 'rgba(20, 48, 65, 0.25)';
  ctx.fillRect(
    x + 2 * scale,
    y + 22 * scale,
    12 * scale,
    3 * scale
  );

  // 캐릭터 출력
      const baseSprite = sprites[direction] || frontSprite;

  const sprite = [...baseSprite];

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
  const bob = isWalking ? -1 : 0;

  const detailScale = scale / 2;

  const runs = buildDetailedSprite(
    sprite,
    colors,
    direction
  );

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