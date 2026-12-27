export const HYGIENE_ROUNDS = Object.freeze([
  Object.freeze({ dirt: 6, duration: 25000 }),
  Object.freeze({ dirt: 9, duration: 22000 }),
  Object.freeze({ dirt: 12, duration: 20000 })
]);

export const HAND_ZONES = Object.freeze([
  '왼손 엄지', '왼손 검지', '왼손 중지',
  '왼손 약지', '왼손 소지', '왼손 손바닥',
  '왼손 손등', '왼손 손목',
  '오른손 엄지', '오른손 검지', '오른손 중지',
  '오른손 약지', '오른손 소지', '오른손 손바닥',
  '오른손 손등', '오른손 손목'
]);

export function generateDirt(count, random = Math.random) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > HAND_ZONES.length
  ) throw new RangeError('Invalid dirt count');

  const zones = HAND_ZONES.map((_, index) => index);

  for (let i = zones.length - 1; i > 0; i--) {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) throw new RangeError('Invalid random value');

    const j = Math.floor(value * (i + 1));

    [zones[i], zones[j]] = [zones[j], zones[i]];
  }

  return zones.slice(0, count);
}

export function createHygieneGame({
  random = Math.random,
  now = () => performance.now()
} = {}) {
  let round = 0;
  let phase = 'ready';

  let dirt = new Set();
  let cleaned = new Set();
  let deadline = 0;

  let mistakes = 0;
  let totalMistakes = 0;
  let totalCleaned = 0;
  let completedRounds = 0;
  let points = 0;
  let lastResult = null;

  function getState() {
    const config = HYGIENE_ROUNDS[
      Math.min(round, HYGIENE_ROUNDS.length - 1)
    ];

    const active = phase === 'soap' || phase === 'washing';

    return {
      phase,
      round: Math.min(round + 1, HYGIENE_ROUNDS.length),
      totalRounds: HYGIENE_ROUNDS.length,

      zones: HAND_ZONES.map((name, index) => ({
        index,
        name,
        dirty: dirt.has(index),
        cleaned: cleaned.has(index)
      })),

      dirtCount: dirt.size,
      cleanedCount: cleaned.size,
      totalCleaned,
      mistakes,
      totalMistakes,
      completedRounds,

      remainingMs: active
        ? Math.max(0, deadline - now())
        : 0,

      duration: config.duration,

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

    if (round >= HYGIENE_ROUNDS.length) {
      return false;
    }

    const config = HYGIENE_ROUNDS[round];

    dirt = new Set(generateDirt(config.dirt, random));
    cleaned = new Set();
    mistakes = 0;

    deadline = now() + config.duration;
    phase = 'soap';

    return true;
  }

  function finishRound(timedOut = false) {
    if (
      phase !== 'soap' &&
      phase !== 'washing'
    ) return false;

    const config = HYGIENE_ROUNDS[round];

    const coverage = cleaned.size / dirt.size;

    const remaining = timedOut
      ? 0
      : Math.max(0, deadline - now());

    const perfect =
      !timedOut &&
      cleaned.size === dirt.size;

    const earned = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          80 * coverage +
          (perfect ? 10 : 0) +
          (perfect ? 10 * remaining / config.duration : 0) -
          mistakes * 4
        )
      )
    );

    if (perfect) completedRounds++;

    points += earned;
    totalCleaned += cleaned.size;
    totalMistakes += mistakes;

    lastResult = {
      cleaned: cleaned.size,
      total: dirt.size,
      coverage: Math.round(coverage * 100),
      mistakes,
      perfect,
      timedOut,
      earned
    };

    round++;

    phase = round >= HYGIENE_ROUNDS.length
      ? 'finished'
      : 'result';

    return true;
  }

  function checkDeadline() {
    if (now() < deadline) return true;

    finishRound(true);

    return false;
  }

  function applySoap() {
    if (phase !== 'soap') return false;
    if (!checkDeadline()) return false;

    phase = 'washing';

    return true;
  }

  function scrub(index) {
    if (phase !== 'washing') return false;
    if (!checkDeadline()) return false;

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= HAND_ZONES.length
    ) return false;

    if (cleaned.has(index)) return false;

    if (!dirt.has(index)) {
      mistakes++;
      return false;
    }

    cleaned.add(index);

    return true;
  }

  function rinse() {
    if (phase !== 'washing') return false;
    if (!checkDeadline()) return false;

    return finishRound();
  }

  function tick() {
    if (
      (phase === 'soap' || phase === 'washing') &&
      now() >= deadline
    ) {
      return finishRound(true);
    }

    return false;
  }

  return Object.freeze({
    getState,
    startRound,
    applySoap,
    scrub,
    rinse,
    tick
  });
}

