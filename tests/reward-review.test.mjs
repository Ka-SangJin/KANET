import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createRewardReviewModel,
  renderRewardReview
} from '../src/reward-review.mjs';

function report(overrides = {}) {
  return {
    available: true,
    grade: 'A',
    score: 90,
    maxScore: 100,
    message: '안정적인 업무 처리입니다.',
    historyComplete: true,
    aiReviewed: false,
    ...overrides
  };
}

function environment() {
  const elements = {};

  for (const id of [
    'reward-review',
    'reward-review-grade',
    'reward-review-score',
    'reward-review-message',
    'reward-review-ai',
    'reward-review-warning',
    'reward-review-summary'
  ]) {
    elements[id] = {
      hidden: false,
      textContent: '',
      dataset: {}
    };
  }

  return {
    elements,

    documentRef: {
      getElementById: id => elements[id] ?? null
    }
  };
}

function display(data) {
  const env = environment();

  const result = renderRewardReview(
    { missionId: 'link' },
    {
      documentRef: env.documentRef,
      service: {
        getReport: () => data
      }
    }
  );

  return {
    ...env,
    result
  };
}

for (const grade of ['S', 'A', 'B', 'C', 'D']) {
  test(`Reward Review - ${grade} grade`, () => {
    const model = createRewardReviewModel(
      report({ grade })
    );

    assert.equal(model.available, true);
    assert.equal(model.grade, grade);
  });
}

test('Reward Review - score formatting', () => {
  const model = createRewardReviewModel(report());

  assert.equal(model.score, '90 / 100');
});

test('Reward Review - missing report', () => {
  assert.equal(
    createRewardReviewModel(null).available,
    false
  );
});

test('Reward Review - unavailable report', () => {
  assert.equal(
    createRewardReviewModel({
      available: false
    }).available,
    false
  );
});

test('Reward Review - invalid grade', () => {
  assert.equal(
    createRewardReviewModel(
      report({ grade: 'X' })
    ).available,
    false
  );
});

test('Reward Review - negative score', () => {
  assert.equal(
    createRewardReviewModel(
      report({ score: -1 })
    ).available,
    false
  );
});

test('Reward Review - excessive score', () => {
  assert.equal(
    createRewardReviewModel(
      report({ score: 101 })
    ).available,
    false
  );
});

test('Reward Review - invalid maximum score', () => {
  assert.equal(
    createRewardReviewModel(
      report({ maxScore: 0 })
    ).available,
    false
  );
});

test('Reward Review - NaN score', () => {
  assert.equal(
    createRewardReviewModel(
      report({ score: NaN })
    ).available,
    false
  );
});

test('Reward Review - zero score allowed', () => {
  const model = createRewardReviewModel(
    report({ score: 0, grade: 'D' })
  );

  assert.equal(model.available, true);
  assert.equal(model.score, '0 / 100');
});

test('Reward Review - panel visible', () => {
  const { elements, result } = display(report());

  assert.equal(result, true);
  assert.equal(elements['reward-review'].hidden, false);
});

test('Reward Review - grade displayed', () => {
  const { elements } = display(
    report({ grade: 'S' })
  );

  assert.equal(
    elements['reward-review-grade'].textContent,
    'S'
  );

  assert.equal(
    elements['reward-review'].dataset.grade,
    'S'
  );
});

test('Reward Review - score displayed', () => {
  const { elements } = display(report());

  assert.equal(
    elements['reward-review-score'].textContent,
    '90 / 100'
  );
});

test('Reward Review - NPC feedback displayed', () => {
  const { elements } = display(report());

  assert.equal(
    elements['reward-review-message'].textContent,
    '안정적인 업무 처리입니다.'
  );
});

test('Reward Review - AI badge visible', () => {
  const { elements } = display(
    report({ aiReviewed: true })
  );

  assert.equal(
    elements['reward-review-ai'].hidden,
    false
  );
});

test('Reward Review - AI badge hidden', () => {
  const { elements } = display(report());

  assert.equal(
    elements['reward-review-ai'].hidden,
    true
  );
});

test('Reward Review - incomplete history warning', () => {
  const { elements } = display(
    report({ historyComplete: false })
  );

  assert.equal(
    elements['reward-review-warning'].hidden,
    false
  );
});

test('Reward Review - complete history', () => {
  const { elements } = display(report());

  assert.equal(
    elements['reward-review-warning'].hidden,
    true
  );
});

test('Reward Review - fallback message', () => {
  const { elements, result } = display(null);

  assert.equal(result, false);

  assert.equal(
    elements['reward-review-summary'].hidden,
    true
  );

  assert.match(
    elements['reward-review-message'].textContent,
    /상세 평가 기록/
  );
});

test('Reward Review - missing panel handled', () => {
  const result = renderRewardReview(
    { missionId: 'link' },
    {
      documentRef: {
        getElementById: () => null
      }
    }
  );

  assert.equal(result, false);
});

test('Reward Review - previous grade cleared', () => {
  const env = environment();

  const options = {
    documentRef: env.documentRef,
    service: {
      getReport: () => report()
    }
  };

  renderRewardReview(
    { missionId: 'link' },
    options
  );

  options.service.getReport = () => null;

  renderRewardReview(
    { missionId: 'address' },
    options
  );

  assert.equal(
    env.elements['reward-review-grade'].textContent,
    ''
  );

  assert.equal(
    env.elements['reward-review-score'].textContent,
    ''
  );
});