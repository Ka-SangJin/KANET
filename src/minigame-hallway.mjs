export const HALLWAY_ROUNDS = 10;
export const HALLWAY_DURATION = 30000;

const rows = [
  [
    'unknown-usb', '보안', '정체불명의 USB',
    '복도에서 주인을 알 수 없는 USB 메모리를 발견했습니다.',
    '보안팀에 발견 사실을 알리고 연결하지 않는다.',
    '자신의 PC에 연결해 주인을 확인한다.',
    '서버에 연결해 파일을 확인한다.',
    '다른 직원에게 사용하도록 전달한다.',
    '출처가 불분명한 USB는 악성코드 감염 위험이 있습니다.'
  ],
  [
    'phishing', '보안', '의심스러운 이메일',
    '직원이 비밀번호 재설정을 요구하는 의심스러운 이메일을 보여줍니다.',
    '링크를 열지 않고 공식 경로로 확인한 뒤 보안팀에 신고한다.',
    '링크에 접속해 비밀번호를 입력한다.',
    '다른 직원들에게 이메일을 전달한다.',
    '첨부파일을 실행해 진위를 확인한다.',
    '피싱이 의심되면 공식 연락 경로를 통해 확인해야 합니다.'
  ],
  [
    'tailgating', '보안', '출입증 없는 방문객',
    '낯선 방문객이 직원 전용 출입문을 함께 통과하려고 합니다.',
    '출입을 허용하지 않고 안내 데스크로 안내한다.',
    '직원처럼 보이므로 통과시킨다.',
    '자신의 출입증을 빌려준다.',
    '방문객에게 출입 비밀번호를 알려준다.',
    '출입 권한은 정식 절차를 통해 확인해야 합니다.'
  ],
  [
    'password', '보안', '비밀번호 공유 요청',
    '동료가 급한 업무를 이유로 관리자 계정 비밀번호를 요청합니다.',
    '공유를 거부하고 정식 권한 신청 절차를 안내한다.',
    '메신저로 비밀번호를 전달한다.',
    '공용 문서에 비밀번호를 기록한다.',
    '관리자 계정을 로그인한 상태로 빌려준다.',
    '관리자 계정은 개인별 권한과 감사 기록을 유지해야 합니다.'
  ],
  [
    'lost-laptop', '보안', '업무용 노트북 분실',
    '직원이 회사 노트북을 외부에서 분실했다고 알려옵니다.',
    '즉시 보안팀에 신고하고 분실 대응 절차를 진행한다.',
    '며칠 동안 찾을 때까지 기다린다.',
    '분실 사실을 숨기도록 권한다.',
    '동료 계정을 대신 사용하도록 한다.',
    '신속한 신고는 계정 차단과 데이터 보호에 중요합니다.'
  ],
  [
    'network-outage', '네트워크', '부서 전체 연결 장애',
    '영업부 직원 여러 명이 동시에 인터넷이 끊겼다고 합니다.',
    '장애 범위와 공통 네트워크 장비 상태를 확인한다.',
    '모든 라우터를 즉시 초기화한다.',
    '각 직원의 PC를 포맷한다.',
    '회사 전체 네트워크를 종료한다.',
    '여러 사용자에게 동시에 발생한 장애는 공통 경로부터 확인합니다.'
  ],
  [
    'slow-network', '네트워크', '네트워크 속도 저하',
    '특정 시간대에 사내 네트워크 속도가 크게 느려집니다.',
    '트래픽 사용량과 인터페이스 오류 및 혼잡도를 확인한다.',
    '모든 방화벽 규칙을 제거한다.',
    '모든 장비의 IP 주소를 변경한다.',
    '원인을 확인하지 않고 회선을 추가 구매한다.',
    '성능 지표를 분석한 뒤 병목 지점을 찾아야 합니다.'
  ],
  [
    'duplicate-ip', '네트워크', 'IP 주소 충돌',
    '신규 PC를 연결한 이후 기존 직원의 연결이 불안정합니다.',
    'IP 충돌 여부와 DHCP 할당 기록을 확인한다.',
    '기존 직원의 계정을 삭제한다.',
    '라우터 설정을 모두 제거한다.',
    '모든 PC에 같은 IP를 할당한다.',
    '중복 IP는 통신 장애를 유발할 수 있습니다.'
  ],
  [
    'dns-failure', '네트워크', '웹사이트 접속 실패',
    '직원 PC에서 IP 주소로는 접속되지만 도메인으로는 접속되지 않습니다.',
    'DNS 서버 설정과 이름 해석 결과를 확인한다.',
    '모든 랜 케이블을 교체한다.',
    '기본 게이트웨이를 무조건 삭제한다.',
    'PC의 저장장치를 교체한다.',
    'IP 통신은 정상이고 이름 해석만 실패하면 DNS를 우선 확인합니다.'
  ],
  [
    'rogue-dhcp', '네트워크', '비정상 DHCP 할당',
    '여러 PC가 기존 사내 대역과 다른 IP를 할당받고 있습니다.',
    'DHCP 응답 출처와 비인가 장비 연결 여부를 조사한다.',
    '모든 PC의 IP를 동일하게 설정한다.',
    '정상 DHCP 서버를 무조건 삭제한다.',
    '방화벽을 비활성화한다.',
    '비인가 DHCP 서버는 잘못된 네트워크 설정을 배포할 수 있습니다.'
  ],
  [
    'water-leak', '시설', '서버실 주변 누수',
    '서버실 출입문 근처에서 물이 새고 있습니다.',
    '접근을 제한하고 시설 및 안전 담당자에게 즉시 알린다.',
    '젖은 전원 장비를 직접 만진다.',
    '물이 있는 곳에 멀티탭을 설치한다.',
    '아무 조치 없이 업무를 계속한다.',
    '누수와 전기 설비가 함께 있으면 감전 위험을 우선 관리해야 합니다.'
  ],
  [
    'overheat', '시설', '서버실 냉방 이상',
    '서버실 온도가 빠르게 상승하고 냉방 경고가 발생했습니다.',
    '온도와 냉방 상태를 확인하고 담당자에게 긴급 보고한다.',
    '온도 경고 기능을 끈다.',
    '서버에 물을 뿌린다.',
    '온도가 내려갈 때까지 경고를 무시한다.',
    '과열은 장비 장애로 이어질 수 있으므로 신속한 대응이 필요합니다.'
  ],
  [
    'ups-alarm', '시설', 'UPS 경고음',
    '서버실 UPS에서 경고음이 들린다는 보고를 받았습니다.',
    '경고 상태와 부하를 확인하고 전원 담당자에게 보고한다.',
    'UPS 전원 케이블을 즉시 뽑는다.',
    'UPS를 임의로 분해한다.',
    '경고음만 비활성화한다.',
    'UPS 경고는 전원 장애나 배터리 이상을 의미할 수 있습니다.'
  ],
  [
    'smoke', '시설', '전기 설비 연기',
    '복도 전기 설비에서 연기가 발생하고 있습니다.',
    '안전한 곳으로 대피하고 비상 신고 및 경보 절차를 따른다.',
    '설비를 직접 분해한다.',
    '연기가 나는 설비를 손으로 만진다.',
    '업무가 끝날 때까지 기다린다.',
    '화재 위험 상황에서는 인명 안전과 비상 대응이 최우선입니다.'
  ],
  [
    'blocked-exit', '시설', '비상구 통행 방해',
    '배송된 장비 상자가 비상구 통로를 막고 있습니다.',
    '안전하게 통로를 확보하고 시설 담당자에게 알린다.',
    '비상구를 잠근다.',
    '상자를 더 쌓아둔다.',
    '통행 방해를 무시한다.',
    '비상 대피 통로는 항상 확보되어야 합니다.'
  ],
  [
    'urgent-change', '업무', '긴급 설정 변경 요청',
    '직원이 승인 절차 없이 운영 라우터 설정을 변경해 달라고 합니다.',
    '영향 범위와 승인 및 복구 계획을 확인한다.',
    '즉시 운영 장비 설정을 변경한다.',
    '기존 설정을 삭제한다.',
    '변경 기록을 남기지 않는다.',
    '운영 환경의 변경은 승인과 복구 계획을 갖춰야 합니다.'
  ],
  [
    'incident-report', '업무', '장애 보고 요청',
    '팀장이 방금 복구한 네트워크 장애에 대한 보고서를 요청합니다.',
    '발생 시각, 영향 범위, 원인, 조치 및 재발 방지책을 기록한다.',
    '복구 완료라는 한 문장만 작성한다.',
    '장애 기록을 삭제한다.',
    '확인하지 않은 원인을 사실처럼 작성한다.',
    '장애 기록은 향후 재발 방지와 인수인계에 활용됩니다.'
  ],
  [
    'backup', '업무', '장비 교체 준비',
    '운영 중인 라우터를 신규 장비로 교체할 예정입니다.',
    '설정 백업과 호환성 및 복구 계획을 확인한다.',
    '기존 장비를 먼저 초기화한다.',
    '백업 없이 장비를 제거한다.',
    '업무 시간에 예고 없이 교체한다.',
    '장비 교체 전 백업과 롤백 계획이 필요합니다.'
  ],
  [
    'confidential', '업무', '외부 자료 제공 요청',
    '외부 업체가 사내 네트워크 구성도 전체를 요청합니다.',
    '자료 제공 권한과 필요한 범위를 확인한다.',
    '모든 장비 설정과 계정 정보를 전달한다.',
    '공개 게시판에 구성도를 올린다.',
    '개인 이메일로 전체 자료를 전송한다.',
    '네트워크 구성 정보는 승인된 범위에서만 제공해야 합니다.'
  ],
  [
    'handover', '업무', '교대 근무 인수인계',
    '퇴근 직전 해결되지 않은 장애가 남아 있습니다.',
    '진행 상황과 확인 결과 및 남은 조치를 다음 담당자에게 전달한다.',
    '장애를 완료 처리하고 퇴근한다.',
    '진단 기록을 삭제한다.',
    '아무에게도 알리지 않고 퇴근한다.',
    '정확한 인수인계는 장애 대응의 연속성을 보장합니다.'
  ]
];

