
export const REVIEW_VALIDATOR_VERSION = 1;

export const MAX_REVIEW_CONTEXT_LENGTH = 8000;

const MAX_COUNT = 1000000;

const SCORE_DEFINITIONS = Object.freeze([
  {
    id: 'resolution',
    label: '업무 해결 능력',
    maxScore: 40
  },

  {
    id: 'accuracy',
    label: 'CLI 정확도',
    maxScore: 20
  },

  {
    id: 'diagnosis',
    label: '장애 진단 능력',
    maxScore: 15
  },

  {
    id: 'verification',
    label: '검증 및 저장',
    maxScore: 15
  },

  {
    id: 'efficiency',
    label: '문제 해결 효율성',
    maxScore: 10
  }
]);

const VALID_MISSION_TYPES = new Set([
  'training',
  'dynamic'
]);

const VALID_DIAGNOSTIC_CATEGORIES = new Set([
  'interfaces',
  'routing',
  'connectivity',
  'configuration',
  'general'
]);

const COUNT_FIELDS = [
  'totalCommands',
  'totalRecorded',
  'evaluatedCommands',
  'successfulCommands',
  'errors',
  'unknownResults',
  'repeatedErrors',
  'accuracyPercent',
  'helpCommands',
  'diagnosticCommands',
  'diagnosticsBeforeChange',
  'configurationChanges',
  'configurationSaves',
  'successfulPings',
  'failedPings',
  'changedRouterCount',
  'savedRouterCount',
  'basicHintsUsed',
  'aiHintsUsed'
];

const BOOLEAN_FIELDS = [
  'verifiedAfterChange',
  'allChangedRoutersSaved',
  'historyComplete'
];

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function isIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_./-]{1,80}$/.test(value)
  );
}

function isCount(value) {
  return (
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_COUNT
  );
}

function invalid(error) {
  return {
    valid: false,
    error,
    context: null
  };
}

function valid(context) {
  return {
    valid: true,
    error: null,
    context
  };
}

function getGrade(score) {
  if (score >= 95) {
    return {
      grade: 'S',
      gradeLabel: '탁월한 업무 처리'
    };
  }

  if (score >= 85) {
    return {
      grade: 'A',
      gradeLabel: '우수한 업무 처리'
    };
  }

  if (score >= 75) {
    return {
      grade: 'B',
      gradeLabel: '안정적인 업무 처리'
    };
  }

  if (score >= 60) {
    return {
      grade: 'C',
      gradeLabel: '추가 학습 필요'
    };
  }

  return {
    grade: 'D',
    gradeLabel: '기초 역량 보완 필요'
  };
}

function sanitizeMission(mission) {
  if (!isObject(mission)) {
    throw new Error(
      'Invalid review mission'
    );
  }

  if (!isIdentifier(mission.id)) {
    throw new Error(
      'Invalid mission ID'
    );
  }

  if (
    !VALID_MISSION_TYPES.has(
      mission.type
    )
  ) {
    throw new Error(
      'Invalid mission type'
    );
  }

  const difficulty =
    mission.difficulty;

  if (
    difficulty !== null &&
    (
      !Number.isInteger(difficulty) ||
      difficulty < 1 ||
      difficulty > 5
    )
  ) {
    throw new Error(
      'Invalid mission difficulty'
    );
  }

  return {
    id: mission.id,
    type: mission.type,
    difficulty
  };
}

function sanitizeEvaluation(evaluation) {
  if (!isObject(evaluation)) {
    throw new Error(
      'Invalid evaluation'
    );
  }

  const fields = [
    'connected',
    'configurationComplete',
    'configurationSaved',
    'missionSolved'
  ];

  const result = {};

  for (const field of fields) {
    if (
      typeof evaluation[field] !==
        'boolean'
    ) {
      throw new Error(
        `Invalid evaluation field: ${field}`
      );
    }

    result[field] =
      evaluation[field];
  }

  if (
    !result.connected ||
    !result.configurationComplete ||
    !result.configurationSaved ||
    !result.missionSolved
  ) {
    throw new Error(
      'Mission must be completed'
    );
  }

  return result;
}

function sanitizePerformance(performance) {
  if (!isObject(performance)) {
    throw new Error(
      'Invalid performance'
    );
  }

  if (
    !Array.isArray(performance.scores) ||
    performance.scores.length !== 5
  ) {
    throw new Error(
      'Invalid performance scores'
    );
  }

  const scores =
    SCORE_DEFINITIONS.map(definition => {
      const matching =
        performance.scores.filter(
          item => item?.id === definition.id
        );

      if (matching.length !== 1) {
        throw new Error(
          'Missing or duplicate score'
        );
      }

      const item = matching[0];

      if (
        !Number.isInteger(item.score) ||
        item.score < 0 ||
        item.score > definition.maxScore
      ) {
        throw new Error(
          `Invalid score: ${definition.id}`
        );
      }

      return {
        id: definition.id,

        label: definition.label,

        score: item.score,

        maxScore: definition.maxScore
      };
    });

  const total = scores.reduce(
    (sum, item) =>
      sum + item.score,

    0
  );

  if (
    performance.score !== total ||
    performance.maxScore !== 100
  ) {
    throw new Error(
      'Performance score mismatch'
    );
  }

  return {
    score: total,

    maxScore: 100,

    ...getGrade(total),

    scores
  };
}

