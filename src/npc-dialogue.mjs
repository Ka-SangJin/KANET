const activityDialogues = {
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