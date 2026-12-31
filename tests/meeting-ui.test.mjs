import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderOfficeFrame } from './office-regression-helpers.mjs';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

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
    () => {
      const {calls} = renderOfficeFrame(source);
      assert.equal(calls.filter(name => name === 'updateMeetingAccess').length, 1);
    }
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
    if (typeof pattern === 'function') pattern();
    else assert.ok(pattern.test(source), name);
  });
}