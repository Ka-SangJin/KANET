export const SECURITY_ACTIONS = Object.freeze({
  approve: '출입 승인',
  deny: '출입 거부',
  verify: '담당자 확인 요청'
});

export const SECURITY_CHECKS = Object.freeze({
  identity: '신분증 확인',
  appointment: '방문 예약 조회',
  permission: '출입 권한 조회',
  notice: '보안 공지 확인'
});

export const SECURITY_POLICY = Object.freeze([
  '유효한 신분증과 방문 예약을 확인해야 합니다.',
  '신분증 위조, 출입 금지 또는 명시적 권한 거부 시 출입을 거부합니다.',
  '예약 누락, 정보 불일치 또는 권한 확인이 필요한 경우 담당자에게 확인합니다.',
  '서버실은 별도의 출입 승인이 필요합니다.',
  '동행이 필요한 방문객은 담당자가 도착해야 출입할 수 있습니다.',
  '모든 조건이 충족된 경우에만 출입을 승인합니다.'
]);

const rows = [
  ['client', '김도윤', '거래처 직원', '회의실',
    'valid', 'confirmed', 'allowed', 'clear'],
  ['engineer', '이서준', '장비 유지보수 기사', '서버실',
    'valid', 'confirmed', 'allowed', 'clear'],
  ['delivery', '박지훈', '배송 기사', '로비',
    'valid', 'confirmed', 'allowed', 'clear'],
  ['interview', '최유진', '면접 지원자', '회의실',
    'valid', 'confirmed', 'allowed', 'clear'],
  ['partner', '정하준', '협력업체 직원', '사무실',
    'valid', 'confirmed', 'allowed', 'clear'],
  ['fake-id', '한지민', '외부 방문객', '사무실',
    'forged', 'confirmed', 'allowed', 'clear'],
  ['blocked', '오현우', '전 협력업체 직원', '서버실',
    'valid', 'confirmed', 'allowed', 'blocked'],
  ['restricted', '강민준', '외부 방문객', '서버실',
    'valid', 'confirmed', 'denied', 'clear'],
  ['expired', '윤서연', '유지보수 기사', '서버실',
    'expired', 'confirmed', 'allowed', 'clear'],
  ['unregistered', '임지호', '거래처 직원', '회의실',
    'valid', 'missing', 'allowed', 'clear'],
  ['name-mismatch', '송지우', '외부 강사', '회의실',
    'mismatch', 'confirmed', 'allowed', 'clear'],
  ['pending-access', '신도현', '장비 설치 기사', '서버실',
    'valid', 'confirmed', 'pending', 'clear'],
  ['escort', '권서현', '신규 협력업체 직원', '사무실',
    'valid', 'confirmed', 'allowed', 'escort'],
  ['rescheduled', '조민재', '거래처 직원', '회의실',
    'valid', 'changed', 'allowed', 'clear'],
  ['cancelled', '황유나', '외부 방문객', '사무실',
    'valid', 'cancelled', 'allowed', 'clear'],
  ['missing-id', '문지환', '외부 방문객', '회의실',
    'missing', 'confirmed', 'allowed', 'clear']
];

const descriptions = {
  identity: {
    valid: '유효한 신분증이며 방문객 정보와 일치합니다.',
    forged: '위조된 신분증으로 확인되었습니다.',
    expired: '신분증 유효기간이 만료되었습니다.',
    mismatch: '신분증과 제출한 방문객 정보가 일치하지 않습니다.',
    missing: '신분증을 제시하지 못했습니다.'
  },
  appointment: {
    confirmed: '정상적인 방문 예약이 확인되었습니다.',
    missing: '등록된 방문 예약이 없습니다.',
    changed: '방문 일정이 변경되어 재확인이 필요합니다.',
    cancelled: '방문 예약이 취소되었습니다.'
  },
  permission: {
    allowed: '요청 구역에 대한 출입 권한이 확인되었습니다.',
    denied: '요청 구역에 대한 출입 권한이 명시적으로 거부되었습니다.',
    pending: '출입 권한 승인이 완료되지 않았습니다.'
  },
  notice: {
    clear: '별도의 보안 제한 사항이 없습니다.',
    blocked: '출입 금지 대상자로 등록되어 있습니다.',
    escort: '담당자 동행이 필요하며 아직 도착하지 않았습니다.'
  }
};

export function evaluateVisitor(visitor) {
  if (!visitor) return null;

  for (const key of Object.keys(SECURITY_CHECKS)) {
    if (!Object.hasOwn(descriptions[key], visitor[key])) {
      return null;
    }
  }

  if (
    visitor.identity === 'forged' ||
    visitor.identity === 'expired' ||
    visitor.appointment === 'cancelled' ||
    visitor.permission === 'denied' ||
    visitor.notice === 'blocked'
  ) return 'deny';

  if (
    visitor.identity !== 'valid' ||
    visitor.appointment !== 'confirmed' ||
    visitor.permission !== 'allowed' ||
    visitor.notice !== 'clear'
  ) return 'verify';

  return 'approve';
}

