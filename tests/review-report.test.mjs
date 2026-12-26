import test from 'node:test';
import assert from 'node:assert/strict';

import {
  REVIEW_REPORT_VERSION,
  GRADE_RESPONSES,
  createReviewReportService
} from '../src/review-report.mjs';

import {
  createReviewSessionStore
} from '../src/review-session.mjs';

function createMemoryStorage() {
  const data = new Map();

  return {
    getItem(key) {
      return data.get(key) ?? null;
    },

    setItem(key, value) {
      data.set(key, String(value));
    },

    removeItem(key) {
      data.delete(key);
    }
  };
}

function createQuest(options = {}) {
  return {
    id: 'sales_network',
    missionId: 'link',
    npcId: 'sales',
    title: 'Sales network recovery',
    xp: 150,
    money: 30000,
    dynamic: false,
    ...options
  };
}

function createRecord({
  id = 'review-001',
  missionId = 'link',
  missionType = 'training',
  score = 90,
  grade = 'A',
  historyComplete = true,
  missionSolved = true,
  aiReview = null
} = {}) {
  return {
    id,
    missionId,
    missionType,
    createdAt: 1000000,
    updatedAt: 1000000,

    context: {
      mission: {
        id: missionId,
        type: missionType
      },

      evaluation: {
        missionSolved
      },

      performance: {
        score,
        maxScore: 100,
        grade,
        gradeLabel: grade
      },

      statistics: {
        historyComplete
      }
    },

    aiReview
  };
}

function setup() {
  const storage = createMemoryStorage();

  const records = new Map();

  const reviewStore = {
    get(id) {
      return records.get(id) ?? null;
    }
  };

  const sessionStore =
    createReviewSessionStore({
      storage
    });

  const service =
    createReviewReportService({
      reviewStore,
      sessionStore
    });

  function addReview({
    mode = 'training',
    ...options
  } = {}) {
    const record = createRecord(options);

    records.set(record.id, record);

    sessionStore.bind({
      mode,
      missionId: record.missionId,
      reviewId: record.id
    });

    return record;
  }

  return {
    service,
    records,
    sessionStore,
    addReview
  };
}

// =====================================
// Basic configuration
// =====================================

test('Report 01 - version', () => {
  assert.equal(REVIEW_REPORT_VERSION, 1);
});

test('Report 02 - all five grade responses exist', () => {
  assert.deepEqual(
    Object.keys(GRADE_RESPONSES),
    ['S', 'A', 'B', 'C', 'D']
  );
});

test('Report 03 - grade responses are immutable', () => {
  assert.equal(
    Object.isFrozen(GRADE_RESPONSES),
    true
  );
});

test('Report 04 - grade responses are unique', () => {
  assert.equal(
    new Set(
      Object.values(GRADE_RESPONSES)
    ).size,
    5
  );
});

// =====================================
// Review retrieval
// =====================================

test('Report 05 - training review retrieval', () => {
  const { service, addReview } = setup();

  addReview();

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, true);
  assert.equal(result.reviewId, 'review-001');
  assert.equal(result.missionId, 'link');
});

