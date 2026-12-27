const layouts = [
  {
    name: '기본 사내 네트워크',
    duration: 45000,
    devices: [
      ['R1', '라우터', 'router', 50, 12],
      ['SW1', '스위치', 'switch', 50, 45],
      ['PC1', '업무용 PC', 'pc', 20, 83],
      ['SRV1', '파일 서버', 'server', 80, 83]
    ],
    links: [
      ['R1', 'SW1', 'ethernet'],
      ['SW1', 'PC1', 'ethernet'],
      ['SW1', 'SRV1', 'ethernet']
    ]
  },
  {
    name: '부서별 네트워크 확장',
    duration: 60000,
    devices: [
      ['R1', '라우터', 'router', 50, 10],
      ['SW1', '영업부 스위치', 'switch', 25, 45],
      ['SW2', '개발부 스위치', 'switch', 75, 45],
      ['PC1', '영업부 PC', 'pc', 10, 83],
      ['PC2', '개발부 PC', 'pc', 60, 83],
      ['SRV1', '개발 서버', 'server', 90, 83]
    ],
    links: [
      ['R1', 'SW1', 'ethernet'],
      ['R1', 'SW2', 'ethernet'],
      ['SW1', 'PC1', 'ethernet'],
      ['SW2', 'PC2', 'ethernet'],
      ['SW2', 'SRV1', 'ethernet']
    ]
  },
  {
    name: '본사 백본 네트워크',
    duration: 75000,
    devices: [
      ['R1', '경계 라우터', 'router', 50, 8],
      ['CORE', '코어 스위치', 'switch', 50, 30],
      ['SW1', '액세스 스위치 A', 'switch', 25, 55],
      ['SW2', '액세스 스위치 B', 'switch', 75, 55],
      ['PC1', '업무용 PC A', 'pc', 10, 88],
      ['SRV1', '업무 서버', 'server', 40, 88],
      ['PC2', '업무용 PC B', 'pc', 70, 88],
      ['SRV2', '백업 서버', 'server', 92, 88]
    ],
    links: [
      ['R1', 'CORE', 'ethernet'],
      ['CORE', 'SW1', 'fiber'],
      ['CORE', 'SW2', 'fiber'],
      ['SW1', 'PC1', 'ethernet'],
      ['SW1', 'SRV1', 'ethernet'],
      ['SW2', 'PC2', 'ethernet'],
      ['SW2', 'SRV2', 'ethernet']
    ]
  }
];

export const CABLE_TYPES = Object.freeze({
  ethernet: 'UTP 이더넷',
  fiber: '광케이블'
});

export const CABLING_ROUNDS = Object.freeze(
  layouts.map(layout => Object.freeze({
    name: layout.name,
    duration: layout.duration,
    devices: Object.freeze(
      layout.devices.map(device => Object.freeze(device))
    ),
    links: Object.freeze(
      layout.links.map(link => Object.freeze(link))
    )
  }))
);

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

export function generateCablingRound(index, random = Math.random) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= CABLING_ROUNDS.length
  ) throw new RangeError('Invalid round');

  const layout = CABLING_ROUNDS[index];

  const devices = layout.devices.map(
    ([id, name, type, x, y]) => {
      const related = layout.links.filter(
        link => link[0] === id || link[1] === id
      );

      const counts = {
        ethernet: 0,
        fiber: 0
      };

      const ports = related.map(link => {
        const medium = link[2];
        const number = ++counts[medium];

        const label = medium === 'fiber'
          ? `SFP${number}`
          : `Gi0/${number}`;

        return {
          id: `${id}:${label}`,
          label,
          medium,
          deviceId: id
        };
      });

      return {
        id,
        name,
        type,
        x,
        y,
        ports: shuffle(ports, random)
      };
    }
  );

  return {
    name: layout.name,
    duration: layout.duration,
    devices,
    links: layout.links.map(([from, to, medium]) => ({
      from,
      to,
      medium
    }))
  };
}

