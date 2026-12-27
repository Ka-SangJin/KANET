const rawQuestions = [
  [
    'b01', 1, 'OSI 모델에서 IP 주소를 사용하는 계층은?',
    ['네트워크 계층', '물리 계층', '세션 계층', '표현 계층'],
    'IP는 OSI 3계층인 네트워크 계층에서 동작합니다.'
  ],
  [
    'b02', 1, 'MAC 주소를 기반으로 프레임을 전달하는 장비는?',
    ['일반적인 L2 스위치', '리피터', '모뎀', 'DNS 서버'],
    'L2 스위치는 MAC 주소 테이블을 기반으로 프레임을 전달합니다.'
  ],
  [
    'b03', 1, '도메인 이름을 IP 주소로 변환하는 서비스는?',
    ['DNS', 'DHCP', 'FTP', 'NTP'],
    'DNS는 도메인 이름에 대응하는 IP 주소 등을 조회합니다.'
  ],
  [
    'b04', 1, 'IP 주소를 자동으로 할당하는 프로토콜은?',
    ['DHCP', 'SMTP', 'SSH', 'ARP'],
    'DHCP는 IP 주소, 서브넷 마스크, 게이트웨이 등의 설정을 제공합니다.'
  ],
  [
    'b05', 1, 'ping 명령이 일반적으로 사용하는 프로토콜은?',
    ['ICMP', 'FTP', 'SMTP', 'HTTP'],
    'ping은 ICMP Echo Request와 Echo Reply를 사용합니다.'
  ],
  [
    'b06', 1, 'HTTPS의 기본 TCP 포트 번호는?',
    ['443', '80', '21', '23'],
    'HTTPS의 기본 TCP 포트는 443입니다.'
  ],
  [
    'b07', 1, '다음 중 사설 IPv4 주소는?',
    ['192.168.1.10', '8.8.8.8', '1.1.1.1', '9.9.9.9'],
    '192.168.0.0/16은 사설 IPv4 주소 범위입니다.'
  ],
  [
    'b08', 1, 'IPv4 주소의 길이는?',
    ['32비트', '48비트', '64비트', '128비트'],
    'IPv4 주소는 32비트이며 IPv6 주소는 128비트입니다.'
  ],
  [
    'b09', 1, 'TCP의 특징으로 올바른 것은?',
    ['신뢰성 있는 순서 보장 전송', '항상 연결 설정 없이 전송', 'MAC 주소 할당', '도메인 이름 변환'],
    'TCP는 연결 지향적이며 신뢰성 있는 순서 보장 바이트 스트림을 제공합니다.'
  ],
  [
    'b10', 1, '다른 네트워크로 패킷을 전달하는 대표적인 장비는?',
    ['라우터', '허브', '리피터', '패치 패널'],
    '라우터는 목적지 IP 주소와 라우팅 테이블을 기반으로 패킷을 전달합니다.'
  ],
  [
    'i01', 2, '/26 서브넷의 일반적인 사용 가능 호스트 수는?',
    ['62개', '64개', '30개', '126개'],
    '호스트 비트는 6개이므로 2^6 - 2 = 62개입니다.'
  ],
  [
    'i02', 2, '192.168.1.70/26의 네트워크 주소는?',
    ['192.168.1.64', '192.168.1.0', '192.168.1.128', '192.168.1.70'],
    '/26의 블록 크기는 64입니다. 70은 64~127 범위에 속합니다.'
  ],
  [
    'i03', 2, 'Cisco IOS에서 인터페이스의 관리적 비활성화를 해제하는 명령은?',
    ['no shutdown', 'shutdown', 'enable secret', 'show version'],
    '인터페이스 설정 모드에서 no shutdown을 사용합니다.'
  ],
  [
    'i04', 2, 'Cisco IOS에서 IPv4 라우팅 테이블을 확인하는 명령은?',
    ['show ip route', 'show vlan brief', 'show clock', 'show version'],
    'show ip route는 IPv4 라우팅 테이블을 표시합니다.'
  ],
  [
    'i05', 2, 'ARP의 주요 역할은?',
    ['로컬 링크에서 IPv4 주소에 대응하는 MAC 주소 확인', '도메인 이름 등록', 'TCP 연결 암호화', '라우팅 경로 계산'],
    'ARP는 로컬 링크에서 IPv4 주소에 대응하는 MAC 주소를 확인합니다.'
  ],
  [
    'i06', 2, 'VLAN의 주요 목적은?',
    ['논리적으로 브로드캐스트 도메인 분리', '케이블 길이 증가', 'IP 주소 길이 증가', '모든 포트 속도 증가'],
    'VLAN은 하나의 물리적 스위칭 환경을 논리적으로 분리합니다.'
  ],
  [
    'i07', 2, 'IEEE 802.1Q의 주요 용도는?',
    ['이더넷 VLAN 태깅', 'IP 주소 자동 할당', '무선 암호화', 'DNS 조회'],
    '802.1Q는 이더넷 프레임의 VLAN 식별 정보를 제공합니다.'
  ],
  [
    'i08', 2, 'STP가 방지하려는 문제는?',
    ['L2 스위칭 루프', 'DNS 캐시 만료', 'IP 주소 부족', 'TCP 포트 부족'],
    'STP는 중복 경로가 존재하는 L2 네트워크에서 루프를 방지합니다.'
  ],
  [
    'i09', 2, 'IPv4 기본 경로의 목적지 프리픽스는?',
    ['0.0.0.0/0', '127.0.0.0/8', '255.255.255.255/32', '169.254.0.0/16'],
    '0.0.0.0/0은 더 구체적인 경로가 없을 때 사용할 수 있는 기본 경로입니다.'
  ],
  [
    'i10', 2, 'Cisco IOS에서 실행 중인 설정을 시작 설정으로 저장하는 명령은?',
    ['copy running-config startup-config', 'show running-config', 'erase startup-config', 'reload'],
    '실행 중인 설정을 startup-config로 복사하면 재시작 후에도 사용할 수 있습니다.'
  ],
  [
    'a01', 3, '목적지 10.1.2.5에 /8, /16, /24 경로가 모두 일치한다면?',
    ['/24 경로 선택', '/8 경로 선택', '/16 경로 선택', '무조건 기본 경로 선택'],
    'Longest Prefix Match에 따라 가장 구체적인 /24 경로를 선택합니다.'
  ],
  [
    'a02', 3, 'OSPF의 라우팅 방식은?',
    ['링크 상태 방식', '거리 벡터 방식', 'MAC 학습 방식', '정적 라우팅 전용 방식'],
    'OSPF는 링크 상태 정보를 교환하고 SPF 알고리즘으로 경로를 계산합니다.'
  ],
  [
    'a03', 3, 'Cisco IOS의 기본 Administrative Distance에서 가장 낮은 값은?',
    ['직접 연결 경로', 'OSPF', 'RIP', '일반 정적 경로'],
    '직접 연결 경로는 0, 일반 정적 경로는 1, OSPF는 110, RIP는 120입니다.'
  ],
  [
    'a04', 3, 'PAT가 여러 내부 호스트를 구분하는 데 사용하는 정보는?',
    ['IP 주소와 전송 계층 포트 등', 'VLAN 이름만', '호스트 이름만', '케이블 길이'],
    'PAT는 주소와 포트 등의 정보를 변환하여 여러 연결을 구분합니다.'
  ],
  [
    'a05', 3, 'TCP 연결 설정의 일반적인 순서는?',
    ['SYN → SYN-ACK → ACK', 'ACK → FIN → SYN', 'FIN → ACK → SYN', 'RST → SYN → FIN'],
    'TCP는 일반적으로 3-way handshake를 통해 연결을 설정합니다.'
  ],
  [
    'a06', 3, 'IPv4 패킷의 TTL이 라우터에서 0이 되면 일반적으로?',
    ['패킷 폐기 및 ICMP Time Exceeded 전송', 'TTL을 255로 초기화', '목적지 MAC 주소 삭제 후 계속 전달', 'TCP 연결 자동 재설정'],
    '라우터는 TTL을 감소시키며 0이 되면 패킷을 폐기합니다.'
  ],
  [
    'a07', 3, 'BGP의 대표적인 용도는?',
    ['자율 시스템 간 경로 정보 교환', 'LAN의 MAC 주소 학습', 'DHCP 주소 할당', '파일 압축'],
    'BGP는 자율 시스템 간 라우팅 정책과 경로 정보 교환에 사용됩니다.'
  ],
  [
    'a08', 3, 'LACP의 주요 목적은?',
    ['여러 물리 링크를 논리적 링크로 집성', 'IP 주소 암호화', 'DNS 서버 이중화', 'TCP 재전송 제거'],
    'LACP는 링크 집성 그룹의 구성과 관리를 지원합니다.'
  ],
  [
    'a09', 3, '192.168.0.0/24를 동일한 크기의 8개 서브넷으로 나누면?',
    ['/27', '/25', '/26', '/28'],
    '8개 서브넷에는 3비트가 필요하므로 /24 + 3 = /27입니다.'
  ],
  [
    'a10', 3, '왕복 통신에서 목적지까지의 경로는 있지만 응답 경로가 없다면?',
    ['응답 패킷이 출발지에 도달하지 못할 수 있다', '항상 정상 통신된다', 'DNS가 응답 경로를 자동 생성한다', '스위치가 IP 경로를 자동 생성한다'],
    '정상적인 양방향 통신에는 요청과 응답 방향 모두 유효한 경로가 필요합니다.'
  ]
];

