
import test from 'node:test';

import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createCommandHistory
} from '../src/command-history.mjs';

import {
  REVIEW_VERSION,
  REVIEW_WEIGHTS,
  getReviewGrade,
  createPerformanceReview
} from '../src/review-engine.mjs';

// =====================================
// 테스트 환경
// =====================================

function createEnvironment() {
  const lab = makeLab('link');

  const history =
    createCommandHistory();

  const routerId = 'R1';

  function run(command) {
    const modeBefore =
      lab.sessions[routerId].mode;

    const output =
      execute(
        lab,
        routerId,
        command
      );

    const modeAfter =
      lab.sessions[routerId].mode;

    history.record({
      routerId,
      command,
      modeBefore,
      modeAfter,
      output
    });

    return output;
  }

  function runCommands(commands) {
    for (const command of commands) {
      run(command);
    }
  }

  function review(options = {}) {
    return createPerformanceReview({
      lab,
      routerId,
      commandHistory: history,
      ...options
    });
  }

  function repair() {
    runCommands([
      'en',
      'conf t',
      'int g0/0',
      'no shut',
      'end'
    ]);
  }

  function solve() {
    repair();

    run('wr');
  }

  return {
    lab,
    history,
    routerId,
    run,
    runCommands,
    review,
    repair,
    solve
  };
}

function getScore(review, id) {
  const item = review.scores.find(
    item => item.id === id
  );

  assert.ok(item);

  return item.score;
}

function makeRecord(
  command,
  result = 'executed',
  modeBefore = 'priv',
  routerId = 'R1'
) {
  return {
    command,
    result,
    modeBefore,
    modeAfter: modeBefore,
    routerId
  };
}

function reviewWithRecords(records, options = {}) {
  const env = createEnvironment();

  env.solve();

  return env.review({
    commandHistory: records,
    ...options
  });
}

// =====================================
// 기본 설정 및 등급
// =====================================

test('평가 엔진 버전 확인', () => {
  assert.equal(
    REVIEW_VERSION,
    1
  );
});

test('전체 평가 배점 합계 100점', () => {
  const total = Object.values(
    REVIEW_WEIGHTS
  ).reduce(
    (sum, score) => sum + score,
    0
  );

  assert.equal(total, 100);
});

test('S 등급 경계 점수 확인', () => {
  assert.equal(
    getReviewGrade(100).grade,
    'S'
  );

  assert.equal(
    getReviewGrade(95).grade,
    'S'
  );
});

test('A 등급 경계 점수 확인', () => {
  assert.equal(
    getReviewGrade(94).grade,
    'A'
  );

  assert.equal(
    getReviewGrade(85).grade,
    'A'
  );
});

test('B 등급 경계 점수 확인', () => {
  assert.equal(
    getReviewGrade(84).grade,
    'B'
  );

  assert.equal(
    getReviewGrade(75).grade,
    'B'
  );
});

test('C 등급 경계 점수 확인', () => {
  assert.equal(
    getReviewGrade(74).grade,
    'C'
  );

  assert.equal(
    getReviewGrade(60).grade,
    'C'
  );
});

test('D 등급 경계 점수 확인', () => {
  assert.equal(
    getReviewGrade(59).grade,
    'D'
  );

  assert.equal(
    getReviewGrade(0).grade,
    'D'
  );
});

test('등급 계산 범위 제한', () => {
  assert.equal(
    getReviewGrade(150).grade,
    'S'
  );

  assert.equal(
    getReviewGrade(-20).grade,
    'D'
  );
});

test('잘못된 등급 입력 거부', () => {
  assert.throws(
    () => getReviewGrade(NaN)
  );

  assert.throws(
    () => getReviewGrade(Infinity)
  );

  assert.throws(
    () => getReviewGrade('95')
  );
});

// =====================================
// 실제 네트워크 업무 해결
// =====================================

test('초기 장애 상태는 업무 미완료', () => {
  const env = createEnvironment();

  const result = env.review();

  assert.equal(
    result.completed,
    false
  );

  assert.equal(
    result.evaluation.connected,
    false
  );
});

test('CLI 기록이 없으면 정확도 0점', () => {
  const env = createEnvironment();

  const result = env.review();

  assert.equal(
    getScore(result, 'accuracy'),
    0
  );

  assert.equal(
    getScore(result, 'efficiency'),
    0
  );
});

test('인터페이스 복구 후 통신 상태 평가', () => {
  const env = createEnvironment();

  env.repair();

  const result = env.review();

  assert.equal(
    result.evaluation.connected,
    true
  );

  assert.equal(
    result.evaluation.configurationSaved,
    false
  );

  assert.equal(
    result.completed,
    false
  );
});

