
import {
  readFileSync,
  writeFileSync
} from 'node:fs';

const root = new URL('../', import.meta.url);

const changes = new Map();

function read(path) {
  return changes.has(path)
    ? changes.get(path)
    : readFileSync(
        new URL(path, root),
        'utf8'
      ).replace(/\r\n/g, '\n');
}

function replaceOnce(
  path,
  original,
  replacement
) {
  const text = read(path);

  const index = text.indexOf(original);

  if (index === -1) {
    throw new Error(
      `수정 대상을 찾을 수 없습니다: ${path}\n` +
      original.slice(0, 150)
    );
  }

  if (
    text.indexOf(
      original,
      index + original.length
    ) !== -1
  ) {
    throw new Error(
      `수정 대상이 중복됩니다: ${path}`
    );
  }

  changes.set(
    path,
    text.slice(0, index) +
    replacement +
    text.slice(index + original.length)
  );
}

function main() {
  const ui = 'src/ui.mjs';

  // =====================================
  // 1. AI 모듈 가져오기
  // =====================================

  replaceOnce(
    ui,

    "const $ = id => document.getElementById(id);",

    `import {
  createCommandHistory
} from './command-history.mjs';

import {
  createMentorUI
} from './mentor-ui.mjs';

const $ = id => document.getElementById(id);`
  );

  // =====================================
  // 2. AI 전용 CLI 기록 객체 생성
  // =====================================

  replaceOnce(
    ui,

    'let testMessage = null;',

    `let testMessage = null;

const mentorCommandHistory =
  createCommandHistory();

const mentorUI = createMentorUI({
  getLab: () => lab,

  getRouterId: () => routerId,

  getCommandHistory: () =>
    mentorCommandHistory
});`
  );

  // =====================================
  // 3. 미션 변경 및 초기화 처리
  // =====================================

  replaceOnce(
    ui,

    `  commandHistory = [];
  historyIndex = 0;`,

    `  commandHistory = [];
  historyIndex = 0;

  mentorCommandHistory.clear();
  mentorUI.reset();`
  );

  // =====================================
  // 4. 라우터 변경 시 AI 상태 갱신
  // =====================================

  replaceOnce(
    ui,

    "function selectRouter(id){routerId=id;renderTerminal();renderTopology();renderTabs();$('command').focus();}",

    `function selectRouter(id) {
  routerId = id;

  renderTerminal();
  renderTopology();
  renderTabs();

  mentorUI.refresh();

  $('command').focus();
}`
  );

  // =====================================
  // 5. 전체 화면 갱신 시 AI 상태 갱신
  // =====================================

  replaceOnce(
    ui,

    'function render(){renderHeader();renderObjective();renderTopology();renderTabs();renderTerminal();}',

    `function render() {
  renderHeader();
  renderObjective();
  renderTopology();
  renderTabs();
  renderTerminal();

  mentorUI.refresh();
}`
  );

  // =====================================
  // 6. CLI 실행 이전 모드 수집
  // =====================================

  replaceOnce(
    ui,

    " const isAuth = lab.sessions[routerId].mode === 'auth';",

    ` const modeBefore =
   lab.sessions[routerId].mode;

 const isAuth = modeBefore === 'auth';`
  );

  // =====================================
  // 7. CLI 실행 이후 AI 기록 저장
  // =====================================

  replaceOnce(
    ui,

    " const output=execute(lab,routerId,cmd);for(const text of output)terminalLogs[routerId].push({text,type:text.startsWith('%')&&!text.startsWith('%LINK')?'error':''});",

    ` const output = execute(
   lab,
   routerId,
   cmd
 );

 mentorCommandHistory.record({
   routerId,

   command: cmd,

   modeBefore,

   modeAfter:
     lab.sessions[routerId].mode,

   output
 });

 for (const text of output) {
   terminalLogs[routerId].push({
     text,

     type:
       text.startsWith('%') &&
       !text.startsWith('%LINK')
         ? 'error'
         : ''
   });
 }`
  );

  // =====================================
  // 8. 동적 미션 ID 길이 수정
  // =====================================

  replaceOnce(
    'src/network-context.mjs',

    '/^[a-zA-Z0-9_./-]{1,40}$/',

    '/^[a-zA-Z0-9_./-]{1,80}$/'
  );

  // =====================================
  // 9. AI 패널 CSS 연결
  // =====================================

  replaceOnce(
    'lab.html',

    '<link rel="stylesheet" href="./src/styles.css">',

    `<link rel="stylesheet" href="./src/styles.css">
  <link rel="stylesheet" href="./src/mentor.css">`
  );

  // =====================================
  // 10. 독립 실행형 HTML CSS 포함
  // =====================================

  replaceOnce(
    'tools/build.mjs',

    "let html = read('lab.html');",

    `let html = read('lab.html');

const mentorCSS = read('src/mentor.css');

html = html.replace(
  '<link rel="stylesheet" href="./src/mentor.css">',
  () => '<style>\\n' + mentorCSS + '\\n</style>'
);`
  );

  // =====================================
  // 11. Vercel 배포 파일 추가
  // =====================================

  replaceOnce(
    'tools/build.mjs',

    "    'career.mjs',",

    `    'career.mjs',
    'command-history.mjs',`
  );

  replaceOnce(
    'tools/build.mjs',

    "    'mission-ai.mjs',",

    `    'mentor-context.mjs',
    'mentor-ui.mjs',
    'mentor.css',
    'mission-ai.mjs',`
  );

  replaceOnce(
    'tools/build.mjs',

    "    'npc.mjs',",

    `    'network-context.mjs',
    'npc.mjs',`
  );

  // =====================================
  // 모든 수정 대상 확인 후 저장
  // =====================================

  for (const [path, content] of changes) {
    writeFileSync(
      new URL(path, root),
      content,
      'utf8'
    );

    console.log(
      '[UPDATED]',
      path
    );
  }

  console.log('');
  console.log(
    'KANET AI Mentor UI connection completed.'
  );

  console.log(
    `Updated files: ${changes.size}`
  );
}

try {
  main();

} catch (error) {
  console.error('');
  console.error(
    '[PATCH FAILED]',
    error.message
  );

  process.exitCode = 1;
}
