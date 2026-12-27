import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMeetingBriefing
} from '../src/meeting-system.mjs';

for (const meetingId of ['morning', 'afternoon']) {
  for (let day = 1; day <= 30; day++) {
    test(`${meetingId} briefing day ${day}`, () => {
      const result = createMeetingBriefing({
        meetingId,
        day,
        nickname: 'Tester',
        rank: '신입 엔지니어'
      });

      assert.equal(result.id, meetingId);
      assert.equal(result.day, day);
      assert.equal(
        result.xp,
        meetingId === 'morning' ? 20 : 30
      );

      assert.ok(result.lines.length >= 7);
      assert.ok(result.topic.command);
      assert.ok(
        result.lines.every(
          line => typeof line === 'string'
        )
      );
    });
  }
}

test('Personalized briefing', () => {
  const result = createMeetingBriefing({
    meetingId: 'morning',
    nickname: 'Tester',
    rank: '인턴'
  });

  assert.ok(
    result.lines.some(
      line => line.includes('Tester 인턴')
    )
  );
});

test('Active quest included', () => {
  const result = createMeetingBriefing({
    meetingId: 'morning',
    activeQuest: {
      title: '서버망 장애 복구',
      stage: 0
    }
  });

  assert.ok(
    result.lines.some(
      line => line.includes('서버망 장애 복구')
    )
  );
});

test('Completed quest report reminder', () => {
  const result = createMeetingBriefing({
    meetingId: 'afternoon',
    activeQuest: { stage: 1 }
  });

  assert.ok(
    result.lines.some(
      line => line.includes('결과를 보고')
    )
  );
});

test('No active quest guidance', () => {
  const result = createMeetingBriefing({
    meetingId: 'morning'
  });

  assert.ok(
    result.lines.some(
      line => line.includes('새로운 업무')
    )
  );
});

test('Daily topic rotation', () => {
  const topics = new Set();

  for (let day = 1; day <= 6; day++) {
    topics.add(createMeetingBriefing({
      meetingId: 'morning',
      day
    }).topic.title);
  }

  assert.equal(topics.size, 6);
});

test('Morning and afternoon differ', () => {
  const a = createMeetingBriefing({
    meetingId: 'morning'
  });

  const b = createMeetingBriefing({
    meetingId: 'afternoon'
  });

  assert.notEqual(a.topic.title, b.topic.title);
});

test('Invalid meeting rejected', () => {
  assert.equal(
    createMeetingBriefing({
      meetingId: 'unknown'
    }),
    null
  );
});

test('Invalid day rejected', () => {
  for (const day of [0, -1, NaN, Infinity, 1.5]) {
    assert.equal(
      createMeetingBriefing({
        meetingId: 'morning',
        day
      }),
      null
    );
  }
});

test('Returned content isolated', () => {
  const a = createMeetingBriefing({
    meetingId: 'morning'
  });

  a.topic.title = 'modified';
  a.lines.length = 0;

  const b = createMeetingBriefing({
    meetingId: 'morning'
  });

  assert.notEqual(b.topic.title, 'modified');
  assert.ok(b.lines.length > 0);
});