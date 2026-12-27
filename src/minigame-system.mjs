export const MINIGAMES = Object.freeze({
  'cafeteria-order': Object.freeze({
    id: 'cafeteria-order',
    name: '주문 처리 챌린지',
    mapId: 'cafeteria',
    description: '주문 내용을 기억하고 정확하게 음식을 준비하세요.',
    passingScore: 60,
    reward: 3000,
    dailyLimit: 3
  }),

  'lounge-memory': Object.freeze({
    id: 'lounge-memory',
    name: '카드 기억력 게임',
    mapId: 'lounge',
    description: '같은 그림의 카드를 찾아 짝을 맞추세요.',
    passingScore: 60,
    reward: 2000,
    dailyLimit: 3
  }),

  'lounge-coffee': Object.freeze({
    id: 'lounge-coffee',
    name: '커피 제조 챌린지',
    mapId: 'lounge',
    description: '정확한 순서로 커피를 제조하세요.',
    passingScore: 70,
    reward: 3000,
    dailyLimit: 3
  }),

  'restroom-hygiene': Object.freeze({
    id: 'restroom-hygiene',
    name: '손 씻기 챌린지',
    mapId: 'restroom',
    description: '정확한 순서로 위생 관리를 완료하세요.',
    passingScore: 70,
    reward: 1000,
    dailyLimit: 2
  }),

  'meeting-quiz': Object.freeze({
    id: 'meeting-quiz',
    name: '네트워크 기술 퀴즈',
    mapId: 'meeting-room',
    description: '네트워크 기술 문제를 해결하세요.',
    passingScore: 70,
    reward: 5000,
    dailyLimit: 3
  }),

  'server-cabling': Object.freeze({
    id: 'server-cabling',
    name: '서버실 케이블 연결',
    mapId: 'server-room',
    description: '장비와 포트를 올바르게 연결하세요.',
    passingScore: 80,
    reward: 7000,
    dailyLimit: 3
  }),

  'server-diagnosis': Object.freeze({
    id: 'server-diagnosis',
    name: '긴급 장애 진단',
    mapId: 'server-room',
    description: '장비 상태와 증상을 분석해 장애 원인을 찾으세요.',
    passingScore: 80,
    reward: 8000,
    dailyLimit: 3
  }),

  'lobby-security': Object.freeze({
    id: 'lobby-security',
    name: '방문객 출입 관리',
    mapId: 'lobby',
    description: '방문객 정보와 출입 권한을 확인하세요.',
    passingScore: 70,
    reward: 4000,
    dailyLimit: 3
  }),

  'hallway-event': Object.freeze({
    id: 'hallway-event',
    name: '사내 돌발 상황',
    mapId: 'hallway',
    description: '사내에서 발생한 돌발 상황에 대응하세요.',
    passingScore: 70,
    reward: 4000,
    dailyLimit: 2
  })
});

function validDay(day) {
  return Number.isSafeInteger(day) && day >= 1;
}

function validScore(score) {
  return Number.isInteger(score) &&
    score >= 0 &&
    score <= 100;
}

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function getMinigame(id) {
  return Object.hasOwn(MINIGAMES, id)
    ? MINIGAMES[id]
    : null;
}

export function getMinigamesByMap(mapId) {
  return Object.values(MINIGAMES).filter(
    game => game.mapId === mapId
  );
}

export function getScoreGrade(score) {
  if (!validScore(score)) return null;

  if (score === 100) return 'S';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';

  return 'F';
}

function emptyStats() {
  return {
    attempts: 0,
    successes: 0,
    bestScore: 0,
    totalScore: 0,
    totalReward: 0,
    rewardDay: 0,
    rewardedToday: 0
  };
}

