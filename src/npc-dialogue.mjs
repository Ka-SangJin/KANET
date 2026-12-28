const activityDialogues = {
  'barista-service': [
    '어서 오세요! 어떤 음료를 드릴까요?',
    '커피와 디저트 메뉴를 준비해 두었습니다.'
  ],

  'cafe-closed': [
    '죄송합니다. 지금은 영업시간이 아닙니다.',
    '오전 8시부터 오후 10시까지 운영합니다.'
  ],
  executive: [
    '회사의 네트워크 인프라 운영 현황을 검토하고 있습니다.',
    '직원들이 성장할 수 있는 환경을 만드는 것도 제 역할입니다.'
  ],

  standby: [
    '지금은 정규 업무 시간이 아니에요.',
    '급한 장애가 발생하면 바로 대응해야 합니다.'
  ],

  inspection: [
    '현재 장비 상태를 점검하고 있습니다.',
    '인터페이스 상태와 오류 카운터를 확인하고 있어요.'
  ],

  maintenance: [
    '네트워크 장비 유지보수를 진행하고 있습니다.',
    '설정을 변경하기 전에는 기존 설정을 백업해야 해요.'
  ],

  lunch: [
    '지금은 점심시간이에요.',
    '오후 업무를 위해 충분히 식사하고 쉬어야죠.'
  ],

  break: [
    '잠깐 휴식을 취하고 있어요.',
    '집중력이 떨어지면 설정 실수가 발생하기 쉽거든요.'
  ],

  planning: [
    '다음 프로젝트의 작업 계획을 작성하고 있어요.',
    '필요한 장비와 작업 시간을 미리 검토해야 합니다.'
  ],

  meeting: [
    '현재 회의 일정이 진행 중입니다.',
    '작업 범위와 예상 위험 요소를 검토하고 있어요.'
  ],

  reporting: [
    '오늘 진행한 업무를 정리하고 있습니다.',
    '장애 원인과 해결 과정을 기록하는 것도 중요한 업무예요.'
  ],

  preparation: [
    '직원들을 위한 식사를 준비하고 있어요.',
    '식사 시간에 다시 방문해 주세요.'
  ],

  serving: [
    '지금은 식사 제공 시간입니다.',
    '맛있게 드시고 오후에도 힘내세요.'
  ],

  cleaning: [
    '식당을 정리하고 있습니다.',
    '다음 식사를 준비하기 전에 청소해야죠.'
  ],

  reception: [
    '방문객 안내 업무를 진행하고 있습니다.',
    '찾으시는 부서가 있으면 말씀해 주세요.'
  ],

  security: [
    '회사 출입 상태를 확인하고 있습니다.',
    '허가받지 않은 방문객은 출입할 수 없습니다.'
  ],

  patrol: [
    '회사 내부를 순찰하고 있습니다.',
    '출입구와 주요 시설의 상태를 확인하고 있어요.'
  ],

  travel: [
    '다음 업무 장소로 이동하고 있습니다.',
    '잠시 후 다시 이야기해요.'
  ]
};

const technicalTips = {
  ceo: [
    '좋은 엔지니어는 명령어보다 문제의 원리를 먼저 이해합니다.',
    '안정적인 네트워크를 위해서는 장애 예방과 복구 계획이 중요합니다.',
    '자동화와 모니터링을 활용하면 반복적인 업무를 줄일 수 있습니다.',
    '기술력뿐 아니라 책임감과 의사소통 능력도 중요합니다.',
    '작은 장애라도 해결 과정을 기록하면 회사의 자산이 됩니다.',
    '실패한 작업에서도 배울 점을 찾아야 성장할 수 있습니다.'
  ],

  infra_engineer: [
    'show ip interface brief로 인터페이스 상태를 확인해 보세요.',
    '라우팅 테이블은 show ip route로 확인할 수 있습니다.',
    '인터페이스가 administratively down이면 설정을 확인하세요.',
    '설정 변경 후에는 통신 테스트와 설정 저장을 잊지 마세요.'
  ],

  colleague: [
    'Ping이 실패하면 IP 주소와 서브넷 마스크부터 확인해 보세요.',
    '목적지까지의 경로뿐 아니라 반환 경로도 중요합니다.',
    '라우터는 가장 긴 프리픽스와 일치하는 경로를 우선합니다.',
    '기본 경로가 필요한 상황인지 먼저 확인해 보세요.'
  ],

  project_manager: [
    '네트워크 변경 작업에는 복구 계획이 필요합니다.',
    '작업 전후의 네트워크 상태를 비교해 보세요.',
    '장애 해결 과정은 다른 엔지니어도 이해할 수 있게 기록하세요.'
  ],

  security: [
    '장비 관리 계정은 다른 직원과 공유하지 마세요.',
    '사용하지 않는 네트워크 포트도 관리 대상입니다.',
    '비정상적인 접속 기록이 발견되면 즉시 보고하세요.'
  ]
};