export function createCablingGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  let round = 0;
  let phase = 'ready';
  let layout = null;
  let deadline = 0;
  let connections = [];
  let mistakes = 0;
  let totalMistakes = 0;
  let completedRounds = 0;
  let totalCorrect = 0;
  let points = 0;
  let lastResult = null;

  function getPort(id) {
    return layout?.devices
      .flatMap(device => device.ports)
      .find(port => port.id === id);
  }

  function isOccupied(id) {
    return connections.some(
      link => link.from === id || link.to === id
    );
  }

  function isCorrectLink(link) {
    const from = getPort(link.from);
    const to = getPort(link.to);

    if (!from || !to) return false;

    return layout.links.some(required =>
      required.medium === link.medium &&
      (
        (
          required.from === from.deviceId &&
          required.to === to.deviceId
        ) ||
        (
          required.to === from.deviceId &&
          required.from === to.deviceId
        )
      )
    );
  }

  function countCorrect() {
    const matched = new Set();

    for (const link of connections) {
      if (!isCorrectLink(link)) continue;

      const from = getPort(link.from).deviceId;
      const to = getPort(link.to).deviceId;

      matched.add(
        `${[from, to].sort().join(':')}:${link.medium}`
      );
    }

    return matched.size;
  }

  function getState() {
    return {
      phase,
      round: Math.min(round + 1, CABLING_ROUNDS.length),
      totalRounds: CABLING_ROUNDS.length,

      layout: layout ? {
        name: layout.name,
        duration: layout.duration,
        devices: layout.devices.map(device => ({
          ...device,
          ports: device.ports.map(port => ({
            ...port,
            occupied: isOccupied(port.id)
          }))
        })),
        links: layout.links.map(link => ({ ...link }))
      } : null,

      connections: connections.map(link => ({
        ...link,
        correct: isCorrectLink(link)
      })),

      correct: layout ? countCorrect() : 0,
      required: layout?.links.length ?? 0,

      remainingMs: phase === 'wiring'
        ? Math.max(0, deadline - now())
        : 0,

      mistakes,
      totalMistakes,
      completedRounds,
      totalCorrect,

      score: Math.min(
        100,
        Math.max(0, Math.round(points / 3))
      ),

      lastResult: lastResult ? { ...lastResult } : null
    };
  }

  function startRound() {
    if (phase !== 'ready' && phase !== 'result') return false;
    if (round >= CABLING_ROUNDS.length) return false;

    layout = generateCablingRound(round, random);
    connections = [];
    mistakes = 0;
    deadline = now() + layout.duration;
    phase = 'wiring';

    return true;
  }

  function finishRound(timedOut = false) {
    if (phase !== 'wiring') return false;

    const correct = countCorrect();
    const incorrect = connections.filter(
      link => !isCorrectLink(link)
    ).length;

    const perfect =
      !timedOut &&
      correct === layout.links.length &&
      incorrect === 0;

    const remaining = timedOut
      ? 0
      : Math.max(0, deadline - now());

    const earned = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          85 * correct / layout.links.length +
          (perfect ? 10 : 0) +
          (perfect ? 5 * remaining / layout.duration : 0) -
          mistakes * 3 -
          incorrect * 5
        )
      )
    );

    points += earned;
    totalCorrect += correct;
    totalMistakes += mistakes;

    if (perfect) completedRounds++;

    lastResult = {
      correct,
      required: layout.links.length,
      incorrect,
      mistakes,
      perfect,
      timedOut,
      earned
    };

    round++;

    phase = round >= CABLING_ROUNDS.length
      ? 'finished'
      : 'result';

    return true;
  }

  function checkDeadline() {
    if (now() < deadline) return true;

    finishRound(true);
    return false;
  }

  function connect(fromId, toId, medium) {
    if (phase !== 'wiring') {
      return { success: false, reason: 'inactive' };
    }

    if (!checkDeadline()) {
      return { success: false, reason: 'timeout' };
    }

    const from = getPort(fromId);
    const to = getPort(toId);

    if (
      !from ||
      !to ||
      !Object.hasOwn(CABLE_TYPES, medium)
    ) {
      return { success: false, reason: 'invalid-port' };
    }

    if (from.deviceId === to.deviceId) {
      mistakes++;
      return { success: false, reason: 'same-device' };
    }

    if (isOccupied(fromId) || isOccupied(toId)) {
      return { success: false, reason: 'occupied' };
    }

    if (from.medium !== medium || to.medium !== medium) {
      mistakes++;
      return { success: false, reason: 'wrong-medium' };
    }

    const link = {
      from: fromId,
      to: toId,
      medium
    };

    const correct = isCorrectLink(link);

    if (!correct) mistakes++;

    connections.push(link);

    return {
      success: true,
      correct
    };
  }

  function disconnect(portId) {
    if (phase !== 'wiring') return false;
    if (!checkDeadline()) return false;

    const index = connections.findIndex(
      link => link.from === portId || link.to === portId
    );

    if (index < 0) return false;

    connections.splice(index, 1);

    return true;
  }

  function submit() {
    if (phase !== 'wiring') return false;
    if (!checkDeadline()) return false;

    return finishRound();
  }

  function tick() {
    if (phase === 'wiring' && now() >= deadline) {
      return finishRound(true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    connect,
    disconnect,
    submit,
    tick
  });
}