export function createMinigameStore() {
  const records = new Map();

  let activeSession = null;
  let sequence = 0;

  function getStats(id, day = null) {
    if (!getMinigame(id)) return null;

    const stats = records.get(id) ?? emptyStats();

    return {
      ...stats,

      averageScore: stats.attempts
        ? Math.round(stats.totalScore / stats.attempts)
        : 0,

      rewardedToday:
        day !== null && day !== stats.rewardDay
          ? 0
          : stats.rewardedToday
    };
  }

  function getSummary() {
    let attempts = 0;
    let successes = 0;
    let totalReward = 0;
    let perfectGames = 0;
    let playedGames = 0;

    for (const stats of records.values()) {
      attempts += stats.attempts;
      successes += stats.successes;
      totalReward += stats.totalReward;

      if (stats.bestScore === 100) {
        perfectGames++;
      }

      if (stats.attempts > 0) {
        playedGames++;
      }
    }

    return {
      attempts,
      successes,
      totalReward,
      perfectGames,
      playedGames,
      totalGames: Object.keys(MINIGAMES).length
    };
  }

  function start({ id, mapId, day } = {}) {
    const game = getMinigame(id);

    if (!game) {
      return { success: false, reason: 'unknown-game' };
    }

    if (game.mapId !== mapId) {
      return { success: false, reason: 'wrong-map' };
    }

    if (!validDay(day)) {
      return { success: false, reason: 'invalid-day' };
    }

    if (activeSession) {
      return { success: false, reason: 'already-playing' };
    }

    const stats = records.get(id);

    if (stats && day < stats.rewardDay) {
      return { success: false, reason: 'invalid-day' };
    }

    sequence++;

    activeSession = {
      token: `${id}:${day}:${sequence}`,
      id,
      mapId,
      day
    };

    return {
      success: true,
      session: { ...activeSession },
      game
    };
  }

  function getActiveSession() {
    return activeSession
      ? { ...activeSession }
      : null;
  }

  function cancel(token) {
    if (
      !activeSession ||
      activeSession.token !== token
    ) return false;

    activeSession = null;

    return true;
  }

  function evaluateResult({
    token,
    score,
    mapId,
    day
  } = {}) {
    if (
      !activeSession ||
      activeSession.token !== token
    ) {
      return {
        success: false,
        reason: 'invalid-session'
      };
    }

    if (!validScore(score)) {
      return {
        success: false,
        reason: 'invalid-score'
      };
    }

    if (mapId !== activeSession.mapId) {
      return {
        success: false,
        reason: 'wrong-map'
      };
    }

    if (
      !validDay(day) ||
      day !== activeSession.day
    ) {
      return {
        success: false,
        reason: 'invalid-day'
      };
    }

    const game = getMinigame(activeSession.id);

    const stats = records.get(game.id) ?? emptyStats();

    const rewardedToday =
      stats.rewardDay === day
        ? stats.rewardedToday
        : 0;

    const passed = score >= game.passingScore;

    const rewardEligible =
      passed && rewardedToday < game.dailyLimit;

    const reward = rewardEligible
      ? Math.floor(game.reward * score / 100)
      : 0;

    const nextStats = {
      attempts: stats.attempts + 1,
      successes: stats.successes + Number(passed),

      bestScore: Math.max(
        stats.bestScore,
        score
      ),

      totalScore: stats.totalScore + score,
      totalReward: stats.totalReward + reward,

      rewardDay: day,

      rewardedToday:
        rewardedToday + Number(rewardEligible)
    };

    if (!Object.values(nextStats).every(validCount)) {
      return {
        success: false,
        reason: 'overflow'
      };
    }

    return {
      success: true,
      id: game.id,
      name: game.name,
      day,
      score,
      grade: getScoreGrade(score),
      passed,
      reward,
      rewardEligible,

      dailyLimitReached:
        rewardedToday >= game.dailyLimit,

      remainingRewards: Math.max(
        0,
        game.dailyLimit - nextStats.rewardedToday
      ),

      newRecord: score > stats.bestScore,
      stats: nextStats
    };
  }

  function finish(options) {
    const result = evaluateResult(options);

    if (!result.success) return result;

    records.set(result.id, { ...result.stats });

    activeSession = null;

    return result;
  }

  function serialize() {
    return {
      version: 1,

      records: Object.fromEntries(
        [...records].map(([id, stats]) => [
          id,
          { ...stats }
        ])
      )
    };
  }

  function reset() {
    records.clear();
    activeSession = null;
  }

  function restore(saved) {
    reset();

    if (
      !saved ||
      saved.version !== 1 ||
      !saved.records ||
      typeof saved.records !== 'object' ||
      Array.isArray(saved.records)
    ) return false;

    for (const [id, stats] of Object.entries(saved.records)) {
      const game = getMinigame(id);

      if (!game || !stats || typeof stats !== 'object') {
        continue;
      }

      const fields = Object.keys(emptyStats());

      if (!fields.every(key => validCount(stats[key]))) {
        continue;
      }

      if (
        !validScore(stats.bestScore) ||
        stats.successes > stats.attempts ||
        stats.totalScore > stats.attempts * 100 ||
        stats.bestScore > stats.totalScore ||
        stats.rewardedToday > game.dailyLimit ||
        stats.rewardedToday > stats.successes ||
        (stats.attempts > 0 && !validDay(stats.rewardDay)) ||
        (stats.attempts === 0 && fields.some(
          key => stats[key] !== 0
        ))
      ) continue;

      records.set(
        id,
        Object.fromEntries(
          fields.map(key => [key, stats[key]])
        )
      );
    }

    return true;
  }

  return {
    getStats,
    getSummary,
    start,
    getActiveSession,
    cancel,
    evaluateResult,
    finish,
    serialize,
    restore,
    reset
  };
}

export function settleMinigameResult({
  minigameStore,
  economyStore,
  career,
  token,
  score,
  mapId,
  day,
  save
} = {}) {
  if (
    !minigameStore ||
    !economyStore ||
    !career ||
    typeof save !== 'function' ||
    !Number.isSafeInteger(career.money) ||
    career.money < 0
  ) {
    return {
      success: false,
      reason: 'invalid-context'
    };
  }

  const options = {
    token,
    score,
    mapId,
    day
  };

  const preview =
    minigameStore.evaluateResult(options);

  if (!preview.success) {
    return preview;
  }

  const nextMoney =
    career.money + preview.reward;

  if (!Number.isSafeInteger(nextMoney)) {
    return {
      success: false,
      reason: 'overflow'
    };
  }

  const previousMoney = career.money;

  const previousMinigames =
    minigameStore.serialize();

  const previousEconomy =
    economyStore.serialize();

  let failureReason = 'save-failed';

  try {
    const result =
      minigameStore.finish(options);

    if (!result.success) {
      return result;
    }

    career.money = nextMoney;

    if (result.reward > 0) {
      const recorded = economyStore.record({
        type: 'income',
        category: 'minigame',
        amount: result.reward,
        day,
        description: result.name,
        balance: career.money
      });

      if (!recorded) {
        failureReason = 'economy-record-failed';

        throw new Error(
          'Minigame economy record failed'
        );
      }
    }

    if (save() !== true) {
      throw new Error(
        'Minigame save failed'
      );
    }

    return {
      ...result,
      balance: career.money,
      saved: true
    };
  } catch {
    career.money = previousMoney;

    minigameStore.restore(previousMinigames);
    economyStore.restore(previousEconomy);

    let rollbackSaved = false;

    try {
      rollbackSaved = save() === true;
    } catch {
      rollbackSaved = false;
    }

    return {
      success: false,
      reason: failureReason,
      reward: 0,
      balance: career.money,
      rollbackSaved,
      sessionClosed: true
    };
  }
}
