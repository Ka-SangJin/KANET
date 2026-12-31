import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  QUIZ_QUESTIONS,
  QUIZ_DURATION,
  generateQuiz,
  createQuizGame,
  createQuizController
} from '../src/minigame-quiz.mjs';

import {
  createMinigameStore,
  getMinigamesByMap,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

function setup(random = () => 0) {
  let time = 0;

  const game = createQuizGame({
    random,
    now: () => time
  });

  function start() {
    assert.equal(game.startRound(), true);
    return game.getState();
  }

  function advance(ms) {
    time += ms;
    game.tick();
  }

  function correctIndex() {
    const q = game.getState().question;

    const original = QUIZ_QUESTIONS.find(
      item => item.id === q.id
    );

    return q.options.indexOf(original.options[0]);
  }

  function perfectRound() {
    start();
    assert.equal(game.answer(correctIndex()), true);
    return game.getState();
  }

  return {
    game,
    start,
    advance,
    correctIndex,
    perfectRound,
    jump(ms) {
      time += ms;
    }
  };
}

test('Thirty unique questions', () => {
  assert.equal(QUIZ_QUESTIONS.length, 30);

  assert.equal(
    new Set(QUIZ_QUESTIONS.map(q => q.id)).size,
    30
  );
});

test('Ten questions per difficulty', () => {
  for (const difficulty of [1, 2, 3]) {
    assert.equal(
      QUIZ_QUESTIONS.filter(
        q => q.difficulty === difficulty
      ).length,
      10
    );
  }
});

test('Every question has four unique options and explanation', () => {
  for (const q of QUIZ_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.question.length > 0);
    assert.ok(q.explanation.length > 0);
  }
});

test('Question bank is immutable', () => {
  assert.ok(Object.isFrozen(QUIZ_QUESTIONS));

  for (const q of QUIZ_QUESTIONS) {
    assert.ok(Object.isFrozen(q));
    assert.ok(Object.isFrozen(q.options));
  }
});

test('Quiz contains ten unique questions', () => {
  const quiz = generateQuiz();

  assert.equal(quiz.length, 10);
  assert.equal(new Set(quiz.map(q => q.id)).size, 10);
});

test('Difficulty distribution is four four two', () => {
  const quiz = generateQuiz();

  assert.deepEqual(
    quiz.map(q => q.difficulty),
    [1, 1, 1, 1, 2, 2, 2, 2, 3, 3]
  );
});

test('Randomization changes quiz selection', () => {
  assert.notDeepEqual(
    generateQuiz(() => 0),
    generateQuiz(() => 0.99)
  );
});

test('Invalid random values rejected', () => {
  for (const value of [-1, 1, NaN, Infinity]) {
    assert.throws(() => generateQuiz(() => value));
  }
});

test('Shuffled options preserve correct answer', () => {
  for (const q of generateQuiz()) {
    const original = QUIZ_QUESTIONS.find(
      item => item.id === q.id
    );

    assert.equal(
      q.options[q.correctIndex],
      original.options[0]
    );

    assert.deepEqual(
      [...q.options].sort(),
      [...original.options].sort()
    );
  }
});

test('Initial state is ready', () => {
  const { game } = setup();

  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().score, 0);
});

test('Cannot answer before starting', () => {
  const { game } = setup();

  assert.equal(game.answer(0), false);
});

test('Question starts with 25 seconds', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.phase, 'question');
  assert.equal(state.remainingMs, QUIZ_DURATION);
});

test('Cannot start overlapping questions', () => {
  const { game, start } = setup();

  start();
  assert.equal(game.startRound(), false);
});

test('Correct answer hidden before submission', () => {
  const { start } = setup();

  const state = start();

  assert.equal(state.question.correctIndex, undefined);
  assert.equal(state.question.explanation, undefined);
  assert.equal(state.result, null);
});

test('Invalid option indices rejected', () => {
  const { game, start } = setup();

  start();

  for (const index of [-1, 4, 1.5, NaN, '1', null]) {
    assert.equal(game.answer(index), false);
  }

  assert.equal(game.getState().phase, 'question');
});

test('Immediate correct answer earns ten points', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.equal(state.correct, 1);
  assert.equal(state.score, 10);
  assert.equal(state.result.correct, true);
  assert.equal(state.result.earned, 10);
});

test('Slow correct answer earns fewer points', () => {
  const { game, start, advance, correctIndex } = setup();

  start();
  advance(12500);
  game.answer(correctIndex());

  assert.equal(game.getState().result.earned, 9);
});

test('Wrong answer earns no points', () => {
  const { game, start, correctIndex } = setup();

  start();
  game.answer((correctIndex() + 1) % 4);

  const state = game.getState();

  assert.equal(state.wrong, 1);
  assert.equal(state.score, 0);
  assert.equal(state.result.correct, false);
});

test('Answer reveals correct option and explanation', () => {
  const { perfectRound } = setup();

  const state = perfectRound();

  assert.ok(state.result.correctAnswer);
  assert.ok(state.result.explanation);
});

test('Duplicate answers rejected', () => {
  const { game, perfectRound } = setup();

  perfectRound();

  assert.equal(game.answer(0), false);
  assert.equal(game.getState().correct, 1);
});

test('Timeout records unanswered question', () => {
  const { game, start, advance } = setup();

  start();
  advance(QUIZ_DURATION);

  const state = game.getState();

  assert.equal(state.phase, 'result');
  assert.equal(state.timeouts, 1);
  assert.equal(state.result.timedOut, true);
  assert.equal(state.score, 0);
});

