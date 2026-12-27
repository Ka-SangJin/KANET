export const MEMORY_SYMBOLS = Object.freeze([
  '☕', '💻', '📡', '🔑',
  '📁', '🔌', '🖥️', '💡'
]);

export const MEMORY_ROUNDS = Object.freeze([
  Object.freeze({ pairs: 4, duration: 45000 }),
  Object.freeze({ pairs: 6, duration: 65000 }),
  Object.freeze({ pairs: 8, duration: 90000 })
]);

export function generateMemoryDeck(
  pairs,
  random = Math.random
) {
  if (
    !Number.isInteger(pairs) ||
    pairs < 1 ||
    pairs > MEMORY_SYMBOLS.length
  ) {
    throw new RangeError('Invalid pair count');
  }

  const symbols = MEMORY_SYMBOLS.slice(0, pairs);
  const deck = [...symbols, ...symbols];

  for (let i = deck.length - 1; i > 0; i--) {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) {
      throw new RangeError('Invalid random value');
    }

    const j = Math.floor(value * (i + 1));

    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

export function createMemoryGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  let round = 0;
  let phase = 'ready';
  let deck = [];
  let matched = new Set();
  let revealed = [];

  let deadline = 0;
  let revealUntil = 0;

  let attempts = 0;
  let totalAttempts = 0;
  let totalMatches = 0;
  let streak = 0;
  let bestStreak = 0;
  let longestRoundStreak = 0;

  let points = 0;
  let lastResult = null;

  function getState() {
    return {
      phase,
      round: Math.min(round + 1, MEMORY_ROUNDS.length),
      totalRounds: MEMORY_ROUNDS.length,

      cards: deck.map((symbol, index) => {
        const isMatched = matched.has(index);
        const isRevealed = revealed.includes(index);

        return {
          index,
          matched: isMatched,
          revealed: isRevealed,
          symbol: isMatched || isRevealed
            ? symbol
            : null
        };
      }),

      pairs: deck.length / 2,
      matchedPairs: matched.size / 2,
      attempts,
      totalAttempts,
      totalMatches,
      streak,
      bestStreak,

      remainingMs:
        phase === 'playing' || phase === 'checking'
          ? Math.max(0, deadline - now())
          : 0,

      score: Math.max(
        0,
        Math.min(100, Math.round(points / 3))
      ),

      lastResult: lastResult
        ? { ...lastResult }
        : null
    };
  }

  function startRound() {
    if (
      phase !== 'ready' &&
      phase !== 'result'
    ) return false;

    if (round >= MEMORY_ROUNDS.length) {
      return false;
    }

    const config = MEMORY_ROUNDS[round];

    deck = generateMemoryDeck(
      config.pairs,
      random
    );

    matched = new Set();
    revealed = [];

    attempts = 0;
    streak = 0;
    longestRoundStreak = 0;

    deadline = now() + config.duration;
    revealUntil = 0;
    phase = 'playing';

    return true;
  }

  function finishRound(timedOut = false) {
    if (
      phase !== 'playing' &&
      phase !== 'checking'
    ) return false;

    const config = MEMORY_ROUNDS[round];
    const found = matched.size / 2;

    const remaining = timedOut
      ? 0
      : Math.max(0, deadline - now());

    const accuracy = attempts > 0
      ? found / attempts
      : 0;

    const completionPoints =
      60 * found / config.pairs;

    const accuracyPoints =
      25 * accuracy;

    const timePoints =
      10 * remaining / config.duration;

    const streakPoints =
      5 * longestRoundStreak / config.pairs;

    const earned = Math.min(
      100,
      Math.round(
        completionPoints +
        accuracyPoints +
        timePoints +
        streakPoints
      )
    );

    points += earned;

    lastResult = {
      matchedPairs: found,
      totalPairs: config.pairs,
      attempts,
      accuracy: Math.round(accuracy * 100),
      timedOut,
      earned,
      completed: found === config.pairs
    };

    revealed = [];
    round++;

    phase = round >= MEMORY_ROUNDS.length
      ? 'finished'
      : 'result';

    return true;
  }

  function flip(index) {
    if (phase !== 'playing') return false;

    if (now() >= deadline) {
      finishRound(true);
      return false;
    }

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= deck.length ||
      matched.has(index) ||
      revealed.includes(index)
    ) return false;

    revealed.push(index);

    if (revealed.length === 1) {
      return true;
    }

    attempts++;
    totalAttempts++;

    const [first, second] = revealed;

    if (deck[first] === deck[second]) {
      matched.add(first);
      matched.add(second);

      totalMatches++;
      streak++;

      bestStreak = Math.max(
        bestStreak,
        streak
      );

      longestRoundStreak = Math.max(
        longestRoundStreak,
        streak
      );

      revealed = [];

      if (matched.size === deck.length) {
        finishRound();
      }
    } else {
      streak = 0;
      phase = 'checking';
      revealUntil = now() + 850;
    }

    return true;
  }

  function tick() {
    if (
      (phase === 'playing' || phase === 'checking') &&
      now() >= deadline
    ) {
      return finishRound(true);
    }

    if (
      phase === 'checking' &&
      now() >= revealUntil
    ) {
      revealed = [];
      phase = 'playing';

      return true;
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    flip,
    tick
  });
}

