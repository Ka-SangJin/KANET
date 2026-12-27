import { RANKS, getRank } from './career.mjs';

export const PERMISSIONS = Object.freeze({
  basic: '기본 네트워크 점검',
  maintenance: '사내 네트워크 유지보수',
  server: '서버망 관리',
  routing: '라우팅 관리',
  complex: '복합 장애 대응',
  emergency: '긴급 장애 대응',
  infrastructure: '인프라 관리',
  design: '네트워크 설계',
  project: '프로젝트 관리',
  architecture: '전체 네트워크 아키텍처 설계'
});

export const RANK_PERMISSIONS = Object.freeze({
  intern: Object.freeze([
    'basic'
  ]),

  entry: Object.freeze([
    'maintenance'
  ]),

  junior: Object.freeze([
    'server',
    'routing'
  ]),

  engineer: Object.freeze([
    'complex'
  ]),

  senior: Object.freeze([
    'emergency',
    'infrastructure'
  ]),

  principal: Object.freeze([
    'design',
    'project'
  ]),

  architect: Object.freeze([
    'architecture'
  ])
});

function validXP(xp) {
  return Number.isSafeInteger(xp) && xp >= 0;
}

export function getRankPermissions(xp = 0) {
  if (!validXP(xp)) return [];

  const rank = getRank(xp);

  const index = RANKS.findIndex(
    item => item.id === rank.id
  );

  return RANKS
    .slice(0, index + 1)
    .flatMap(item =>
      RANK_PERMISSIONS[item.id] ?? []
    );
}

export function hasPermission(xp, permission) {
  if (!Object.hasOwn(PERMISSIONS, permission)) {
    return false;
  }

  return getRankPermissions(xp).includes(permission);
}

export function getPermissionRequirement(permission) {
  if (!Object.hasOwn(PERMISSIONS, permission)) {
    return null;
  }

  const rank = RANKS.find(item =>
    RANK_PERMISSIONS[item.id]?.includes(permission)
  );

  return rank ? {
    permission,
    label: PERMISSIONS[permission],
    rankId: rank.id,
    rankName: rank.name,
    requiredXP: rank.xp
  } : null;
}

export function getCareerAccess(xp = 0) {
  if (!validXP(xp)) return null;

  const rank = getRank(xp);

  const permissions = Object.keys(PERMISSIONS).map(id => ({
    ...getPermissionRequirement(id),
    unlocked: hasPermission(xp, id)
  }));

  return {
    rankId: rank.id,
    rankName: rank.name,
    xp,
    salary: rank.salary,
    maxDifficulty: rank.difficulty,
    permissions,
    unlockedCount: permissions.filter(
      item => item.unlocked
    ).length,
    totalCount: permissions.length
  };
}

export function evaluateMissionAccess({
  xp,
  difficulty,
  permission = null
} = {}) {
  if (
    !validXP(xp) ||
    !Number.isInteger(difficulty) ||
    difficulty < 1 ||
    difficulty > 5
  ) {
    return {
      allowed: false,
      reason: 'invalid-mission'
    };
  }

  if (
    permission !== null &&
    !Object.hasOwn(PERMISSIONS, permission)
  ) {
    return {
      allowed: false,
      reason: 'invalid-permission'
    };
  }

  const requiredRank = RANKS.find(rank =>
    rank.difficulty >= difficulty &&
    (
      permission === null ||
      hasPermission(rank.xp, permission)
    )
  );

  if (!requiredRank) {
    return {
      allowed: false,
      reason: 'unavailable'
    };
  }

  const current = getRank(xp);

  if (xp < requiredRank.xp) {
    return {
      allowed: false,
      reason: 'rank-required',
      currentRank: current.name,
      requiredRank: requiredRank.name,
      requiredRankId: requiredRank.id,
      requiredXP: requiredRank.xp,
      remainingXP: requiredRank.xp - xp
    };
  }

  return {
    allowed: true,
    currentRank: current.name,
    maxDifficulty: current.difficulty,
    requiredRank: requiredRank.name
  };
}

export function getPromotionUnlocks(previousXP, nextXP) {
  if (
    !validXP(previousXP) ||
    !validXP(nextXP) ||
    nextXP < previousXP
  ) return [];

  const previous = new Set(
    getRankPermissions(previousXP)
  );

  return getRankPermissions(nextXP)
    .filter(id => !previous.has(id))
    .map(id => ({
      id,
      label: PERMISSIONS[id]
    }));
}

export function getPromotionDetails(
  oldRankId,
  newRankId,
  currentXP
) {
  if (!validXP(currentXP)) return null;

  const oldIndex = RANKS.findIndex(
    rank => rank.id === oldRankId
  );

  const newIndex = RANKS.findIndex(
    rank => rank.id === newRankId
  );

  if (
    oldIndex < 0 ||
    newIndex <= oldIndex
  ) return null;

  const oldRank = RANKS[oldIndex];
  const newRank = RANKS[newIndex];

  if (getRank(currentXP).id !== newRankId) {
    return null;
  }

  const nextRank = RANKS[newIndex + 1] ?? null;

  return {
    oldRank: oldRank.name,
    newRank: newRank.name,

    levelsGained: newIndex - oldIndex,

    oldSalary: oldRank.salary,
    newSalary: newRank.salary,
    salaryIncrease: newRank.salary - oldRank.salary,

    oldDifficulty: oldRank.difficulty,
    newDifficulty: newRank.difficulty,

    difficultyIncrease:
      newRank.difficulty - oldRank.difficulty,

    unlockedPermissions: getPromotionUnlocks(
      oldRank.xp,
      newRank.xp
    ),

    currentXP,

    nextRank: nextRank?.name ?? null,

    remainingXP: nextRank
      ? nextRank.xp - currentXP
      : 0,

    isMaxRank: nextRank === null
  };
}