test('Report 06 - score and grade retrieval', () => {
  const { service, addReview } = setup();

  addReview({
    score: 90,
    grade: 'A'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.score, 90);
  assert.equal(result.maxScore, 100);
  assert.equal(result.grade, 'A');
  assert.equal(result.gradeLabel, 'A');
});

test('Report 07 - complete command history', () => {
  const { service, addReview } = setup();

  addReview();

  const result =
    service.getReport(createQuest());

  assert.equal(result.historyComplete, true);
  assert.equal(result.message, GRADE_RESPONSES.A);
});

test('Report 08 - incomplete command history', () => {
  const { service, addReview } = setup();

  addReview({
    historyComplete: false
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, true);
  assert.equal(result.historyComplete, false);

  assert.notEqual(
    result.message,
    GRADE_RESPONSES.A
  );
});

test('Report 09 - AI review status', () => {
  const { service, addReview } = setup();

  addReview({
    aiReview: {
      source: 'gemini',
      text: 'Network recovery verified.',
      generatedAt: 1000000
    }
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.aiReviewed, true);
});

test('Report 10 - no AI review', () => {
  const { service, addReview } = setup();

  addReview();

  const result =
    service.getReport(createQuest());

  assert.equal(result.aiReviewed, false);
});

// =====================================
// Grade-specific NPC responses
// =====================================

const gradeCases = [
  ['S', 98],
  ['A', 90],
  ['B', 80],
  ['C', 65],
  ['D', 50]
];

for (const [index, item] of gradeCases.entries()) {
  const [grade, score] = item;

  test(
    `Report ${11 + index} - grade ${grade} response`,
    () => {
      const { service, addReview } = setup();

      addReview({
        score,
        grade
      });

      const result =
        service.getReport(createQuest());

      assert.equal(result.available, true);
      assert.equal(result.grade, grade);
      assert.equal(result.score, score);

      assert.equal(
        result.message,
        GRADE_RESPONSES[grade]
      );
    }
  );
}

// =====================================
// Mission mode isolation
// =====================================

test('Report 16 - practice review is excluded', () => {
  const { service, addReview } = setup();

  addReview({
    mode: 'practice'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
});

test('Report 17 - training review takes precedence over practice', () => {
  const { service, addReview } = setup();

  addReview({
    mode: 'practice',
    id: 'review-practice',
    score: 100,
    grade: 'S'
  });

  addReview({
    mode: 'training',
    id: 'review-training',
    score: 80,
    grade: 'B'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, true);
  assert.equal(result.reviewId, 'review-training');
  assert.equal(result.score, 80);
  assert.equal(result.grade, 'B');
});

test('Report 18 - dynamic review retrieval', () => {
  const { service, addReview } = setup();

  addReview({
    mode: 'dynamic',
    missionId: 'mission-001',
    missionType: 'dynamic'
  });

  const result = service.getReport(
    createQuest({
      id: 'mission-001',
      missionId: 'mission-001',
      dynamic: true
    })
  );

  assert.equal(result.available, true);
  assert.equal(result.missionId, 'mission-001');
});

test('Report 19 - training review excluded from dynamic mission', () => {
  const { service, addReview } = setup();

  addReview();

  const result = service.getReport(
    createQuest({
      dynamic: true
    })
  );

  assert.equal(result.available, false);
});

test('Report 20 - different mission excluded', () => {
  const { service, addReview } = setup();

  addReview();

  const result = service.getReport(
    createQuest({
      missionId: 'address'
    })
  );

  assert.equal(result.available, false);
});

test('Report 21 - mission type mismatch', () => {
  const { service, addReview } = setup();

  addReview({
    mode: 'training',
    missionType: 'dynamic'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'review-mismatch');
});

test('Report 22 - mission ID mismatch', () => {
  const {
    service,
    records,
    sessionStore
  } = setup();

  const record = createRecord({
    missionId: 'address'
  });

  records.set(record.id, record);

  sessionStore.bind({
    mode: 'training',
    missionId: 'link',
    reviewId: record.id
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'review-mismatch');
});

// =====================================
// Missing or invalid review
// =====================================

test('Report 23 - missing review session', () => {
  const { service } = setup();

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'review-not-found');
  assert.equal(result.score, null);
  assert.equal(result.grade, null);
  assert.ok(result.message.length > 0);
});

test('Report 24 - deleted review record', () => {
  const {
    service,
    records,
    addReview
  } = setup();

  const record = addReview();

  records.delete(record.id);

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'review-not-found');
});

test('Report 25 - unsolved mission review rejected', () => {
  const { service, addReview } = setup();

  addReview({
    missionSolved: false
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'mission-incomplete');
});

test('Report 26 - invalid grade rejected', () => {
  const { service, addReview } = setup();

  addReview({
    grade: 'X'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'invalid-grade');
});

test('Report 27 - null quest rejected', () => {
  const { service } = setup();

  const result = service.getReport(null);

  assert.equal(result.available, false);
  assert.equal(result.reason, 'invalid-quest');
});

test('Report 28 - missing mission ID rejected', () => {
  const { service } = setup();

  const result = service.getReport(
    createQuest({
      missionId: ''
    })
  );

  assert.equal(result.available, false);
  assert.equal(result.reason, 'invalid-quest');
});

test('Report 29 - storage error fallback', () => {
  const service = createReviewReportService({
    reviewStore: {
      get() {
        throw new Error('Storage unavailable');
      }
    },

    sessionStore: {
      getReviewId() {
        return 'review-001';
      }
    }
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(result.reason, 'review-load-failed');
  assert.ok(result.message.length > 0);
});

// =====================================
// Historical review preservation
// =====================================

test('Report 30 - repeated retrieval is read only', () => {
  const {
    service,
    records,
    sessionStore,
    addReview
  } = setup();

  addReview();

  const before = JSON.stringify(
    [...records.values()]
  );

  const sessionsBefore =
    sessionStore.list();

  const first =
    service.getReport(createQuest());

  const second =
    service.getReport(createQuest());

  assert.deepEqual(first, second);

  assert.equal(
    JSON.stringify([...records.values()]),
    before
  );

  assert.deepEqual(
    sessionStore.list(),
    sessionsBefore
  );
});

test('Report 31 - reset session does not reuse old review', () => {
  const {
    service,
    records,
    sessionStore,
    addReview
  } = setup();

  const old = addReview();

  sessionStore.remove(
    'training',
    'link'
  );

  const result =
    service.getReport(createQuest());

  assert.equal(result.available, false);
  assert.equal(records.has(old.id), true);
});

test('Report 32 - new attempt uses current review', () => {
  const {
    service,
    records,
    sessionStore,
    addReview
  } = setup();

  addReview({
    id: 'review-old',
    score: 65,
    grade: 'C'
  });

  sessionStore.remove(
    'training',
    'link'
  );

  addReview({
    id: 'review-new',
    score: 98,
    grade: 'S'
  });

  const result =
    service.getReport(createQuest());

  assert.equal(result.reviewId, 'review-new');
  assert.equal(result.grade, 'S');
  assert.equal(records.size, 2);
});

test('Report 33 - report does not modify quest rewards', () => {
  const { service, addReview } = setup();

  addReview({
    score: 50,
    grade: 'D'
  });

  const quest = createQuest();

  const before = JSON.stringify(quest);

  service.getReport(quest);

  assert.equal(JSON.stringify(quest), before);
  assert.equal(quest.xp, 150);
  assert.equal(quest.money, 30000);
});

test('Report 34 - report result mutation is isolated', () => {
  const { service, addReview } = setup();

  addReview();

  const first =
    service.getReport(createQuest());

  first.score = 0;
  first.grade = 'D';

  const second =
    service.getReport(createQuest());

  assert.equal(second.score, 90);
  assert.equal(second.grade, 'A');
});