export const HALLWAY_CASES = Object.freeze(
  rows.map(([id, category, title, description,
    correct, wrong1, wrong2, wrong3, explanation]) =>
    Object.freeze({
      id,
      category,
      title,
      description,
      correct,
      choices: Object.freeze([
        correct, wrong1, wrong2, wrong3
      ]),
      explanation
    })
  )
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

export function generateHallwayEvents(random = Math.random) {
  const selected = [];
  const remaining = [];

  for (const category of ['보안', '네트워크', '시설', '업무']) {
    const group = shuffle(
      HALLWAY_CASES.filter(item => item.category === category),
      random
    );

    selected.push(...group.slice(0, 2));
    remaining.push(...group.slice(2));
  }

  selected.push(...shuffle(remaining, random).slice(0, 2));

  return shuffle(selected, random).map(item => ({
    ...item,
    choices: shuffle(item.choices, random)
  }));
}

export function createHallwayGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  const events = generateHallwayEvents(random);

  let phase = 'ready';
  let round = 0;
  let deadline = 0;
  let points = 0;
  let correct = 0;
  let timeouts = 0;
  let lastResult = null;

  const history = [];

  function current() {
    return events[Math.min(round, events.length - 1)];
  }

  function getState() {
    const event = current();

    return {
      phase,
      round: Math.min(round + 1, events.length),
      totalRounds: events.length,
      score: Math.round(points / HALLWAY_ROUNDS),
      correct,
      timeouts,
      remainingMs: phase === 'active'
        ? Math.max(0, deadline - now())
        : 0,
      event: {
        id: event.id,
        category: event.category,
        title: event.title,
        description: event.description,
        choices: [...event.choices]
      },
      lastResult: lastResult ? { ...lastResult } : null,
      history: history.map(item => ({ ...item }))
    };
  }

  function startRound() {
    if (!['ready', 'result'].includes(phase)) return false;
    if (round >= events.length) return false;

    lastResult = null;
    deadline = now() + HALLWAY_DURATION;
    phase = 'active';

    return true;
  }

  function finish(index, timedOut = false) {
    if (phase !== 'active') return false;

    const event = current();

    const answer = timedOut
      ? null
      : event.choices[index];

    const success = !timedOut && answer === event.correct;

    const remaining = Math.max(
      0, Math.min(HALLWAY_DURATION, deadline - now())
    );

    const earned = success
      ? Math.round(85 + 15 * remaining / HALLWAY_DURATION)
      : 0;

    if (success) correct++;
    if (timedOut) timeouts++;

    points += earned;

    lastResult = {
      id: event.id,
      category: event.category,
      title: event.title,
      answer,
      expected: event.correct,
      explanation: event.explanation,
      success,
      timedOut,
      earned
    };

    history.push({ ...lastResult });

    round++;

    phase = round >= events.length
      ? 'finished'
      : 'result';

    return true;
  }

  function tick() {
    if (phase === 'active' && now() >= deadline) {
      return finish(null, true);
    }

    return false;
  }

  function decide(index) {
    if (phase !== 'active') {
      return { success: false, reason: 'inactive' };
    }

    if (tick()) {
      return { success: false, reason: 'timeout' };
    }

    if (!Number.isInteger(index) || index < 0 || index > 3) {
      return { success: false, reason: 'invalid-choice' };
    }

    finish(index);

    return {
      success: true,
      correct: lastResult.success
    };
  }

  return Object.freeze({
    getState,
    startRound,
    decide,
    tick
  });
}

