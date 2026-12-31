import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

const checks = [
  [
    'Choice container exists',
    html,
    /id="dialogue-choices" hidden/
  ],
  [
    'Affinity display exists',
    html,
    /id="dialogue-affinity" hidden/
  ],
  [
    'Choice buttons created',
    source,
    /function showDialogueChoices\(\)[\s\S]*?document\.createElement\('button'\)/
  ],
  [
    'Choice click propagation prevented',
    source,
    /event\.stopPropagation\(\);\s*selectDialogueChoice/
  ],
  [
    'Dialogue progression blocked during selection',
    source,
    /function nextDialogue\(\)\s*\{\s*if \(dialogueChoiceOpen\) return;/
  ],
  [
    'Quest priority preserved',
    source,
    /if \(!canReport && !quest && showDialogueChoices\(\)\)/
  ],
  [
    'Affinity rewards connected',
    source,
    /npcAffinityStore\.gain\(\s*currentNPC\.id,\s*result\.reward,\s*gameTime\.day/
  ],
  [
    'Affinity saved after gain',
    source,
    /if \(gained > 0\)\s*\{[\s\S]*?saveOffice\(\)/
  ],
  [
    'Choice response displayed',
    source,
    /dialogueLines = result\.lines;\s*dialogueIndex = 0;\s*typeDialogue\(\)/
  ],
  [
    'Dialogue close clears choices',
    source,
    /function endDialogue\(\)\s*\{\s*hideDialogueChoices\(\)/
  ],
  [
    'Close choice ends dialogue',
    source,
    /if \(result\.close\)\s*\{\s*endDialogue\(\)/
  ],
  [
    'Mobile touch target',
    html,
    /\.npc-dialogue-choice\s*\{[\s\S]*?min-height: 44px/
  ]
];

for (const [name, content, pattern] of checks) {
  test(name, () => {
    assert.ok(pattern.test(content), name);
  });
}