
export const REVIEW_SESSION_VERSION = 1;

export const REVIEW_SESSION_STORAGE_KEY =
  'router-academy-review-sessions-v1';

export const MAX_REVIEW_SESSIONS = 500;

export const REVIEW_SESSION_MODES = Object.freeze([
  'practice',
  'training',
  'dynamic'
]);

// =====================================
// 공통 유틸리티
// =====================================

function resolveStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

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

function isIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_./-]{1,80}$/.test(value)
  );
}

function isTimestamp(value) {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isMode(value) {
  return REVIEW_SESSION_MODES.includes(value);
}

// =====================================
// 세션 키 생성
// =====================================

export function createReviewSessionKey(
  mode,
  missionId
) {
  if (!isMode(mode)) {
    throw new Error(
      'Invalid review session mode'
    );
  }

  if (!isIdentifier(missionId)) {
    throw new Error(
      'Invalid mission ID'
    );
  }

  return `${mode}:${missionId}`;
}

// =====================================
// 세션 데이터 검증
// =====================================

function sanitizeSession(value) {
  if (!isObject(value)) {
    return null;
  }

  if (
    !isMode(value.mode) ||
    !isIdentifier(value.missionId) ||
    !isIdentifier(value.reviewId)
  ) {
    return null;
  }

  if (
    !isTimestamp(value.createdAt) ||
    !isTimestamp(value.updatedAt) ||
    value.updatedAt < value.createdAt
  ) {
    return null;
  }

  return {
    key: createReviewSessionKey(
      value.mode,
      value.missionId
    ),

    mode: value.mode,

    missionId: value.missionId,

    reviewId: value.reviewId,

    createdAt: value.createdAt,

    updatedAt: value.updatedAt
  };
}

// =====================================
// 평가 세션 저장소
// =====================================

export function createReviewSessionStore({
  storage = resolveStorage(),

  now = () => Date.now(),

  maxSessions = MAX_REVIEW_SESSIONS
} = {}) {
  if (
    !Number.isInteger(maxSessions) ||
    maxSessions < 1 ||
    maxSessions > MAX_REVIEW_SESSIONS
  ) {
    throw new Error(
      'Invalid review session limit'
    );
  }

  if (typeof now !== 'function') {
    throw new Error(
      'Invalid review session clock'
    );
  }

  let sessions = [];

  let persistent = Boolean(storage);

  // ===================================
  // 세션 정리
  // ===================================

  function cleanup(items) {
    const unique = new Map();

    for (const item of items) {
      const session =
        sanitizeSession(item);

      if (!session) {
        continue;
      }

      const previous =
        unique.get(session.key);

      if (
        !previous ||
        session.updatedAt >=
          previous.updatedAt
      ) {
        unique.set(
          session.key,
          session
        );
      }
    }

    return [...unique.values()]
      .sort(
        (a, b) =>
          b.updatedAt - a.updatedAt
      )
      .slice(0, maxSessions);
  }

  // ===================================
  // 저장 데이터 불러오기
  // ===================================

  function refresh() {
    if (!persistent) {
      return;
    }

    try {
      const raw = storage.getItem(
        REVIEW_SESSION_STORAGE_KEY
      );

      if (!raw) {
        sessions = [];

        return;
      }

      const data = JSON.parse(raw);

      if (
        data?.version !==
          REVIEW_SESSION_VERSION ||
        !Array.isArray(data.sessions)
      ) {
        sessions = [];

        return;
      }

      sessions = cleanup(
        data.sessions
      );

    } catch (error) {
      if (error instanceof SyntaxError) {
        sessions = [];
      } else {
        persistent = false;
      }
    }
  }

  // ===================================
  // 저장 데이터 기록
  // ===================================

  function commit() {
    sessions = cleanup(sessions);

    if (!persistent) {
      return;
    }

    try {
      storage.setItem(
        REVIEW_SESSION_STORAGE_KEY,

        JSON.stringify({
          version:
            REVIEW_SESSION_VERSION,

          sessions
        })
      );

    } catch {
      persistent = false;
    }
  }

  function getTime() {
    const timestamp = now();

    if (!isTimestamp(timestamp)) {
      throw new Error(
        'Invalid review session timestamp'
      );
    }

    return timestamp;
  }

  // ===================================
  // 특정 업무의 평가 세션 조회
  // ===================================

  function get(mode, missionId) {
    const key = createReviewSessionKey(
      mode,
      missionId
    );

    refresh();

    const session = sessions.find(
      item => item.key === key
    );

    return session
      ? clone(session)
      : null;
  }

  function getReviewId(
    mode,
    missionId
  ) {
    return (
      get(mode, missionId)?.reviewId ??
      null
    );
  }

  // ===================================
  // 평가 세션 등록
  // ===================================

  function bind({
    mode,
    missionId,
    reviewId
  } = {}) {
    const key = createReviewSessionKey(
      mode,
      missionId
    );

    if (!isIdentifier(reviewId)) {
      throw new Error(
        'Invalid review ID'
      );
    }

    refresh();

    const existing = sessions.find(
      item => item.key === key
    );

    // 동일한 평가 ID는 중복 등록하지 않음
    if (
      existing?.reviewId === reviewId
    ) {
      return clone(existing);
    }

    // 기존 평가 세션을 실수로 덮어쓰지 않음
    if (existing) {
      throw new Error(
        'Review session already exists'
      );
    }

    const timestamp = getTime();

    const session = {
      key,

      mode,

      missionId,

      reviewId,

      createdAt: timestamp,

      updatedAt: timestamp
    };

    sessions.unshift(session);

    commit();

    return clone(session);
  }

  // ===================================
  // 평가 세션 연결 해제
  // ===================================

  function remove(
    mode,
    missionId,
    {
      expectedReviewId = null
    } = {}
  ) {
    const key = createReviewSessionKey(
      mode,
      missionId
    );

    refresh();

    const existing = sessions.find(
      item => item.key === key
    );

    if (!existing) {
      return false;
    }

    if (
      expectedReviewId !== null &&
      existing.reviewId !==
        expectedReviewId
    ) {
      return false;
    }

    sessions = sessions.filter(
      item => item.key !== key
    );

    commit();

    return true;
  }

  // ===================================
  // 평가 세션 목록
  // ===================================

  function list({
    mode = null,

    missionId = null,

    limit = maxSessions
  } = {}) {
    refresh();

    const safeLimit =
      Number.isInteger(limit)
        ? Math.max(
            0,
            Math.min(
              limit,
              maxSessions
            )
          )
        : maxSessions;

    const filtered = sessions
      .filter(item =>
        mode === null ||
        item.mode === mode
      )
      .filter(item =>
        missionId === null ||
        item.missionId === missionId
      )
      .slice(0, safeLimit);

    return clone(filtered);
  }

  // ===================================
  // 특정 유형의 세션 초기화
  // ===================================

  function clearMode(mode) {
    if (!isMode(mode)) {
      throw new Error(
        'Invalid review session mode'
      );
    }

    refresh();

    const before = sessions.length;

    sessions = sessions.filter(
      item => item.mode !== mode
    );

    const removed =
      before - sessions.length;

    commit();

    return removed;
  }

  // ===================================
  // 전체 세션 초기화
  // ===================================

  function clear() {
    refresh();

    const removed =
      sessions.length;

    sessions = [];

    commit();

    return removed;
  }

  // ===================================
  // 세션 통계
  // ===================================

  function getStatistics() {
    refresh();

    const counts = {
      practice: 0,
      training: 0,
      dynamic: 0
    };

    for (const session of sessions) {
      counts[session.mode]++;
    }

    return {
      total: sessions.length,

      practice: counts.practice,

      training: counts.training,

      dynamic: counts.dynamic,

      persistent,

      maxSessions
    };
  }

  // 최초 저장 데이터 불러오기
  refresh();

  return {
    get,

    getReviewId,

    bind,

    remove,

    list,

    clearMode,

    clear,

    refresh,

    getStatistics
  };
}