export function createHallwayController({
  container,
  complete,
  cancel
}) {
  const game = createHallwayGame();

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

  function button(text, action) {
    const element = node('button', text, 'security-button');

    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'security-game hallway-game');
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

    timerLabel.textContent = state.phase === 'active'
      ? `${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    timerLabel.dataset.urgent = String(
      state.phase === 'active' &&
      state.remainingMs <= 5000
    );
  }

  function startRound() {
    selected = null;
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
        node('h2', '사내 돌발 상황'),
        node('p', '사내에서 발생하는 10가지 상황에 대응하세요.'),
        node('p', '보안 · 네트워크 · 시설 · 업무'),
        node('p', '상황당 제한 시간은 30초입니다.'),
        node('p', '정확한 판단과 신속한 대응으로 점수를 획득하세요.'),
        node('p', '70점 이상 성공 · 최대 4,000원 · 하루 2회 보상'),
        button('순찰 시작', startRound)
      );
    }

    if (state.phase === 'active') {
      const event = state.event;

      const card = node('section', '', 'security-visitor');

      card.append(
        node('span', `INCIDENT / ${event.category}`),
        node('h2', event.title),
        node('p', event.description)
      );

      content.append(
        card,
        node('h3', '어떻게 대응하시겠습니까?')
      );

      const choices = node('div', '', 'security-actions');

      choices.style.display = 'grid';
      choices.style.gridTemplateColumns = 'minmax(0, 1fr)';

      event.choices.forEach((choice, index) => {
        const control = button(
          `${index + 1}. ${choice}`,
          () => {
            selected = index;
            render();
          }
        );

        control.dataset.selected = String(selected === index);
        control.setAttribute(
          'aria-pressed', String(selected === index)
        );

        control.style.whiteSpace = 'normal';
        control.style.textAlign = 'left';
        control.style.overflowWrap = 'anywhere';

        choices.appendChild(control);
      });

      const confirm = button('대응 방법 확정', () => {
        if (selected === null) return;

        game.decide(selected);
        selected = null;
        render();
      });

      confirm.disabled = selected === null;

      content.append(choices, confirm);
    }

    if (['result', 'finished'].includes(state.phase)) {
      const result = state.lastResult;

      const report = node('section', '', 'security-result');

      report.dataset.success = String(result.success);

      report.append(
        node('h3', result.success
          ? '적절한 상황 대응'
          : result.timedOut
            ? '대응 시간 초과'
            : '잘못된 상황 대응'
        ),
        node('p', result.title),
        node('p', `선택: ${result.answer ?? '시간 초과'}`),
        node('p', `올바른 대응: ${result.expected}`),
        node('p', result.explanation),
        node('strong', `획득 점수: ${result.earned}점`)
      );

      content.appendChild(report);

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 상황', startRound)
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node('p', state.score >= 70
            ? '순찰 업무 성공'
            : '순찰 업무 실패'
          ),
          node('p', `올바른 대응 ${state.correct}/10`),
          node('p', `시간 초과 ${state.timeouts}건`)
        );

        const review = node('details', '', 'security-review');

        review.appendChild(
          node('summary', '전체 상황 대응 기록')
        );

        for (const item of state.history) {
          const entry = node('article');

          entry.append(
            node('strong',
              `${item.success ? '✓' : '✗'} ${item.title}`
            ),
            node('p', `분류: ${item.category}`),
            node('p', `선택: ${item.answer ?? '시간 초과'}`),
            node('p', `정답: ${item.expected}`),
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