test('설정 저장 후 업무 완료 판정', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  assert.equal(
    result.completed,
    true
  );

  assert.equal(
    result.evaluation.missionSolved,
    true
  );

  assert.equal(
    getScore(result, 'resolution'),
    40
  );
});

test('정상적인 CLI 명령어 정확도 100%', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  assert.equal(
    result.statistics.errors,
    0
  );

  assert.equal(
    result.statistics.accuracyPercent,
    100
  );

  assert.equal(
    getScore(result, 'accuracy'),
    20
  );
});

test('잘못된 CLI 명령어는 정확도 감소', () => {
  const env = createEnvironment();

  env.run('invalid-command');

  env.solve();

  const result = env.review();

  assert.equal(
    result.statistics.errors,
    1
  );

  assert.ok(
    getScore(result, 'accuracy') < 20
  );
});

test('실제 CLI 설정 저장 기록 감지', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  assert.equal(
    result.statistics.configurationSaves,
    1
  );

  assert.equal(
    result.statistics.allChangedRoutersSaved,
    true
  );
});

// =====================================
// CLI 정확도 및 오류 분석
// =====================================

test('실패한 ping은 CLI 문법 오류가 아님', () => {
  const result = reviewWithRecords([
    makeRecord(
      'ping 192.168.1.1',
      'connectivity-failed'
    )
  ]);

  assert.equal(
    result.statistics.errors,
    0
  );

  assert.equal(
    result.statistics.failedPings,
    1
  );

  assert.equal(
    result.statistics.accuracyPercent,
    100
  );
});

test('도움말 사용은 정확도 계산에서 제외', () => {
  const result = reviewWithRecords([
    makeRecord('help'),
    makeRecord('command help'),
    makeRecord('enable')
  ]);

  assert.equal(
    result.statistics.totalCommands,
    3
  );

  assert.equal(
    result.statistics.evaluatedCommands,
    1
  );

  assert.equal(
    result.statistics.helpCommands,
    2
  );
});

test('동일한 명령어 반복 오류 감지', () => {
  const result = reviewWithRecords([
    makeRecord(
      '[UNSUPPORTED COMMAND]',
      'error'
    ),

    makeRecord(
      '[UNSUPPORTED COMMAND]',
      'error'
    ),

    makeRecord(
      '[UNSUPPORTED COMMAND]',
      'error'
    )
  ]);

  assert.equal(
    result.statistics.errors,
    3
  );

  assert.equal(
    result.statistics.repeatedErrors,
    2
  );
});

test('다른 CLI 모드의 오류는 독립적으로 처리', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip route',
      'error',
      'user'
    ),

    makeRecord(
      'show ip route',
      'error',
      'config'
    )
  ]);

  assert.equal(
    result.statistics.repeatedErrors,
    0
  );
});

test('다른 라우터의 오류는 독립적으로 처리', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip route',
      'error',
      'priv',
      'R1'
    ),

    makeRecord(
      'show ip route',
      'error',
      'priv',
      'R2'
    )
  ]);

  assert.equal(
    result.statistics.repeatedErrors,
    0
  );
});

test('알 수 없는 실행 결과 감지', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip route',
      'unknown'
    )
  ]);

  assert.equal(
    result.statistics.unknownResults,
    1
  );

  assert.equal(
    getScore(result, 'accuracy'),
    0
  );
});

// =====================================
// 장애 진단 능력
// =====================================

test('진단 명령어가 없으면 진단 0점', () => {
  const result = reviewWithRecords([
    makeRecord('enable')
  ]);

  assert.equal(
    getScore(result, 'diagnosis'),
    0
  );
});

test('설정 변경 전 조회 명령어 평가', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip interface brief'
    ),

    makeRecord(
      'no shutdown',
      'interface-changed',
      'interface'
    )
  ]);

  assert.equal(
    result.statistics.diagnosticsBeforeChange,
    1
  );

  assert.equal(
    getScore(result, 'diagnosis'),
    10
  );
});

test('다양한 장애 진단 수행 시 15점', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip interface brief'
    ),

    makeRecord(
      'show ip route'
    ),

    makeRecord(
      'no shutdown',
      'interface-changed',
      'interface'
    )
  ]);

  assert.equal(
    result.statistics.diagnosticCategories.length,
    2
  );

  assert.equal(
    getScore(result, 'diagnosis'),
    15
  );
});

