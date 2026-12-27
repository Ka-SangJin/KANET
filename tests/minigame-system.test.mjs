import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MINIGAMES,
  getMinigame,
  getMinigamesByMap,
  getScoreGrade,
  createMinigameStore
} from '../src/minigame-system.mjs';

function play(
  store,
  id = 'lounge-memory',
  score = 100,
  day = 1
) {
  const game = getMinigame(id);

  const started = store.start({
    id,
    mapId: game.mapId,
    day
  });

  assert.equal(started.success, true);

  return store.finish({
    token: started.session.token,
    score,
    mapId: game.mapId,
    day
  });
}

test('Nine minigames registered', () => {
  assert.equal(Object.keys(MINIGAMES).length, 9);
});

test('Seven supported locations', () => {
  assert.equal(
    new Set(
      Object.values(MINIGAMES).map(game => game.mapId)
    ).size,
    7
  );
});

test('Every minigame has valid configuration', () => {
  for (const game of Object.values(MINIGAMES)) {
    assert.ok(game.name);
    assert.ok(game.description);
    assert.ok(game.passingScore >= 60);
    assert.ok(game.passingScore <= 100);
    assert.ok(game.reward > 0);
    assert.ok(game.dailyLimit > 0);
  }
});

test('Definitions immutable', () => {
  assert.ok(Object.isFrozen(MINIGAMES));

  for (const game of Object.values(MINIGAMES)) {
    assert.ok(Object.isFrozen(game));
  }
});

test('Unknown minigame rejected', () => {
  assert.equal(getMinigame('unknown'), null);
  assert.equal(getMinigame('__proto__'), null);
});

test('Map-specific minigames', () => {
  assert.equal(getMinigamesByMap('lounge').length, 2);
  assert.equal(getMinigamesByMap('server-room').length, 2);
  assert.equal(getMinigamesByMap('office').length, 0);
});

test('Score grades', () => {
  const expected = [
    [100, 'S'],
    [99, 'A'],
    [90, 'A'],
    [89, 'B'],
    [80, 'B'],
    [79, 'C'],
    [70, 'C'],
    [69, 'D'],
    [60, 'D'],
    [59, 'F'],
    [0, 'F']
  ];

  for (const [score, grade] of expected) {
    assert.equal(getScoreGrade(score), grade);
  }
});

test('Invalid scores rejected', () => {
  for (const score of [
    -1, 101, NaN, Infinity, 70.5, '100'
  ]) {
    assert.equal(getScoreGrade(score), null);
  }
});

test('Empty statistics', () => {
  const store = createMinigameStore();

  const stats = store.getStats('lounge-memory');

  assert.equal(stats.attempts, 0);
  assert.equal(stats.bestScore, 0);
  assert.equal(stats.totalReward, 0);
  assert.equal(stats.averageScore, 0);
});

test('Unknown game has no statistics', () => {
  const store = createMinigameStore();

  assert.equal(store.getStats('unknown'), null);
});

test('Start valid session', () => {
  const store = createMinigameStore();

  const result = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(result.success, true);
  assert.ok(result.session.token);

  assert.deepEqual(
    store.getActiveSession(),
    result.session
  );
});

test('Cannot start from another location', () => {
  const store = createMinigameStore();

  assert.equal(
    store.start({
      id: 'lounge-memory',
      mapId: 'office',
      day: 1
    }).reason,
    'wrong-map'
  );
});

test('Cannot start unknown game', () => {
  const store = createMinigameStore();

  assert.equal(
    store.start({
      id: 'unknown',
      mapId: 'office',
      day: 1
    }).reason,
    'unknown-game'
  );
});

test('Invalid game day rejected', () => {
  const store = createMinigameStore();

  for (const day of [0, -1, 1.5, NaN, '1']) {
    assert.equal(
      store.start({
        id: 'lounge-memory',
        mapId: 'lounge',
        day
      }).reason,
      'invalid-day'
    );
  }
});

test('Concurrent sessions blocked', () => {
  const store = createMinigameStore();

  store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(
    store.start({
      id: 'lounge-coffee',
      mapId: 'lounge',
      day: 1
    }).reason,
    'already-playing'
  );
});

test('Session copies cannot modify internal state', () => {
  const store = createMinigameStore();

  const result = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  result.session.id = 'server-cabling';

  assert.equal(
    store.getActiveSession().id,
    'lounge-memory'
  );
});

test('Successful game earns reward', () => {
  const store = createMinigameStore();
  const result = play(store);

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.equal(result.reward, 2000);
  assert.equal(result.grade, 'S');
  assert.equal(result.newRecord, true);
});