export const VISITOR_CASES = Object.freeze(
  rows.map(([
    id, name, occupation, destination,
    identity, appointment, permission, notice
  ]) => {
    const visitor = {
      id,
      name,
      occupation,
      destination,
      identity,
      appointment,
      permission,
      notice
    };

    return Object.freeze({
      ...visitor,
      decision: evaluateVisitor(visitor)
    });
  })
);

export const SECURITY_DURATION = 30000;
export const SECURITY_ROUNDS = 10;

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

export function generateVisitors(random = Math.random) {
  const groups = {
    approve: 4,
    deny: 3,
    verify: 3
  };

  const selected = [];

  for (const [decision, count] of Object.entries(groups)) {
    selected.push(
      ...shuffle(
        VISITOR_CASES.filter(v => v.decision === decision),
        random
      ).slice(0, count)
    );
  }

  return shuffle(selected, random).map(v => ({ ...v }));
}

export function createSecurityGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  const visitors = generateVisitors(random);

  let round = 0;
  let phase = 'ready';
  let deadline = 0;
  let checked = new Set();
  let points = 0;
  let correct = 0;
  let breaches = 0;
  let falseDenials = 0;
  let timeouts = 0;
  let lastResult = null;

  const history = [];

  function current() {
    return visitors[Math.min(round, visitors.length - 1)];
  }

  function getState() {
    const visitor = current();

    return {
      phase,
      round: Math.min(round + 1, visitors.length),
      totalRounds: visitors.length,

      visitor: {
        id: visitor.id,
        name: visitor.name,
        occupation: visitor.occupation,
        destination: visitor.destination
      },

      evidence: Object.fromEntries(
        [...checked].map(key => [
          key,
          descriptions[key][visitor[key]]
        ])
      ),

      checks: checked.size,

      remainingMs: phase === 'inspection'
        ? Math.max(0, deadline - now())
        : 0,

      score: Math.max(
        0,
        Math.min(100, Math.round(points / SECURITY_ROUNDS))
      ),

      correct,
      breaches,
      falseDenials,
      timeouts,

      lastResult: lastResult ? { ...lastResult } : null,
      history: history.map(item => ({ ...item }))
    };
  }

  function startRound() {
    if (phase !== 'ready' && phase !== 'result') return false;
    if (round >= visitors.length) return false;

    checked = new Set();
    lastResult = null;
    deadline = now() + SECURITY_DURATION;
    phase = 'inspection';

    return true;
  }

  function finish(action, timedOut = false) {
    if (phase !== 'inspection') return false;

    const visitor = current();

    const success =
      !timedOut && action === visitor.decision;

    const breach =
      !timedOut &&
      action === 'approve' &&
      visitor.decision !== 'approve';

    const falseDenial =
      !timedOut &&
      action === 'deny' &&
      visitor.decision === 'approve';

    const remaining = Math.max(0, deadline - now());

    let earned = 0;

    if (success) {
      earned = Math.round(
        55 +
        35 * checked.size / 4 +
        10 * remaining / SECURITY_DURATION
      );

      correct++;
    } else if (breach) {
      earned = -25;
      breaches++;
    } else if (falseDenial) {
      earned = 0;
      falseDenials++;
    } else if (!timedOut) {
      earned = Math.round(15 * checked.size / 4);
    }

    if (timedOut) timeouts++;

    points += earned;

    lastResult = {
      id: visitor.id,
      name: visitor.name,
      destination: visitor.destination,
      action,
      expected: visitor.decision,
      success,
      breach,
      falseDenial,
      timedOut,
      checks: checked.size,
      earned,
      explanation: Object.keys(SECURITY_CHECKS)
        .map(key => descriptions[key][visitor[key]])
        .join(' ')
    };

    history.push({ ...lastResult });

    round++;

    phase = round >= visitors.length
      ? 'finished'
      : 'result';

    return true;
  }

  function checkDeadline() {
    if (now() < deadline) return true;

    finish(null, true);
    return false;
  }

  function inspect(key) {
    if (phase !== 'inspection') {
      return { success: false, reason: 'inactive' };
    }

    if (!checkDeadline()) {
      return { success: false, reason: 'timeout' };
    }

    if (!Object.hasOwn(SECURITY_CHECKS, key)) {
      return { success: false, reason: 'invalid-check' };
    }

    const repeated = checked.has(key);

    checked.add(key);

    return {
      success: true,
      repeated,
      output: descriptions[key][current()[key]]
    };
  }

  function decide(action) {
    if (phase !== 'inspection') {
      return { success: false, reason: 'inactive' };
    }

    if (!checkDeadline()) {
      return { success: false, reason: 'timeout' };
    }

    if (!Object.hasOwn(SECURITY_ACTIONS, action)) {
      return { success: false, reason: 'invalid-action' };
    }

    finish(action);

    return {
      success: true,
      correct: lastResult.success,
      breach: lastResult.breach
    };
  }

  function tick() {
    if (phase === 'inspection' && now() >= deadline) {
      return finish(null, true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    inspect,
    decide,
    tick
  });
}