test('축약형 조회 명령어 인식', () => {
  const result = reviewWithRecords([
    makeRecord('sh ip int br'),

    makeRecord('sh ip ro'),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    )
  ]);

  assert.equal(
    getScore(result, 'diagnosis'),
    15
  );
});

test('do 조회 명령어 인식', () => {
  const result = reviewWithRecords([
    makeRecord(
      'do sh ip int br',
      'executed',
      'config'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    )
  ]);

  assert.equal(
    result.statistics.diagnosticCommands,
    1
  );

  assert.equal(
    result.statistics.configurationChanges,
    1
  );
});

test('실패한 조회 명령어는 진단 점수 제외', () => {
  const result = reviewWithRecords([
    makeRecord(
      'show ip route',
      'error'
    )
  ]);

  assert.equal(
    getScore(result, 'diagnosis'),
    0
  );
});

test('설정 변경 후 진단은 변경 전 진단과 구분', () => {
  const result = reviewWithRecords([
    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    ),

    makeRecord(
      'show ip interface brief'
    )
  ]);

  assert.equal(
    result.statistics.diagnosticsBeforeChange,
    0
  );

  assert.equal(
    getScore(result, 'diagnosis'),
    5
  );
});

// =====================================
// 검증 및 설정 저장
// =====================================

test('설정 변경 후 성공한 ping 감지', () => {
  const result = reviewWithRecords([
    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    ),

    makeRecord(
      'ping 192.168.1.1',
      'connectivity-success'
    ),

    makeRecord(
      'wr',
      'configuration-saved'
    )
  ]);

  assert.equal(
    result.statistics.verifiedAfterChange,
    true
  );

  assert.equal(
    getScore(result, 'verification'),
    15
  );
});

test('설정 변경 전 ping은 최종 검증에서 제외', () => {
  const result = reviewWithRecords([
    makeRecord(
      'ping 192.168.1.1',
      'connectivity-success'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    ),

    makeRecord(
      'wr',
      'configuration-saved'
    )
  ]);

  assert.equal(
    result.statistics.verifiedAfterChange,
    false
  );

  assert.equal(
    getScore(result, 'verification'),
    8
  );
});

test('실패한 ping은 최종 통신 검증에서 제외', () => {
  const result = reviewWithRecords([
    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    ),

    makeRecord(
      'ping 192.168.1.1',
      'connectivity-failed'
    )
  ]);

  assert.equal(
    result.statistics.verifiedAfterChange,
    false
  );
});

test('저장 이후 설정 변경 시 재저장 필요', () => {
  const result = reviewWithRecords([
    makeRecord(
      'wr',
      'configuration-saved'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    )
  ]);

  assert.equal(
    result.statistics.allChangedRoutersSaved,
    false
  );
});

test('여러 라우터의 설정 저장 독립 평가', () => {
  const result = reviewWithRecords([
    makeRecord(
      'no shut',
      'interface-changed',
      'interface',
      'R1'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface',
      'R2'
    ),

    makeRecord(
      'wr',
      'configuration-saved',
      'priv',
      'R1'
    )
  ]);

  assert.equal(
    result.statistics.changedRouters.length,
    2
  );

  assert.equal(
    result.statistics.allChangedRoutersSaved,
    false
  );
});

test('변경한 모든 라우터 저장 확인', () => {
  const result = reviewWithRecords([
    makeRecord(
      'no shut',
      'interface-changed',
      'interface',
      'R1'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface',
      'R2'
    ),

    makeRecord(
      'wr',
      'configuration-saved',
      'priv',
      'R1'
    ),

    makeRecord(
      'wr',
      'configuration-saved',
      'priv',
      'R2'
    )
  ]);

  assert.equal(
    result.statistics.allChangedRoutersSaved,
    true
  );
});

// =====================================
// 효율성 및 힌트 사용
// =====================================

test('오류 없는 업무 처리 효율성 10점', () => {
  const env = createEnvironment();

  env.solve();

  assert.equal(
    getScore(
      env.review(),
      'efficiency'
    ),
    10
  );
});

test('반복 오류 발생 시 효율성 감소', () => {
  const result = reviewWithRecords([
    makeRecord(
      '[UNSUPPORTED COMMAND]',
      'error'
    ),

    makeRecord(
      '[UNSUPPORTED COMMAND]',
      'error'
    ),

    makeRecord('enable')
  ]);

  assert.ok(
    getScore(result, 'efficiency') < 10
  );
});

test('기본 힌트와 AI 힌트 사용 횟수 기록', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review({
    basicHintsUsed: 2,
    aiHintsUsed: 3
  });

  assert.equal(
    result.statistics.basicHintsUsed,
    2
  );

  assert.equal(
    result.statistics.aiHintsUsed,
    3
  );
});

