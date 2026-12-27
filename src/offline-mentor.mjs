const GUIDANCE = Object.freeze({
  'interface-disabled': [
    '인터페이스 활성화 상태를 확인하세요.',
    '비활성화된 인터페이스가 발견되었습니다.',
    '해당 인터페이스 설정 모드에서 no shutdown을 실행하고 show ip interface brief로 확인하세요.'
  ],

  'interface-address-missing': [
    '네트워크 주소 설정을 확인하세요.',
    'IP 주소 또는 서브넷 마스크가 누락되었습니다.',
    '업무의 주소 계획에 맞춰 ip address 명령으로 주소와 마스크를 설정하세요.'
  ],

  'link-down': [
    '장비 사이의 연결 상태를 점검하세요.',
    '비활성화된 연결 구간이 발견되었습니다.',
    '양쪽 인터페이스의 활성화 상태와 IP 설정을 show interfaces로 확인하세요.'
  ],

  'subnet-mismatch': [
    '연결된 장비의 서브넷을 확인하세요.',
    '서로 연결된 인터페이스의 서브넷이 일치하지 않습니다.',
    '양쪽 IP 주소와 마스크를 비교하고 업무에서 요구하는 동일 네트워크로 설정하세요.'
  ],

  'gateway-mismatch': [
    '호스트의 기본 게이트웨이를 점검하세요.',
    '호스트와 연결된 라우터의 게이트웨이 주소가 일치하지 않습니다.',
    '호스트의 게이트웨이와 라우터 LAN 인터페이스 주소를 비교하세요.'
  ],

  'next-hop-unreachable': [
    '라우팅 경로의 다음 홉을 확인하세요.',
    '직접 연결된 네트워크에서 접근할 수 없는 다음 홉이 발견되었습니다.',
    'show ip route로 경로를 확인하고 연결된 라우터의 실제 IP 주소와 다음 홉을 비교하세요.'
  ],

  'next-hop-no-response': [
    '인접 라우터의 연결 상태를 확인하세요.',
    '다음 홉 주소에 대응하는 활성 연결을 찾지 못했습니다.',
    '인접 인터페이스 주소와 활성화 상태를 확인한 뒤 ping으로 다음 홉을 검증하세요.'
  ],

  'connectivity-failed': [
    '출발지부터 목적지까지 통신 경로를 점검하세요.',
    '종단 간 통신 조건이 충족되지 않았습니다.',
    'show ip route와 ping을 사용해 각 구간을 확인하고 목적지 및 반환 경로가 모두 존재하는지 점검하세요.'
  ],

  'configuration-incomplete': [
    '업무의 필수 설정 조건을 확인하세요.',
    '아직 충족되지 않은 필수 설정이 있습니다.',
    'show running-config를 실행하고 업무에서 요구하는 주소, 경로 및 장비 설정을 비교하세요.'
  ],

  'configuration-not-saved': [
    '설정 저장 여부를 확인하세요.',
    '업무에 필요한 설정 저장 조건이 충족되지 않았습니다.',
    '필수 설정을 완료한 장비에서 copy running-config startup-config를 실행하세요.'
  ],

  'repeated-command-errors': [
    'CLI 명령어 문법을 확인하세요.',
    '최근 명령어에서 여러 오류가 발생했습니다.',
    '현재 CLI 모드를 확인하고 ? 또는 help로 사용 가능한 명령어를 점검하세요.'
  ],

  'last-connectivity-test-failed': [
    '최근 통신 테스트 결과를 확인하세요.',
    '마지막 통신 테스트가 실패했습니다.',
    '가까운 인터페이스부터 순서대로 ping을 실행하여 장애 구간을 좁혀 보세요.'
  ],

  'no-command-history': [
    '설정을 변경하기 전에 현재 상태를 점검하세요.',
    '아직 CLI 점검 기록이 없습니다.',
    'show ip interface brief와 show ip route로 현재 상태를 확인하세요.'
  ]
});

function location(finding) {
  if (finding.from && finding.to) {
    return [
      `${finding.from.device}/${finding.from.port}`,
      `${finding.to.device}/${finding.to.port}`
    ].join(' - ');
  }

  return [
    finding.hostId,
    finding.routerId,
    finding.interface,
    finding.destination
  ].filter(Boolean).join(' / ');
}

export function createLocalHint(context) {
  if (
    !context ||
    ![1, 2, 3].includes(context.hintLevel) ||
    !context.network?.evaluation ||
    !Array.isArray(context.findings)
  ) {
    return null;
  }

  const level = context.hintLevel;

  if (context.network.evaluation.missionSolved) {
    return '모든 업무 완료 조건을 충족했습니다. 업무 결과를 확인해 주세요.';
  }

  const findings = context.findings.filter(
    finding => Object.hasOwn(GUIDANCE, finding.type)
  );

  const specific = findings.filter(finding =>
    ![
      'connectivity-failed',
      'configuration-incomplete',
      'configuration-not-saved',
      'no-command-history'
    ].includes(finding.type)
  );

  const ordered = [
    ...specific,
    ...findings.filter(finding => !specific.includes(finding))
  ];

  const messages = new Set();

  for (const finding of ordered) {
    const text = GUIDANCE[finding.type][level - 1];

    const target = level >= 2
      ? location(finding)
      : '';

    messages.add(
      target ? `[${target}] ${text}` : text
    );

    if (messages.size >= (level === 1 ? 2 : 5)) {
      break;
    }
  }

  if (messages.size === 0) {
    messages.add(
      '업무 요구사항과 현재 네트워크 설정을 비교하고 통신 상태를 검증하세요.'
    );
  }

  return [...messages]
    .map((message, index) => `${index + 1}. ${message}`)
    .join('\n\n');
}

export function isOffline() {
  return globalThis.navigator?.onLine === false;
}