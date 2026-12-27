export const COFFEE_INGREDIENTS = Object.freeze([
  Object.freeze({ id: 'espresso', name: '에스프레소', icon: '☕' }),
  Object.freeze({ id: 'water', name: '물', icon: '💧' }),
  Object.freeze({ id: 'milk', name: '우유', icon: '🥛' }),
  Object.freeze({ id: 'foam', name: '우유 거품', icon: '☁️' }),
  Object.freeze({ id: 'chocolate', name: '초콜릿', icon: '🍫' }),
  Object.freeze({ id: 'vanilla', name: '바닐라 시럽', icon: '🍯' })
]);

export const COFFEE_RECIPES = Object.freeze([
  ['americano', '아메리카노', ['espresso', 'water']],
  ['latte', '카페라테', ['espresso', 'milk']],
  ['cappuccino', '카푸치노', ['espresso', 'milk', 'foam']],
  ['mocha', '카페모카', ['espresso', 'chocolate', 'milk']],
  ['vanilla-latte', '바닐라라테', ['espresso', 'vanilla', 'milk']]
].map(([id, name, ingredients]) =>
  Object.freeze({
    id,
    name,
    ingredients: Object.freeze(ingredients)
  })
));

export const COFFEE_ROUNDS = Object.freeze([
  Object.freeze({ duration: 30000, tolerance: 15 }),
  Object.freeze({ duration: 28000, tolerance: 13 }),
  Object.freeze({ duration: 26000, tolerance: 11 }),
  Object.freeze({ duration: 24000, tolerance: 9 }),
  Object.freeze({ duration: 22000, tolerance: 7 })
]);

export function generateCoffeeOrders(random = Math.random) {
  const orders = [...COFFEE_RECIPES];

  for (let i = orders.length - 1; i > 0; i--) {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) throw new RangeError('Invalid random value');

    const j = Math.floor(value * (i + 1));

    [orders[i], orders[j]] = [orders[j], orders[i]];
  }

  return orders;
}

export function getExtractionPosition(elapsed) {
  if (!Number.isFinite(elapsed)) return 0;

  const cycle = Math.max(0, elapsed) % 2400;

  return cycle <= 1200
    ? cycle / 12
    : (2400 - cycle) / 12;
}

