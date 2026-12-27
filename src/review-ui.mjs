
import {
  createReviewService
} from './review-service.mjs';

// =====================================
// UI 설정
// =====================================

export const REVIEW_UI_VERSION = 1;

const INITIAL_AI_MESSAGE =
  'AI 평가를 요청하면 선임 엔지니어의 ' +
  '업무 피드백을 확인할 수 있습니다.';

const LIMITATION_MESSAGES = {
  'incomplete-command-history':
    '일부 명령어 실행 기록이 누락되었습니다. ' +
    '현재 점수는 확인 가능한 기록을 기반으로 산정한 참고 점수입니다.',

  'insufficient-command-history':
    '평가에 활용할 명령어 실행 기록이 충분하지 않습니다.',

  'unknown-command-results':
    '일부 명령어의 실행 결과를 확인할 수 없습니다.'
};

// =====================================
// DOM 유틸리티
// =====================================

function createElement(
  tag,
  text,
  className
) {
  const element =
    document.createElement(tag);

  if (text !== undefined) {
    element.textContent = text;
  }

  if (className) {
    element.className = className;
  }

  return element;
}

// =====================================
// 평가 UI 생성
// =====================================

export function createReviewUI({
  service = createReviewService(),

  getMissionTitle = () => null
} = {}) {
  const ids = [
    'review-panel',
    'review-status',
    'review-mission',
    'review-score',
    'review-grade',
    'review-grade-box',
    'review-grade-label',
    'review-score-list',
    'review-accuracy',
    'review-command-count',
    'review-error-count',
    'review-strengths',
    'review-improvements',
    'review-recommended',
    'review-limitation',
    'review-ai-status',
    'review-ai-message',
    'review-ai-request',
    'review-ai-source'
  ];

  const elements = Object.fromEntries(
    ids.map(id => [
      id,
      document.getElementById(id)
    ])
  );

  const missingElements = ids.filter(
    id => !elements[id]
  );

  if (missingElements.length > 0) {
    throw new Error(
      'Review UI elements are missing: ' +
      missingElements.join(', ')
    );
  }

  const $ = id => elements[id];

  const panel = $('review-panel');

  const requestButton =
    $('review-ai-request');

  let currentReviewId = null;

  let currentRecord = null;

  let loading = false;

  let requestSequence = 0;

  let displayedSource = null;

  // ===================================
  // 공통 UI 처리
  // ===================================

  function setText(id, text) {
    $(id).textContent = text;
  }

  function setAIStatus(
    text,
    state = 'idle'
  ) {
    const element =
      $('review-ai-status');

    element.textContent = text;

    element.dataset.state = state;
  }

  function setAIMessage(
    text,
    state = 'idle'
  ) {
    const element =
      $('review-ai-message');

    element.textContent = text;

    element.dataset.state = state;
  }

  function setAISource(text = '') {
    const element =
      $('review-ai-source');

    element.textContent = text;

    element.hidden = !text;
  }

  function updateControls() {
    const hasAIReview =
      Boolean(currentRecord?.aiReview);

    requestButton.disabled =
      !currentReviewId ||
      loading ||
      hasAIReview;

    panel.setAttribute(
      'aria-busy',
      String(loading)
    );

    if (loading) {
      requestButton.textContent =
        '업무 평가 분석 중...';

    } else if (hasAIReview) {
      requestButton.textContent =
        'AI 평가 완료';

    } else {
      requestButton.textContent =
        'AI 업무 평가 받기';
    }
  }

  // ===================================
  // 세부 점수 표시
  // ===================================

  function renderScores(scores) {
    const container =
      $('review-score-list');

    container.replaceChildren();

    for (const score of scores) {
      const row = createElement(
        'div',
        undefined,
        'review-score-row'
      );

      const heading = createElement(
        'div',
        undefined,
        'review-score-heading'
      );

      const label = createElement(
        'span',
        score.label
      );

      const value = createElement(
        'span',
        `${score.score}/${score.maxScore}`,
        'review-score-value'
      );

      heading.append(
        label,
        value
      );

      const track = createElement(
        'div',
        undefined,
        'review-track'
      );

      const fill = createElement(
        'div',
        undefined,
        'review-track-fill'
      );

      const percent =
        score.maxScore > 0
          ? Math.max(
              0,
              Math.min(
                100,
                score.score /
                  score.maxScore * 100
              )
            )
          : 0;

      fill.style.width =
        `${percent}%`;

      fill.classList.toggle(
        'is-perfect',

        score.score ===
          score.maxScore
      );

      track.setAttribute(
        'role',
        'progressbar'
      );

      track.setAttribute(
        'aria-label',
        score.label
      );

      track.setAttribute(
        'aria-valuemin',
        '0'
      );

      track.setAttribute(
        'aria-valuemax',
        String(score.maxScore)
      );

      track.setAttribute(
        'aria-valuenow',
        String(score.score)
      );

      track.append(fill);

      row.append(
        heading,
        track
      );

      container.append(row);
    }
  }

  // ===================================
  // 잘한 점 및 개선할 점
  // ===================================

  function renderFeedbackList(
    id,
    items,
    emptyMessage
  ) {
    const container = $(id);

    container.replaceChildren();

    if (
      !Array.isArray(items) ||
      items.length === 0
    ) {
      container.append(
        createElement(
          'li',
          emptyMessage
        )
      );

      return;
    }

    for (const item of items) {
      container.append(
        createElement(
          'li',
          item
        )
      );
    }
  }

  // ===================================
  // 추천 명령어 표시
  // ===================================

  function renderRecommended(commands) {
    const container =
      $('review-recommended');

    container.replaceChildren();

    if (
      !Array.isArray(commands) ||
      commands.length === 0
    ) {
      container.append(
        createElement(
          'span',
          '추가 추천 명령어가 없습니다.'
        )
      );

      return;
    }

    for (const command of commands) {
      container.append(
        createElement(
          'code',
          command,
          'review-command'
        )
      );
    }
  }

  // ===================================
  // 평가 한계 표시
  // ===================================

  function renderLimitations(context) {
    const element =
      $('review-limitation');

    const limitations =
      Array.isArray(context.limitations)
        ? context.limitations
        : [];

    const messages = limitations
      .map(
        limitation =>
          LIMITATION_MESSAGES[limitation]
      )
      .filter(Boolean);

    if (
      context.statistics.historyComplete !==
        true &&
      !limitations.includes(
        'incomplete-command-history'
      )
    ) {
      messages.unshift(
        LIMITATION_MESSAGES[
          'incomplete-command-history'
        ]
      );
    }

    element.textContent =
      messages.join('\n');

    element.style.whiteSpace =
      'pre-line';

    element.hidden =
      messages.length === 0;
  }

  // ===================================
  // 자체 평가 결과 표시
  // ===================================

  function renderPerformance(record) {
    const context = record.context;

    const performance =
      context.performance;

    const statistics =
      context.statistics;

    const feedback =
      context.feedback;

    const missionTitle =
      getMissionTitle(record.missionId) ||
      record.missionId;

    const missionType =
      record.missionType === 'dynamic'
        ? '동적 업무'
        : '교육용 업무';

    setText(
      'review-mission',

      `${missionType} · ${missionTitle}`
    );

    setText(
      'review-status',

      statistics.historyComplete
        ? '평가 완료'
        : '참고 평가'
    );

    setText(
      'review-score',

      String(performance.score)
    );

    setText(
      'review-grade',

      performance.grade
    );

    setText(
      'review-grade-label',

      statistics.historyComplete
        ? performance.gradeLabel
        : `${performance.gradeLabel} · 참고`
    );

    $('review-grade-box').dataset.grade =
      performance.grade;

    setText(
      'review-accuracy',

      statistics.evaluatedCommands > 0
        ? `${statistics.accuracyPercent}%`
        : '—'
    );

    setText(
      'review-command-count',

      `${statistics.totalCommands}회`
    );

    setText(
      'review-error-count',

      `${statistics.errors}회`
    );

    renderScores(
      performance.scores
    );

    renderFeedbackList(
      'review-strengths',

      feedback.strengths,

      '확인된 강점이 없습니다.'
    );

    renderFeedbackList(
      'review-improvements',

      feedback.improvements,

      '추가 개선 사항이 없습니다.'
    );

    renderRecommended(
      feedback.recommendedCommands
    );

    renderLimitations(context);
  }

  // ===================================
  // AI 평가 결과 표시
  // ===================================

  function renderAIReview(
    record,
    source = 'stored'
  ) {
    if (!record.aiReview) {
      displayedSource = null;

      setAIStatus(
        '대기 중',
        'idle'
      );

      setAIMessage(
        INITIAL_AI_MESSAGE,
        'idle'
      );

      setAISource();

      updateControls();

      return;
    }

    displayedSource = source;

    setAIStatus(
      '평가 완료',
      'success'
    );

    setAIMessage(
      record.aiReview.text,
      'success'
    );

    setAISource(
      source === 'gemini'
        ? 'Gemini AI 업무 평가'
        : '저장된 AI 평가 결과 재사용'
    );

    updateControls();
  }

  function showAIError(message) {
    displayedSource = null;

    setAIStatus(
      '평가 실패',
      'error'
    );

    setAIMessage(
      message +
      '\n자체 평가 결과는 유지됩니다. ' +
      '잠시 후 다시 요청할 수 있습니다.',

      'error'
    );

    setAISource();
  }

  // ===================================
  // 평가 화면 열기
  // ===================================

  function showReview(
    reviewId,
    {
      scroll = false
    } = {}
  ) {
    const record =
      service.getReview(reviewId);

    if (!record) {
      hide();

      return false;
    }

    requestSequence++;

    currentReviewId =
      record.id;

    currentRecord = record;

    loading = false;

    displayedSource = null;

    panel.hidden = false;

    renderPerformance(record);

    renderAIReview(
      record,
      'stored'
    );

    updateControls();

    if (
      scroll &&
      typeof panel.scrollIntoView ===
        'function'
    ) {
      panel.scrollIntoView({
        behavior: 'auto',
        block: 'start'
      });
    }

    return true;
  }

  // ===================================
  // AI 평가 요청
  // ===================================

  async function requestReview() {
    if (
      !currentReviewId ||
      loading ||
      currentRecord?.aiReview
    ) {
      return null;
    }

    const reviewId =
      currentReviewId;

    const requestId =
      ++requestSequence;

    loading = true;

    setAIStatus(
      '평가 중',
      'loading'
    );

    setAIMessage(
      '선임 엔지니어가 업무 수행 결과와 ' +
      '명령어 실행 통계를 분석하고 있습니다.',

      'loading'
    );

    setAISource();

    updateControls();

    try {
      const result =
        await service.requestReview(
          reviewId
        );

      // 다른 업무 화면으로 이동한 경우
      // 이전 응답이 현재 화면을 변경하지 않도록 처리
      if (
        requestId !== requestSequence ||
        currentReviewId !== reviewId
      ) {
        return result;
      }

      if (!result.success) {
        currentRecord =
          service.getReview(reviewId);

        if (!currentRecord) {
          hide();

          return result;
        }

        if (currentRecord.aiReview) {
          renderAIReview(
            currentRecord,
            'stored'
          );

          return result;
        }

        let message =
          result.error ||
          'AI 평가를 생성하지 못했습니다.';

        if (result.status === 429) {
          const retryAfter =
            Number(result.retryAfter);

          if (
            Number.isFinite(retryAfter) &&
            retryAfter > 0
          ) {
            message +=
              `\n약 ${Math.ceil(retryAfter)}초 후 다시 시도해 주세요.`;

          } else {
            message +=
              '\nAI 요청 한도를 확인해 주세요.';
          }
        }

        if (result.reason === 'offline') {
          displayedSource = 'local';

          setAIStatus(
            '오프라인 자체 평가',
            'success'
          );

          setAIMessage(
            '인터넷 연결 없이도 위의 업무 점수, 강점, 개선 사항 및 추천 명령어를 확인할 수 있습니다. 연결 복구 후 AI 평가를 요청하세요.',
            'success'
          );

          setAISource(
            '게임 엔진 기반 자체 평가'
          );
        } else {
          showAIError(message);
        }

        return result;
      }

      currentRecord =
        result.record;

      renderPerformance(
        currentRecord
      );

      renderAIReview(
        currentRecord,

        result.source
      );

      return result;

    } catch {
      if (
        requestId === requestSequence &&
        currentReviewId === reviewId
      ) {
        showAIError(
          'AI 평가 처리 중 오류가 발생했습니다.'
        );
      }

      return null;

    } finally {
      if (
        requestId === requestSequence &&
        currentReviewId === reviewId
      ) {
        loading = false;

        updateControls();
      }
    }
  }

  // ===================================
  // 현재 평가 화면 새로고침
  // ===================================

  function refresh() {
    if (!currentReviewId) {
      return false;
    }

    const record =
      service.getReview(
        currentReviewId
      );

    if (!record) {
      hide();

      return false;
    }

    currentRecord = record;

    renderPerformance(record);

    if (record.aiReview) {
      renderAIReview(
        record,

        displayedSource || 'stored'
      );
    }

    updateControls();

    return true;
  }

  // ===================================
  // 업무 평가 생성 및 화면 표시
  // ===================================

  function prepareReview(
    options,
    {
      scroll = true
    } = {}
  ) {
    const result =
      service.prepareReview(
        options
      );

    if (
      result.success &&
      result.record
    ) {
      showReview(
        result.record.id,

        { scroll }
      );
    }

    return result;
  }

  // ===================================
  // 저장된 업무 평가 복원
  // ===================================

  function restoreLatest(
    missionId,
    {
      scroll = false
    } = {}
  ) {
    const record =
      service.getLatestReview(
        missionId
      );

    if (!record) {
      hide();

      return false;
    }

    return showReview(
      record.id,

      { scroll }
    );
  }

  // ===================================
  // 평가 화면 초기화
  // ===================================

  function hide() {
    requestSequence++;

    currentReviewId = null;

    currentRecord = null;

    loading = false;

    displayedSource = null;

    panel.hidden = true;

    setText(
      'review-status',
      '평가 대기'
    );

    setText(
      'review-mission',
      ''
    );

    setText(
      'review-score',
      '—'
    );

    setText(
      'review-grade',
      '—'
    );

    setText(
      'review-grade-label',
      ''
    );

    $('review-grade-box').dataset.grade =
      '';

    setText(
      'review-accuracy',
      '—'
    );

    setText(
      'review-command-count',
      '—'
    );

    setText(
      'review-error-count',
      '—'
    );

    $('review-score-list')
      .replaceChildren();

    $('review-strengths')
      .replaceChildren();

    $('review-improvements')
      .replaceChildren();

    $('review-recommended')
      .replaceChildren();

    $('review-limitation').hidden =
      true;

    setText(
      'review-limitation',
      ''
    );

    setAIStatus(
      '대기 중',
      'idle'
    );

    setAIMessage(
      INITIAL_AI_MESSAGE,
      'idle'
    );

    setAISource();

    updateControls();
  }

  // ===================================
  // 이벤트 연결
  // ===================================

  requestButton.addEventListener(
    'click',
    requestReview
  );

  hide();

  // ===================================
  // UI 인터페이스
  // ===================================

  return {
    prepareReview,

    showReview,

    restoreLatest,

    requestReview,

    refresh,

    hide,

    reset: hide,

    getCurrentReviewId() {
      return currentReviewId;
    },

    getCurrentRecord() {
      return currentRecord
        ? JSON.parse(
            JSON.stringify(
              currentRecord
            )
          )
        : null;
    },

    isVisible() {
      return !panel.hidden;
    },

    isLoading() {
      return loading;
    },

    getStatistics() {
      return service.getStatistics();
    }
  };
}
