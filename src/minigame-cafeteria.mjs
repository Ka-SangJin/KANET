export const ORDER_FOODS = Object.freeze([
  Object.freeze({ id: 'rice', name: '주먹밥', icon: '🍙' }),
  Object.freeze({ id: 'sandwich', name: '샌드위치', icon: '🥪' }),
  Object.freeze({ id: 'ramen', name: '라면', icon: '🍜' }),
  Object.freeze({ id: 'lunch', name: '도시락', icon: '🍱' }),
  Object.freeze({ id: 'premium', name: '특식', icon: '🍛' })
]);

export const ORDER_ROUNDS = Object.freeze([
  Object.freeze({ size: 2, memoryMs: 4000, answerMs: 12000 }),
  Object.freeze({ size: 3, memoryMs: 4500, answerMs: 14000 }),
  Object.freeze({ size: 3, memoryMs: 4000, answerMs: 13000 }),
  Object.freeze({ size: 4, memoryMs: 4500, answerMs: 15000 }),
  Object.freeze({ size: 5, memoryMs: 5000, answerMs: 16000 })
]);

export function generateOrder(size, random = Math.random) {
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 5
  ) throw new RangeError('Invalid order size');

  return Array.from({ length: size }, () => {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) throw new RangeError('Invalid random value');

    return ORDER_FOODS[
      Math.floor(value * ORDER_FOODS.length)
    ].id;
  });
}

export function createOrderGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  let round = 0;
  let phase = 'ready';
  let order = [];
  let selected = [];
  let deadline = 0;

  let points = 0;
  let streak = 0;
  let bestStreak = 0;
  let correctRounds = 0;
  let mistakes = 0;
  let lastResult = null;

  function getState() {
    return {
      round: Math.min(round + 1, ORDER_ROUNDS.length),
      totalRounds: ORDER_ROUNDS.length,
      phase,
      order: phase === 'memory' ? [...order] : [],
      selected: [...selected],
      orderSize: order.length,
      remainingMs:
        phase === 'memory' || phase === 'answer'
          ? Math.max(0, deadline - now())
          : 0,
      points,
      score: Math.max(0, Math.min(100, Math.round(points * 100 / 94))),
      streak,
      bestStreak,
      correctRounds,
      mistakes,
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

    if (round >= ORDER_ROUNDS.length) {
      return false;
    }

    const config = ORDER_ROUNDS[round];

    order = generateOrder(config.size, random);
    selected = [];
    phase = 'memory';
    deadline = now() + config.memoryMs;

    return true;
  }

  function beginAnswer() {
    if (
      phase !== 'memory' ||
      now() < deadline
    ) return false;

    phase = 'answer';
    deadline = now() + ORDER_ROUNDS[round].answerMs;

    return true;
  }

  function finishRound(timedOut = false) {
    if (phase !== 'answer') return false;

    let correct = 0;

    for (let i = 0; i < order.length; i++) {
      if (selected[i] === order[i]) {
        correct++;
      }
    }

    const perfect =
      !timedOut &&
      selected.length === order.length &&
      correct === order.length;

    let earned = Math.floor(
      16 * correct / order.length
    );

    mistakes += order.length - correct;

    if (perfect) {
      correctRounds++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);

      earned += Math.min(streak, 4);
    } else {
      streak = 0;

      earned = Math.max(
        0,
        earned - (order.length - correct)
      );
    }

    if (timedOut) {
      earned = Math.max(0, earned - 2);
    }

    points += earned;

    lastResult = {
      perfect,
      timedOut,
      correct,
      total: order.length,
      earned
    };

    round++;

    phase = round >= ORDER_ROUNDS.length
      ? 'finished'
      : 'result';

    return true;
  }

  function selectFood(id) {
    if (phase !== 'answer') return false;

    if (now() >= deadline) {
      finishRound(true);
      return false;
    }

    if (!ORDER_FOODS.some(food => food.id === id)) {
      return false;
    }

    if (selected.length >= order.length) {
      return false;
    }

    selected.push(id);

    if (selected.length === order.length) {
      finishRound();
    }

    return true;
  }

  function undo() {
    if (phase !== 'answer') return false;

    if (now() >= deadline) {
      finishRound(true);
      return false;
    }

    if (!selected.length) return false;

    selected.pop();

    return true;
  }

  function tick() {
    if (phase === 'memory' && now() >= deadline) {
      return beginAnswer();
    }

    if (phase === 'answer' && now() >= deadline) {
      return finishRound(true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    beginAnswer,
    selectFood,
    undo,
    tick
  });
}

