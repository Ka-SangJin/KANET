
import {
  createPerformanceReview,
  REVIEW_WEIGHTS,
  getReviewGrade
} from './review-engine.mjs';

export const REVIEW_CONTEXT_VERSION = 1;

export const MAX_REVIEW_CONTEXT_LENGTH = 8000;

const MAX_COUNT = 1000000;

const MAX_FEEDBACK_ITEMS = 10;

const MAX_RECOMMENDED_COMMANDS = 6;

const MAX_FEEDBACK_LENGTH = 200;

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

const SCORE_LABELS = Object.freeze({
  resolution: '업무 해결 능력',
  accuracy: 'CLI 정확도',
  diagnosis: '장애 진단 능력',
  verification: '검증 및 저장',
  efficiency: '문제 해결 효율성'
});

const ALLOWED_RECOMMENDED_COMMANDS = new Set([
  'show ip interface brief',
  'show interfaces',
  'show running-config',
  'show startup-config',
  'show ip route',
  'ping <destination-ip>',
  'copy running-config startup-config',
  '?'
]);

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function safeIdentifier(value) {
  if (
    typeof value !== 'string' ||
    !/^[a-zA-Z0-9_./-]{1,80}$/.test(value)
  ) {
    return null;
  }

  return value;
}

function safeCount(value) {
  if (
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return 0;
  }

  return Math.min(
    value,
    MAX_COUNT
  );
}

function safeDifficulty(value) {
  if (
    !Number.isInteger(value) ||
    value < 1 ||
    value > 5
  ) {
    return null;
  }

  return value;
}

function safeBoolean(value) {
  return value === true;
}

function safePercent(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(
    100,
    Math.max(
      0,
      Math.round(value)
    )
  );
}

function safeText(value, maxLength) {
  if (typeof value !== 'string') {
    return null;
  }

  const text = value
    .replace(
      /[\u0000-\u001f\u007f]/g,
      ' '
    )
    .trim();

  if (!text) {
    return null;
  }

  return text.slice(0, maxLength);
}

function safeTextList(
  values,
  maxItems,
  maxLength
) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [
    ...new Set(
      values
        .slice(0, maxItems)
        .map(value =>
          safeText(value, maxLength)
        )
        .filter(Boolean)
    )
  ];
}

function safeDiagnosticCategories(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [
    ...new Set(
      values.filter(value =>
        VALID_DIAGNOSTIC_CATEGORIES.has(
          value
        )
      )
    )
  ];
}

function safeRecommendedCommands(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [
    ...new Set(
      values.filter(value =>
        ALLOWED_RECOMMENDED_COMMANDS.has(
          value
        )
      )
    )
  ].slice(
    0,
    MAX_RECOMMENDED_COMMANDS
  );
}

function collectMission(review) {
  const id = safeIdentifier(
    review.missionId
  );

  if (!id) {
    throw new Error(
      'Invalid review mission ID'
    );
  }

  if (
    !VALID_MISSION_TYPES.has(
      review.missionType
    )
  ) {
    throw new Error(
      'Invalid review mission type'
    );
  }

  return {
    id,

    type: review.missionType,

    difficulty: safeDifficulty(
      review.difficulty
    )
  };
}

function collectScores(review) {
  if (!Array.isArray(review.scores)) {
    throw new Error(
      'Invalid review scores'
    );
  }

  const scoreIds = Object.keys(
    REVIEW_WEIGHTS
  );

  if (
    review.scores.length !==
      scoreIds.length
  ) {
    throw new Error(
      'Invalid review score count'
    );
  }

  return scoreIds.map(id => {
    const matchingScores =
      review.scores.filter(
        item => item?.id === id
      );

    if (matchingScores.length !== 1) {
      throw new Error(
        `Missing or duplicate score: ${id}`
      );
    }

    const item = matchingScores[0];

    const maxScore =
      REVIEW_WEIGHTS[id];

    if (
      !Number.isInteger(item.score) ||
      item.score < 0 ||
      item.score > maxScore
    ) {
      throw new Error(
        `Invalid score: ${id}`
      );
    }

    return {
      id,

      label: SCORE_LABELS[id],

      score: item.score,

      maxScore
    };
  });
}

function collectPerformance(review) {
  const scores =
    collectScores(review);

  const totalScore = scores.reduce(
    (total, item) =>
      total + item.score,

    0
  );

  if (review.score !== totalScore) {
    throw new Error(
      'Review total score mismatch'
    );
  }

  const grade =
    getReviewGrade(totalScore);

  return {
    score: totalScore,

    maxScore: 100,

    grade: grade.grade,

    gradeLabel: grade.label,

    scores
  };
}

