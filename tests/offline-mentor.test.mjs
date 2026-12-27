import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createLocalHint,
  isOffline
} from '../src/offline-mentor.mjs';

import {
  generateHint,
  generateMissionStory,
  generateReview
} from '../src/ai-client.mjs';

const types = [
  'interface-disabled',
  'interface-address-missing',
  'link-down',
  'subnet-mismatch',
  'gateway-mismatch',
  'next-hop-unreachable',
  'next-hop-no-response',
  'connectivity-failed',
  'configuration-incomplete',
  'configuration-not-saved',
  'repeated-command-errors',
  'last-connectivity-test-failed',
  'no-command-history'
];

function context(level = 1, findings = [], solved = false) {
  return {
    hintLevel: level,
    network: {
      evaluation: {
        missionSolved: solved
      }
    },
    findings
  };
}

for (const type of types) {
  test(`Three hint levels: ${type}`, () => {
    const finding = {
      type,
      routerId: 'R1',
      interface: 'G0/0'
    };

    const hints = [1, 2, 3].map(level =>
      createLocalHint(context(level, [finding]))
    );

    assert.ok(hints.every(text => text.length > 0));
    assert.equal(new Set(hints).size, 3);
    assert.ok(!hints[0].includes('R1'));
    assert.ok(hints[1].includes('R1'));
    assert.ok(hints[2].includes('R1'));
  });
}

test('Invalid contexts rejected', () => {
  assert.equal(createLocalHint(null), null);
  assert.equal(createLocalHint({}), null);
  assert.equal(createLocalHint(context(0)), null);
  assert.equal(createLocalHint(context(4)), null);
});

test('Solved mission has completion message', () => {
  assert.ok(
    createLocalHint(context(3, [], true))
      .includes('모든 업무 완료 조건')
  );
});

test('Unknown findings use general guidance', () => {
  assert.ok(
    createLocalHint(context(1, [
      { type: 'unknown' },
      { type: 'constructor' }
    ]))
  );
});

test('Duplicate findings do not repeat guidance', () => {
  const finding = {
    type: 'interface-disabled',
    routerId: 'R1'
  };

  const single = createLocalHint(context(3, [finding]));

  const duplicate = createLocalHint(context(3, [
    finding, finding, finding
  ]));

  assert.equal(single, duplicate);
});

test('Specific faults precede generic connectivity faults', () => {
  const text = createLocalHint(context(3, [
    { type: 'connectivity-failed' },
    {
      type: 'interface-disabled',
      routerId: 'R1'
    }
  ]));

  assert.ok(text.startsWith('1. [R1]'));
});

test('Level 3 provides configuration commands', () => {
  const text = createLocalHint(context(3, [
    { type: 'interface-disabled' },
    { type: 'configuration-not-saved' }
  ]));

  assert.ok(text.includes('no shutdown'));
  assert.ok(text.includes('copy running-config startup-config'));
});

test('1000 randomized diagnostic contexts', () => {
  for (let i = 0; i < 1000; i++) {
    const level = i % 3 + 1;

    const findings = Array.from(
      { length: i % 13 },
      (_, index) => ({
        type: types[(i + index) % types.length],
        routerId: `R${index % 6 + 1}`
      })
    );

    const original = JSON.stringify(findings);

    const text = createLocalHint(
      context(level, findings)
    );

    assert.ok(typeof text === 'string');
    assert.ok(text.length > 0);
    assert.ok(!text.includes('undefined'));
    assert.equal(JSON.stringify(findings), original);
  }
});

async function withNetwork(online, fetcher, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis, 'navigator'
  );

  const originalFetch = globalThis.fetch;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: online }
  });

  globalThis.fetch = fetcher;

  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;

    if (descriptor) {
      Object.defineProperty(
        globalThis, 'navigator', descriptor
      );
    } else {
      delete globalThis.navigator;
    }
  }
}

test('Offline requests never call fetch', async () => {
  let requests = 0;

  await withNetwork(false, async () => {
    requests++;
    throw new Error('Unexpected fetch');
  }, async () => {
    assert.equal(isOffline(), true);

    const hint = await generateHint(context(3, [
      { type: 'interface-disabled' }
    ]));

    assert.equal(hint.success, true);
    assert.equal(hint.source, 'local');

    const mission = await generateMissionStory({});
    const review = await generateReview({});

    assert.equal(mission.reason, 'offline');
    assert.equal(review.reason, 'offline');
    assert.equal(requests, 0);
  });
});

test('Server unavailable uses local mentor', async () => {
  await withNetwork(true, async () =>
    new Response(JSON.stringify({
      success: false,
      error: 'Unavailable'
    }), { status: 503 }),
  async () => {
    const result = await generateHint(context(2));

    assert.equal(result.success, true);
    assert.equal(result.source, 'local');
  });
});

test('Network error uses local mentor', async () => {
  await withNetwork(true, async () => {
    throw new TypeError('Network error');
  }, async () => {
    const result = await generateHint(context(1));

    assert.equal(result.success, true);
    assert.equal(result.source, 'local');
  });
});

test('Rate limit uses local mentor', async () => {
  await withNetwork(true, async () =>
    new Response(JSON.stringify({
      success: false,
      reason: 'rate-limit'
    }), { status: 429 }),
  async () => {
    const result = await generateHint(context(3));

    assert.equal(result.source, 'local');
    assert.equal(result.status, 429);
  });
});

test('Online Gemini remains available', async () => {
  await withNetwork(true, async () =>
    new Response(JSON.stringify({
      success: true,
      text: 'Gemini response',
      source: 'gemini'
    }), { status: 200 }),
  async () => {
    for (const request of [
      generateHint,
      generateMissionStory,
      generateReview
    ]) {
      const result = await request(context(1));

      assert.equal(result.success, true);
      assert.equal(result.source, 'gemini');
      assert.equal(result.text, 'Gemini response');
    }
  });
});

test('Disconnect aborts an active AI request', async () => {
  const events = new EventTarget();

  const oldAdd = globalThis.addEventListener;
  const oldRemove = globalThis.removeEventListener;

  globalThis.addEventListener =
    events.addEventListener.bind(events);

  globalThis.removeEventListener =
    events.removeEventListener.bind(events);

  try {
    await withNetwork(true, async (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener(
          'abort',
          () => reject(
            new DOMException('Aborted', 'AbortError')
          ),
          { once: true }
        );

        events.dispatchEvent(new Event('offline'));
      }),
    async () => {
      const result = await generateHint(context(2));

      assert.equal(result.success, true);
      assert.equal(result.source, 'local');
    });
  } finally {
    globalThis.addEventListener = oldAdd;
    globalThis.removeEventListener = oldRemove;
  }
});