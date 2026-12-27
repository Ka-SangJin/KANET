import { getRank } from './career.mjs';

export const EXECUTIVE_AWARDS = Object.freeze([
  Object.freeze({
    id: 'excellent-employee',
    title: '우수 직원상',
    requiredXP: 1900,
    requiredAffinity: 80,
    requiredMissions: 0,
    money: 200000
  }),
  Object.freeze({
    id: 'technical-merit',
    title: '기술 공로상',
    requiredXP: 4000,
    requiredAffinity: 0,
    requiredMissions: 2,
    money: 500000
  }),
  Object.freeze({
    id: 'best-engineer',
    title: '최우수 엔지니어상',
    requiredXP: 8000,
    requiredAffinity: 0,
    requiredMissions: 3,
    money: 1000000
  })
]);

const rankDialogues = Object.freeze({
  intern: '기초부터 차근차근 배우도록 하세요.',
  entry: '기본적인 장애 대응 능력을 갖추었군요.',
  junior: '이제 독립적으로 업무를 수행할 때입니다.',
  engineer: '우리 회사의 네트워크를 믿고 맡기겠습니다.',
  senior: '중요한 인프라 업무를 맡길 만한 실력이군요.',
  principal: '후배 엔지니어들에게 좋은 본보기가 되어주세요.',
  architect: '우리 회사의 미래 네트워크 전략을 함께 설계합시다.'
});

export function getExecutiveRankDialogue(xp) {
  return rankDialogues[getRank(xp).id];
}

function validInteger(value, min = 0) {
  return Number.isSafeInteger(value) && value >= min;
}

function getDefinition(id) {
  return EXECUTIVE_AWARDS.find(item => item.id === id);
}

export function createExecutiveAwardStore() {
  let records = new Map();

  function getRecords() {
    return [...records.values()].map(item => ({ ...item }));
  }

  function evaluate(id, context = {}) {
    const definition = getDefinition(id);

    if (!definition) {
      return { allowed: false, reason: 'unknown-award' };
    }

    if (records.has(id)) {
      return { allowed: false, reason: 'already-claimed' };
    }

    const {
      xp,
      affinity,
      completedMissions,
      trainingCompleted
    } = context;

    if (
      !validInteger(xp) ||
      !validInteger(affinity) ||
      affinity > 100 ||
      !validInteger(completedMissions) ||
      completedMissions > 3
    ) {
      return { allowed: false, reason: 'invalid-state' };
    }

    if (trainingCompleted !== true) {
      return { allowed: false, reason: 'training-required' };
    }

    if (xp < definition.requiredXP) {
      return { allowed: false, reason: 'rank-required' };
    }

    if (affinity < definition.requiredAffinity) {
      return { allowed: false, reason: 'affinity-required' };
    }

    if (completedMissions < definition.requiredMissions) {
      return { allowed: false, reason: 'missions-required' };
    }

    return { allowed: true, reason: null };
  }

  function getOffers(context) {
    return EXECUTIVE_AWARDS.map(definition => ({
      ...definition,
      ...evaluate(definition.id, context),
      claimed: records.has(definition.id)
    }));
  }

  function claim(id, context, day) {
    if (!validInteger(day, 1)) return null;

    if (!evaluate(id, context).allowed) return null;

    const definition = getDefinition(id);

    const record = {
      id,
      day,
      money: definition.money
    };

    records.set(id, record);

    return { ...record };
  }

  function serialize() {
    return {
      version: 1,
      records: getRecords()
    };
  }

  function reset() {
    records.clear();
  }

  function restore(data) {
    if (data == null) {
      reset();
      return true;
    }

    if (
      data.version !== 1 ||
      !Array.isArray(data.records) ||
      data.records.length > EXECUTIVE_AWARDS.length
    ) return false;

    const next = new Map();

    for (const record of data.records) {
      const definition = getDefinition(record?.id);

      if (
        !definition ||
        next.has(record.id) ||
        !validInteger(record.day, 1) ||
        record.money !== definition.money
      ) return false;

      next.set(record.id, {
        id: record.id,
        day: record.day,
        money: record.money
      });
    }

    records = next;
    return true;
  }

  return Object.freeze({
    evaluate,
    getOffers,
    getRecords,
    claim,
    serialize,
    restore,
    reset
  });
}

export function settleExecutiveAward({
  awardStore,
  economyStore,
  career,
  id,
  context,
  day,
  save
}) {
  if (
    !career ||
    !validInteger(career.money) ||
    !validInteger(career.xp) ||
    !validInteger(day, 1) ||
    typeof save !== 'function'
  ) {
    return { success: false, reason: 'invalid-state' };
  }

  const actualContext = {
    ...context,
    xp: career.xp
  };

  const access = awardStore.evaluate(id, actualContext);

  if (!access.allowed) {
    return { success: false, reason: access.reason };
  }

  const definition = getDefinition(id);
  const balance = career.money + definition.money;

  if (!validInteger(balance)) {
    return { success: false, reason: 'invalid-balance' };
  }

  const previousMoney = career.money;
  const previousAwards = awardStore.serialize();
  const previousEconomy = economyStore.serialize();

  let reason = 'transaction-failed';

  try {
    const record = awardStore.claim(
      id, actualContext, day
    );

    if (!record) {
      throw new Error('Award claim failed');
    }

    if (!economyStore.record({
      type: 'income',
      category: 'bonus',
      amount: definition.money,
      day,
      description: `대표이사 포상: ${definition.title}`,
      balance
    })) {
      throw new Error('Economy record failed');
    }

    career.money = balance;
    reason = 'save-failed';

    if (save() !== true) {
      throw new Error('Award save failed');
    }

    return {
      success: true,
      id,
      title: definition.title,
      amount: definition.money,
      balance
    };

  } catch {
    career.money = previousMoney;
    awardStore.restore(previousAwards);
    economyStore.restore(previousEconomy);

    let rollbackSaved = false;

    try {
      rollbackSaved = save() === true;
    } catch {}

    return {
      success: false,
      reason,
      rollbackSaved
    };
  }
}