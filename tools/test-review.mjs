
import assert from 'node:assert/strict';

import {
  makeLab,
  execute
} from '../src/engine.mjs';

import {
  createCommandHistory
} from '../src/command-history.mjs';

import {
  createReviewContext
} from '../src/review-context.mjs';

import {
  validateReviewContext
} from '../server/review-validator.mjs';

const API_URL =
  'http://localhost:5173/api/gemini';

const REQUEST_TIMEOUT = 30000;

function printTitle(title) {
  console.log('');

  console.log(
    '===================================='
  );

  console.log(title);

  console.log(
    '===================================='
  );
}

async function requestReview(context) {
  const response = await fetch(
    API_URL,

    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json'
      },

      signal:
        AbortSignal.timeout(
          REQUEST_TIMEOUT
        ),

      body: JSON.stringify({
        type: 'review',
        context
      })
    }
  );

  const data = await response.json();

  return {
    status: response.status,

    retryAfter:
      response.headers.get('Retry-After'),

    data
  };
}

async function main() {
  printTitle(
    'KANET AI Performance Review Test'
  );

  const lab = makeLab('link');

  const routerId = 'R1';

  const history =
    createCommandHistory();

  const commands = [
    'en',

    'sh ip int br',

    'sh ip route',

    'invalid-command',

    'conf t',

    'int g0/0',

    'no shut',

    'end',

    'wr'
  ];

  printTitle(
    '1. Execute Network Mission'
  );

  for (const command of commands) {
    const modeBefore =
      lab.sessions[routerId].mode;

    const output = execute(
      lab,
      routerId,
      command
    );

    history.record({
      routerId,
      command,
      modeBefore,

      modeAfter:
        lab.sessions[routerId].mode,

      output
    });

    console.log(
      `[CLI] ${command}`
    );

    console.log(output);
  }

  printTitle(
    '2. Create Performance Review'
  );

  const context =
    createReviewContext({
      lab,

      routerId,

      commandHistory: history,

      basicHintsUsed: 1,

      aiHintsUsed: 0
    });

  assert.equal(
    context.evaluation.missionSolved,
    true,

    'Network mission was not completed'
  );

  console.log(
    'Mission:',

    context.mission.id
  );

  console.log(
    'Score:',

    `${context.performance.score}/100`
  );

  console.log(
    'Grade:',

    context.performance.grade
  );

  console.table(
    context.performance.scores.map(
      item => ({
        category: item.label,

        score: item.score,

        maxScore: item.maxScore
      })
    )
  );

  console.log(
    'CLI Statistics:'
  );

  console.log(
    JSON.stringify(
      context.statistics,
      null,
      2
    )
  );

  printTitle(
    '3. Validate Review Context'
  );

  const validation =
    validateReviewContext(context);

  assert.equal(
    validation.valid,
    true,

    validation.error ??
      'Invalid review context'
  );

  console.log(
    '[PASS] Review context validated'
  );

  printTitle(
    '4. Reject Invalid Review Request'
  );

  const invalidResult =
    await requestReview({});

  assert.equal(
    invalidResult.status,
    400
  );

  assert.equal(
    invalidResult.data.success,
    false
  );

  console.log(
    '[PASS] Invalid review rejected'
  );

  printTitle(
    '5. Request Gemini Review'
  );

  console.log(
    'Waiting for Gemini response...'
  );

  const start =
    performance.now();

  const result =
    await requestReview(context);

  const elapsed =
    (
      (performance.now() - start) /
      1000
    ).toFixed(2);

  console.log(
    'HTTP Status:',

    result.status
  );

  console.log(
    'Response Time:',

    `${elapsed}s`
  );

  if (result.status !== 200) {
    console.error(
      'AI Request Failed:',

      result.data
    );

    if (result.retryAfter) {
      console.error(
        'Retry After:',

        result.retryAfter
      );
    }

    throw new Error(
      'Gemini review request failed'
    );
  }

  assert.equal(
    result.data.success,
    true
  );

  assert.equal(
    result.data.type,
    'review'
  );

  assert.equal(
    result.data.source,
    'gemini'
  );

  assert.equal(
    typeof result.data.text,
    'string'
  );

  assert.ok(
    result.data.text.trim().length > 0
  );

  assert.ok(
    result.data.text.length <= 2000
  );

  printTitle(
    '6. Gemini Performance Review'
  );

  console.log(
    result.data.text
  );

  printTitle(
    'Test Summary'
  );

  console.log(
    '[PASS] Network mission completed'
  );

  console.log(
    '[PASS] Performance review generated'
  );

  console.log(
    '[PASS] Server validation passed'
  );

  console.log(
    '[PASS] Invalid request rejected'
  );

  console.log(
    '[PASS] Gemini review received'
  );

  console.log('');

  console.log(
    'All review integration checks passed.'
  );
}

main().catch(error => {
  console.error('');

  console.error(
    '[FAIL]',

    error.message
  );

  process.exitCode = 1;
});
