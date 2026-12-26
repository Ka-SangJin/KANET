
import {
  createNetworkContext
} from './network-context.mjs';

export const REVIEW_VERSION = 1;

export const REVIEW_WEIGHTS = Object.freeze({
  resolution: 40,
  accuracy: 20,
  diagnosis: 15,
  verification: 15,
  efficiency: 10
});

export const REVIEW_GRADES = Object.freeze([
  Object.freeze({
    grade: 'S',
    minimum: 95,
    label: '탁월한 업무 처리'
  }),

  Object.freeze({
    grade: 'A',
    minimum: 85,
    label: '우수한 업무 처리'
  }),

  Object.freeze({
    grade: 'B',
    minimum: 75,
    label: '안정적인 업무 처리'
  }),

  Object.freeze({
    grade: 'C',
    minimum: 60,
    label: '추가 학습 필요'
  }),

  Object.freeze({
    grade: 'D',
    minimum: 0,
    label: '기초 역량 보완 필요'
  })
]);

function clamp(value, min, max) {
  return Math.min(
    max,
    Math.max(min, value)
  );
}

function safeCount(value) {
  return Number.isSafeInteger(value) &&
    value >= 0
      ? value
      : 0;
}

function matches(token, full) {
  return Boolean(token) &&
    full.startsWith(token);
}

function getTokens(command) {
  if (typeof command !== 'string') {
    return [];
  }

  const tokens = command
    .trim()
    .toLowerCase()
    .split(/\s+/);

  if (tokens[0] === 'do') {
    return tokens.slice(1);
  }

  return tokens;
}

function isSuccessful(record) {
  return [
    'executed',
    'connectivity-success',
    'connectivity-failed',
    'configuration-saved',
    'interface-changed'
  ].includes(record.result);
}

function isHelpCommand(record) {
  return (
    record.command === 'help' ||
    record.command === 'command help'
  );
}

function isDiagnosticCommand(record) {
  if (!isSuccessful(record)) {
    return false;
  }

  const tokens = getTokens(
    record.command
  );

  const first = tokens[0];

  return (
    matches(first, 'show') ||
    matches(first, 'ping') ||
    matches(first, 'traceroute')
  );
}

function getDiagnosticCategory(record) {
  if (!isDiagnosticCommand(record)) {
    return null;
  }

  const tokens = getTokens(
    record.command
  );

  const [first, second, third] =
    tokens;

  if (
    matches(first, 'ping') ||
    matches(first, 'traceroute')
  ) {
    return 'connectivity';
  }

  if (matches(first, 'show')) {
    if (
      second === 'ip' &&
      matches(third, 'route')
    ) {
      return 'routing';
    }

    if (
      (
        second === 'ip' &&
        matches(third, 'interface')
      ) ||
      matches(second, 'interfaces')
    ) {
      return 'interfaces';
    }

    if (
      matches(second, 'running-config') ||
      matches(second, 'startup-config')
    ) {
      return 'configuration';
    }

    return 'general';
  }

  return null;
}

function isConfigurationChange(record) {
  if (!isSuccessful(record)) {
    return false;
  }

  if (
    ![
      'config',
      'interface',
      'line'
    ].includes(record.modeBefore)
  ) {
    return false;
  }

  if (
    typeof record.command !== 'string' ||
    record.command.startsWith('do ')
  ) {
    return false;
  }

  const tokens = getTokens(
    record.command
  );

  const [first, second] = tokens;

  if (record.modeBefore === 'interface') {
    return (
      matches(first, 'shutdown') ||
      matches(first, 'description') ||
      (
        first === 'ip' &&
        matches(second, 'address')
      ) ||
      (
        first === 'no' &&
        (
          matches(second, 'shutdown') ||
          matches(second, 'description') ||
          second === 'ip'
        )
      )
    );
  }

  if (record.modeBefore === 'config') {
    return (
      matches(first, 'hostname') ||
      (
        first === 'ip' &&
        matches(second, 'route')
      ) ||
      (
        first === 'enable' &&
        second === 'credential'
      ) ||
      (
        first === 'no' &&
        (
          second === 'ip' ||
          matches(second, 'enable')
        )
      )
    );
  }

  if (record.modeBefore === 'line') {
    return (
      matches(first, 'password') ||
      matches(first, 'login') ||
      (
        first === 'no' &&
        (
          matches(second, 'password') ||
          matches(second, 'login')
        )
      )
    );
  }

  return false;
}

