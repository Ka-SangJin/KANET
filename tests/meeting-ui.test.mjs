import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readFileSync(
  new URL('../index.html', import.meta.url),
  'utf8'
);

for (const id of [
  'meeting-open',
  'meeting-panel',
  'meeting-title',
  'meeting-content',
  'meeting-attend',
  'meeting-close'
]) {
  test(`Meeting element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

const checks = [
  [
    'Briefing imported',
    /getNextMeeting,\s*createMeetingBriefing/
  ],
  [
    'Room access restricted',
    /officeMapManager\.getCurrentMapId\(\) !== 'meeting-room'/
  ],
  [
    'Current schedule connected',
    /getCurrentMeeting\(\s*gameTime\.hour,\s*gameTime\.minute/
  ],
  [
    'Next schedule connected',
    /getNextMeeting\(\s*gameTime\.hour,\s*gameTime\.minute/
  ],
  [
    'Personalized briefing connected',
    /createMeetingBriefing\(\{[\s\S]*?nickname: playerProfile\.nickname/
  ],
  [
    'Safe content rendering',
    /paragraph\.textContent = line/
  ],
  [
    'Attendance status connected',
    /meetingStore\.hasAttended\(/
  ],
  [
    'Render access update',
    /function render\(\)\s*\{\s*updateMeetingAccess\(\)/
  ],
  [
    'Close handler',
    /addEventListener\('click', closeMeetingBriefing\)/
  ],
  [
    'Attendance button enabled when eligible',
    /meetingAttendButton\.disabled = attended/
  ]
];

for (const [name, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(source), name);
  });
}