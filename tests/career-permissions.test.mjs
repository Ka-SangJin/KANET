import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RANKS
} from '../src/career.mjs';

import {
  PERMISSIONS,
  RANK_PERMISSIONS,
  getRankPermissions,
  hasPermission,
  getPermissionRequirement,
  getCareerAccess,
  evaluateMissionAccess,
  getPromotionUnlocks
} from '../src/career-permissions.mjs';

const expected = [
  [0, 'intern', 1, 1],
  [150, 'entry', 1, 2],
  [400, 'junior', 2, 4],
  [800, 'engineer', 3, 5],
  [1900, 'senior', 4, 7],
  [4000, 'principal', 5, 9],
  [8000, 'architect', 5, 10]
];

for (const [xp, rankId, difficulty, count] of expected) {
  test(`Rank access: ${rankId}`, () => {
    const access = getCareerAccess(xp);

    assert.equal(access.rankId, rankId);
    assert.equal(access.maxDifficulty, difficulty);
    assert.equal(access.unlockedCount, count);
    assert.equal(access.totalCount, 10);
  });

  test(`Maximum mission difficulty: ${rankId}`, () => {
    for (let level = 1; level <= 5; level++) {
      assert.equal(
        evaluateMissionAccess({
          xp,
          difficulty: level
        }).allowed,
        level <= difficulty
      );
    }
  });
}

test('Intern has basic permission', () => {
  assert.deepEqual(
    getRankPermissions(0),
    ['basic']
  );
});

test('Permissions accumulate after promotion', () => {
  const permissions = getRankPermissions(800);

  for (const id of [
    'basic',
    'maintenance',
    'server',
    'routing',
    'complex'
  ]) {
    assert.ok(permissions.includes(id));
  }
});

test('Architect has all permissions', () => {
  assert.equal(
    getRankPermissions(8000).length,
    Object.keys(PERMISSIONS).length
  );
});

test('Unknown permission rejected', () => {
  assert.equal(
    hasPermission(8000, 'unknown'),
    false
  );

  assert.equal(
    getPermissionRequirement('unknown'),
    null
  );
});

test('Rank threshold enforced', () => {
  assert.equal(hasPermission(399, 'routing'), false);
  assert.equal(hasPermission(400, 'routing'), true);

  assert.equal(hasPermission(1899, 'emergency'), false);
  assert.equal(hasPermission(1900, 'emergency'), true);
});

test('Permission requirements', () => {
  const result = getPermissionRequirement('architecture');

  assert.equal(result.rankId, 'architect');
  assert.equal(result.requiredXP, 8000);
});

test('Locked mission reports required XP', () => {
  const result = evaluateMissionAccess({
    xp: 150,
    difficulty: 3
  });

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'rank-required');
  assert.equal(result.requiredRankId, 'engineer');
  assert.equal(result.remainingXP, 650);
});

test('Permission can require higher rank than difficulty', () => {
  const result = evaluateMissionAccess({
    xp: 4000,
    difficulty: 5,
    permission: 'architecture'
  });

  assert.equal(result.allowed, false);
  assert.equal(result.requiredRankId, 'architect');
  assert.equal(result.remainingXP, 4000);
});

test('Difficulty and permission both required', () => {
  const result = evaluateMissionAccess({
    xp: 150,
    difficulty: 4,
    permission: 'basic'
  });

  assert.equal(result.allowed, false);
  assert.equal(result.requiredRankId, 'senior');
});

test('Authorized specialized mission accepted', () => {
  assert.equal(
    evaluateMissionAccess({
      xp: 1900,
      difficulty: 4,
      permission: 'emergency'
    }).allowed,
    true
  );
});

test('Invalid mission difficulty rejected', () => {
  for (const difficulty of [0, -1, 6, 1.5, NaN]) {
    assert.equal(
      evaluateMissionAccess({
        xp: 8000,
        difficulty
      }).allowed,
      false
    );
  }
});

test('Invalid XP rejected', () => {
  for (const xp of [-1, NaN, Infinity, 1.5, '8000']) {
    assert.equal(getCareerAccess(xp), null);

    assert.equal(
      evaluateMissionAccess({
        xp,
        difficulty: 1
      }).allowed,
      false
    );
  }
});

test('Invalid mission permission rejected', () => {
  assert.equal(
    evaluateMissionAccess({
      xp: 8000,
      difficulty: 1,
      permission: 'unknown'
    }).reason,
    'invalid-permission'
  );
});

test('Single promotion unlocks new permissions', () => {
  assert.deepEqual(
    getPromotionUnlocks(150, 400).map(item => item.id),
    ['server', 'routing']
  );
});

test('Multiple promotions unlock all crossed permissions', () => {
  assert.deepEqual(
    getPromotionUnlocks(0, 800).map(item => item.id),
    ['maintenance', 'server', 'routing', 'complex']
  );
});

test('No promotion produces no new permissions', () => {
  assert.deepEqual(
    getPromotionUnlocks(400, 799),
    []
  );
});

test('XP rollback produces no unlocks', () => {
  assert.deepEqual(
    getPromotionUnlocks(800, 400),
    []
  );
});

test('Existing training progression remains accessible', () => {
  const training = [
    [0, 1, 150],
    [150, 1, 250],
    [400, 2, 400],
    [800, 2, 350],
    [1150, 3, 450],
    [1600, 2, 300]
  ];

  for (const [xp, difficulty] of training) {
    assert.equal(
      evaluateMissionAccess({
        xp,
        difficulty
      }).allowed,
      true
    );
  }
});

test('Existing salary values preserved', () => {
  for (const rank of RANKS) {
    assert.equal(
      getCareerAccess(rank.xp).salary,
      rank.salary
    );
  }
});

test('Permission definitions immutable', () => {
  assert.ok(Object.isFrozen(PERMISSIONS));
  assert.ok(Object.isFrozen(RANK_PERMISSIONS));

  for (const permissions of Object.values(RANK_PERMISSIONS)) {
    assert.ok(Object.isFrozen(permissions));
  }
});

test('Returned permissions cannot change definitions', () => {
  const permissions = getRankPermissions(0);

  permissions.push('architecture');

  assert.equal(
    hasPermission(0, 'architecture'),
    false
  );
});