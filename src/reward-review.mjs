import {
  createReviewReportService
} from './review-report.mjs';

import {
  formatReviewComparison
} from './review-coaching.mjs';

export function createRewardReviewModel(report) {
  if (
    !report?.available ||
    !['S', 'A', 'B', 'C', 'D'].includes(report.grade) ||
    !Number.isFinite(report.score) ||
    !Number.isFinite(report.maxScore) ||
    report.maxScore <= 0 ||
    report.score < 0 ||
    report.score > report.maxScore
  ) {
    return {
      available: false,
      grade: '',
      score: '',
      message:
        '업무가 정상적으로 완료되었습니다. 상세 평가 기록이 없습니다.',
      aiReviewed: false,
      historyComplete: false
    };
  }

  return {
    available: true,

    grade: report.grade,

    score: `${report.score} / ${report.maxScore}`,

    message:
      typeof report.message === 'string'
        ? report.message
        : '업무 완료를 확인했습니다.',

    aiReviewed: report.aiReviewed === true,

    historyComplete: report.historyComplete === true
  };
}

export function renderRewardReview(
  quest,
  {
    documentRef = globalThis.document,
    service = null
  } = {}
) {
  const get = id =>
    documentRef.getElementById(id);

  const panel = get('reward-review');

  if (!panel) {
    return false;
  }

  panel.hidden = true;

  try {
    const reportService =
      service ?? createReviewReportService();

    const report = reportService.getReport(quest, { includeAIText: true });

    const model = createRewardReviewModel(report);

    const grade = get('reward-review-grade');
    const score = get('reward-review-score');
    const message = get('reward-review-message');
    const ai = get('reward-review-ai');
    const warning = get('reward-review-warning');
    const summary = get('reward-review-summary');

    if (
      !grade ||
      !score ||
      !message ||
      !ai ||
      !warning ||
      !summary
    ) {
      return false;
    }

    panel.dataset.grade = model.grade;

    grade.textContent = model.grade;
    score.textContent = model.score;
    message.textContent = model.message;

    summary.hidden = !model.available;

    ai.hidden =
      !model.available ||
      !model.aiReviewed;

    warning.hidden =
      !model.available ||
      model.historyComplete;

    renderRewardReviewDetails(
      model.available ? report : null,
      documentRef
    );

    renderRewardCoaching(
      model.available ? report : null,
      reportService,
      documentRef
    );

    panel.hidden = false;

    return model.available;

  } catch (error) {
    panel.hidden = true;

    console.warn(
      '[KANET] 업무 평가 표시 실패:',
      error
    );

    return false;
  }
}

// ========================================
// NPC 업무 보상창 AI 상세 평가
// ========================================

export function renderRewardReviewDetails(
  report,
  documentRef = globalThis.document
) {
  const details =
    documentRef.getElementById(
      'reward-review-details'
    );

  const text =
    documentRef.getElementById(
      'reward-review-detail-text'
    );

  if (!details) {
    return false;
  }

  details.open = false;
  details.hidden = true;

  if (!text) {
    return false;
  }

  text.textContent = '';
  text.scrollTop = 0;

  if (
    report?.available !== true ||
    report.aiReviewed !== true ||
    typeof report.aiText !== 'string'
  ) {
    return false;
  }

  const content = report.aiText.trim();

  if (
    content.length === 0 ||
    content.length > 2000
  ) {
    return false;
  }

  // HTML로 해석하지 않고 일반 텍스트로 표시
  text.textContent = content;

  details.hidden = false;

  return true;
}

export function renderRewardCoaching(
  report,
  service,
  documentRef=globalThis.document
){
  const panel=documentRef.getElementById('reward-coaching');

  if(!panel)return false;

  panel.hidden=true;
  panel.open=false;

  const comparison=documentRef.getElementById(
    'reward-coaching-comparison'
  );

  const list=documentRef.getElementById(
    'reward-coaching-actions'
  );

  if(!comparison||!list)return false;

  try{
    comparison.textContent='';
    list.replaceChildren();

    if(report?.available!==true)return false;

    const coaching=service?.getCoaching?.(report.reviewId);

    if(!coaching)return false;

    comparison.textContent=formatReviewComparison(
      coaching.comparison
    );

    for(const action of coaching.actions){
      const item=documentRef.createElement('li');

      item.textContent=action;
      list.append(item);
    }

    panel.hidden=false;

    return true;

  }catch(error){
    panel.hidden=true;
    return false;
  }
}
