export const RANKS = [
  {
    id: 'intern',
    name: '인턴',
    xp: 0,
    difficulty: 1,
    salary: 80000,
    color: '#929ba6'
  },
  {
    id: 'entry',
    name: '신입 엔지니어',
    xp: 150,
    difficulty: 1,
    salary: 120000,
    color: '#64ad83'
  },
  {
    id: 'junior',
    name: '주니어 엔지니어',
    xp: 400,
    difficulty: 2,
    salary: 160000,
    color: '#5d9bdc'
  },
  {
    id: 'engineer',
    name: '네트워크 엔지니어',
    xp: 800,
    difficulty: 3,
    salary: 220000,
    color: '#a28ad9'
  },
  {
    id: 'senior',
    name: '선임 엔지니어',
    xp: 1900,
    difficulty: 4,
    salary: 300000,
    color: '#d5a647'
  },
  {
    id: 'principal',
    name: '수석 엔지니어',
    xp: 4000,
    difficulty: 5,
    salary: 400000,
    color: '#e47e61'
  },
  {
    id: 'architect',
    name: '네트워크 아키텍트',
    xp: 8000,
    difficulty: 5,
    salary: 550000,
    color: '#d5a647'
  }
];

export function getRank(xp = 0) {
  return [...RANKS].reverse().find(
    rank => xp >= rank.xp
  ) ?? RANKS[0];
}

export function getNextRank(xp = 0) {
  return RANKS.find(
    rank => rank.xp > xp
  ) ?? null;
}

export function getRankProgress(xp = 0) {
  const current = getRank(xp);
  const next = getNextRank(xp);

  if (!next) {
    return 100;
  }

  return Math.max(
    0,
    Math.min(
      100,
      ((xp - current.xp) /
        (next.xp - current.xp)) * 100
    )
  );
}

export function getRequiredXP(xp = 0) {
  const next = getNextRank(xp);

  return next ? next.xp - xp : 0;
}

export function getMaxDifficulty(xp = 0) {
  return getRank(xp).difficulty;
}

export function getDailySalary(xp = 0) {
  return getRank(xp).salary;
}