export const QUIZ_QUESTIONS = Object.freeze(
  rawQuestions.map(([id, difficulty, question, options, explanation]) =>
    Object.freeze({
      id,
      difficulty,
      question,
      options: Object.freeze(options),
      explanation
    })
  )
);

export const QUIZ_DURATION = 25000;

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

export function generateQuiz(random = Math.random) {
  const selected = [];

  for (const [difficulty, count] of [[1, 4], [2, 4], [3, 2]]) {
    selected.push(
      ...shuffle(
        QUIZ_QUESTIONS.filter(q => q.difficulty === difficulty),
        random
      ).slice(0, count)
    );
  }

  return selected.map(q => {
    const options = shuffle(q.options, random);

    return {
      id: q.id,
      difficulty: q.difficulty,
      question: q.question,
      options,
      correctIndex: options.indexOf(q.options[0]),
      explanation: q.explanation
    };
  });
}

export function createQuizGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  const questions = generateQuiz(random);

  let index = 0;
  let phase = 'ready';
  let deadline = 0;
  let correct = 0;
  let wrong = 0;
  let timeouts = 0;
  let streak = 0;
  let bestStreak = 0;
  let points = 0;
  let result = null;
  const history = [];

  function getState() {
    const q = questions[Math.min(index, questions.length - 1)];

    return {
      phase,
      round: Math.min(index + 1, questions.length),
      totalRounds: questions.length,
      question: {
        id: q.id,
        difficulty: q.difficulty,
        question: q.question,
        options: [...q.options]
      },
      remainingMs: phase === 'question'
        ? Math.max(0, deadline - now())
        : 0,
      score: Math.min(100, Math.round(points)),
      correct,
      wrong,
      timeouts,
      streak,
      bestStreak,
      result: result ? { ...result } : null,
      history: history.map(item => ({ ...item }))
    };
  }

  function startRound() {
    if (phase !== 'ready' && phase !== 'result') return false;

    if (phase === 'result') index++;
    if (index >= questions.length) return false;

    result = null;
    deadline = now() + QUIZ_DURATION;
    phase = 'question';

    return true;
  }

  function finish(selectedIndex, timedOut = false) {
    if (phase !== 'question') return false;

    const q = questions[index];
    const isCorrect = !timedOut && selectedIndex === q.correctIndex;

    const remaining = timedOut
      ? 0
      : Math.max(0, deadline - now());

    let earned = 0;

    if (isCorrect) {
      correct++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);

      earned = 8 + 2 * remaining / QUIZ_DURATION;
    } else {
      streak = 0;

      if (timedOut) timeouts++;
      else wrong++;
    }

    points += earned;

    result = {
      id: q.id,
      question: q.question,
      correct: isCorrect,
      timedOut,
      selectedIndex,
      correctIndex: q.correctIndex,
      correctAnswer: q.options[q.correctIndex],
      selectedAnswer: timedOut ? null : q.options[selectedIndex],
      explanation: q.explanation,
      earned: Math.round(earned * 10) / 10
    };

    history.push({ ...result });

    phase = index === questions.length - 1
      ? 'finished'
      : 'result';

    return true;
  }

  function answer(selectedIndex) {
    if (phase !== 'question') return false;

    if (now() >= deadline) {
      finish(null, true);
      return false;
    }

    if (
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex >= 4
    ) return false;

    return finish(selectedIndex);
  }

  function tick() {
    if (phase === 'question' && now() >= deadline) {
      return finish(null, true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    answer,
    tick
  });
}