function collectEvaluation(review) {
  const evaluation =
    review.evaluation;

  if (!isObject(evaluation)) {
    throw new Error(
      'Invalid review evaluation'
    );
  }

  const fields = [
    'connected',
    'configurationComplete',
    'configurationSaved',
    'missionSolved'
  ];

  for (const field of fields) {
    if (
      typeof evaluation[field] !==
        'boolean'
    ) {
      throw new Error(
        `Invalid evaluation field: ${field}`
      );
    }
  }

  if (
    review.completed !==
      evaluation.missionSolved
  ) {
    throw new Error(
      'Review completion mismatch'
    );
  }

  if (
    evaluation.missionSolved &&
    (
      !evaluation.connected ||
      !evaluation.configurationComplete ||
      !evaluation.configurationSaved
    )
  ) {
    throw new Error(
      'Inconsistent mission completion'
    );
  }

  return {
    connected:
      evaluation.connected,

    configurationComplete:
      evaluation.configurationComplete,

    configurationSaved:
      evaluation.configurationSaved,

    missionSolved:
      evaluation.missionSolved
  };
}

function collectStatistics(review) {
  const stats =
    review.statistics;

  if (!isObject(stats)) {
    throw new Error(
      'Invalid review statistics'
    );
  }

  return {
    totalCommands:
      safeCount(stats.totalCommands),

    totalRecorded:
      safeCount(stats.totalRecorded),

    evaluatedCommands:
      safeCount(stats.evaluatedCommands),

    successfulCommands:
      safeCount(stats.successfulCommands),

    errors:
      safeCount(stats.errors),

    unknownResults:
      safeCount(stats.unknownResults),

    repeatedErrors:
      safeCount(stats.repeatedErrors),

    accuracyPercent:
      safePercent(stats.accuracyPercent),

    helpCommands:
      safeCount(stats.helpCommands),

    diagnosticCommands:
      safeCount(stats.diagnosticCommands),

    diagnosticsBeforeChange:
      safeCount(
        stats.diagnosticsBeforeChange
      ),

    diagnosticCategories:
      safeDiagnosticCategories(
        stats.diagnosticCategories
      ),

    configurationChanges:
      safeCount(
        stats.configurationChanges
      ),

    configurationSaves:
      safeCount(
        stats.configurationSaves
      ),

    successfulPings:
      safeCount(stats.successfulPings),

    failedPings:
      safeCount(stats.failedPings),

    verifiedAfterChange:
      safeBoolean(
        stats.verifiedAfterChange
      ),

    changedRouterCount:
      Array.isArray(stats.changedRouters)
        ? new Set(
            stats.changedRouters
              .map(safeIdentifier)
              .filter(Boolean)
          ).size
        : 0,

    savedRouterCount:
      Array.isArray(stats.savedRouters)
        ? new Set(
            stats.savedRouters
              .map(safeIdentifier)
              .filter(Boolean)
          ).size
        : 0,

    allChangedRoutersSaved:
      safeBoolean(
        stats.allChangedRoutersSaved
      ),

    historyComplete:
      safeBoolean(
        stats.historyComplete
      ),

    basicHintsUsed:
      safeCount(stats.basicHintsUsed),

    aiHintsUsed:
      safeCount(stats.aiHintsUsed)
  };
}

function collectFeedback(review) {
  return {
    strengths: safeTextList(
      review.strengths,

      MAX_FEEDBACK_ITEMS,

      MAX_FEEDBACK_LENGTH
    ),

    improvements: safeTextList(
      review.improvements,

      MAX_FEEDBACK_ITEMS,

      MAX_FEEDBACK_LENGTH
    ),

    recommendedCommands:
      safeRecommendedCommands(
        review.recommendedCommands
      )
  };
}

function collectLimitations(statistics) {
  const limitations = [];

  if (!statistics.historyComplete) {
    limitations.push(
      'incomplete-command-history'
    );
  }

  if (
    statistics.evaluatedCommands === 0
  ) {
    limitations.push(
      'insufficient-command-history'
    );
  }

  if (
    statistics.unknownResults > 0
  ) {
    limitations.push(
      'unknown-command-results'
    );
  }

  return limitations;
}

export function createReviewContextFromResult(
  review
) {
  if (!isObject(review)) {
    throw new Error(
      'Invalid performance review'
    );
  }

  const mission =
    collectMission(review);

  const performance =
    collectPerformance(review);

  const evaluation =
    collectEvaluation(review);

  const statistics =
    collectStatistics(review);

  const feedback =
    collectFeedback(review);

  const context = {
    version: REVIEW_CONTEXT_VERSION,

    mission,

    performance,

    evaluation,

    statistics,

    feedback,

    limitations:
      collectLimitations(statistics)
  };

  if (
    JSON.stringify(context).length >
      MAX_REVIEW_CONTEXT_LENGTH
  ) {
    throw new Error(
      'Review context is too large'
    );
  }

  return context;
}

export function createReviewContext({
  lab,

  routerId,

  commandHistory,

  basicHintsUsed = 0,

  aiHintsUsed = 0,

  historyComplete = true

} = {}) {
  const review =
    createPerformanceReview({
      lab,

      routerId,

      commandHistory,

      basicHintsUsed,

      aiHintsUsed,

      historyComplete
    });

  return createReviewContextFromResult(
    review
  );
}