function isSaveCommand(record) {
  return (
    record.result ===
      'configuration-saved'
  );
}

function isSuccessfulPing(record) {
  return (
    record.result ===
      'connectivity-success'
  );
}

function collectRecords(commandHistory) {
  if (!commandHistory) {
    return [];
  }

  if (Array.isArray(commandHistory)) {
    return commandHistory
      .filter(record =>
        record &&
        typeof record.command === 'string'
      )
      .map(record => ({ ...record }));
  }

  if (
    typeof commandHistory.getRecords ===
      'function'
  ) {
    const records =
      commandHistory.getRecords();

    if (!Array.isArray(records)) {
      return [];
    }

    return records
      .filter(record =>
        record &&
        typeof record.command === 'string'
      )
      .map(record => ({ ...record }));
  }

  return [];
}

function analyzeCommandRecords(records) {
  const evaluatedRecords =
    records.filter(
      record => !isHelpCommand(record)
    );

  const errors = evaluatedRecords.filter(
    record => record.result === 'error'
  );

  const unknown = evaluatedRecords.filter(
    record => !isSuccessful(record) &&
      record.result !== 'error'
  );

  const diagnostics = records.filter(
    isDiagnosticCommand
  );

  const changes = records.filter(
    isConfigurationChange
  );

  const saves = records.filter(
    isSaveCommand
  );

  const successfulPings = records.filter(
    isSuccessfulPing
  );

  const failedPings = records.filter(
    record =>
      record.result ===
        'connectivity-failed'
  );

  const firstChangeIndex =
    records.findIndex(
      isConfigurationChange
    );

  const diagnosticsBeforeChange =
    firstChangeIndex === -1
      ? diagnostics
      : records
          .slice(0, firstChangeIndex)
          .filter(isDiagnosticCommand);

  const diagnosticCategories =
    new Set(
      diagnosticsBeforeChange
        .map(getDiagnosticCategory)
        .filter(Boolean)
    );

  let lastChangeIndex = -1;

  for (
    let index = 0;
    index < records.length;
    index++
  ) {
    if (
      isConfigurationChange(records[index])
    ) {
      lastChangeIndex = index;
    }
  }

  const recordsAfterChange =
    records.slice(lastChangeIndex + 1);

  const verifiedAfterChange =
    recordsAfterChange.some(
      isSuccessfulPing
    );

  const changedRouters = new Set(
    changes
      .map(record => record.routerId)
      .filter(Boolean)
  );

  const savedRouters = new Set();

  // 장비별 마지막 설정 변경 이후 저장 여부
  for (const record of records) {
    if (!record.routerId) {
      continue;
    }

    if (isConfigurationChange(record)) {
      savedRouters.delete(
        record.routerId
      );
    }

    if (isSaveCommand(record)) {
      savedRouters.add(
        record.routerId
      );
    }
  }

  const allChangedRoutersSaved =
    changedRouters.size > 0 &&
    [...changedRouters].every(
      routerId => savedRouters.has(routerId)
    );

  let repeatedErrors = 0;

  const previousErrors = new Set();

  for (const record of errors) {
    const key = JSON.stringify([
      record.routerId,
      record.modeBefore,
      record.command
    ]);

    if (previousErrors.has(key)) {
      repeatedErrors++;
    }

    previousErrors.add(key);
  }

  const successfulCommands =
    evaluatedRecords.filter(
      isSuccessful
    ).length;

  const accuracy =
    evaluatedRecords.length > 0
      ? successfulCommands /
        evaluatedRecords.length
      : 0;

  return {
    totalCommands: records.length,

    evaluatedCommands:
      evaluatedRecords.length,

    successfulCommands,

    errors: errors.length,

    unknownResults: unknown.length,

    repeatedErrors,

    accuracy,

    helpCommands:
      records.filter(isHelpCommand).length,

    diagnosticCommands:
      diagnostics.length,

    diagnosticsBeforeChange:
      diagnosticsBeforeChange.length,

    diagnosticCategories:
      [...diagnosticCategories],

    configurationChanges:
      changes.length,

    configurationSaves:
      saves.length,

    successfulPings:
      successfulPings.length,

    failedPings:
      failedPings.length,

    verifiedAfterChange,

    changedRouters:
      [...changedRouters],

    savedRouters:
      [...savedRouters],

    allChangedRoutersSaved
  };
}

