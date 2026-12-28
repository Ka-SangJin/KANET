export const ECONOMY_CATEGORIES = Object.freeze({
  salary: '급여',
  mission: '업무 보상',
  cafeteria: '식비',
  coffee: '커피',
  minigame: '미니게임',
  bonus: '보너스',
  groceries: '장보기',
  clothing: '의류',
  furniture: '가구',
  living: '생활비',
  other: '기타'
});

const MAX_HISTORY = 200;

function validMoney(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validDay(day) {
  return Number.isSafeInteger(day) && day >= 1;
}

export function createEconomyStore() {
  let history = [];
  let totalIncome = 0;
  let totalExpense = 0;
  let lastSalaryDay = 0;

  function getSummary() {
    return {
      totalIncome,
      totalExpense,
      netIncome: totalIncome - totalExpense,
      lastSalaryDay,
      transactionCount: history.length
    };
  }

  function getHistory() {
    return history.map(record => ({ ...record })).reverse();
  }

  function canReceiveSalary(day) {
    return validDay(day) && day > lastSalaryDay;
  }

  function record({
    type,
    category,
    amount,
    day,
    description = '',
    balance
  }) {
    if (
      !['income', 'expense'].includes(type) ||
      !Object.hasOwn(ECONOMY_CATEGORIES, category) ||
      !validMoney(amount) ||
      amount === 0 ||
      !validMoney(balance) ||
      !validDay(day)
    ) return false;

    if (
      category === 'salary' &&
      (type !== 'income' || !canReceiveSalary(day))
    ) return false;

    const nextIncome =
      totalIncome + (type === 'income' ? amount : 0);

    const nextExpense =
      totalExpense + (type === 'expense' ? amount : 0);

    if (
      !validMoney(nextIncome) ||
      !validMoney(nextExpense)
    ) return false;

    history.push({
      type,
      category,
      amount,
      day,
      description: String(description).slice(0, 100),
      balance
    });

    if (history.length > MAX_HISTORY) {
      history.shift();
    }

    totalIncome = nextIncome;
    totalExpense = nextExpense;

    if (category === 'salary') {
      lastSalaryDay = day;
    }

    return true;
  }

  function serialize() {
    return {
      version: 1,
      history: history.map(item => ({ ...item })),
      totalIncome,
      totalExpense,
      lastSalaryDay
    };
  }

  function reset() {
    history = [];
    totalIncome = 0;
    totalExpense = 0;
    lastSalaryDay = 0;
  }

  function restore(data) {
    reset();

    if (
      data?.version !== 1 ||
      !Array.isArray(data.history) ||
      !validMoney(data.totalIncome) ||
      !validMoney(data.totalExpense) ||
      !validMoney(data.lastSalaryDay)
    ) return false;

    const records = data.history.slice(-MAX_HISTORY);

    if (!records.every(item =>
      item &&
      ['income', 'expense'].includes(item.type) &&
      Object.hasOwn(ECONOMY_CATEGORIES, item.category) &&
      validMoney(item.amount) &&
      item.amount > 0 &&
      validMoney(item.balance) &&
      validDay(item.day) &&
      typeof item.description === 'string' &&
      (
        item.category !== 'salary' ||
        (
          item.type === 'income' &&
          item.day <= data.lastSalaryDay
        )
      )
    )) return false;

    const income = records
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + item.amount, 0);

    const expense = records
      .filter(item => item.type === 'expense')
      .reduce((sum, item) => sum + item.amount, 0);

    if (
      income > data.totalIncome ||
      expense > data.totalExpense
    ) return false;

    const salaryDays = records
      .filter(item => item.category === 'salary')
      .map(item => item.day);

    if (new Set(salaryDays).size !== salaryDays.length) {
      return false;
    }

    history = records.map(item => ({ ...item }));
    totalIncome = data.totalIncome;
    totalExpense = data.totalExpense;
    lastSalaryDay = data.lastSalaryDay;

    return true;
  }

  return Object.freeze({
    getSummary,
    getHistory,
    canReceiveSalary,
    record,
    serialize,
    restore,
    reset
  });
}

export function applyTransaction({
  career,
  economyStore,
  type,
  category,
  amount,
  day,
  description = '',
  save
}) {
  if (
    !validMoney(career.money) ||
    !validMoney(amount) ||
    amount === 0 ||
    !validDay(day) ||
    !['income', 'expense'].includes(type) ||
    !Object.hasOwn(ECONOMY_CATEGORIES, category) ||
    typeof save !== 'function'
  ) {
    return { success: false, reason: 'invalid-state' };
  }

  if (category === 'salary') {
    if (type !== 'income') {
      return { success: false, reason: 'invalid-state' };
    }

    if (!economyStore.canReceiveSalary(day)) {
      return {
        success: false,
        reason: 'salary-already-paid'
      };
    }
  }

  const previousMoney = career.money;

  const balance = type === 'income'
    ? previousMoney + amount
    : previousMoney - amount;

  if (balance < 0) {
    return {
      success: false,
      reason: 'insufficient-money'
    };
  }

  if (!validMoney(balance)) {
    return { success: false, reason: 'invalid-state' };
  }

  const previousEconomy = economyStore.serialize();

  try {
    if (!economyStore.record({
      type,
      category,
      amount,
      day,
      description,
      balance
    })) {
      return {
        success: false,
        reason: 'invalid-transaction'
      };
    }

    career.money = balance;

    if (save() !== true) {
      throw new Error('Economy save failed');
    }

    return {
      success: true,
      type,
      category,
      amount,
      balance,
      summary: economyStore.getSummary()
    };

  } catch (error) {
    career.money = previousMoney;
    economyStore.restore(previousEconomy);

    let rollbackSaved = false;

    try {
      rollbackSaved = save() === true;
    } catch {}

    return {
      success: false,
      reason: 'save-failed',
      rollbackSaved
    };
  }
}

export function payDailySalary({
  career,
  economyStore,
  salary,
  day,
  save
}) {
  return applyTransaction({
    career,
    economyStore,
    type: 'income',
    category: 'salary',
    amount: salary,
    day,
    description: `${day}일차 급여`,
    save
  });
}