export function createMemoryController({
  container,
  complete,
  cancel
}) {
  const game = createMemoryGame();

  let disposed = false;
  let submitted = false;
  let timer = null;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);

    element.textContent = text;
    element.className = className;

    return element;
  }

  function button(text, action) {
    const element = node(
      'button',
      text,
      'memory-action'
    );

    element.type = 'button';

    element.addEventListener('click', () => {
      if (disposed || submitted) return;
      action();
    });

    return element;
  }

  const root = node('div', '', 'memory-game');
  const header = node('div', '', 'memory-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const streakLabel = node('span');

  header.append(
    roundLabel,
    scoreLabel,
    streakLabel
  );

  const timerLabel = node('p', '', 'memory-timer');
  const timerTrack = node('div', '', 'memory-track');
  const timerBar = node('div', '', 'memory-bar');

  timerTrack.appendChild(timerBar);

  const content = node('div', '', 'memory-content');

  root.append(
    header,
    timerLabel,
    timerTrack,
    content
  );

  container.appendChild(root);

  let grid = null;
  let cardButtons = [];
  let progressLabel = null;
  let previousPhase = null;

  function renderTimer() {
    const state = game.getState();

    const active =
      state.phase === 'playing' ||
      state.phase === 'checking';

    timerTrack.hidden = !active;

    if (!active) {
      timerLabel.textContent = '';
      return;
    }

    const duration =
      MEMORY_ROUNDS[state.round - 1].duration;

    timerLabel.textContent =
      `남은 시간 ${Math.ceil(state.remainingMs / 1000)}초`;

    timerBar.style.width =
      `${state.remainingMs / duration * 100}%`;

    timerBar.dataset.urgent =
      state.remainingMs <= 10000
        ? 'true'
        : 'false';
  }

  function updateCards(state) {
    state.cards.forEach((card, index) => {
      const element = cardButtons[index];

      if (!element) return;

      element.dataset.state = card.matched
        ? 'matched'
        : card.revealed
          ? 'revealed'
          : 'hidden';

      element.disabled =
        card.matched ||
        card.revealed ||
        state.phase === 'checking';

      element.setAttribute(
        'aria-label',
        card.matched
          ? `${card.symbol} 일치 완료`
          : card.revealed
            ? card.symbol
            : `${index + 1}번 카드 뒤집기`
      );

      element.querySelector(
        '.memory-card-face'
      ).textContent = card.symbol ?? '';

      element.querySelector(
        '.memory-card-back'
      ).textContent = card.matched ? '' : '?';
    });

    progressLabel.textContent =
      `찾은 카드 ${state.matchedPairs}/${state.pairs}쌍` +
      ` · 시도 ${state.attempts}회`;
  }

  function buildGrid(state) {
    grid = node('div', '', 'memory-grid');
    cardButtons = [];

    progressLabel = node(
      'p',
      '',
      'memory-progress'
    );

    for (const card of state.cards) {
      const element = node(
        'button',
        '',
        'memory-card'
      );

      element.type = 'button';

      const inner = node(
        'span',
        '',
        'memory-card-inner'
      );

      inner.append(
        node('span', '?', 'memory-card-back'),
        node('span', '', 'memory-card-face')
      );

      element.appendChild(inner);

      element.addEventListener('click', () => {
        if (disposed || submitted) return;

        game.flip(card.index);
        render();
      });

      cardButtons.push(element);
      grid.appendChild(element);
    }

    content.append(
      progressLabel,
      grid,
      button('활동 그만두기', () => cancel())
    );
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `ROUND ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent =
      `누적 ${state.score}점`;

    streakLabel.textContent =
      `연속 성공 ${state.streak}회`;

    const active =
      state.phase === 'playing' ||
      state.phase === 'checking';

    const wasActive =
      previousPhase === 'playing' ||
      previousPhase === 'checking';

    if (active) {
      if (!wasActive || !grid) {
        content.replaceChildren();
        buildGrid(state);
      }

      updateCards(state);
    } else {
      grid = null;
      cardButtons = [];

      content.replaceChildren();

      if (state.phase === 'ready') {
        content.append(
          node('h3', '카드 기억력 게임'),
          node(
            'p',
            '카드를 두 장씩 뒤집어 같은 그림을 찾으세요.'
          ),
          node(
            'p',
            '총 3라운드입니다. 적은 시도와 빠른 완료, 연속 성공으로 높은 점수를 얻으세요.'
          ),
          button('게임 시작', () => {
            game.startRound();
            render();
          })
        );
      }

      if (
        state.phase === 'result' ||
        state.phase === 'finished'
      ) {
        const result = state.lastResult;

        content.append(
          node(
            'h3',
            result.completed
              ? '모든 카드 찾기 성공!'
              : '제한 시간 종료'
          ),
          node(
            'p',
            `일치 ${result.matchedPairs}/${result.totalPairs}쌍`
          ),
          node(
            'p',
            `정확도 ${result.accuracy}% · 라운드 점수 ${result.earned}점`
          )
        );

        if (state.phase === 'result') {
          content.appendChild(
            button('다음 라운드', () => {
              game.startRound();
              render();
            })
          );
        } else {
          content.append(
            node('h2', `최종 점수 ${state.score}점`),
            node(
              'p',
              `찾은 카드 ${state.totalMatches}/18쌍`
            ),
            node(
              'p',
              `전체 시도 ${state.totalAttempts}회`
            ),
            node(
              'p',
              `최고 연속 성공 ${state.bestStreak}회`
            ),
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
    }

    previousPhase = state.phase;

    renderTimer();
  }

  timer = setInterval(() => {
    if (disposed) return;

    if (game.tick()) {
      render();
    } else {
      renderTimer();
    }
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