function calculateResolution(evaluation) {
  let score = 0;

  if (evaluation.connected) {
    score += 20;
  }

  if (evaluation.configurationComplete) {
    score += 20;
  }

  return score;
}

function calculateAccuracy(statistics) {
  return Math.round(
    statistics.accuracy *
    REVIEW_WEIGHTS.accuracy
  );
}

function calculateDiagnosis(statistics) {
  let score = 0;

  if (
    statistics.diagnosticCommands > 0
  ) {
    score += 5;
  }

  if (
    statistics.diagnosticsBeforeChange > 0
  ) {
    score += 5;
  }

  if (
    statistics.diagnosticCategories.length >= 2
  ) {
    score += 5;
  }

  return score;
}

function calculateVerification(
  evaluation,
  statistics
) {
  let score = 0;

  if (
    evaluation.connected &&
    statistics.verifiedAfterChange
  ) {
    score += 7;
  }

  if (evaluation.configurationSaved) {
    score += 5;
  }

  if (
    evaluation.configurationSaved &&
    statistics.allChangedRoutersSaved
  ) {
    score += 3;
  }

  return score;
}

function calculateEfficiency(statistics) {
  if (statistics.evaluatedCommands === 0) {
    return 0;
  }

  const errorRate =
    (
      statistics.errors +
      statistics.unknownResults
    ) /
    statistics.evaluatedCommands;

  const errorPenalty =
    Math.round(errorRate * 6);

  const repeatPenalty =
    Math.min(
      4,
      statistics.repeatedErrors
    );

  return clamp(
    REVIEW_WEIGHTS.efficiency -
      errorPenalty -
      repeatPenalty,

    0,

    REVIEW_WEIGHTS.efficiency
  );
}

export function getReviewGrade(score) {
  if (!Number.isFinite(score)) {
    throw new Error(
      'Invalid review score'
    );
  }

  const normalized = clamp(
    Math.round(score),
    0,
    100
  );

  const result = REVIEW_GRADES.find(
    item => normalized >= item.minimum
  );

  return {
    grade: result.grade,

    label: result.label
  };
}

function createScoreItem(
  id,
  label,
  score
) {
  return {
    id,

    label,

    score,

    maxScore: REVIEW_WEIGHTS[id]
  };
}

function createStrengths(
  evaluation,
  statistics
) {
  const strengths = [];

  if (evaluation.connected) {
    strengths.push(
      '네트워크 통신을 정상적으로 복구했습니다.'
    );
  }

  if (evaluation.configurationComplete) {
    strengths.push(
      '업무에 필요한 필수 설정을 충족했습니다.'
    );
  }

  if (
    statistics.evaluatedCommands > 0 &&
    statistics.accuracy >= 0.9
  ) {
    strengths.push(
      'CLI 명령어를 높은 정확도로 실행했습니다.'
    );
  }

  if (
    statistics.diagnosticsBeforeChange > 0
  ) {
    strengths.push(
      '설정 변경 전에 네트워크 상태를 점검했습니다.'
    );
  }

  if (
    evaluation.connected &&
    statistics.verifiedAfterChange
  ) {
    strengths.push(
      '설정 변경 후 통신 상태를 검증했습니다.'
    );
  }

  if (evaluation.configurationSaved) {
    strengths.push(
      '필요한 네트워크 설정을 저장했습니다.'
    );
  }

  return strengths;
}

function createImprovements(
  evaluation,
  statistics,
  historyComplete
) {
  const improvements = [];

  if (!evaluation.connected) {
    improvements.push(
      '장비 연결 상태와 통신 경로를 확인하세요.'
    );
  }

  if (!evaluation.configurationComplete) {
    improvements.push(
      '업무의 필수 설정 조건을 다시 확인하세요.'
    );
  }

  if (
    statistics.evaluatedCommands === 0
  ) {
    improvements.push(
      'CLI 실행 기록이 부족하여 작업 과정을 평가하기 어렵습니다.'
    );
  }

  if (statistics.errors > 0) {
    improvements.push(
      '현재 CLI 모드와 명령어 문법을 확인하세요.'
    );
  }

  if (statistics.unknownResults > 0) {
    improvements.push(
      '결과가 확인되지 않은 명령어를 점검하세요.'
    );
  }

  if (statistics.repeatedErrors > 0) {
    improvements.push(
      '동일한 명령어 오류를 반복하기 전에 도움말을 확인하세요.'
    );
  }

  if (
    statistics.diagnosticsBeforeChange === 0
  ) {
    improvements.push(
      '설정을 변경하기 전에 show 또는 ping 명령어로 장애 원인을 확인하세요.'
    );
  }

  if (
    statistics.diagnosticCategories.length < 2
  ) {
    improvements.push(
      '인터페이스, 라우팅, 통신 상태 등 여러 관점에서 장애를 진단하세요.'
    );
  }

  if (!statistics.verifiedAfterChange) {
    improvements.push(
      '설정 변경 후 ping 명령어로 통신 상태를 검증하세요.'
    );
  }

  if (!evaluation.configurationSaved) {
    improvements.push(
      '변경한 설정을 저장하세요.'
    );
  }

  if (!historyComplete) {
    improvements.push(
      '일부 CLI 기록이 누락되어 평가 점수에 제한이 있습니다.'
    );
  }

  return improvements;
}

