// ========================================
// KANET Device Monitoring System
// STEP 44-6-2
// ========================================

const DEVICES = {
  'RACK-01': {
    name: '코어 라우터',
    englishName: 'CORE ROUTER',
    category: 'NETWORK',
    status: 'ONLINE',

    metrics: [
      ['CPU 사용률', 24],
      ['메모리 사용률', 38],
      ['장비 부하율', 31]
    ],

    information: [
      ['장비 모델', 'KANET XR-4200'],
      ['호스트 이름', 'R1 / R2'],
      ['운영체제', 'KANET OS 1.0'],
      ['장비 온도', '42°C'],
      ['전원 상태', '정상'],
      ['라우터 수', '2대']
    ],

    detailName: '인터페이스',

    details: [
      ['R1 · GigabitEthernet0/0', 'UP'],
      ['R1 · GigabitEthernet0/1', 'UP'],
      ['R2 · GigabitEthernet0/0', 'UP'],
      ['R2 · GigabitEthernet0/1', 'UP'],
      ['정적 라우팅', '정상'],
      ['설정 저장', '완료']
    ]
  },

  'RACK-02': {
    name: '네트워크 스위치',
    englishName: 'ACCESS SWITCH',
    category: 'NETWORK',
    status: 'ONLINE',

    metrics: [
      ['CPU 사용률', 17],
      ['메모리 사용률', 29],
      ['포트 사용률', 75]
    ],

    information: [
      ['장비 모델', 'KANET SW-2400'],
      ['호스트 이름', 'SW1'],
      ['전체 포트', '24 Ports'],
      ['사용 포트', '18 Ports'],
      ['장비 온도', '36°C'],
      ['전원 상태', '정상']
    ],

    detailName: '포트 현황',

    details: Array.from(
      { length: 24 },
      (_, index) => [
        'FastEthernet0/' + (index + 1),
        index < 18 ? 'UP' : '미사용'
      ]
    )
  },

  'RACK-03': {
    name: '파일 서버',
    englishName: 'FILE SERVER',
    category: 'SERVER',
    status: 'ONLINE',

    metrics: [
      ['CPU 사용률', 34],
      ['메모리 사용률', 58],
      ['디스크 사용률', 62]
    ],

    information: [
      ['서버 이름', 'FILE-SRV'],
      ['운영체제', 'KANET Server OS'],
      ['CPU', '8 Core'],
      ['메모리', '32 GB'],
      ['전체 저장 공간', '10 TB'],
      ['사용 공간', '6.2 TB']
    ],

    detailName: '스토리지',

    details: [
      ['Disk 01', '정상'],
      ['Disk 02', '정상'],
      ['Disk 03', '정상'],
      ['Disk 04', '정상'],
      ['RAID 상태', '정상'],
      ['파일 공유 서비스', '정상'],
      ['남은 저장 공간', '3.8 TB']
    ]
  },

  'RACK-04': {
    name: '서비스 서버',
    englishName: 'APPLICATION SERVER',
    category: 'SERVER',
    status: 'ONLINE',

    metrics: [
      ['CPU 사용률', 46],
      ['메모리 사용률', 64],
      ['디스크 사용률', 39]
    ],

    information: [
      ['웹 서버', 'WEB-SRV'],
      ['데이터베이스', 'DB-SRV'],
      ['CPU', '16 Core'],
      ['메모리', '64 GB'],
      ['장비 온도', '44°C'],
      ['기동 상태', '정상']
    ],

    detailName: '서비스',

    details: [
      ['HTTP', 'ONLINE'],
      ['HTTPS', 'ONLINE'],
      ['DNS', 'ONLINE'],
      ['Database', 'ONLINE'],
      ['Application', 'ONLINE'],
      ['백업 서비스', '정상']
    ]
  },

  'COOL-01': {
    name: '항온항습기',
    englishName: 'COOLING SYSTEM',
    category: 'FACILITY',
    status: 'ONLINE',

    metrics: [
      ['냉각 출력', 48],
      ['팬 회전율', 65],
      ['필터 잔여 수명', 82]
    ],

    information: [
      ['현재 온도', '22°C'],
      ['목표 온도', '22°C'],
      ['현재 습도', '45%'],
      ['운전 모드', '자동'],
      ['냉각 상태', '정상'],
      ['전원 상태', '정상']
    ],

    detailName: '환경 센서',

    details: [
      ['흡입구 온도', '25°C'],
      ['배출구 온도', '18°C'],
      ['온도 센서', '정상'],
      ['습도 센서', '정상'],
      ['냉각 팬', '정상'],
      ['누수 감지', '이상 없음']
    ]
  },

  'UPS-01': {
    name: '무정전 전원 장치',
    englishName: 'UNINTERRUPTIBLE POWER SUPPLY',
    category: 'POWER',
    status: 'ONLINE',

    metrics: [
      ['배터리 충전량', 100],
      ['전력 부하율', 42],
      ['배터리 상태', 96]
    ],

    information: [
      ['운전 상태', '상용 전원'],
      ['입력 전압', '220 V'],
      ['출력 전압', '220 V'],
      ['주파수', '60 Hz'],
      ['예상 유지 시간', '42분'],
      ['배터리 온도', '28°C']
    ],

    detailName: '전원 현황',

    details: [
      ['상용 전원', '정상'],
      ['배터리 모듈 1', '정상'],
      ['배터리 모듈 2', '정상'],
      ['인버터', '정상'],
      ['충전 회로', '정상'],
      ['경보 상태', '이상 없음']
    ]
  },

  'NOC-01': {
    name: '네트워크 관제 콘솔',
    englishName: 'NETWORK OPERATIONS CENTER',
    category: 'MONITORING',
    status: 'ONLINE',

    metrics: [
      ['장비 가동률', 100],
      ['네트워크 사용률', 36],
      ['서버 평균 부하율', 40]
    ],

    information: [
      ['관리 장비', '7대'],
      ['정상 장비', '7대'],
      ['장애 장비', '0대'],
      ['네트워크 상태', '정상'],
      ['서버실 온도', '22°C'],
      ['전원 상태', '정상']
    ],

    detailName: '전체 장비',

    details: [
      ['RACK-01 · 코어 라우터', 'ONLINE'],
      ['RACK-02 · 스위치', 'ONLINE'],
      ['RACK-03 · 파일 서버', 'ONLINE'],
      ['RACK-04 · 서비스 서버', 'ONLINE'],
      ['COOL-01 · 항온항습기', 'ONLINE'],
      ['UPS-01 · 전원 장치', 'ONLINE'],
      ['NOC-01 · 관제 시스템', 'ONLINE']
    ]
  }
};