export function createSecurityController({
  container,
  complete,
  cancel
}) {
  const game = createSecurityGame();

  let disposed = false;
  let submitted = false;
  let selected = null;
  let timer = null;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);

    element.textContent = text;
    element.className = className;

    return element;
  }

  function button(text, action, className = 'security-button') {
    const element = node('button', text, className);

    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'security-game');
  const header = node('div', '', 'security-header');

  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const timerLabel = node('span');

  header.append(roundLabel, scoreLabel, timerLabel);

  const content = node('div', '', 'security-content');

  root.append(header, content);
  container.appendChild(root);

  function updateTimer() {
    const state = game.getState();

    timerLabel.textContent = state.phase === 'inspection'
      ? `${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    timerLabel.dataset.urgent = String(
      state.phase === 'inspection' &&
      state.remainingMs <= 5000
    );
  }

  function startRound() {
    selected = null;
    game.startRound();
    render();
  }

  function policyPanel() {
    const details = node('details', '', 'security-policy');

    details.appendChild(
      node('summary', '회사 출입 보안 규정')
    );

    for (const rule of SECURITY_POLICY) {
      details.appendChild(node('p', rule));
    }

    return details;
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `VISITOR ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent = `${state.score}점`;

    content.replaceChildren();

    if (state.phase === 'ready') {
      const policy = policyPanel();
      policy.open = true;

      content.append(
        node('h2', '방문객 출입 관리'),
        node('p', '방문객 10명의 출입 요청을 처리하세요.'),
        node('p', '방문객당 제한 시간은 30초입니다.'),
        node('p', '잘못된 출입 승인은 보안 사고로 기록되며 추가 감점됩니다.'),
        policy,
        button('근무 시작', startRound)
      );
    }

    if (state.phase === 'inspection') {
      const visitor = state.visitor;

      const card = node('section', '', 'security-visitor');

      card.append(
        node('span', 'VISITOR PASS'),
        node('h2', visitor.name),
        node('p', `소속 및 신분: ${visitor.occupation}`),
        node('strong', `방문 요청 구역: ${visitor.destination}`)
      );

      content.append(
        card,
        policyPanel(),
        node('h3', `방문객 확인 ${state.checks}/4`)
      );

      const checks = node('div', '', 'security-checks');

      for (const [key, label] of Object.entries(SECURITY_CHECKS)) {
        const control = button(label, () => {
          game.inspect(key);
          render();
        });

        control.dataset.checked = String(
          Object.hasOwn(state.evidence, key)
        );

        checks.appendChild(control);
      }

      content.appendChild(checks);

      const evidence = node('div', '', 'security-evidence');

      if (!state.checks) {
        evidence.appendChild(
          node('p', '아직 확인된 정보가 없습니다.')
        );
      }

      for (const [key, output] of Object.entries(state.evidence)) {
        const entry = node('article');

        entry.append(
          node('strong', SECURITY_CHECKS[key]),
          node('p', output)
        );

        evidence.appendChild(entry);
      }

      content.append(
        evidence,
        node('h3', '출입 처리')
      );

      const actions = node('div', '', 'security-actions');

      for (const [key, label] of Object.entries(SECURITY_ACTIONS)) {
        const control = button(label, () => {
          selected = key;
          render();
        });

        control.dataset.action = key;
        control.dataset.selected = String(selected === key);

        actions.appendChild(control);
      }

      const confirm = button(
        selected
          ? `${SECURITY_ACTIONS[selected]} 확정`
          : '처리 방법을 선택하세요',
        () => {
          if (!selected) return;

          game.decide(selected);
          selected = null;
          render();
        }
      );

      confirm.disabled = !selected;

      content.append(actions, confirm);
    }

    if (state.phase === 'result' || state.phase === 'finished') {
      const result = state.lastResult;

      const report = node('section', '', 'security-result');

      report.dataset.success = String(result.success);

      report.append(
        node('h3',
          result.success
            ? '올바른 출입 처리'
            : result.breach
              ? '보안 사고 발생'
              : result.timedOut
                ? '처리 시간 초과'
                : '잘못된 출입 처리'
        ),
        node('p', `방문객: ${result.name}`),
        node('p', `올바른 처리: ${SECURITY_ACTIONS[result.expected]}`),
        node('p', result.explanation),
        node('p', `확인한 정보 ${result.checks}/4`),
        node('strong', `획득 점수: ${result.earned}점`)
      );

      content.appendChild(report);

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 방문객', startRound)
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node('p', `정상 처리 ${state.correct}/10`),
          node('p', `보안 사고 ${state.breaches}건`),
          node('p', `잘못된 출입 거부 ${state.falseDenials}건`),
          node('p', `시간 초과 ${state.timeouts}건`)
        );

        const review = node('details', '', 'security-review');

        review.appendChild(
          node('summary', '전체 출입 처리 기록')
        );

        for (const item of state.history) {
          const entry = node('article');

          entry.append(
            node('strong', `${item.success ? '✓' : '✗'} ${item.name}`),
            node('p', `요청 구역: ${item.destination}`),
            node('p', `처리: ${SECURITY_ACTIONS[item.action] ?? '시간 초과'}`),
            node('p', `정답: ${SECURITY_ACTIONS[item.expected]}`),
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