function createRecommendedCommands(
  evaluation,
  statistics
) {
  const commands = new Set();

  if (
    !evaluation.connected ||
    statistics.diagnosticsBeforeChange === 0
  ) {
    commands.add(
      'show ip interface brief'
    );

    commands.add(
      'show interfaces'
    );
  }

  if (
    !evaluation.configurationComplete ||
    statistics.diagnosticCategories.length < 2
  ) {
    commands.add(
      'show running-config'
    );

    commands.add(
      'show ip route'
    );
  }

  if (!statistics.verifiedAfterChange) {
    commands.add(
      'ping <destination-ip>'
    );
  }

  if (!evaluation.configurationSaved) {
    commands.add(
      'copy running-config startup-config'
    );
  }

  if (statistics.errors > 0) {
    commands.add('?');
  }

  if (commands.size === 0) {
    commands.add(
      'show startup-config'
    );

    commands.add(
      'show ip route'
    );
  }

  return [...commands].slice(0, 6);
}

export function createPerformanceReview({
  lab,

  routerId,

  commandHistory,

  basicHintsUsed = 0,

  aiHintsUsed = 0,

  historyComplete = true

} = {}) {
  const network =
    createNetworkContext(
      lab,
      routerId
    );

  const evaluation =
    network.evaluation;

  const records =
    collectRecords(commandHistory);

  const statistics =
    analyzeCommandRecords(records);

  const historyStatistics =
    commandHistory?.getStatistics?.();

  const totalRecorded = Math.max(
    records.length,

    safeCount(
      historyStatistics?.totalRecorded
    )
  );

  const completeHistory =
    historyComplete === true &&
    totalRecorded === records.length;

  const scores = [
    createScoreItem(
      'resolution',

      '업무 해결 능력',

      calculateResolution(evaluation)
    ),

    createScoreItem(
      'accuracy',

      'CLI 정확도',

      calculateAccuracy(statistics)
    ),

    createScoreItem(
      'diagnosis',

      '장애 진단 능력',

      calculateDiagnosis(statistics)
    ),

    createScoreItem(
      'verification',

      '검증 및 저장',

      calculateVerification(
        evaluation,
        statistics
      )
    ),

    createScoreItem(
      'efficiency',

      '문제 해결 효율성',

      calculateEfficiency(statistics)
    )
  ];

  const totalScore = scores.reduce(
    (total, item) =>
      total + item.score,

    0
  );

  const grade =
    getReviewGrade(totalScore);

  const strengths =
    createStrengths(
      evaluation,
      statistics
    );

  const improvements =
    createImprovements(
      evaluation,
      statistics,
      completeHistory
    );

  return {
    version: REVIEW_VERSION,

    missionId: network.mission.id,

    missionType: network.mission.type,

    difficulty: network.mission.difficulty,

    completed: evaluation.missionSolved,

    score: totalScore,

    maxScore: 100,

    grade: grade.grade,

    gradeLabel: grade.label,

    scores,

    evaluation: {
      connected:
        evaluation.connected,

      configurationComplete:
        evaluation.configurationComplete,

      configurationSaved:
        evaluation.configurationSaved,

      missionSolved:
        evaluation.missionSolved
    },

    statistics: {
      ...statistics,

      accuracyPercent:
        Math.round(
          statistics.accuracy * 100
        ),

      totalRecorded,

      historyComplete:
        completeHistory,

      basicHintsUsed:
        safeCount(basicHintsUsed),

      aiHintsUsed:
        safeCount(aiHintsUsed)
    },

    strengths,

    improvements,

    recommendedCommands:
      createRecommendedCommands(
        evaluation,
        statistics
      )
  };
}