export function getDeviceReport(id) {
  if (
    typeof id !== 'string' ||
    !Object.hasOwn(DEVICES, id)
  ) {
    return null;
  }

  return {
    id,
    simulated: true,
    ...JSON.parse(JSON.stringify(DEVICES[id]))
  };
}

export function getDeviceIds() {
  return Object.keys(DEVICES);
}

export function getDeviceStatusType(value) {
  if ([
    '통신 성공',
    '충족'
  ].includes(value)) {
    return 'success';
  }

  if ([
    '통신 장애',
    '통신 실패'
  ].includes(value)) {
    return 'danger';
  }

  if ([
    '설정 미저장',
    '구성 확인 필요',
    '미충족'
  ].includes(value)) {
    return 'warning';
  }

  if ([
    '상태 확인 불가',
    '확인 불가'
  ].includes(value)) {
    return 'inactive';
  }

  if (value === '포트 활성') {
    return 'success';
  }

  if (
    value === 'DOWN 포트 있음' ||
    value === '조회 불가'
  ) {
    return 'danger';
  }

  if (value === '미저장') {
    return 'warning';
  }

  if ([
    'UP',
    'ONLINE',
    '정상',
    '완료',
    '이상 없음'
  ].includes(value)) {
    return 'success';
  }

  if ([
    'DOWN',
    'OFFLINE',
    '장애',
    '오류'
  ].includes(value)) {
    return 'danger';
  }

  if ([
    '경고',
    'WARNING'
  ].includes(value)) {
    return 'warning';
  }

  if (value === '미사용') {
    return 'inactive';
  }

  return 'normal';
}

export function getMetricColor(name, value) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    return 'inactive';
  }

  const positive =
    /충전량|잔여 수명|배터리 상태|가동률|활성률|저장률/.test(name);

  if (positive) {
    if (value < 20) return 'danger';
    if (value < 40) return 'warning';

    return 'success';
  }

  if (value >= 90) return 'danger';
  if (value >= 75) return 'warning';

  return 'normal';
}