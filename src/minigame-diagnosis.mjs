export const DIAGNOSTIC_TOOLS = Object.freeze({
  interfaces: 'show ip interface brief',
  config: 'show running-config',
  routing: 'show ip route',
  ping: 'ping / connectivity test',
  dns: 'nslookup',
  logs: 'show logging'
});

export const REPAIR_ACTIONS = Object.freeze({
  enable: '비활성 인터페이스 활성화',
  cable: '불량 케이블 교체',
  address: 'IP 주소 및 서브넷 수정',
  gateway: '기본 게이트웨이 수정',
  route: '누락된 정적 경로 추가',
  wrongRoute: '잘못된 라우팅 경로 수정',
  dns: 'DNS 서버 설정 수정',
  vlan: '액세스 VLAN 설정 수정',
  acl: '잘못된 ACL 규칙 수정',
  duplicate: '중복 IP 주소 해소',
  duplex: '속도 및 듀플렉스 설정 정상화',
  dhcp: 'DHCP 주소 풀 확장'
});

const rawCases = [
  {
    id: 'interface-down',
    title: '서버망 연결 중단',
    report: '서버망 전체에 접근할 수 없습니다.',
    evidence: {
      interfaces: 'Gi0/0  192.168.10.1  up  up\nGi0/1  192.168.20.1  administratively down  down',
      config: 'interface Gi0/1\n ip address 192.168.20.1 255.255.255.0\n shutdown',
      routing: 'C 192.168.10.0/24 is directly connected, Gi0/0',
      ping: '192.168.20.10: 100% packet loss',
      dns: 'DNS resolution successful',
      logs: 'Gi0/1 changed state to administratively down'
    },
    repair: 'enable',
    essential: ['interfaces', 'config'],
    explanation: 'Gi0/1이 관리적으로 비활성화되어 있습니다. 인터페이스 설정 모드에서 no shutdown을 적용해야 합니다.'
  },
  {
    id: 'physical-link',
    title: '스위치 연결 장애',
    report: '특정 업무용 PC만 네트워크에서 연결이 끊겼습니다.',
    evidence: {
      interfaces: 'Gi0/3  unassigned  down  down',
      config: 'interface Gi0/3\n switchport mode access\n switchport access vlan 10\n no shutdown',
      routing: 'Gateway routing table: normal',
      ping: 'PC-03: unreachable\nOther PCs: reachable',
      dns: 'Other clients: resolution successful',
      logs: 'Gi0/3 physical link lost\nCable diagnostic: open circuit'
    },
    repair: 'cable',
    essential: ['interfaces', 'logs'],
    explanation: '인터페이스는 활성화되어 있지만 물리 링크가 끊어졌고 케이블 검사에서 단선이 확인되었습니다.'
  },
  {
    id: 'subnet-error',
    title: '신규 서버 통신 장애',
    report: '신규 서버가 같은 네트워크의 장비와 정상 통신하지 못합니다.',
    evidence: {
      interfaces: 'Gateway Gi0/1 192.168.20.1 up up',
      config: 'SERVER IP: 192.168.20.130/25\nRequired subnet: 192.168.20.0/24\nGateway: 192.168.20.1',
      routing: 'C 192.168.20.0/24 directly connected',
      ping: '192.168.20.1: unreachable',
      dns: 'DNS server unreachable',
      logs: 'Host gateway outside configured local subnet'
    },
    repair: 'address',
    essential: ['config', 'routing'],
    explanation: '서버의 /25 설정 때문에 게이트웨이가 로컬 서브넷 밖에 위치합니다. 요구사항에 맞는 /24로 수정해야 합니다.'
  },
  {
    id: 'gateway-error',
    title: '외부 네트워크 접속 불가',
    report: '사내 통신은 가능하지만 외부 서비스에 접속할 수 없습니다.',
    evidence: {
      interfaces: 'All relevant interfaces up/up',
      config: 'PC IP: 192.168.10.25/24\nGateway: 192.168.10.254\nActual router: 192.168.10.1',
      routing: 'S* 0.0.0.0/0 via 203.0.113.1',
      ping: '192.168.10.1: success\n192.168.10.254: failed\nExternal IP: failed',
      dns: 'External DNS server unreachable',
      logs: 'No ARP response from configured gateway'
    },
    repair: 'gateway',
    essential: ['config', 'ping'],
    explanation: 'PC의 기본 게이트웨이가 실제 라우터 주소와 다릅니다.'
  },
  {
    id: 'missing-route',
    title: '지사 네트워크 단절',
    report: '본사에서 지사 서버망에 접속할 수 없습니다.',
    evidence: {
      interfaces: 'WAN Gi0/1 10.0.0.1 up up',
      config: 'Remote network: 172.16.20.0/24\nNext hop: 10.0.0.2',
      routing: 'C 10.0.0.0/30 directly connected\nC 192.168.10.0/24 directly connected\nNo route to 172.16.20.0/24\nNo default route',
      ping: '10.0.0.2: success\n172.16.20.10: failed',
      dns: 'Branch hostname resolves correctly',
      logs: 'Destination network unreachable'
    },
    repair: 'route',
    essential: ['routing', 'ping'],
    explanation: '다음 홉에는 접근할 수 있지만 지사 네트워크에 대한 라우팅 경로가 누락되어 있습니다.'
  },
  {
    id: 'incorrect-route',
    title: '백업망 경로 오류',
    report: '백업 서버망으로 전달되는 패킷이 잘못된 경로로 이동합니다.',
    evidence: {
      interfaces: 'Gi0/1 10.0.0.1 up up\nGi0/2 10.0.1.1 up up',
      config: 'Expected next hop: 10.0.0.2\nip route 172.16.30.0 255.255.255.0 10.0.1.2',
      routing: 'S 172.16.30.0/24 via 10.0.1.2',
      ping: '10.0.0.2: success\n172.16.30.10: failed',
      dns: 'Resolution successful',
      logs: 'Packets forwarded toward incorrect WAN segment'
    },
    repair: 'wrongRoute',
    essential: ['routing', 'config'],
    explanation: '정적 경로의 다음 홉이 설계된 경로와 다릅니다.'
  },
  {
    id: 'dns-error',
    title: '웹 서비스 이름 조회 실패',
    report: 'IP 주소로는 접속되지만 도메인 이름으로 접속되지 않습니다.',
    evidence: {
      interfaces: 'All relevant interfaces up/up',
      config: 'Configured DNS: 192.168.10.99\nApproved DNS: 192.168.10.53',
      routing: 'All required routes present',
      ping: '192.168.10.53: success\nWeb server IP: success',
      dns: '192.168.10.99: query timed out\n192.168.10.53: resolution successful',
      logs: 'DNS query timeout'
    },
    repair: 'dns',
    essential: ['dns', 'config'],
    explanation: 'IP 연결은 정상이지만 잘못된 DNS 서버를 사용하고 있습니다.'
  },
  {
    id: 'vlan-error',
    title: '부서망 접속 장애',
    report: '개발부의 신규 PC가 개발부 서버에 접근하지 못합니다.',
    evidence: {
      interfaces: 'Gi0/5 up up',
      config: 'interface Gi0/5\n switchport mode access\n switchport access vlan 10\nRequired VLAN: 20',
      routing: 'VLAN 10 and VLAN 20 gateways operational',
      ping: 'Development gateway: failed',
      dns: 'DNS server unreachable from affected PC',
      logs: 'Client connected to unexpected access VLAN'
    },
    repair: 'vlan',
    essential: ['config', 'interfaces'],
    explanation: '개발부 PC의 액세스 포트가 잘못된 VLAN에 할당되었습니다.'
  },
  {
    id: 'acl-error',
    title: '업무 웹 서버 접근 차단',
    report: '서버는 정상 작동하지만 특정 부서에서 HTTPS 접속이 실패합니다.',
    evidence: {
      interfaces: 'All relevant interfaces up/up',
      config: 'ip access-list extended OFFICE-IN\n deny tcp 192.168.10.0 0.0.0.255 host 192.168.20.10 eq 443\n permit ip any any',
      routing: 'Required routes present',
      ping: '192.168.20.10: success\nTCP/443: failed',
      dns: 'Web server resolves correctly',
      logs: 'ACL OFFICE-IN denied approved HTTPS traffic'
    },
    repair: 'acl',
    essential: ['config', 'logs'],
    explanation: 'ACL이 허용되어야 하는 HTTPS 트래픽을 차단하고 있습니다. 해당 규칙을 정책에 맞게 수정해야 합니다.'
  },
  {
    id: 'duplicate-ip',
    title: '간헐적 업무망 연결 장애',
    report: '두 업무용 PC에서 번갈아 통신이 끊깁니다.',
    evidence: {
      interfaces: 'Affected switch ports up/up',
      config: 'PC-A: 192.168.10.50/24\nPC-B: 192.168.10.50/24',
      routing: 'Local subnet route present',
      ping: '192.168.10.50: intermittent replies',
      dns: 'DNS server operational',
      logs: 'Duplicate IPv4 address detected: 192.168.10.50\nARP mapping changes repeatedly'
    },
    repair: 'duplicate',
    essential: ['config', 'logs'],
    explanation: '두 PC가 동일한 IPv4 주소를 사용하고 있어 주소 충돌이 발생합니다.'
  },
  {
    id: 'duplex-error',
    title: '파일 전송 속도 저하',
    report: '연결은 유지되지만 파일 전송 속도가 비정상적으로 느립니다.',
    evidence: {
      interfaces: 'Gi0/2 up up',
      config: 'Switch port: 100 Mbps full duplex\nPeer: 100 Mbps half duplex',
      routing: 'Routing table normal',
      ping: 'Intermittent packet loss under load',
      dns: 'Resolution successful',
      logs: 'Increasing late collisions and frame errors'
    },
    repair: 'duplex',
    essential: ['config', 'logs'],
    explanation: '링크 양쪽의 듀플렉스 설정이 일치하지 않습니다. 양쪽 설정을 호환되도록 정상화해야 합니다.'
  },
  {
    id: 'dhcp-exhausted',
    title: '신규 직원 IP 할당 실패',
    report: '기존 직원은 정상 통신하지만 신규 직원의 PC가 IP를 할당받지 못합니다.',
    evidence: {
      interfaces: 'All relevant interfaces up/up',
      config: 'DHCP pool: 192.168.10.100-192.168.10.149\nActive leases: 50/50',
      routing: 'Gateway routes normal',
      ping: 'Existing clients: success\nNew client: no valid IPv4 lease',
      dns: 'Existing clients: resolution successful',
      logs: 'DHCP address pool exhausted'
    },
    repair: 'dhcp',
    essential: ['config', 'logs'],
    explanation: 'DHCP 주소 풀이 모두 사용되었습니다. 사용 가능한 주소 범위와 기존 예약을 확인하고 주소 풀을 확장해야 합니다.'
  }
];