test('힌트 사용으로 평가 점수 감소하지 않음', () => {
  const env = createEnvironment();

  env.solve();

  const withoutHints =
    env.review();

  const withHints =
    env.review({
      basicHintsUsed: 3,
      aiHintsUsed: 10
    });

  assert.equal(
    withoutHints.score,
    withHints.score
  );
});

test('잘못된 힌트 사용 횟수 안전 처리', () => {
  const env = createEnvironment();

  const result = env.review({
    basicHintsUsed: -1,
    aiHintsUsed: '3'
  });

  assert.equal(
    result.statistics.basicHintsUsed,
    0
  );

  assert.equal(
    result.statistics.aiHintsUsed,
    0
  );
});

// =====================================
// 기록 무결성 및 평가 결과
// =====================================

test('불완전한 CLI 기록 감지', () => {
  const env = createEnvironment();

  const result = env.review({
    historyComplete: false
  });

  assert.equal(
    result.statistics.historyComplete,
    false
  );
});

test('최대 기록 개수 초과 시 누락 감지', () => {
  const env = createEnvironment();

  const history = createCommandHistory({
    maxRecords: 2
  });

  for (let index = 0; index < 3; index++) {
    history.record({
      routerId: 'R1',
      command: 'show ip route',
      modeBefore: 'priv',
      modeAfter: 'priv',
      output: []
    });
  }

  const result = env.review({
    commandHistory: history
  });

  assert.equal(
    result.statistics.totalCommands,
    2
  );

  assert.equal(
    result.statistics.totalRecorded,
    3
  );

  assert.equal(
    result.statistics.historyComplete,
    false
  );
});

test('업무 해결 시 강점 생성', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  assert.ok(
    result.strengths.length > 0
  );
});

test('진단 부족 시 개선 사항 생성', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  assert.ok(
    result.improvements.some(
      text => text.includes('장애 원인')
    )
  );
});

test('추천 복습 명령어 생성', () => {
  const env = createEnvironment();

  const result = env.review();

  assert.ok(
    result.recommendedCommands.includes(
      'show ip interface brief'
    )
  );

  assert.ok(
    result.recommendedCommands.length <= 6
  );
});

test('평가 항목별 점수 범위 유지', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  for (const item of result.scores) {
    assert.ok(item.score >= 0);

    assert.ok(
      item.score <= item.maxScore
    );
  }

  assert.ok(result.score >= 0);

  assert.ok(result.score <= 100);
});

test('항목별 점수 합계와 총점 일치', () => {
  const env = createEnvironment();

  env.solve();

  const result = env.review();

  const total = result.scores.reduce(
    (sum, item) => sum + item.score,
    0
  );

  assert.equal(
    result.score,
    total
  );
});

test('평가 시 원본 CLI 기록 변경 방지', () => {
  const env = createEnvironment();

  env.solve();

  const before =
    env.history.getRecords();

  env.review();

  assert.deepEqual(
    env.history.getRecords(),
    before
  );
});

test('평가 시 원본 네트워크 상태 변경 방지', () => {
  const env = createEnvironment();

  env.solve();

  const before =
    JSON.stringify(env.lab);

  env.review();

  assert.equal(
    JSON.stringify(env.lab),
    before
  );
});

test('동일한 업무 상태는 동일한 평가 결과 반환', () => {
  const env = createEnvironment();

  env.solve();

  assert.deepEqual(
    env.review(),
    env.review()
  );
});

// =====================================
// 이상적인 업무 처리 평가
// =====================================

test('이상적인 업무 처리 기록은 100점 S등급', () => {
  const result = reviewWithRecords([
    makeRecord('enable'),

    makeRecord(
      'show ip interface brief'
    ),

    makeRecord(
      'show ip route'
    ),

    makeRecord(
      'ping 192.168.1.1',
      'connectivity-failed'
    ),

    makeRecord(
      'conf t'
    ),

    makeRecord(
      'int g0/0',
      'executed',
      'config'
    ),

    makeRecord(
      'no shut',
      'interface-changed',
      'interface'
    ),

    makeRecord(
      'end',
      'executed',
      'interface'
    ),

    makeRecord(
      'ping 192.168.1.1',
      'connectivity-success'
    ),

    makeRecord(
      'wr',
      'configuration-saved'
    )
  ]);

  assert.equal(
    result.completed,
    true
  );

  assert.equal(
    result.score,
    100
  );

  assert.equal(
    result.grade,
    'S'
  );

  assert.equal(
    result.statistics.accuracyPercent,
    100
  );
});
