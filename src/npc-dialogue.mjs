import {
  HQ_ACTIVITY_DIALOGUES,HQ_STAFF_TIPS,
  HQ_STAFF_CASUAL,HQ_STAFF_DAILY,HQ_STAFF_TRUSTED,
  HQ_SCHEDULE_PLACES
} from './hq-staff.mjs';
import {
  getNPCSchedule,
  getNextNPCSchedule,
  formatScheduleTime
} from './npc-schedule.mjs';

const activityDialogues = {
  ...HQ_ACTIVITY_DIALOGUES,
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
  ...HQ_STAFF_TIPS,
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
  if (!Object.hasOwn(technicalTips,id)) return null;

  const tips = [
    ...technicalTips[id],
    ...(id==='ceo'?[]:(extraTips[id]??[]))
  ];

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

  const activity = Object.hasOwn(activityDialogues,npc.activity)
    ?activityDialogues[npc.activity]
    :null;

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
  ...HQ_STAFF_CASUAL,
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
      label: Object.hasOwn(HQ_STAFF_TIPS,npc.id)
        ?'실무 조언 구하기':'네트워크 조언 구하기'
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

    const topic=getNPCDailyTopic(npc.id,day);

    if(topic)lines.push(topic);

    if(Number.isFinite(affinity)&&affinity>=60){
      const trusted=trustedTopics[npc.id];

      if(trusted)lines.push(trusted);
    }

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

    const schedule=getNPCScheduleDialogue(npc,hour);

    if(schedule)lines.push(schedule);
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

const dailyTopics=Object.freeze({
  ...HQ_STAFF_DAILY,
  barista:[
    '오늘은 원두의 향을 비교해 봤어요.',
    '단골 손님의 취향을 기억하면 주문 준비가 편해져요.',
    '퇴근 후에는 새로운 디저트 메뉴를 연구하고 있어요.',
    '조용한 시간에 카페 음악을 들으면 기분이 좋아져요.'
  ],
  ceo:[
    '신입 직원들의 교육 방향을 고민하고 있습니다.',
    '앞으로 회사의 기술 역량을 더 발전시키고 싶습니다.',
    '직원들이 직접 제안한 개선 사항을 검토하고 있습니다.',
    '회사의 성장은 구성원들의 성장에서 시작됩니다.'
  ],
  infra_engineer:[
    '오늘은 장비 점검 기록을 정리하고 있어요.',
    '처음 처리했던 네트워크 장애가 아직도 기억나요.',
    '요즘은 반복적인 점검을 줄이는 방법을 연구하고 있어요.',
    '퇴근 후에도 가상 네트워크에서 새로운 설정을 연습해요.'
  ],
  project_manager:[
    '오늘 프로젝트 일정에 여유 시간을 추가했어요.',
    '팀원들과 변경 작업의 우선순위를 논의했어요.',
    '최근 프로젝트의 회고 자료를 정리하고 있어요.',
    '작업 전에 서로 기대하는 결과를 맞추는 것이 중요해요.'
  ],
  colleague:[
    '이번 주에는 라우팅 실습을 더 해보려고요.',
    '언젠가 복잡한 장애도 혼자 해결할 수 있으면 좋겠어요.',
    '퇴근하면 도시를 산책하면서 머리를 식혀요.',
    '요즘 자격증 공부도 조금씩 하고 있어요.'
  ],
  cafeteria_staff:[
    '오늘은 직원들이 좋아하는 메뉴를 준비했어요.',
    '식재료를 확인하면서 다음 식사를 계획하고 있어요.',
    '직원들이 맛있게 먹으면 저도 기분이 좋아요.',
    '요즘은 새로운 반찬을 연구하고 있답니다.'
  ],
  receptionist:[
    '오늘은 방문객 안내 자료를 정리했어요.',
    '신입 직원들에게 회사 시설을 설명해 드렸어요.',
    '처음 방문하는 분들이 길을 잃지 않도록 돕고 있어요.',
    '주말에는 도시의 문화시설을 둘러보고 싶어요.'
  ],
  security:[
    '오늘은 주요 시설의 출입 상태를 확인했어요.',
    '동료들과 안전 점검 결과를 공유하고 있어요.',
    '작은 이상 징후도 기록하는 습관이 중요합니다.',
    '아무 일 없이 근무를 마치는 것도 보람 있는 일이죠.'
  ]
});

const trustedTopics=Object.freeze({
  ...HQ_STAFF_TRUSTED,
  barista:'다음에 시간이 되면 커피 취향에 대해서도 이야기해요.',
  ceo:'앞으로 어떤 엔지니어가 되고 싶은지 궁금하군요.',
  infra_engineer:'복잡한 장애라도 함께 원인부터 분석해 봅시다.',
  project_manager:'다음 프로젝트에서도 의견을 적극적으로 들려주세요.',
  colleague:'같이 공부하면서 서로 부족한 부분을 채워 봐요.',
  cafeteria_staff:'바쁜 날에도 건강을 잘 챙겼으면 좋겠어요.',
  receptionist:'이제는 회사에서 마주치면 반가운 얼굴이네요.',
  security:'책임감 있게 일하는 모습이 인상적입니다.'
});

const extraTips=Object.freeze({
  ceo:[
    '작업 완료 기준을 사전에 정의하면 불필요한 재작업을 줄일 수 있습니다.',
    '장애 대응에서도 서비스 복구와 재발 방지를 구분해야 합니다.',
    '개선 효과는 실제 운영 지표와 함께 평가하세요.'
  ],
  infra_engineer:[
    'CRC 오류가 증가하면 케이블과 물리 계층 상태도 확인하세요.',
    'VLAN 장애는 Access 포트와 Trunk의 허용 VLAN을 비교하세요.',
    'OSPF 인접 관계가 형성되지 않으면 Area와 Hello 설정을 확인하세요.',
    'NAT 변환 테이블과 라우팅 테이블을 함께 점검하세요.',
    'ACL은 규칙 순서와 적용 방향이 모두 중요합니다.'
  ],
  colleague:[
    'DHCP 주소를 받지 못하면 주소 풀과 Relay 구성을 확인해 보세요.',
    'Ping 성공만으로 모든 애플리케이션이 정상이라고 판단할 수는 없어요.',
    'Traceroute 결과와 반환 경로를 함께 분석해 보세요.',
    '서브넷 중복이 있는지도 점검해 보세요.'
  ],
  project_manager:[
    '장애 보고서에는 발생 범위와 확인된 사실을 구분해서 기록하세요.',
    '작업 전 백업과 작업 후 검증 절차를 계획에 포함하세요.',
    '변경 실패 시 복구할 기준과 담당자를 미리 결정하세요.'
  ],
  security:[
    'ACL 변경 후 정상적으로 허용되어야 하는 통신도 확인하세요.',
    '관리 인터페이스 접근 권한은 필요한 범위로 제한하세요.',
    '장비 로그에 올바른 시간이 기록되는지 확인하세요.'
  ]
});

const schedulePlaces=Object.freeze({
  ...HQ_SCHEDULE_PLACES,
  cafe:'카페',
  'ceo-office':'대표이사실',
  'server-room':'서버실',
  'meeting-room':'회의실',
  lounge:'휴게실',
  cafeteria:'구내식당',
  lobby:'로비',
  hallway:'복도'
});

export function getNPCDailyTopic(id,day=1){
  if(!Object.hasOwn(dailyTopics,id))return null;

  const topics=dailyTopics[id];

  const safeDay=Number.isSafeInteger(day)&&day>=1
    ?day:1;

  return topics[(safeDay-1)%topics.length];
}

export function getNPCScheduleDialogue(npc,hour){
  if(!npc?.id||npc.activity==='travel')return null;

  if(!Number.isFinite(hour))return null;

  const current=getNPCSchedule(npc.id,hour,npc.campusSchedule===true);

  if(!current||current.activity!==npc.activity)return null;

  if(npc.mapId&&npc.mapId!==current.mapId)return null;

  const next=getNextNPCSchedule(npc.id,hour,npc.campusSchedule===true);

  if(!next)return null;

  const place=schedulePlaces[next.mapId]??next.mapId;
  const when=next.dayOffset?'내일 ':'오늘 ';

  return '다음 일정: '+when
    +formatScheduleTime(next.hour)
    +' · '+place+' · '+next.label;
}