export const DIAGNOSIS_CASES = Object.freeze(
  rawCases.map(item => Object.freeze({
    ...item,
    evidence: Object.freeze(item.evidence),
    essential: Object.freeze(item.essential)
  }))
);

export const DIAGNOSIS_DURATION = 60000;

function shuffle(values, random) {
  const result = [...values];

  for (let i = result.length - 1; i > 0; i--) {
    const value = random();

    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Invalid random value');
    }

    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export function generateDiagnosis(random = Math.random) {
  return shuffle(DIAGNOSIS_CASES, random)
    .slice(0, 5)
    .map(item => ({
      ...item,
      evidence: { ...item.evidence },
      essential: [...item.essential],
      options: shuffle([
        item.repair,
        ...shuffle(
          Object.keys(REPAIR_ACTIONS).filter(
            id => id !== item.repair
          ),
          random
        ).slice(0, 3)
      ], random)
    }));
}

export function createDiagnosisGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  const cases = generateDiagnosis(random);

  let round = 0;
  let phase = 'ready';
  let deadline = 0;
  let inspected = new Set();
  let mistakes = 0;
  let totalMistakes = 0;
  let solved = 0;
  let points = 0;
  let lastResult = null;

  const history = [];

  function current() {
    return cases[Math.min(round, cases.length - 1)];
  }

  function getState() {
    const item = current();

    return {
      phase,
      round: Math.min(round + 1, cases.length),
      totalRounds: cases.length,
      incident: {
        id: item.id,
        title: item.title,
        report: item.report,
        options: [...item.options]
      },
      evidence: Object.fromEntries(
        [...inspected].map(id => [id, item.evidence[id]])
      ),
      inspections: inspected.size,
      mistakes,
      totalMistakes,
      solved,
      remainingMs: phase === 'diagnosis'
        ? Math.max(0, deadline - now())
        : 0,
      score: Math.min(100, Math.round(points / 5)),
      lastResult: lastResult ? { ...lastResult } : null,
      history: history.map(item => ({ ...item }))
    };
  }

  function startRound() {
    if (phase !== 'ready' && phase !== 'result') return false;
    if (round >= cases.length) return false;

    inspected = new Set();
    mistakes = 0;
    lastResult = null;
    deadline = now() + DIAGNOSIS_DURATION;
    phase = 'diagnosis';

    return true;
  }

  function finish(success, timedOut = false) {
    if (phase !== 'diagnosis') return false;

    const item = current();

    const essentialCount = item.essential.filter(
      id => inspected.has(id)
    ).length;

    const unnecessary = [...inspected].filter(
      id => !item.essential.includes(id)
    ).length;

    const earned = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          (success ? 70 : 0) +
          20 * essentialCount / item.essential.length +
          (success
            ? 10 * Math.max(0, deadline - now()) / DIAGNOSIS_DURATION
            : 0) -
          unnecessary * 2 -
          mistakes * 15
        )
      )
    );

    points += earned;
    totalMistakes += mistakes;

    if (success) solved++;

    lastResult = {
      id: item.id,
      title: item.title,
      success,
      timedOut,
      earned,
      mistakes,
      inspections: inspected.size,
      essentialCount,
      unnecessary,
      correctRepair: REPAIR_ACTIONS[item.repair],
      explanation: item.explanation
    };

    history.push({ ...lastResult });

    round++;

    phase = round >= cases.length
      ? 'finished'
      : 'result';

    return true;
  }

  function checkDeadline() {
    if (now() < deadline) return true;

    finish(false, true);
    return false;
  }

  function inspect(id) {
    if (phase !== 'diagnosis') {
      return { success: false, reason: 'inactive' };
    }

    if (!checkDeadline()) {
      return { success: false, reason: 'timeout' };
    }

    if (!Object.hasOwn(DIAGNOSTIC_TOOLS, id)) {
      return { success: false, reason: 'invalid-tool' };
    }

    const repeated = inspected.has(id);

    inspected.add(id);

    return {
      success: true,
      repeated,
      output: current().evidence[id]
    };
  }

  function repair(id) {
    if (phase !== 'diagnosis') {
      return { success: false, reason: 'inactive' };
    }

    if (!checkDeadline()) {
      return { success: false, reason: 'timeout' };
    }

    if (!current().options.includes(id)) {
      return { success: false, reason: 'invalid-action' };
    }

    if (id === current().repair) {
      finish(true);

      return {
        success: true,
        repaired: true
      };
    }

    mistakes++;

    if (mistakes >= 3) {
      finish(false);
    }

    return {
      success: true,
      repaired: false,
      remainingAttempts: Math.max(0, 3 - mistakes)
    };
  }

  function tick() {
    if (phase === 'diagnosis' && now() >= deadline) {
      return finish(false, true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    inspect,
    repair,
    tick
  });
}