export function createCafeteriaController({
  container,
  complete,
  cancel
}) {
  const game = createOrderGame();

  let disposed = false;
  let submitted = false;
  let timer = null;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);

    element.textContent = text;
    element.className = className;

    return element;
  }

  function button(text, action, disabled = false) {
    const element = node(
      'button',
      text,
      'order-action'
    );

    element.type = 'button';
    element.disabled = disabled;

    element.addEventListener('click', () => {
      if (disposed || submitted) return;

      action();
    });

    return element;
  }

  const root = node('div', '', 'order-game');
  const header = node('div', '', 'order-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const streakLabel = node('span');

  header.append(
    roundLabel,
    scoreLabel,
    streakLabel
  );

  const timerLabel = node('p', '', 'order-timer');

  const timerTrack = node(
    'div',
    '',
    'order-timer-track'
  );

  const timerBar = node(
    'div',
    '',
    'order-timer-bar'
  );

  timerTrack.appendChild(timerBar);

  const content = node('div', '', 'order-content');

  root.append(
    header,
    timerLabel,
    timerTrack,
    content
  );

  container.appendChild(root);

  function foodLabel(id) {
    const food = ORDER_FOODS.find(
      item => item.id === id
    );

    return food
      ? `${food.icon} ${food.name}`
      : '?';
  }

  function renderTimer() {
    const state = game.getState();

    const active =
      state.phase === 'memory' ||
      state.phase === 'answer';

    timerTrack.hidden = !active;

    if (!active) {
      timerLabel.textContent = '';
      return;
    }

    const config = ORDER_ROUNDS[state.round - 1];

    const duration = state.phase === 'memory'
      ? config.memoryMs
      : config.answerMs;

    const percent = Math.max(
      0,
      Math.min(
        100,
        state.remainingMs / duration * 100
      )
    );

    timerLabel.textContent =
      `남은 시간: ${Math.ceil(state.remainingMs / 1000)}초`;

    timerBar.style.width = `${percent}%`;

    timerBar.dataset.urgent =
      state.remainingMs <= 3000
        ? 'true'
        : 'false';
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `ROUND ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent =
      `${state.score}점`;

    streakLabel.textContent =
      `연속 성공 ${state.streak}회`;

    content.replaceChildren();

    if (state.phase === 'ready') {
      content.append(
        node('h3', '주문 처리 챌린지'),
        node(
          'p',
          '손님의 주문을 기억한 뒤 같은 순서로 음식을 선택하세요.'
        ),
        node(
          'p',
          '같은 음식이 여러 번 등장할 수 있습니다. 마지막 음식을 선택하면 자동 제출됩니다.'
        ),
        button('영업 시작', () => {
          game.startRound();
          render();
        })
      );
    }

    if (state.phase === 'memory') {
      const orders = node(
        'div',
        '',
        'order-sequence'
      );

      state.order.forEach((id, index) => {
        orders.appendChild(
          node(
            'div',
            `${index + 1}. ${foodLabel(id)}`,
            'order-food-card'
          )
        );
      });

      content.append(
        node('h3', '손님의 주문을 기억하세요!'),
        orders
      );
    }

    if (state.phase === 'answer') {
      const tray = node(
        'div',
        '',
        'order-sequence'
      );

      for (let i = 0; i < state.orderSize; i++) {
        tray.appendChild(
          node(
            'div',
            state.selected[i]
              ? foodLabel(state.selected[i])
              : `${i + 1}. 빈 접시`,
            'order-food-card'
          )
        );
      }

      const foods = node(
        'div',
        '',
        'order-food-grid'
      );

      for (const food of ORDER_FOODS) {
        foods.appendChild(
          button(
            foodLabel(food.id),
            () => {
              game.selectFood(food.id);
              render();
            }
          )
        );
      }

      content.append(
        node('h3', '주문 순서대로 음식을 담으세요'),
        tray,
        foods,
        button(
          '마지막 선택 취소',
          () => {
            game.undo();
            render();
          },
          state.selected.length === 0
        )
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
          result.perfect
            ? '정확한 주문 처리!'
            : result.timedOut
              ? '시간 초과'
              : '주문 일부 불일치'
        ),
        node(
          'p',
          `정답 ${result.correct}/${result.total} · 획득 ${result.earned}점`
        )
      );

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 손님', () => {
            game.startRound();
            render();
          })
        );
      } else {
        content.append(
          node(
            'h2',
            `최종 점수 ${state.score}점`
          ),
          node(
            'p',
            `완벽한 주문 ${state.correctRounds}/5회`
          ),
          node(
            'p',
            `최고 연속 성공 ${state.bestStreak}회 · 실수 ${state.mistakes}개`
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