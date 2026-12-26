import test from 'node:test';
import assert from 'node:assert/strict';

import {
  renderRewardReviewDetails
} from '../src/reward-review.mjs';

import {
  createReviewReportService
} from '../src/review-report.mjs';

function environment() {
  const details = {
    hidden: true,
    open: false
  };

  const text = {
    textContent: '',
    scrollTop: 0
  };

  const documentRef = {
    getElementById(id) {
      if (id === 'reward-review-details') {
        return details;
      }

      if (id === 'reward-review-detail-text') {
        return text;
      }

      return null;
    }
  };

  return {
    details,
    text,
    documentRef
  };
}

function report(overrides = {}) {
  return {
    available: true,
    aiReviewed: true,
    aiText: '네트워크 상태를 정확하게 진단했습니다.',
    ...overrides
  };
}

function display(data) {
  const env = environment();

  const result = renderRewardReviewDetails(
    data,
    env.documentRef
  );

  return {
    ...env,
    result
  };
}

test('Detail 01 - valid review displayed', () => {
  const env = display(report());

  assert.equal(env.result, true);
  assert.equal(env.details.hidden, false);
});

test('Detail 02 - initially collapsed', () => {
  const env = display(report());

  assert.equal(env.details.open, false);
});

test('Detail 03 - stored text displayed', () => {
  const env = display(report());

  assert.equal(
    env.text.textContent,
    report().aiText
  );
});

test('Detail 04 - missing review hidden', () => {
  const env = display(null);

  assert.equal(env.result, false);
  assert.equal(env.details.hidden, true);
});

test('Detail 05 - unavailable report hidden', () => {
  const env = display(
    report({ available: false })
  );

  assert.equal(env.details.hidden, true);
});

test('Detail 06 - missing AI review hidden', () => {
  const env = display(
    report({ aiReviewed: false })
  );

  assert.equal(env.details.hidden, true);
});

test('Detail 07 - empty text rejected', () => {
  const env = display(
    report({ aiText: '' })
  );

  assert.equal(env.result, false);
});

test('Detail 08 - whitespace rejected', () => {
  const env = display(
    report({ aiText: '   ' })
  );

  assert.equal(env.result, false);
});

test('Detail 09 - invalid text type rejected', () => {
  const env = display(
    report({ aiText: 123 })
  );

  assert.equal(env.result, false);
});

test('Detail 10 - maximum length allowed', () => {
  const env = display(
    report({ aiText: '가'.repeat(2000) })
  );

  assert.equal(env.result, true);
  assert.equal(env.text.textContent.length, 2000);
});

test('Detail 11 - excessive length rejected', () => {
  const env = display(
    report({ aiText: '가'.repeat(2001) })
  );

  assert.equal(env.result, false);
});

test('Detail 12 - line breaks preserved', () => {
  const value = '잘한 점\n\n개선할 점';

  const env = display(
    report({ aiText: value })
  );

  assert.equal(env.text.textContent, value);
});

test('Detail 13 - previous review cleared', () => {
  const env = display(report());

  env.details.open = true;
  env.text.scrollTop = 120;

  renderRewardReviewDetails(
    null,
    env.documentRef
  );

  assert.equal(env.details.open, false);
  assert.equal(env.details.hidden, true);
  assert.equal(env.text.textContent, '');
  assert.equal(env.text.scrollTop, 0);
});

test('Detail 14 - markup treated as text', () => {
  const value = '<b>평가 내용</b>';

  const env = display(
    report({ aiText: value })
  );

  assert.equal(env.text.textContent, value);
  assert.equal(env.text.innerHTML, undefined);
});

test('Detail 15 - missing DOM handled', () => {
  const result = renderRewardReviewDetails(
    report(),
    { getElementById: () => null }
  );

  assert.equal(result, false);
});

function createService(overrides = {}) {
  const record = {
    id: 'review-1',
    missionId: 'link',
    missionType: 'training',

    context: {
      evaluation: {
        missionSolved: true
      },

      performance: {
        score: 93,
        maxScore: 100,
        grade: 'A',
        gradeLabel: '우수'
      },

      statistics: {
        historyComplete: true
      }
    },

    aiReview: {
      source: 'gemini',
      text: '저장된 업무 평가입니다.'
    },

    ...overrides
  };

  return createReviewReportService({
    reviewStore: {
      get: () => record
    },

    sessionStore: {
      getReviewId: () => 'review-1'
    }
  });
}

test('Detail 16 - stored AI review retrieved', () => {
  const service = createService();

  const result = service.getReport(
    { missionId: 'link', dynamic: false },
    { includeAIText: true }
  );

  assert.equal(result.available, true);

  assert.equal(
    result.aiText,
    '저장된 업무 평가입니다.'
  );
});

test('Detail 17 - existing report format preserved', () => {
  const service = createService();

  const result = service.getReport({
    missionId: 'link',
    dynamic: false
  });

  assert.equal(result.available, true);
  assert.equal(result.aiReviewed, true);

  assert.equal(
    Object.hasOwn(result, 'aiText'),
    false
  );
});

test('Detail 18 - unrelated mission rejected', () => {
  const service = createService();

  const result = service.getReport(
    { missionId: 'address', dynamic: false },
    { includeAIText: true }
  );

  assert.equal(result.available, false);
  assert.equal(result.aiText, undefined);
});