export function createCablingController({
  container,
  complete,
  cancel
}) {
  const game = createCablingGame();

  let disposed = false;
  let submitted = false;
  let timer = null;
  let selectedPort = null;
  let medium = 'ethernet';
  let feedback = '';

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  function button(text, action, className = 'cabling-action') {
    const element = node('button', text, className);
    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'cabling-game');
  const header = node('div', '', 'cabling-header');
  const timerLabel = node('span');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');

  header.append(roundLabel, scoreLabel, timerLabel);

  const content = node('div', '', 'cabling-content');

  root.append(header, content);
  container.appendChild(root);

  function updateTimer() {
    const state = game.getState();

    timerLabel.textContent = state.phase === 'wiring'
      ? `${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    timerLabel.dataset.urgent = String(
      state.phase === 'wiring' &&
      state.remainingMs <= 5000
    );
  }

  function selectPort(port) {
    if (port.occupied) {
      game.disconnect(port.id);
      selectedPort = null;
      feedback = '케이블 연결을 해제했습니다.';
      render();
      return;
    }

    if (!selectedPort) {
      selectedPort = port.id;
      feedback = '연결할 상대 포트를 선택하세요.';
      render();
      return;
    }

    if (selectedPort === port.id) {
      selectedPort = null;
      feedback = '포트 선택을 취소했습니다.';
      render();
      return;
    }

    const result = game.connect(
      selectedPort,
      port.id,
      medium
    );

    selectedPort = null;

    if (result.success) {
      feedback = result.correct
        ? '올바른 연결입니다.'
        : '요구사항과 다른 연결입니다.';
    } else {
      feedback = ({
        'same-device': '같은 장비의 포트끼리 연결할 수 없습니다.',
        'wrong-medium': '케이블과 포트의 종류가 일치하지 않습니다.',
        occupied: '이미 사용 중인 포트입니다.',
        timeout: '시간이 초과되었습니다.'
      })[result.reason] ?? '연결할 수 없습니다.';
    }

    render();
  }

  function drawTopology(state) {
    const svgNS = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(svgNS, 'svg');

    svg.setAttribute('viewBox', '0 0 600 330');
    svg.setAttribute('class', 'cabling-topology');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '현재 네트워크 연결 상태');

    function shape(tag, attrs, text = '') {
      const element = document.createElementNS(svgNS, tag);

      for (const [key, value] of Object.entries(attrs)) {
        element.setAttribute(key, String(value));
      }

      if (text) element.textContent = text;

      svg.appendChild(element);

      return element;
    }

    const positions = new Map(
      state.layout.devices.map(device => [
        device.id,
        {
          x: 30 + device.x * 5.4,
          y: 15 + device.y * 3
        }
      ])
    );

    const ports = new Map(
      state.layout.devices.flatMap(device =>
        device.ports.map(port => [port.id, port])
      )
    );

    for (const link of state.connections) {
      const from = positions.get(
        ports.get(link.from).deviceId
      );

      const to = positions.get(
        ports.get(link.to).deviceId
      );

      shape('line', {
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        stroke: link.correct ? '#81d5ad' : '#ee8990',
        'stroke-width': 3,
        'stroke-dasharray': link.medium === 'fiber'
          ? '7 4'
          : 'none'
      });
    }

    for (const device of state.layout.devices) {
      const position = positions.get(device.id);

      const colors = {
        router: '#527ca4',
        switch: '#466b68',
        pc: '#69628c',
        server: '#7b6549'
      };

      shape('rect', {
        x: position.x - 24,
        y: position.y - 13,
        width: 48,
        height: 26,
        rx: 5,
        fill: colors[device.type],
        stroke: '#c3d5e6'
      });

      shape('text', {
        x: position.x,
        y: position.y + 4,
        fill: '#ffffff',
        'font-size': 11,
        'text-anchor': 'middle'
      }, device.id);
    }

    return svg;
  }

  function startRound() {
    selectedPort = null;
    feedback = '';
    medium = 'ethernet';

    game.startRound();
    render();
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `ROUND ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent = `${state.score}점`;

    content.replaceChildren();

    if (state.phase === 'ready') {
      content.append(
        node('h2', '서버실 케이블 연결'),
        node('p', '요구사항에 맞게 네트워크 장비의 포트를 연결하세요.'),
        node('p', '케이블 종류를 선택하고 두 포트를 차례대로 누르면 연결됩니다. 연결된 포트를 누르면 해제됩니다.'),
        node('p', '총 3라운드이며 마지막 라운드에서는 광케이블도 사용합니다.'),
        button('작업 시작', startRound)
      );
    }

    if (state.phase === 'wiring') {
      content.append(
        node('h3', state.layout.name),
        node('p', `정상 연결 ${state.correct}/${state.required} · 실수 ${state.mistakes}회`),
        drawTopology(state)
      );

      const requirements = node(
        'details',
        '',
        'cabling-requirements'
      );

      requirements.open = true;

      requirements.appendChild(
        node('summary', '네트워크 연결 요구사항')
      );

      for (const link of state.layout.links) {
        requirements.appendChild(
          node(
            'p',
            `${link.from} ↔ ${link.to} : ${CABLE_TYPES[link.medium]}`
          )
        );
      }

      content.appendChild(requirements);

      const tools = node('div', '', 'cabling-tools');

      for (const [id, name] of Object.entries(CABLE_TYPES)) {
        const tool = button(name, () => {
          medium = id;
          selectedPort = null;
          render();
        });

        tool.dataset.selected = String(medium === id);

        tools.appendChild(tool);
      }

      content.appendChild(tools);

      const deviceGrid = node(
        'div',
        '',
        'cabling-devices'
      );

      for (const device of state.layout.devices) {
        const card = node(
          'section',
          '',
          'cabling-device'
        );

        card.append(
          node('strong', device.id),
          node('p', device.name)
        );

        const ports = node('div', '', 'cabling-ports');

        for (const port of device.ports) {
          const control = button(
            `${port.occupied ? '●' : '○'} ${port.label}`,
            () => selectPort(port),
            'cabling-port'
          );

          control.dataset.medium = port.medium;
          control.dataset.occupied = String(port.occupied);
          control.dataset.selected = String(
            selectedPort === port.id
          );

          control.setAttribute(
            'aria-label',
            `${device.id} ${port.label} ${port.occupied ? '연결됨' : '비어 있음'}`
          );

          ports.appendChild(control);
        }

        card.appendChild(ports);
        deviceGrid.appendChild(card);
      }

      const message = node(
        'p',
        feedback || '케이블 종류와 포트를 선택하세요.',
        'cabling-feedback'
      );

      message.setAttribute('role', 'status');

      content.append(
        deviceGrid,
        message,
        button('연결 검사 및 제출', () => {
          game.submit();
          render();
        })
      );
    }

    if (state.phase === 'result' || state.phase === 'finished') {
      const result = state.lastResult;

      content.append(
        node(
          'h3',
          result.perfect
            ? '네트워크 연결 성공!'
            : result.timedOut
              ? '작업 시간 초과'
              : '연결 검사 완료'
        ),
        node('p', `정상 연결 ${result.correct}/${result.required}`),
        node('p', `잘못된 연결 ${result.incorrect}개`),
        node('p', `실수 ${result.mistakes}회`),
        node('strong', `획득 점수 ${result.earned}점`)
      );

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 작업', startRound)
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node('p', `정상 연결 ${state.totalCorrect}/15`),
          node('p', `완료 라운드 ${state.completedRounds}/3`),
          node('p', `전체 실수 ${state.totalMistakes}회`),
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