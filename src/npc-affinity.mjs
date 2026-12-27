export const AFFINITY_MAX = 100;
export const AFFINITY_DAILY_MAX = 5;

const rewards = Object.freeze({
  casual: 2,
  work: 1,
  advice: 1
});

const validId = id =>
  typeof id === 'string' &&
  /^[a-z][a-z0-9_-]{0,63}$/.test(id);

const validDay = day =>
  Number.isSafeInteger(day) && day >= 1;

const clamp = (value, max) =>
  Number.isFinite(value)
    ? Math.max(0, Math.min(max, Math.floor(value)))
    : 0;

export function getAffinityLevel(score) {
  score = clamp(score, AFFINITY_MAX);

  if (score >= 80) return '절친한 동료';
  if (score >= 60) return '신뢰하는 동료';
  if (score >= 30) return '친근한 사이';
  if (score >= 10) return '안면 있는 사이';

  return '낯선 사이';
}

export function createAffinityStore() {
  const records = new Map();

  function get(id) {
    const record = records.get(id);

    const score = record?.score ?? 0;

    return {
      score,
      level: getAffinityLevel(score),
      day: record?.day ?? 0,
      earnedToday: record?.earnedToday ?? 0
    };
  }

  function gain(id, action, day) {
    if (
      !validId(id) ||
      !validDay(day) ||
      !Object.hasOwn(rewards, action)
    ) {
      return 0;
    }

    const record = get(id);

    if (day < record.day) return 0;

    if (record.day !== day) {
      record.day = day;
      record.earnedToday = 0;
    }

    const amount = Math.min(
      rewards[action],
      AFFINITY_MAX - record.score,
      AFFINITY_DAILY_MAX - record.earnedToday
    );

    record.score += amount;
    record.earnedToday += amount;

    records.set(id, {
      score: record.score,
      day: record.day,
      earnedToday: record.earnedToday
    });

    return amount;
  }

  function serialize() {
    return {
      version: 1,
      records: Object.fromEntries(
        [...records].map(([id, record]) =>
          [id, { ...record }]
        )
      )
    };
  }

  function restore(data) {
    records.clear();

    if (
      data?.version !== 1 ||
      !data.records ||
      typeof data.records !== 'object' ||
      Array.isArray(data.records)
    ) {
      return false;
    }

    for (const [id, record] of Object.entries(data.records)) {
      if (
        !validId(id) ||
        !record ||
        !validDay(record.day)
      ) continue;

      const score = clamp(record.score, AFFINITY_MAX);

      records.set(id, {
        score,
        day: record.day,
        earnedToday: Math.min(
          score,
          clamp(record.earnedToday, AFFINITY_DAILY_MAX)
        )
      });
    }

    return true;
  }

  function reset() {
    records.clear();
  }

  return Object.freeze({
    get,
    gain,
    serialize,
    restore,
    reset
  });
}