export function getTimeGreeting(hour) {
  if (!Number.isFinite(hour)) return '안녕하세요.';

  const time = ((hour % 24) + 24) % 24;

  if (time >= 6 && time < 12) {
    return '좋은 아침입니다.';
  }

  if (time >= 12 && time < 18) {
    return '오후에도 수고 많으십니다.';
  }

  return '안녕하세요.';
}

export function getTechnicalTip(id, day = 1, hour = 9) {
  const tips = technicalTips[id];

  if (!tips?.length) return null;

  const safeDay = Number.isFinite(day)
    ? Math.max(0, Math.floor(day))
    : 1;

  const safeHour = Number.isFinite(hour)
    ? Math.max(0, Math.floor(hour))
    : 9;

  return tips[(safeDay + safeHour) % tips.length];
}

export function createContextualDialogue({
  npc,
  nickname,
  hour = 9,
  day = 1,
  fallback = []
} = {}) {
  if (!npc?.id) return null;

  const lines = [
    `${nickname || '엔지니어'} 씨, ${getTimeGreeting(hour)}`
  ];

  const activity = activityDialogues[npc.activity];

  if (activity) {
    lines.push(...activity);
  } else {
    lines.push(...fallback);
  }

  const canGiveTip = ![
    'travel',
    'lunch',
    'meeting',
    'standby'
  ].includes(npc.activity);

  if (canGiveTip) {
    const tip = getTechnicalTip(npc.id, day, hour);

    if (tip) lines.push(tip);
  }

  return [...new Set(lines)];
}

const casualDialogues = Object.freeze({
  barista: [
    '근처 KANET 직원분들이 자주 찾아오세요.',
    '바쁜 하루에도 커피 한잔의 여유를 가져 보세요.'
  ],
  ceo: [
    '회사 생활은 잘 적응하고 있나요?',
    'KANET에서 많은 경험을 쌓고 훌륭한 엔지니어가 되길 바랍니다.'
  ],

  infra_engineer: [
    '처음에는 저도 장비 설정이 어려웠어요.',
    '경험이 쌓이면 장애 원인이 조금씩 보이기 시작합니다.'
  ],

  project_manager: [
    '좋은 프로젝트는 팀원 간의 소통에서 시작해요.',
    '어려운 일이 있으면 혼자 고민하지 마세요.'
  ],

  colleague: [
    '오늘 업무는 좀 어때요?',
    '나중에 휴게실에서 커피 한잔해요.'
  ],

  cafeteria_staff: [
    '오늘도 열심히 일하시네요.',
    '아무리 바빠도 식사는 거르지 마세요.'
  ],

  receptionist: [
    '회사 생활에는 좀 적응하셨나요?',
    '궁금한 시설이 있으면 언제든 물어보세요.'
  ],

  security: [
    '오늘도 별다른 사고 없이 지나가면 좋겠네요.',
    '안전한 근무 환경을 만드는 것이 제 일이죠.'
  ]
});

export function getDialogueChoices(npc) {
  if (!npc || !Object.hasOwn(casualDialogues, npc.id)) {
    return [];
  }

  if (npc.activity === 'travel') {
    return [
      { id: 'close', label: '다음에 이야기하기' }
    ];
  }

  const choices = [
    { id: 'casual', label: '일상 대화하기' },
    { id: 'work', label: '현재 업무 물어보기' }
  ];

  if (
    Object.hasOwn(technicalTips, npc.id) &&
    !['lunch', 'meeting', 'standby'].includes(npc.activity)
  ) {
    choices.push({
      id: 'advice',
      label: '네트워크 조언 구하기'
    });
  }

  choices.push({
    id: 'close',
    label: '대화 종료'
  });

  return choices;
}

export function resolveDialogueChoice({
  npc,
  choice,
  affinity = 0,
  day = 1,
  hour = 9
} = {}) {
  const available = getDialogueChoices(npc);

  if (!available.some(option => option.id === choice)) {
    return null;
  }

  if (choice === 'close') {
    return {
      close: true,
      lines: [],
      reward: null
    };
  }

  let lines = [];

  if (choice === 'casual') {
    lines = [...casualDialogues[npc.id]];

    if (affinity >= 80) {
      lines.push('당신과 이야기하면 마음이 편해지네요.');
    } else if (affinity >= 60) {
      lines.push('당신은 믿을 수 있는 동료예요.');
    } else if (affinity >= 30) {
      lines.push('요즘 자주 이야기해서 좋네요.');
    }
  }

  if (choice === 'work') {
    lines = Object.hasOwn(activityDialogues, npc.activity)
      ? [...activityDialogues[npc.activity]]
      : ['지금은 다음 업무를 준비하고 있습니다.'];
  }

  if (choice === 'advice') {
    const tip = getTechnicalTip(npc.id, day, hour);

    lines = tip
      ? [tip]
      : ['기본부터 차근차근 확인해 보세요.'];

    if (affinity >= 60) {
      lines.push(
        '문제가 해결되면 원인과 해결 방법을 따로 기록해 두세요.'
      );
    }
  }

  return {
    close: false,
    lines,
    reward: choice
  };
}