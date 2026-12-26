
import {
  generateReview
} from './ai-client.mjs';

import {
  createReviewContext
} from './review-context.mjs';

import {
  createReviewStore
} from './review-store.mjs';

// =====================================
// 서비스 설정
// =====================================

export const REVIEW_SERVICE_VERSION = 1;

// =====================================
// 공통 응답 생성
// =====================================

function createFailure(
  error,
  {
    reason = null,
    status = null,
    retryAfter = null,
    record = null
  } = {}
) {
  return {
    success: false,

    source: null,

    text: null,

    error,

    reason,

    status,

    retryAfter,

    record
  };
}

function createSuccess(
  record,
  source
) {
  return {
    success: true,

    source,

    text: record.aiReview.text,

    error: null,

    reason: null,

    status: 200,

    retryAfter: null,

    record
  };
}

// =====================================
// 평가 서비스 생성
// =====================================

export function createReviewService({
  store = createReviewStore(),

  requestAI = generateReview
} = {}) {
  const requiredMethods = [
    'create',
    'get',
    'getLatest',
    'saveAIReview',
    'list',
    'getStatistics'
  ];

  for (const method of requiredMethods) {
    if (
      typeof store?.[method] !== 'function'
    ) {
      throw new Error(
        'Invalid review store'
      );
    }
  }

  if (typeof requestAI !== 'function') {
    throw new Error(
      'Invalid AI review requester'
    );
  }

  // 평가 ID별 진행 중인 요청
  const pendingRequests = new Map();

  // ===================================
  // 업무 평가 생성 및 저장
  // ===================================

  function prepareReview({
    lab,

    routerId,

    commandHistory,

    basicHintsUsed = 0,

    aiHintsUsed = 0,

    historyComplete = true,

    reviewId
  } = {}) {
    try {
      const context =
        createReviewContext({
          lab,

          routerId,

          commandHistory,

          basicHintsUsed,

          aiHintsUsed,

          historyComplete
        });

      // 완료된 업무만 저장
      if (
        context.evaluation.missionSolved !==
        true
      ) {
        return {
          success: false,

          record: null,

          error:
            '아직 업무가 완료되지 않았습니다.',

          reason:
            'mission-incomplete'
        };
      }

      const record =
        reviewId === undefined
          ? store.create(context)
          : store.create(
              context,
              {
                id: reviewId
              }
            );

      return {
        success: true,

        record,

        error: null,

        reason: null
      };

    } catch {
      return {
        success: false,

        record: null,

        error:
          '업무 평가 기록을 생성하지 못했습니다.',

        reason:
          'review-creation-failed'
      };
    }
  }

  // ===================================
  // 실제 AI 평가 요청
  // ===================================

  async function executeAIReview(record) {
    try {
      const response =
        await requestAI(
          record.context
        );

      // AI 요청 실패
      if (
        !response ||
        response.success !== true
      ) {
        return createFailure(
          response?.error ??
            'AI 업무 평가를 생성하지 못했습니다.',

          {
            reason:
              response?.reason ??
              'ai-request-failed',

            status:
              response?.status ?? null,

            retryAfter:
              response?.retryAfter ?? null,

            record:
              store.get(record.id)
          }
        );
      }

      // Gemini 응답만 평가 기록에 저장
      if (
        response.source !== 'gemini'
      ) {
        return createFailure(
          '올바르지 않은 AI 평가 응답입니다.',

          {
            reason:
              'invalid-ai-source',

            record:
              store.get(record.id)
          }
        );
      }

      // 요청 진행 중 기록이 삭제되었는지 확인
      const currentRecord =
        store.get(record.id);

      if (!currentRecord) {
        return createFailure(
          '업무 평가 기록이 존재하지 않습니다.',

          {
            reason:
              'review-not-found'
          }
        );
      }

      // 요청 중 다른 곳에서 평가가 저장된 경우
      if (currentRecord.aiReview) {
        return createSuccess(
          currentRecord,

          'stored'
        );
      }

      // 같은 ID에 다른 평가가 생성된 경우
      if (
        currentRecord.createdAt !==
          record.createdAt ||

        JSON.stringify(
          currentRecord.context
        ) !==
        JSON.stringify(
          record.context
        )
      ) {
        return createFailure(
          '업무 평가 기록이 변경되었습니다.',

          {
            reason:
              'review-changed',

            record:
              currentRecord
          }
        );
      }

      const saved =
        store.saveAIReview(
          record.id,

          response
        );

      if (
        !saved ||
        !saved.aiReview
      ) {
        return createFailure(
          'AI 평가 결과를 저장하지 못했습니다.',

          {
            reason:
              'review-save-failed',

            record:
              store.get(record.id)
          }
        );
      }

      return createSuccess(
        saved,

        'gemini'
      );

    } catch {
      return createFailure(
        'AI 평가 처리 중 오류가 발생했습니다.',

        {
          reason:
            'review-request-error'
        }
      );
    }
  }

  // ===================================
  // AI 평가 요청 관리
  // ===================================

  function requestReview(reviewId) {
    let record;

    try {
      record =
        store.get(reviewId);

    } catch {
      return Promise.resolve(
        createFailure(
          '업무 평가 기록을 불러오지 못했습니다.',

          {
            reason:
              'review-load-failed'
          }
        )
      );
    }

    if (!record) {
      return Promise.resolve(
        createFailure(
          '업무 평가 기록이 존재하지 않습니다.',

          {
            reason:
              'review-not-found'
          }
        )
      );
    }

    // 기존 AI 평가 우선 사용
    if (record.aiReview) {
      return Promise.resolve(
        createSuccess(
          record,

          'stored'
        )
      );
    }

    // 이미 진행 중인 요청이 있다면
    // 동일한 Promise 반환
    const pending =
      pendingRequests.get(reviewId);

    if (pending) {
      return pending;
    }

    // 요청 등록 이후 비동기 작업 시작
    const request =
      Promise.resolve()
        .then(
          () => executeAIReview(record)
        )
        .finally(() => {
          if (
            pendingRequests.get(reviewId) ===
            request
          ) {
            pendingRequests.delete(
              reviewId
            );
          }
        });

    pendingRequests.set(
      reviewId,

      request
    );

    return request;
  }

  // ===================================
  // 요청 상태 확인
  // ===================================

  function isPending(reviewId) {
    return pendingRequests.has(
      reviewId
    );
  }

  function getRequestStatus(reviewId) {
    const record =
      store.get(reviewId);

    if (!record) {
      return 'not-found';
    }

    if (record.aiReview) {
      return 'completed';
    }

    if (isPending(reviewId)) {
      return 'loading';
    }

    return 'idle';
  }

  function getPendingCount() {
    return pendingRequests.size;
  }

  // ===================================
  // 평가 기록 조회
  // ===================================

  function getReview(reviewId) {
    return store.get(
      reviewId
    );
  }

  function getLatestReview(missionId) {
    return store.getLatest(
      missionId
    );
  }

  function listReviews(options) {
    return store.list(
      options
    );
  }

  function getStatistics() {
    return {
      ...store.getStatistics(),

      pendingRequests:
        pendingRequests.size
    };
  }

  // ===================================
  // 서비스 인터페이스
  // ===================================

  return {
    prepareReview,

    requestReview,

    getReview,

    getLatestReview,

    listReviews,

    getStatistics,

    isPending,

    getRequestStatus,

    getPendingCount
  };
}
