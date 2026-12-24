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

export function drawCharacter(
  ctx,
  x,
  y,
  avatarId = 0,
  scale = 2,
  direction = 'down',
  walkFrame = 0
) {
  const avatar = avatars[avatarId] || avatars[0];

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
    K: '#353443'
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

  sprite.forEach((row, rowIndex) => {
    [...row].forEach((pixel, colIndex) => {
      if (pixel === '.') return;

      ctx.fillStyle = colors[pixel];

      ctx.fillRect(
        x + colIndex * scale,
        y + rowIndex * scale + bob,
        scale,
        scale
      );
    });
  });
}