export function createDiagnosisController({
  container,
  complete,
  cancel
}) {
  const game = createDiagnosisGame();

  let disposed = false;
  let submitted = false;
  let timer = null;
  let feedback = '';
  let selectedRepair = null;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  function button(text, action, className = 'diagnosis-button') {
    const element = node('button', text, className);
    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'diagnosis-game');
  const header = node('div', '', 'diagnosis-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const timerLabel = node('span');

  header.append(roundLabel, scoreLabel, timerLabel);

  const content = node('div', '', 'diagnosis-content');

  root.append(header, content);
  container.appendChild(root);

  function updateTimer() {
    const state = game.getState();

    timerLabel.textContent = state.phase === 'diagnosis'
      ? `${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    timerLabel.dataset.urgent = String(
      state.phase === 'diagnosis' &&
      state.remainingMs <= 10000
    );
  }

  function startRound() {
    feedback = '';
    selectedRepair = null;

    game.startRound();
    render();
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `INCIDENT ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent = `${state.score}점`;

    content.replaceChildren();

    if (state.phase === 'ready') {
      content.append(
        node('h2', '긴급 장애 대응 센터'),
        node('p', '무작위로 발생하는 5개의 네트워크 장애를 해결하세요.'),
        node('p', '진단 명령으로 상태를 확인하고 적절한 복구 작업을 선택하세요.'),
        node('p', '장애당 60초이며 잘못된 복구 작업은 최대 3회까지 허용됩니다.'),
        node('p', '필요한 증거를 확인하고 불필요한 점검을 줄이면 높은 점수를 얻습니다.'),
        button('장애 대응 시작', startRound)
      );
    }

    if (state.phase === 'diagnosis') {
      const incident = node('section', '', 'diagnosis-incident');

      incident.append(
        node('strong', '● INCIDENT ALERT'),
        node('h3', state.incident.title),
        node('p', state.incident.report),
        node('p', `점검 ${state.inspections}회 · 남은 복구 기회 ${3 - state.mistakes}회`)
      );

      content.appendChild(incident);

      const tools = node('div', '', 'diagnosis-tools');

      for (const [id, label] of Object.entries(DIAGNOSTIC_TOOLS)) {
        const control = button(label, () => {
          const result = game.inspect(id);

          feedback = result.success
            ? '진단 결과를 확인하세요.'
            : '점검할 수 없습니다.';

          render();
        }, 'diagnosis-tool');

        control.dataset.checked = String(
          Object.hasOwn(state.evidence, id)
        );

        tools.appendChild(control);
      }

      content.append(
        node('h3', '진단 명령'),
        tools
      );

      const terminal = node('div', '', 'diagnosis-terminal');

      if (state.inspections === 0) {
        terminal.appendChild(
          node('p', '진단 명령을 선택하면 결과가 표시됩니다.')
        );
      }

      for (const [id, output] of Object.entries(state.evidence)) {
        terminal.append(
          node('strong', `NOC> ${DIAGNOSTIC_TOOLS[id]}`),
          node('pre', output)
        );
      }

      content.append(
        terminal,
        node('h3', '복구 작업 선택')
      );

      for (const id of state.incident.options) {
        const control = button(REPAIR_ACTIONS[id], () => {
          selectedRepair = id;
          feedback = '선택한 복구 작업을 확인하세요.';
          render();
        });

        control.dataset.selected = String(
          selectedRepair === id
        );

        content.appendChild(control);
      }

      const apply = button('선택한 복구 작업 적용', () => {
        if (!selectedRepair) return;

        const result = game.repair(selectedRepair);

        feedback = result.repaired
          ? '서비스가 정상화되었습니다.'
          : '장애가 해결되지 않았습니다. 진단 결과를 다시 확인하세요.';

        selectedRepair = null;
        render();
      });

      apply.disabled = !selectedRepair;

      const message = node(
        'p',
        feedback || '장애 원인을 조사하세요.',
        'diagnosis-feedback'
      );

      message.setAttribute('role', 'status');

      content.append(apply, message);
    }

    if (state.phase === 'result' || state.phase === 'finished') {
      const result = state.lastResult;
      const report = node('section', '', 'diagnosis-result');

      report.dataset.success = String(result.success);

      report.append(
        node('h3',
          result.success
            ? '서비스 정상화 완료'
            : result.timedOut
              ? '대응 시간 초과'
              : '장애 복구 실패'
        ),
        node('p', `올바른 복구: ${result.correctRepair}`),
        node('p', result.explanation),
        node('p', `핵심 증거 ${result.essentialCount}/2`),
        node('p', `불필요한 점검 ${result.unnecessary}회`),
        node('p', `잘못된 복구 ${result.mistakes}회`),
        node('strong', `획득 점수 ${result.earned}점`)
      );

      content.appendChild(report);

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 장애 대응', startRound)
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node('p', `장애 해결 ${state.solved}/5`),
          node('p', `전체 복구 실수 ${state.totalMistakes}회`)
        );

        const review = node('details', '', 'diagnosis-review');

        review.appendChild(
          node('summary', '전체 장애 대응 기록')
        );

        for (const item of state.history) {
          const entry = node('article');

          entry.append(
            node('strong', `${item.success ? '✓' : '✗'} ${item.title}`),
            node('p', item.correctRepair),
            node('p', item.explanation),
            node('p', `${item.earned}점`)
          );

          review.appendChild(entry);
        }

        content.append(
          review,
          button('결과 확인 및 보상 받기', () => {
            submitted = true;
            complete(state.score);
          })
        );
      }
    }

    content.appendChild(
      button('활동 그만두기', () => cancel())
    );

    updateTimer();
  }

  timer = setInterval(() => {
    if (disposed) return;

    if (game.tick()) render();
    else updateTimer();
  }, 100);

  try {
    render();
  } catch (error) {
    disposed = true;
    clearInterval(timer);
    root.remove();
    throw error;
  }

  return {
    dispose() {
      if (disposed) return;

      disposed = true;
      clearInterval(timer);
      timer = null;
      root.remove();
    }
  };
}