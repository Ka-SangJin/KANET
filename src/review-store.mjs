
import {
  createReviewContextFromResult
} from './review-context.mjs';

// =====================================
// 저장소 설정
// =====================================

export const REVIEW_STORAGE_KEY =
  'router-academy-reviews-v1';

export const REVIEW_STORE_VERSION = 1;

export const MAX_REVIEW_RECORDS = 500;

export const MAX_AI_REVIEW_LENGTH = 2000;

// =====================================
// 공통 유틸리티
// =====================================

function clone(value) {
  return JSON.parse(
    JSON.stringify(value)
  );
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function isValidIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_.\/-]{1,80}$/.test(value)
  );
}

function isValidTimestamp(value) {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function resolveStorage() {
  try {
    return globalThis.localStorage ?? null;

  } catch {
    return null;
  }
}

// =====================================
// 평가 ID 생성
// =====================================

export function createReviewId() {
  if (
    typeof globalThis.crypto?.randomUUID ===
    'function'
  ) {
    return (
      'review-' +
      globalThis.crypto.randomUUID()
    );
  }

  return (
    'review-' +
    Date.now().toString(36) +
    '-' +
    Math.random().toString(36).slice(2) +
    '-' +
    Math.random().toString(36).slice(2)
  );
}

// =====================================
// AI 평가 데이터 검증
// =====================================

function sanitizeAIReview(value) {
  if (!isObject(value)) {
    return null;
  }

  if (value.source !== 'gemini') {
    return null;
  }

  if (typeof value.text !== 'string') {
    return null;
  }

  const text = value.text.trim();

  if (
    !text ||
    text.length > MAX_AI_REVIEW_LENGTH
  ) {
    return null;
  }

  if (
    !isValidTimestamp(value.generatedAt)
  ) {
    return null;
  }

  return {
    source: 'gemini',

    text,

    generatedAt: value.generatedAt
  };
}

// =====================================
// 평가 컨텍스트 복원 및 정규화
// =====================================

function sanitizeContext(context) {
  if (!isObject(context)) {
    return null;
  }

  if (
    context.version !== 1 ||
    !isObject(context.mission) ||
    !isObject(context.performance) ||
    !isObject(context.evaluation) ||
    !isObject(context.statistics)
  ) {
    return null;
  }

  const statistics =
    context.statistics;

  const countFields = [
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

  for (const field of countFields) {
    const value = statistics[field];

    if (
      !Number.isSafeInteger(value) ||
      value < 0 ||
      value > 1000000
    ) {
      return null;
    }
  }

  if (statistics.accuracyPercent > 100) {
    return null;
  }

  const booleanFields = [
    'verifiedAfterChange',
    'allChangedRoutersSaved',
    'historyComplete'
  ];

  for (const field of booleanFields) {
    if (
      typeof statistics[field] !== 'boolean'
    ) {
      return null;
    }
  }

  if (
    statistics.totalCommands >
    statistics.totalRecorded
  ) {
    return null;
  }

  if (
    statistics.evaluatedCommands +
    statistics.helpCommands !==
    statistics.totalCommands
  ) {
    return null;
  }

  if (
    statistics.successfulCommands +
    statistics.errors +
    statistics.unknownResults !==
    statistics.evaluatedCommands
  ) {
    return null;
  }

  const expectedAccuracy =
    statistics.evaluatedCommands > 0
      ? Math.round(
          statistics.successfulCommands /
          statistics.evaluatedCommands *
          100
        )
      : 0;

  if (
    statistics.accuracyPercent !==
    expectedAccuracy
  ) {
    return null;
  }

  if (
    statistics.historyComplete &&
    statistics.totalCommands !==
      statistics.totalRecorded
  ) {
    return null;
  }

  if (
    !Array.isArray(
      statistics.diagnosticCategories
    )
  ) {
    return null;
  }

  // 저장된 컨텍스트를 기존 평가 형식으로 복원한 뒤
  // 평가 컨텍스트 생성기의 검증 기능을 재사용한다.

  const review = {
    version: 1,

    missionId: context.mission.id,

    missionType: context.mission.type,

    difficulty: context.mission.difficulty,

    completed:
      context.evaluation.missionSolved,

    score: context.performance.score,

    maxScore: context.performance.maxScore,

    grade: context.performance.grade,

    gradeLabel:
      context.performance.gradeLabel,

    scores: context.performance.scores,

    evaluation: context.evaluation,

    statistics: {
      ...statistics,

      // 기존 평가 엔진의 정확도 형식
      accuracy:
        statistics.accuracyPercent / 100,

      // 실제 장비 ID 대신 저장된 개수만 복원
      changedRouters: Array.from(
        {
          length: Math.min(
            statistics.changedRouterCount,
            8
          )
        },

        (_, index) =>
          `R${index + 1}`
      ),

      savedRouters: Array.from(
        {
          length: Math.min(
            statistics.savedRouterCount,
            8
          )
        },

        (_, index) =>
          `R${index + 1}`
      )
    },

    strengths:
      context.feedback?.strengths ?? [],

    improvements:
      context.feedback?.improvements ?? [],

    recommendedCommands:
      context.feedback?.recommendedCommands ?? []
  };

  try {
    const sanitized =
      createReviewContextFromResult(review);

    if (
      sanitized.evaluation.missionSolved !==
      true
    ) {
      return null;
    }

    if (
      sanitized.statistics.changedRouterCount !==
        statistics.changedRouterCount ||
      sanitized.statistics.savedRouterCount !==
        statistics.savedRouterCount
    ) {
      return null;
    }

    return sanitized;

  } catch {
    return null;
  }
}

// =====================================
// 저장된 평가 기록 검증
// =====================================

function sanitizeRecord(record) {
  if (!isObject(record)) {
    return null;
  }

  if (
    !isValidIdentifier(record.id)
  ) {
    return null;
  }

  if (
    !isValidTimestamp(record.createdAt) ||
    !isValidTimestamp(record.updatedAt)
  ) {
    return null;
  }

  if (
    record.updatedAt < record.createdAt
  ) {
    return null;
  }

  const context =
    sanitizeContext(record.context);

  if (!context) {
    return null;
  }

  const aiReview =
    sanitizeAIReview(record.aiReview);

  const validAIReview =
    aiReview &&
    aiReview.generatedAt >= record.createdAt &&
    aiReview.generatedAt <= record.updatedAt
      ? aiReview
      : null;

  return {
    id: record.id,

    missionId: context.mission.id,

    missionType: context.mission.type,

    createdAt: record.createdAt,

    updatedAt: record.updatedAt,

    context,

    aiReview: validAIReview
  };
}

// =====================================
// 평가 저장소 생성
// =====================================

export function createReviewStore({
  storage = resolveStorage(),

  now = () => Date.now(),

  maxRecords = MAX_REVIEW_RECORDS
} = {}) {
  if (
    !Number.isSafeInteger(maxRecords) ||
    maxRecords < 1 ||
    maxRecords > MAX_REVIEW_RECORDS
  ) {
    throw new Error(
      'Invalid review storage limit'
    );
  }

  if (typeof now !== 'function') {
    throw new Error(
      'Invalid review clock'
    );
  }

  let records = [];

  let persistent = Boolean(storage);

  // ===================================
  // 저장 기록 정리
  // ===================================

  function cleanup(items) {
    const unique = new Map();

    for (const item of items) {
      const record =
        sanitizeRecord(item);

      if (!record) {
        continue;
      }

      const previous =
        unique.get(record.id);

      if (
        !previous ||
        record.updatedAt >= previous.updatedAt
      ) {
        unique.set(
          record.id,
          record
        );
      }
    }

    return [...unique.values()]
      .sort(
        (a, b) =>
          b.createdAt - a.createdAt
      )
      .slice(0, maxRecords);
  }

  // ===================================
  // 저장 데이터 불러오기
  // ===================================

  function refresh() {
    if (!persistent) {
      return;
    }

    try {
      const raw =
        storage.getItem(
          REVIEW_STORAGE_KEY
        );

      if (!raw) {
        records = [];
        return;
      }

      const data = JSON.parse(raw);

      if (
        !isObject(data) ||
        data.version !== REVIEW_STORE_VERSION ||
        !Array.isArray(data.records)
      ) {
        records = [];
        return;
      }

      records =
        cleanup(data.records);

    } catch (error) {
      if (error instanceof SyntaxError) {
        records = [];

      } else {
        persistent = false;
      }
    }
  }

  // ===================================
  // 저장 데이터 기록
  // ===================================

  function commit() {
    records = cleanup(records);

    if (!persistent) {
      return;
    }

    try {
      storage.setItem(
        REVIEW_STORAGE_KEY,

        JSON.stringify({
          version: REVIEW_STORE_VERSION,

          records
        })
      );

    } catch {
      // localStorage 사용 불가 시
      // 현재 실행 중인 메모리에는 기록 유지
      persistent = false;
    }
  }

  function getTime() {
    const value = now();

    if (!isValidTimestamp(value)) {
      throw new Error(
        'Invalid review timestamp'
      );
    }

    return value;
  }

  // ===================================
  // 새로운 업무 평가 생성
  // ===================================

  function create(
    context,
    { id = createReviewId() } = {}
  ) {
    refresh();

    if (!isValidIdentifier(id)) {
      throw new Error(
        'Invalid review ID'
      );
    }

    const safeContext =
      sanitizeContext(context);

    if (!safeContext) {
      throw new Error(
        'Invalid or incomplete review context'
      );
    }

    const existing =
      records.find(
        record => record.id === id
      );

    if (existing) {
      if (
        JSON.stringify(existing.context) !==
        JSON.stringify(safeContext)
      ) {
        throw new Error(
          'Review ID already exists'
        );
      }

      return clone(existing);
    }

    const timestamp = getTime();

    const record = {
      id,

      missionId: safeContext.mission.id,

      missionType: safeContext.mission.type,

      createdAt: timestamp,

      updatedAt: timestamp,

      context: safeContext,

      aiReview: null
    };

    records.unshift(record);

    commit();

    return clone(record);
  }

  // ===================================
  // 개별 평가 조회
  // ===================================

  function get(id) {
    refresh();

    const record =
      records.find(
        item => item.id === id
      );

    return record
      ? clone(record)
      : null;
  }

  // ===================================
  // AI 평가 저장
  // ===================================

  function saveAIReview(id, response) {
    refresh();

    const record =
      records.find(
        item => item.id === id
      );

    if (!record) {
      return null;
    }

    // 이미 저장된 Gemini 평가 유지
    if (record.aiReview) {
      return clone(record);
    }

    if (
      !isObject(response) ||
      response.success !== true
    ) {
      return null;
    }

    const timestamp =
      Math.max(
        getTime(),
        record.updatedAt
      );

    const aiReview =
      sanitizeAIReview({
        source: response.source,

        text: response.text,

        generatedAt: timestamp
      });

    if (!aiReview) {
      return null;
    }

    record.aiReview = aiReview;

    record.updatedAt = timestamp;

    commit();

    return clone(record);
  }

  // ===================================
  // 전체 평가 목록 조회
  // ===================================

  function list({
    missionId = null,

    missionType = null,

    grade = null,

    limit = maxRecords
  } = {}) {
    refresh();

    let result = records;

    if (missionId !== null) {
      result = result.filter(
        record =>
          record.missionId === missionId
      );
    }

    if (missionType !== null) {
      result = result.filter(
        record =>
          record.missionType === missionType
      );
    }

    if (grade !== null) {
      result = result.filter(
        record =>
          record.context.performance.grade ===
          grade
      );
    }

    const safeLimit =
      Number.isSafeInteger(limit)
        ? Math.max(
            0,
            Math.min(limit, maxRecords)
          )
        : maxRecords;

    return clone(
      result.slice(0, safeLimit)
    );
  }

  // ===================================
  // 특정 업무의 최신 평가 조회
  // ===================================

  function getLatest(missionId) {
    const result = list({
      missionId,

      limit: 1
    });

    return result[0] ?? null;
  }

  // ===================================
  // 평가 통계
  // ===================================

  function getStatistics() {
    refresh();

    const grades = {
      S: 0,
      A: 0,
      B: 0,
      C: 0,
      D: 0
    };

    let totalScore = 0;

    let highestScore = null;

    let aiReviewed = 0;

    let training = 0;

    let dynamic = 0;

    let incompleteHistory = 0;

    for (const record of records) {
      const performance =
        record.context.performance;

      totalScore += performance.score;

      highestScore =
        highestScore === null
          ? performance.score
          : Math.max(
              highestScore,
              performance.score
            );

      if (
        Object.hasOwn(
          grades,
          performance.grade
        )
      ) {
        grades[performance.grade]++;
      }

      if (record.aiReview) {
        aiReviewed++;
      }

      if (
        record.missionType === 'training'
      ) {
        training++;

      } else if (
        record.missionType === 'dynamic'
      ) {
        dynamic++;
      }

      if (
        !record.context.statistics
          .historyComplete
      ) {
        incompleteHistory++;
      }
    }

    const total = records.length;

    return {
      total,

      training,

      dynamic,

      aiReviewed,

      withoutAIReview:
        total - aiReviewed,

      incompleteHistory,

      averageScore:
        total > 0
          ? Math.round(
              totalScore / total * 10
            ) / 10
          : null,

      highestScore,

      grades,

      persistent,

      maxRecords
    };
  }

  // ===================================
  // 평가 기록 삭제
  // ===================================

  function remove(id) {
    refresh();

    const before =
      records.length;

    records = records.filter(
      record => record.id !== id
    );

    if (
      before === records.length
    ) {
      return false;
    }

    commit();

    return true;
  }

  // ===================================
  // 전체 평가 기록 초기화
  // ===================================

  function clear() {
    records = [];

    commit();
  }

  // ===================================
  // 초기 저장 데이터 복원
  // ===================================

  refresh();

  return {
    create,

    get,

    saveAIReview,

    list,

    getLatest,

    getStatistics,

    remove,

    clear,

    refresh
  };
}