test('Late answer cannot bypass deadline', () => {
  const { game, start, jump, correctIndex } = setup();

  start();
  jump(QUIZ_DURATION);

  assert.equal(game.answer(correctIndex()), false);
  assert.equal(game.getState().timeouts, 1);
});

test('Consecutive correct answers increase streak', () => {
  const { perfectRound } = setup();

  perfectRound();
  const state = perfectRound();

  assert.equal(state.streak, 2);
  assert.equal(state.bestStreak, 2);
});

test('Wrong answer resets streak', () => {
  const { game, perfectRound, start, correctIndex } = setup();

  perfectRound();
  start();

  game.answer((correctIndex() + 1) % 4);

  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 1);
});

test('Timeout resets streak', () => {
  const { game, perfectRound, start, advance } = setup();

  perfectRound();
  start();
  advance(QUIZ_DURATION);

  assert.equal(game.getState().streak, 0);
});

test('Ten perfect answers earn 100 points', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 10; i++) {
    perfectRound();
  }

  const state = game.getState();

  assert.equal(state.phase, 'finished');
  assert.equal(state.score, 100);
  assert.equal(state.correct, 10);
  assert.equal(state.bestStreak, 10);
  assert.equal(state.history.length, 10);
});

test('All timeouts earn zero points', () => {
  const { game, start, advance } = setup();

  for (let i = 0; i < 10; i++) {
    start();
    advance(QUIZ_DURATION);
  }

  assert.equal(game.getState().phase, 'finished');
  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().timeouts, 10);
});

test('Finished quiz rejects additional actions', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 10; i++) {
    perfectRound();
  }

  const before = game.getState();

  assert.equal(game.startRound(), false);
  assert.equal(game.answer(0), false);
  assert.equal(game.tick(), false);
  assert.deepEqual(game.getState(), before);
});

test('Returned state cannot modify internal data', () => {
  const { game, perfectRound } = setup();

  const state = perfectRound();

  state.history[0].correct = false;
  state.result.correct = false;
  state.question.options[0] = 'fake';

  assert.equal(game.getState().history[0].correct, true);
  assert.equal(game.getState().result.correct, true);
  assert.notEqual(game.getState().question.options[0], 'fake');
});

test('Perfect gameplay earns actual economy reward', () => {
  const { game, perfectRound } = setup();

  for (let i = 0; i < 10; i++) {
    perfectRound();
  }

  const games = getMinigamesByMap('meeting-room');

  const quiz = games.find(
    item => /quiz|knowledge/i.test(item.id)
  );

  assert.ok(quiz);

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();
  const career = { money: 10000 };

  const started = minigameStore.start({
    id: quiz.id,
    mapId: 'meeting-room',
    day: 1
  });

  assert.equal(started.success, true);

  const result = settleMinigameResult({
    minigameStore,
    economyStore,
    career,
    token: started.session.token,
    score: game.getState().score,
    mapId: 'meeting-room',
    day: 1,
    save: () => true
  });

  assert.equal(result.success, true);
  assert.equal(result.passed, true);
  assert.ok(result.reward > 0);
  assert.equal(career.money, 10000 + result.reward);

  assert.equal(
    economyStore.getSummary().totalIncome,
    result.reward
  );
});

test('1000 randomized quizzes preserve all constraints', () => {
  const positions = new Set();

  for (let i = 0; i < 1000; i++) {
    const quiz = generateQuiz();

    assert.equal(quiz.length, 10);
    assert.equal(new Set(quiz.map(q => q.id)).size, 10);

    for (const q of quiz) {
      const original = QUIZ_QUESTIONS.find(
        item => item.id === q.id
      );

      assert.equal(q.options[q.correctIndex], original.options[0]);
      positions.add(q.correctIndex);
    }
  }

  assert.equal(positions.size, 4);
});

test('500 randomized games maintain valid statistics', () => {
  for (let i = 0; i < 500; i++) {
    const { game, start, advance } = setup(Math.random);

    for (let round = 0; round < 10; round++) {
      start();

      advance(Math.floor(Math.random() * 30000));

      if (game.getState().phase === 'question') {
        game.answer(Math.floor(Math.random() * 4));
      }
    }

    const state = game.getState();

    assert.equal(state.phase, 'finished');
    assert.ok(Number.isInteger(state.score));
    assert.ok(state.score >= 0);
    assert.ok(state.score <= 100);

    assert.equal(
      state.correct + state.wrong + state.timeouts,
      10
    );

    assert.equal(state.history.length, 10);
  }
});

test('Controller registered with actual quiz ID', () => {
  const quiz = getMinigamesByMap('meeting-room').find(
    item => /quiz|knowledge/i.test(item.id)
  );

  assert.ok(quiz);

  const source = readFileSync(
    new URL('../src/office.mjs', import.meta.url),
    'utf8'
  );

  assert.ok(
    source.includes(
      `registerMinigameController('${quiz.id}', createQuizController)`
    )
  );
});

test('Controller prevents repeated submissions', () => {
  const source = createQuizController.toString();

  assert.ok(source.includes('disposed || submitted'));
  assert.ok(source.includes('submitted = true'));
});

test('Controller cleans up timer', () => {
  assert.ok(
    createQuizController.toString().includes('clearInterval(timer)')
  );
});

test('Controller uses safe DOM rendering', () => {
  const source = createQuizController.toString();

  assert.ok(source.includes('textContent'));
  assert.ok(!source.includes('innerHTML'));
});

test('Responsive quiz interface and review exist', () => {
  const html = readOfficeHTMLForTest();

  for (const selector of [
    '.quiz-question',
    '.quiz-option',
    '.quiz-feedback',
    '.quiz-review',
    '.quiz-bar'
  ]) {
    assert.ok(html.includes(selector));
  }
});