export function createHygieneController({
  container,
  complete,
  cancel
}) {
  const game = createHygieneGame();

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
      'hygiene-action'
    );

    element.type = 'button';
    element.disabled = disabled;

    element.addEventListener('click', () => {
      if (disposed || submitted) return;

      action();
    });

    return element;
  }

  const root = node('div', '', 'hygiene-game');
  const header = node('div', '', 'hygiene-header');
  const roundLabel = node('strong');
  const scoreLabel = node('strong');
  const timerLabel = node('span');

  header.append(
    roundLabel,
    scoreLabel,
    timerLabel
  );

  const track = node('div', '', 'hygiene-track');
  const bar = node('div', '', 'hygiene-bar');

  track.appendChild(bar);

  const content = node('div', '', 'hygiene-content');

  root.append(header, track, content);
  container.appendChild(root);

  function updateTimer() {
    const state = game.getState();

    const active =
      state.phase === 'soap' ||
      state.phase === 'washing';

    track.hidden = !active;

    timerLabel.textContent = active
      ? `${Math.ceil(state.remainingMs / 1000)}초`
      : '';

    bar.style.width =
      `${state.remainingMs / state.duration * 100}%`;

    bar.dataset.urgent =
      state.remainingMs <= 5000
        ? 'true'
        : 'false';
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
        node('h3', '위생 관리 챌린지'),
        node(
          'p',
          '비누를 사용한 뒤 오염된 구역을 모두 세척하고 헹구세요.'
        ),
        node(
          'p',
          '오염되지 않은 구역을 선택하면 게임 점수가 감소합니다. 총 3라운드입니다.'
        ),
        button('활동 시작', () => {
          game.startRound();
          render();
        })
      );
    }

    if (
      state.phase === 'soap' ||
      state.phase === 'washing'
    ) {
      content.append(
        node(
          'h3',
          state.phase === 'soap'
            ? '1단계: 비누 사용'
            : '2단계: 오염 구역 세척'
        ),
        node(
          'p',
          `세척 완료 ${state.cleanedCount}/${state.dirtCount}` +
          ` · 실수 ${state.mistakes}회`
        )
      );

      const hands = node(
        'div',
        '',
        'hygiene-hands'
      );

      for (let side = 0; side < 2; side++) {
        const hand = node(
          'section',
          '',
          'hygiene-hand'
        );

        hand.appendChild(
          node(
            'h3',
            side === 0 ? '왼손' : '오른손'
          )
        );

        const grid = node(
          'div',
          '',
          'hygiene-grid'
        );

        for (const zone of state.zones.slice(
          side * 8,
          side * 8 + 8
        )) {
          const status = zone.cleaned
            ? 'cleaned'
            : zone.dirty
              ? 'dirty'
              : 'normal';

          const icon = zone.cleaned
            ? '✓'
            : zone.dirty
              ? '🦠'
              : '○';

          const tile = button(
            `${icon} ${zone.name.split(' ').slice(1).join(' ')}`,
            () => {
              game.scrub(zone.index);
              render();
            },
            state.phase !== 'washing' ||
            zone.cleaned
          );

          tile.className = 'hygiene-zone';
          tile.dataset.state = status;

          tile.setAttribute(
            'aria-label',
            `${zone.name}: ${
              zone.cleaned
                ? '세척 완료'
                : zone.dirty
                  ? '오염'
                  : '정상'
            }`
          );

          grid.appendChild(tile);
        }

        hand.appendChild(grid);
        hands.appendChild(hand);
      }

      content.appendChild(hands);

      if (state.phase === 'soap') {
        content.appendChild(
          button('🧼 비누 사용하기', () => {
            game.applySoap();
            render();
          })
        );
      } else {
        content.appendChild(
          button(
            state.cleanedCount === state.dirtCount
              ? '💧 헹구기 및 완료'
              : '💧 세척을 마치고 헹구기',
            () => {
              game.rinse();
              render();
            }
          )
        );
      }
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
            ? '모든 오염 제거 성공!'
            : result.timedOut
              ? '시간 초과'
              : '세척 완료'
        ),
        node(
          'p',
          `오염 제거율 ${result.coverage}%`
        ),
        node(
          'p',
          `실수 ${result.mistakes}회 · 획득 ${result.earned}점`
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
            `전체 오염 제거 ${state.totalCleaned}/27`
          ),
          node(
            'p',
            `완료 라운드 ${state.completedRounds}/3`
          ),
          node(
            'p',
            `전체 실수 ${state.totalMistakes}회`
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

    updateTimer();
  }

  timer = setInterval(() => {
    if (disposed) return;

    if (game.tick()) {
      render();
    } else {
      updateTimer();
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