test('Reward scales with score', () => {
  const store = createMinigameStore();

  const result = play(
    store,
    'lounge-memory',
    80
  );

  assert.equal(result.reward, 1600);
});

test('Failed game earns no reward', () => {
  const store = createMinigameStore();

  const result = play(
    store,
    'lounge-memory',
    40
  );

  assert.equal(result.success, true);
  assert.equal(result.passed, false);
  assert.equal(result.reward, 0);
  assert.equal(result.remainingRewards, 3);
});

test('Passing score boundary', () => {
  const store = createMinigameStore();

  assert.equal(
    play(store, 'server-cabling', 79).passed,
    false
  );

  assert.equal(
    play(store, 'server-cabling', 80).passed,
    true
  );
});

test('Daily reward limit enforced', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 3; i++) {
    assert.equal(play(store).reward, 2000);
  }

  const fourth = play(store);

  assert.equal(fourth.passed, true);
  assert.equal(fourth.reward, 0);
  assert.equal(fourth.dailyLimitReached, true);
  assert.equal(fourth.remainingRewards, 0);
});

test('Unlimited practice after reward limit', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 20; i++) {
    assert.equal(play(store).success, true);
  }

  const stats = store.getStats('lounge-memory');

  assert.equal(stats.attempts, 20);
  assert.equal(stats.successes, 20);
  assert.equal(stats.totalReward, 6000);
});

test('Reward limit resets next day', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 3; i++) {
    play(store);
  }

  assert.equal(
    store.getStats('lounge-memory', 2).rewardedToday,
    0
  );

  assert.equal(
    play(store, 'lounge-memory', 100, 2).reward,
    2000
  );
});

test('Previous day cannot be replayed for rewards', () => {
  const store = createMinigameStore();

  play(store, 'lounge-memory', 100, 2);

  assert.equal(
    store.start({
      id: 'lounge-memory',
      mapId: 'lounge',
      day: 1
    }).reason,
    'invalid-day'
  );
});

test('Reward limits independent per game', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 3; i++) {
    play(store);
  }

  assert.equal(
    play(store, 'lounge-coffee').reward,
    3000
  );
});

test('Failed attempts do not consume rewards', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 10; i++) {
    play(store, 'lounge-memory', 10);
  }

  assert.equal(play(store).reward, 2000);
});

test('Best score maintained', () => {
  const store = createMinigameStore();

  play(store, 'lounge-memory', 80);
  play(store, 'lounge-memory', 95);
  play(store, 'lounge-memory', 70);

  assert.equal(
    store.getStats('lounge-memory').bestScore,
    95
  );
});

test('Average score calculated', () => {
  const store = createMinigameStore();

  play(store, 'lounge-memory', 60);
  play(store, 'lounge-memory', 80);
  play(store, 'lounge-memory', 100);

  assert.equal(
    store.getStats('lounge-memory').averageScore,
    80
  );
});

test('Equal score does not create new record', () => {
  const store = createMinigameStore();

  assert.equal(play(store).newRecord, true);
  assert.equal(play(store).newRecord, false);
});

test('Completion cannot be repeated', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  const options = {
    token: started.session.token,
    score: 100,
    mapId: 'lounge',
    day: 1
  };

  assert.equal(store.finish(options).success, true);

  assert.equal(
    store.finish(options).reason,
    'invalid-session'
  );

  assert.equal(
    store.getStats('lounge-memory').attempts,
    1
  );
});

test('Result preview does not modify statistics', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  const before = store.serialize();

  const result = store.evaluateResult({
    token: started.session.token,
    score: 100,
    mapId: 'lounge',
    day: 1
  });

  assert.equal(result.reward, 2000);
  assert.deepEqual(store.serialize(), before);
  assert.ok(store.getActiveSession());
});

test('Invalid result does not consume session', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(
    store.finish({
      token: started.session.token,
      score: 999,
      mapId: 'lounge',
      day: 1
    }).reason,
    'invalid-score'
  );

  assert.ok(store.getActiveSession());
});

test('Wrong map completion rejected', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(
    store.finish({
      token: started.session.token,
      score: 100,
      mapId: 'office',
      day: 1
    }).reason,
    'wrong-map'
  );
});

test('Wrong day completion rejected', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(
    store.finish({
      token: started.session.token,
      score: 100,
      mapId: 'lounge',
      day: 2
    }).reason,
    'invalid-day'
  );
});

test('Cancel session without reward or attempt', () => {
  const store = createMinigameStore();

  const started = store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  assert.equal(store.cancel('invalid-token'), false);
  assert.equal(store.cancel(started.session.token), true);
  assert.equal(store.getActiveSession(), null);
  assert.equal(store.getSummary().attempts, 0);
});