export function createQuizController({
  container,
  complete,
  cancel
}) {
  const game = createQuizGame();

  let disposed = false;
  let submitted = false;
  let timer = null;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  function button(text, action, className = 'quiz-action') {
    const element = node('button', text, className);
    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'quiz-game');
  const header = node('div', '', 'quiz-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const streakLabel = node('span');

  header.append(roundLabel, scoreLabel, streakLabel);

  const timerLabel = node('p', '', 'quiz-timer');
  const track = node('div', '', 'quiz-track');
  const bar = node('div', '', 'quiz-bar');
  track.appendChild(bar);

  const content = node('div', '', 'quiz-content');

  root.append(header, timerLabel, track, content);
  container.appendChild(root);

  function updateTimer() {
    const state = game.getState();
    const active = state.phase === 'question';

    track.hidden = !active;

    timerLabel.textContent = active
      ? `남은 시간 ${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    bar.style.width =
      `${state.remainingMs / QUIZ_DURATION * 100}%`;

    bar.dataset.urgent =
      state.remainingMs <= 5000 ? 'true' : 'false';
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `QUESTION ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent = `${state.score}점`;
    streakLabel.textContent = `연속 정답 ${state.streak}회`;

    content.replaceChildren();

    if (state.phase === 'ready') {
      content.append(
        node('h2', '사내 네트워크 기술 평가'),
        node('p', '네트워크 기초부터 실무 개념까지 총 10문제가 출제됩니다.'),
        node('p', '문제당 25초입니다. 정확하고 빠르게 답하면 높은 점수를 얻습니다.'),
        button('평가 시작', () => {
          game.startRound();
          render();
        })
      );
    }

    if (state.phase === 'question') {
      const q = state.question;
      const difficulty = ['초급', '중급', '고급'][q.difficulty - 1];

      const question = node('section', '', 'quiz-question');

      question.append(
        node('span', difficulty, 'quiz-difficulty'),
        node('h3', q.question)
      );

      content.appendChild(question);

      q.options.forEach((option, index) => {
        content.appendChild(
          button(
            `${index + 1}. ${option}`,
            () => {
              game.answer(index);
              render();
            },
            'quiz-option'
          )
        );
      });
    }

    if (state.phase === 'result' || state.phase === 'finished') {
      const result = state.result;
      const feedback = node('section', '', 'quiz-feedback');

      feedback.dataset.correct = String(result.correct);

      feedback.append(
        node('h3',
          result.timedOut
            ? '시간 초과'
            : result.correct
              ? '정답입니다!'
              : '오답입니다.'
        ),
        node('p', result.question),
        node('p', `정답: ${result.correctAnswer}`),
        node('p', `해설: ${result.explanation}`),
        node('strong', `획득 점수: ${result.earned}점`)
      );

      if (result.selectedAnswer && !result.correct) {
        feedback.appendChild(
          node('p', `내 답변: ${result.selectedAnswer}`)
        );
      }

      content.appendChild(feedback);

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 문제', () => {
            game.startRound();
            render();
          })
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node('p', `정답 ${state.correct}/10 · 정답률 ${state.correct * 10}%`),
          node('p', `오답 ${state.wrong} · 시간 초과 ${state.timeouts}`),
          node('p', `최고 연속 정답 ${state.bestStreak}회`)
        );

        const review = node('details', '', 'quiz-review');
        review.appendChild(node('summary', '전체 문제 복습'));

        for (const item of state.history) {
          const entry = node('article', '', 'quiz-review-entry');

          entry.append(
            node('strong', `${item.correct ? '✓' : '✗'} ${item.question}`),
            node('p', `정답: ${item.correctAnswer}`),
            node('p', item.explanation)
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