function sanitizeStatistics(statistics) {
  if (!isObject(statistics)) {
    throw new Error(
      'Invalid review statistics'
    );
  }

  const result = {};

  for (const field of COUNT_FIELDS) {
    if (!isCount(statistics[field])) {
      throw new Error(
        `Invalid statistic: ${field}`
      );
    }

    result[field] =
      statistics[field];
  }

  for (const field of BOOLEAN_FIELDS) {
    if (
      typeof statistics[field] !==
        'boolean'
    ) {
      throw new Error(
        `Invalid statistic: ${field}`
      );
    }

    result[field] =
      statistics[field];
  }

  if (
    !Array.isArray(
      statistics.diagnosticCategories
    ) ||
    statistics.diagnosticCategories.length > 5
  ) {
    throw new Error(
      'Invalid diagnostic categories'
    );
  }

  if (
    statistics.diagnosticCategories.some(
      category =>
        !VALID_DIAGNOSTIC_CATEGORIES.has(
          category
        )
    )
  ) {
    throw new Error(
      'Unknown diagnostic category'
    );
  }

  result.diagnosticCategories = [
    ...new Set(
      statistics.diagnosticCategories
    )
  ];

  return result;
}

function validateStatisticsConsistency(stats) {
  if (
    stats.totalCommands >
      stats.totalRecorded
  ) {
    throw new Error(
      'Invalid total command count'
    );
  }

  if (
    stats.evaluatedCommands +
      stats.helpCommands !==
      stats.totalCommands
  ) {
    throw new Error(
      'Invalid evaluated command count'
    );
  }

  if (
    stats.successfulCommands +
      stats.errors +
      stats.unknownResults !==
      stats.evaluatedCommands
  ) {
    throw new Error(
      'Invalid command result count'
    );
  }

  if (
    stats.repeatedErrors >
      Math.max(0, stats.errors - 1)
  ) {
    throw new Error(
      'Invalid repeated error count'
    );
  }

  const expectedAccuracy =
    stats.evaluatedCommands > 0
      ? Math.round(
          stats.successfulCommands /
          stats.evaluatedCommands *
          100
        )
      : 0;

  if (
    stats.accuracyPercent !==
      expectedAccuracy
  ) {
    throw new Error(
      'Invalid accuracy percentage'
    );
  }

  if (
    stats.diagnosticCommands >
      stats.successfulCommands
  ) {
    throw new Error(
      'Invalid diagnostic command count'
    );
  }

  if (
    stats.diagnosticsBeforeChange >
      stats.diagnosticCommands
  ) {
    throw new Error(
      'Invalid diagnostic sequence'
    );
  }

  if (
    stats.diagnosticCategories.length >
      stats.diagnosticsBeforeChange
  ) {
    throw new Error(
      'Invalid diagnostic category count'
    );
  }

  if (
    stats.configurationChanges >
      stats.successfulCommands ||
    stats.configurationSaves >
      stats.successfulCommands
  ) {
    throw new Error(
      'Invalid configuration statistics'
    );
  }

  if (
    stats.successfulPings +
      stats.failedPings >
      stats.successfulCommands
  ) {
    throw new Error(
      'Invalid connectivity statistics'
    );
  }

  if (
    stats.verifiedAfterChange &&
    stats.successfulPings === 0
  ) {
    throw new Error(
      'Missing successful connectivity test'
    );
  }

  if (
    stats.changedRouterCount >
      stats.configurationChanges ||
    stats.savedRouterCount >
      stats.configurationSaves
  ) {
    throw new Error(
      'Invalid router statistics'
    );
  }

  if (
    stats.allChangedRoutersSaved &&
    (
      stats.changedRouterCount === 0 ||
      stats.savedRouterCount <
        stats.changedRouterCount
    )
  ) {
    throw new Error(
      'Invalid router save status'
    );
  }

  if (
    stats.historyComplete &&
    stats.totalCommands !==
      stats.totalRecorded
  ) {
    throw new Error(
      'Invalid command history status'
    );
  }
}