test('Cancelled token cannot finish new session', () => {
  const store = createMinigameStore();

  const options = {
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  };

  const first = store.start(options);

  store.cancel(first.session.token);

  const second = store.start(options);

  assert.notEqual(
    first.session.token,
    second.session.token
  );

  assert.equal(
    store.finish({
      token: first.session.token,
      score: 100,
      mapId: 'lounge',
      day: 1
    }).reason,
    'invalid-session'
  );
});

test('Global minigame summary', () => {
  const store = createMinigameStore();

  play(store);
  play(store, 'lounge-coffee');
  play(store, 'server-cabling', 20);

  const summary = store.getSummary();

  assert.equal(summary.attempts, 3);
  assert.equal(summary.successes, 2);
  assert.equal(summary.totalReward, 5000);
  assert.equal(summary.perfectGames, 2);
  assert.equal(summary.playedGames, 3);
  assert.equal(summary.totalGames, 9);
});

test('Save and restore statistics', () => {
  const store = createMinigameStore();

  play(store);
  play(store, 'server-cabling', 90);

  const saved = JSON.parse(
    JSON.stringify(store.serialize())
  );

  const restored = createMinigameStore();

  assert.equal(restored.restore(saved), true);
  assert.deepEqual(restored.serialize(), saved);
  assert.deepEqual(restored.getSummary(), store.getSummary());
});

test('Daily reward limit survives reload', () => {
  const store = createMinigameStore();

  for (let i = 0; i < 3; i++) {
    play(store);
  }

  const restored = createMinigameStore();

  restored.restore(store.serialize());

  assert.equal(play(restored).reward, 0);
});

test('Active sessions not persisted', () => {
  const store = createMinigameStore();

  store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  const restored = createMinigameStore();

  restored.restore(store.serialize());

  assert.equal(restored.getActiveSession(), null);
});

test('Legacy save supported', () => {
  const store = createMinigameStore();

  assert.equal(store.restore(null), false);
  assert.equal(store.getSummary().attempts, 0);
});

test('Invalid saved records ignored', () => {
  const store = createMinigameStore();

  play(store);

  const saved = store.serialize();

  saved.records['lounge-memory'].bestScore = 999;

  assert.equal(store.restore(saved), true);
  assert.equal(store.getSummary().attempts, 0);
});

test('Invalid saved reward count ignored', () => {
  const store = createMinigameStore();

  play(store);

  const saved = store.serialize();

  saved.records['lounge-memory'].rewardedToday = 999;

  store.restore(saved);

  assert.equal(store.getSummary().attempts, 0);
});

test('Unknown saved game ignored', () => {
  const store = createMinigameStore();

  play(store);

  const saved = store.serialize();

  saved.records.unknown =
    saved.records['lounge-memory'];

  store.restore(saved);

  assert.equal(store.getSummary().playedGames, 1);
});

test('Returned statistics are independent copies', () => {
  const store = createMinigameStore();

  play(store);

  const stats = store.getStats('lounge-memory');

  stats.bestScore = 999;

  assert.equal(
    store.getStats('lounge-memory').bestScore,
    100
  );
});

test('Reset clears sessions and statistics', () => {
  const store = createMinigameStore();

  play(store);

  store.start({
    id: 'lounge-memory',
    mapId: 'lounge',
    day: 1
  });

  store.reset();

  assert.equal(store.getActiveSession(), null);
  assert.equal(store.getSummary().attempts, 0);
  assert.equal(store.getSummary().totalReward, 0);
});

test('All nine games can complete successfully', () => {
  const store = createMinigameStore();

  for (const game of Object.values(MINIGAMES)) {
    const result = play(store, game.id);

    assert.equal(result.success, true);
    assert.equal(result.passed, true);
    assert.equal(result.reward, game.reward);
  }

  assert.equal(store.getSummary().playedGames, 9);
  assert.equal(store.getSummary().perfectGames, 9);
});

test('Repeated gameplay simulation', () => {
  const store = createMinigameStore();

  for (let day = 1; day <= 30; day++) {
    for (const game of Object.values(MINIGAMES)) {
      let dailyReward = 0;

      for (let attempt = 0; attempt < 10; attempt++) {
        const score =
          (day * 17 + attempt * 23) % 101;

        const result = play(
          store,
          game.id,
          score,
          day
        );

        assert.equal(result.success, true);

        dailyReward += result.reward;
      }

      assert.ok(
        dailyReward <= game.reward * game.dailyLimit
      );
    }
  }

  assert.equal(store.getSummary().attempts, 2700);
});