export function createCoffeeGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  const orders = generateCoffeeOrders(random);

  let round = 0;
  let phase = 'ready';

  let ingredients = [];
  let deadline = 0;
  let extractionStart = 0;
  let extractionQuality = 0;
  let extractionPosition = 0;

  let points = 0;
  let streak = 0;
  let bestStreak = 0;
  let perfectOrders = 0;
  let completedOrders = 0;
  let lastResult = null;

  function getState() {
    const recipe = orders[
      Math.min(round, orders.length - 1)
    ];

    const config = COFFEE_ROUNDS[
      Math.min(round, COFFEE_ROUNDS.length - 1)
    ];

    return {
      phase,
      round: Math.min(round + 1, orders.length),
      totalRounds: orders.length,

      recipe: {
        id: recipe.id,
        name: recipe.name,
        ingredients: [...recipe.ingredients]
      },

      ingredients: [...ingredients],

      remainingMs:
        phase === 'ingredients' || phase === 'extracting'
          ? Math.max(0, deadline - now())
          : 0,

      duration: config.duration,
      tolerance: config.tolerance,

      extractionPosition:
        phase === 'extracting'
          ? getExtractionPosition(now() - extractionStart)
          : extractionPosition,

      extractionQuality,

      score: Math.max(
        0,
        Math.min(100, Math.round(points))
      ),

      streak,
      bestStreak,
      perfectOrders,
      completedOrders,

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

    if (round >= orders.length) return false;

    ingredients = [];
    extractionQuality = 0;
    extractionPosition = 0;

    deadline = now() + COFFEE_ROUNDS[round].duration;

    phase = 'ingredients';

    return true;
  }

  function finishRound(timedOut = false) {
    if (
      phase !== 'ingredients' &&
      phase !== 'extracting'
    ) return false;

    const recipe = orders[round];

    const exact =
      ingredients.length === recipe.ingredients.length &&
      recipe.ingredients.every(
        (id, index) => ingredients[index] === id
      );

    let correct = 0;

    for (let i = 0; i < recipe.ingredients.length; i++) {
      if (ingredients[i] === recipe.ingredients[i]) {
        correct++;
      }
    }

    const extra = Math.max(
      0,
      ingredients.length - recipe.ingredients.length
    );

    const recipeQuality = Math.max(
      0,
      (correct - extra) / recipe.ingredients.length
    );

    const perfect =
      !timedOut &&
      exact &&
      extractionQuality === 100;

    let earned = 0;

    if (!timedOut) {
      completedOrders++;

      earned =
        12 * recipeQuality +
        6 * extractionQuality / 100;

      if (perfect) {
        streak++;
        perfectOrders++;

        bestStreak = Math.max(
          bestStreak,
          streak
        );

        earned += 2;
      } else {
        streak = 0;
      }
    } else {
      streak = 0;
    }

    points += earned;

    lastResult = {
      recipeName: recipe.name,
      exact,
      perfect,
      timedOut,
      recipeQuality: Math.round(recipeQuality * 100),
      extractionQuality,
      earned: Math.round(earned)
    };

    round++;

    phase = round >= orders.length
      ? 'finished'
      : 'result';

    return true;
  }

  function checkDeadline() {
    if (now() < deadline) return true;

    finishRound(true);

    return false;
  }

  function addIngredient(id) {
    if (phase !== 'ingredients') return false;
    if (!checkDeadline()) return false;

    if (
      !COFFEE_INGREDIENTS.some(item => item.id === id) ||
      ingredients.length >= 5
    ) return false;

    ingredients.push(id);

    return true;
  }

  function undo() {
    if (phase !== 'ingredients') return false;
    if (!checkDeadline()) return false;
    if (!ingredients.length) return false;

    ingredients.pop();

    return true;
  }

  function beginExtraction() {
    if (phase !== 'ingredients') return false;
    if (!checkDeadline()) return false;
    if (!ingredients.length) return false;

    extractionStart = now();
    phase = 'extracting';

    return true;
  }

  function stopExtraction() {
    if (phase !== 'extracting') return false;
    if (!checkDeadline()) return false;

    extractionPosition = getExtractionPosition(
      now() - extractionStart
    );

    const distance = Math.abs(
      extractionPosition - 50
    );

    const tolerance = COFFEE_ROUNDS[round].tolerance;

    extractionQuality = distance <= tolerance
      ? 100
      : Math.max(
          0,
          Math.round(
            100 * (50 - distance) / (50 - tolerance)
          )
        );

    if (!ingredients.includes('espresso')) {
      extractionQuality = 0;
    }

    return finishRound();
  }

  function tick() {
    if (
      (phase === 'ingredients' || phase === 'extracting') &&
      now() >= deadline
    ) {
      return finishRound(true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    addIngredient,
    undo,
    beginExtraction,
    stopExtraction,
    tick
  });
}

export function createCoffeeController({
  container,
  complete,
  cancel
}) {
  const game = createCoffeeGame();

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
      'coffee-action'
    );

    element.type = 'button';
    element.disabled = disabled;

    element.addEventListener('click', () => {
      if (disposed || submitted) return;

      action();
    });

    return element;
  }

  function ingredientLabel(id) {
    const item = COFFEE_INGREDIENTS.find(
      ingredient => ingredient.id === id
    );

    return item
      ? `${item.icon} ${item.name}`
      : '?';
  }

  const root = node('div', '', 'coffee-game');
  const header = node('div', '', 'coffee-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const streakLabel = node('span');

  header.append(
    roundLabel,
    scoreLabel,
    streakLabel
  );

  const timerLabel = node('p', '', 'coffee-timer');
  const timerTrack = node('div', '', 'coffee-track');
  const timerBar = node('div', '', 'coffee-bar');

  timerTrack.appendChild(timerBar);

  const content = node('div', '', 'coffee-content');

  root.append(
    header,
    timerLabel,
    timerTrack,
    content
  );

  container.appendChild(root);

  let marker = null;

  function updateLive() {
    const state = game.getState();

    const active =
      state.phase === 'ingredients' ||
      state.phase === 'extracting';

    timerTrack.hidden = !active;

    timerLabel.textContent = active
      ? `남은 시간 ${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    timerBar.style.width =
      `${state.remainingMs / state.duration * 100}%`;

    timerBar.dataset.urgent =
      state.remainingMs <= 5000
        ? 'true'
        : 'false';

    if (marker && state.phase === 'extracting') {
      marker.style.left =
        `${state.extractionPosition}%`;
    }
  }

  function render() {
    if (disposed) return;

    const state = game.getState();

    roundLabel.textContent =
      `ORDER ${state.round} / ${state.totalRounds}`;

    scoreLabel.textContent = `${state.score}점`;

    streakLabel.textContent =
      `연속 완벽 제조 ${state.streak}회`;

    content.replaceChildren();
    marker = null;

    if (state.phase === 'ready') {
      content.append(
        node('h3', 'KANET 사내 카페'),
        node(
          'p',
          '동료들의 커피 주문을 처리하세요. 레시피 순서대로 재료를 선택한 뒤 추출 게이지의 초록색 구간에서 버튼을 누르세요.'
        ),
        node(
          'p',
          '주문은 총 5개이며 점점 추출 난이도가 높아집니다.'
        ),
        button('카페 영업 시작', () => {
          game.startRound();
          render();
        })
      );
    }

    if (
      state.phase === 'ingredients' ||
      state.phase === 'extracting'
    ) {
      const order = node(
        'div',
        '',
        'coffee-order'
      );

      order.append(
        node('span', 'CUSTOMER ORDER'),
        node('h2', `☕ ${state.recipe.name}`),
        node(
          'p',
          state.recipe.ingredients
            .map(ingredientLabel)
            .join(' → ')
        )
      );

      const cup = node('div', '', 'coffee-cup');

      if (!state.ingredients.length) {
        cup.appendChild(
          node('p', '아직 재료가 없습니다.')
        );
      }

      state.ingredients.forEach((id, index) => {
        cup.appendChild(
          node(
            'span',
            `${index + 1}. ${ingredientLabel(id)}`
          )
        );
      });

      content.append(order, cup);
    }

    if (state.phase === 'ingredients') {
      const grid = node('div', '', 'coffee-grid');

      for (const item of COFFEE_INGREDIENTS) {
        grid.appendChild(
          button(
            ingredientLabel(item.id),
            () => {
              game.addIngredient(item.id);
              render();
            },
            state.ingredients.length >= 5
          )
        );
      }

      content.append(
        node('h3', '재료 선택'),
        grid,
        button(
          '마지막 재료 제거',
          () => {
            game.undo();
            render();
          },
          !state.ingredients.length
        ),
        button(
          '에스프레소 추출 시작',
          () => {
            game.beginExtraction();
            render();
          },
          !state.ingredients.length
        )
      );
    }

    if (state.phase === 'extracting') {
      const gauge = node(
        'div',
        '',
        'coffee-gauge'
      );

      const target = node(
        'div',
        '',
        'coffee-target'
      );

      target.style.left =
        `${50 - state.tolerance}%`;

      target.style.width =
        `${state.tolerance * 2}%`;

      marker = node(
        'div',
        '',
        'coffee-marker'
      );

      gauge.append(target, marker);

      content.append(
        node('h3', '에스프레소 추출 중'),
        node(
          'p',
          '움직이는 표시가 초록색 영역에 들어왔을 때 멈추세요!'
        ),
        gauge,
        button('추출 완료!', () => {
          game.stopExtraction();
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
          result.timedOut
            ? '주문 시간 초과'
            : result.perfect
              ? '완벽한 커피 제조!'
              : '커피 제조 완료'
        ),
        node('p', result.recipeName),
        node(
          'p',
          `레시피 정확도 ${result.recipeQuality}%`
        ),
        node(
          'p',
          `추출 품질 ${result.extractionQuality}%`
        ),
        node(
          'p',
          `획득 점수 ${result.earned}점`
        )
      );

      if (state.phase === 'result') {
        content.appendChild(
          button('다음 주문', () => {
            game.startRound();
            render();
          })
        );
      } else {
        content.append(
          node('h2', `최종 점수 ${state.score}점`),
          node(
            'p',
            `완료 주문 ${state.completedOrders}/5`
          ),
          node(
            'p',
            `완벽 제조 ${state.perfectOrders}/5`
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

    updateLive();
  }

  timer = setInterval(() => {
    if (disposed) return;

    if (game.tick()) {
      render();
    } else {
      updateLive();
    }
  }, 25);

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