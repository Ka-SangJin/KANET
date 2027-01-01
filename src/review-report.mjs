import {
  createReviewStore
} from './review-store.mjs';

import {
  createReviewSessionStore
} from './review-session.mjs';

import {
  createReviewCoaching
} from './review-coaching.mjs';

export const REVIEW_REPORT_VERSION = 1;

export const GRADE_RESPONSES = Object.freeze({
  S: '정확하고 효율적인 업무 처리였습니다. 훌륭합니다.',

  A: '안정적으로 업무를 처리했군요. 앞으로도 지금처럼 해주세요.',

  B: '업무를 잘 마쳤습니다. 진단과 검증 절차를 조금 더 개선해 보세요.',

  C: '장애는 해결했지만 업무 처리 과정에 개선이 필요합니다.',

  D: '업무 완료는 확인했습니다. 기본 명령어와 장애 진단 절차를 복습하세요.'
});

function createUnavailableReport(
  reason = 'review-not-found'
) {
  return {
    available: false,
    reason,
    reviewId: null,
    missionId: null,
    score: null,
    maxScore: 100,
    grade: null,
    gradeLabel: null,
    historyComplete: false,
    aiReviewed: false,
    message:
      '업무 완료를 확인했습니다. 이번 업무의 상세 평가 기록은 없습니다.'
  };
}

export function createReviewReportService({
  reviewStore = createReviewStore(),
  sessionStore = createReviewSessionStore()
} = {}) {
  function getReport(quest, { includeAIText = false } = {}) {
    if (
      !quest ||
      typeof quest.missionId !== 'string' ||
      !quest.missionId
    ) {
      return createUnavailableReport(
        'invalid-quest'
      );
    }

    const mode = quest.dynamic
      ? 'dynamic'
      : 'training';

    try {
      const reviewId =
        sessionStore.getReviewId(
          mode,
          quest.missionId
        );

      if (!reviewId) {
        return createUnavailableReport();
      }

      const record = reviewStore.get(reviewId);

      if (!record) {
        return createUnavailableReport();
      }

      const expectedType = quest.dynamic
        ? 'dynamic'
        : 'training';

      if (
        record.missionId !== quest.missionId ||
        record.missionType !== expectedType
      ) {
        return createUnavailableReport(
          'review-mismatch'
        );
      }

      const context = record.context;

      if (!context?.evaluation?.missionSolved) {
        return createUnavailableReport(
          'mission-incomplete'
        );
      }

      const performance = context.performance;

      const statistics = context.statistics;

      const historyComplete =
        statistics.historyComplete === true;

      const grade = performance.grade;

      if (!Object.hasOwn(GRADE_RESPONSES, grade)) {
        return createUnavailableReport(
          'invalid-grade'
        );
      }

      const message = historyComplete
        ? GRADE_RESPONSES[grade]
        : '업무 완료를 확인했습니다. 일부 명령어 기록이 없어 이번 점수는 참고용으로 제공됩니다.';

      return {
        available: true,
        reason: null,

        reviewId: record.id,

        missionId: record.missionId,

        score: performance.score,

        maxScore: performance.maxScore,

        grade,

        gradeLabel: performance.gradeLabel,

        historyComplete,

        aiReviewed: Boolean(record.aiReview),

        ...(includeAIText ? {
          aiText:
            record.aiReview?.source === 'gemini' &&
            typeof record.aiReview.text === 'string' &&
            record.aiReview.text.trim().length > 0 &&
            record.aiReview.text.trim().length <= 2000
              ? record.aiReview.text.trim()
              : null
        } : {}),

        message
      };

    } catch (error) {
      console.warn(
        'Review report unavailable:',
        error
      );

      return createUnavailableReport(
        'review-load-failed'
      );
    }
  }

  function getCoaching(reviewId){
    if(typeof reviewId!=='string'||!reviewId)return null;

    try{
      const current=reviewStore.get(reviewId);

      if(!current)return null;

      const records=reviewStore.list({
        missionType:current.missionType
      });

      return createReviewCoaching(current,records);

    }catch(error){
      console.warn('Review coaching unavailable:',error);
      return null;
    }
  }

  return {
    getReport,
    getCoaching
  };
}