function validateScoreConsistency(
  performance,
  stats
) {
  const accuracy =
    stats.evaluatedCommands > 0
      ? Math.round(
          stats.successfulCommands /
          stats.evaluatedCommands *
          20
        )
      : 0;

  const diagnosis =
    (stats.diagnosticCommands > 0 ? 5 : 0) +
    (stats.diagnosticsBeforeChange > 0 ? 5 : 0) +
    (stats.diagnosticCategories.length >= 2 ? 5 : 0);

  const verification =
    (stats.verifiedAfterChange ? 7 : 0) +
    5 +
    (stats.allChangedRoutersSaved ? 3 : 0);

  let efficiency = 0;

  if (stats.evaluatedCommands > 0) {
    const errorRate =
      (
        stats.errors +
        stats.unknownResults
      ) /
      stats.evaluatedCommands;

    efficiency = Math.max(
      0,

      10 -
      Math.round(errorRate * 6) -
      Math.min(4, stats.repeatedErrors)
    );
  }

  const expectedScores = {
    resolution: 40,
    accuracy,
    diagnosis,
    verification,
    efficiency
  };

  for (const item of performance.scores) {
    if (
      item.score !==
        expectedScores[item.id]
    ) {
      throw new Error(
        `Inconsistent score: ${item.id}`
      );
    }
  }
}

function createLimitations(stats) {
  const limitations = [];

  if (!stats.historyComplete) {
    limitations.push(
      'incomplete-command-history'
    );
  }

  if (stats.evaluatedCommands === 0) {
    limitations.push(
      'insufficient-command-history'
    );
  }

  if (stats.unknownResults > 0) {
    limitations.push(
      'unknown-command-results'
    );
  }

  return limitations;
}

function createFeedback(stats) {
  const strengths = [
    '네트워크 통신 복구 및 필수 설정을 완료했습니다.',

    '게임 엔진의 설정 저장 조건을 충족했습니다.'
  ];

  const improvements = [];

  const recommendedCommands =
    new Set();

  if (
    stats.evaluatedCommands > 0 &&
    stats.accuracyPercent >= 90
  ) {
    strengths.push(
      '높은 CLI 명령어 정확도를 기록했습니다.'
    );
  }

  if (stats.diagnosticsBeforeChange > 0) {
    strengths.push(
      '설정 변경 전 진단 명령어를 실행했습니다.'
    );
  }

  if (stats.verifiedAfterChange) {
    strengths.push(
      '설정 변경 이후 성공한 통신 시험이 기록되었습니다.'
    );
  }

  if (!stats.historyComplete) {
    improvements.push(
      '일부 작업 기록이 누락되어 전체 과정을 평가하기 어렵습니다.'
    );
  }

  if (stats.evaluatedCommands === 0) {
    improvements.push(
      'CLI 실행 기록이 부족합니다.'
    );
  }

  if (stats.errors > 0) {
    improvements.push(
      'CLI 모드와 명령어 문법을 확인하는 연습이 필요합니다.'
    );

    recommendedCommands.add('?');
  }

  if (stats.repeatedErrors > 0) {
    improvements.push(
      '반복되는 명령어 오류를 줄이는 연습이 필요합니다.'
    );
  }

  if (stats.diagnosticsBeforeChange === 0) {
    improvements.push(
      '기록상 설정 변경 전 진단 명령어가 확인되지 않습니다.'
    );

    recommendedCommands.add(
      'show ip interface brief'
    );

    recommendedCommands.add(
      'show interfaces'
    );
  }

  if (
    stats.diagnosticCategories.length < 2
  ) {
    recommendedCommands.add(
      'show ip route'
    );

    recommendedCommands.add(
      'show running-config'
    );
  }

  if (!stats.verifiedAfterChange) {
    improvements.push(
      '설정 변경 이후 성공한 CLI 통신 시험 기록이 확인되지 않습니다.'
    );

    recommendedCommands.add(
      'ping <destination-ip>'
    );
  }

  if (recommendedCommands.size === 0) {
    recommendedCommands.add(
      'show startup-config'
    );

    recommendedCommands.add(
      'show ip route'
    );
  }

  return {
    strengths,

    improvements,

    recommendedCommands:
      [...recommendedCommands].slice(0, 6)
  };
}

export function validateReviewContext(input) {
  if (!isObject(input)) {
    return invalid(
      'Invalid review context'
    );
  }

  if (
    input.version !==
      REVIEW_VALIDATOR_VERSION
  ) {
    return invalid(
      'Unsupported review context version'
    );
  }

  try {
    if (
      JSON.stringify(input).length >
        MAX_REVIEW_CONTEXT_LENGTH
    ) {
      return invalid(
        'Review context is too large'
      );
    }

    const mission =
      sanitizeMission(input.mission);

    const evaluation =
      sanitizeEvaluation(input.evaluation);

    const performance =
      sanitizePerformance(input.performance);

    const statistics =
      sanitizeStatistics(input.statistics);

    validateStatisticsConsistency(
      statistics
    );

    validateScoreConsistency(
      performance,
      statistics
    );

    const context = {
      version: REVIEW_VALIDATOR_VERSION,

      mission,

      performance,

      evaluation,

      statistics,

      feedback:
        createFeedback(statistics),

      limitations:
        createLimitations(statistics)
    };

    if (
      JSON.stringify(context).length >
        MAX_REVIEW_CONTEXT_LENGTH
    ) {
      return invalid(
        'Review context is too large'
      );
    }

    return valid(context);

  } catch (error) {
    return invalid(
      error instanceof Error
        ? error.message
        : 'Invalid review context'
    );
  }
}
