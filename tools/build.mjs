
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  cpSync,
  existsSync,
  rmSync
} from 'node:fs';

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);

const resolvePath = path =>
  new URL(path, root);

const read = path =>
  readFileSync(
    resolvePath(path),
    'utf8'
  );

const dist = resolvePath('dist/');

const isDeploy =
  process.argv.includes('--deploy');

// 기존 빌드 결과 정리
rmSync(dist, {
  recursive: true,
  force: true
});

mkdirSync(dist, {
  recursive: true
});

// =====================================
// 1. 독립 실행형 CLI 실습 파일 생성
// =====================================

const result = await build({
  entryPoints: [
    fileURLToPath(
      resolvePath('src/ui.mjs')
    )
  ],

  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: false
});

const javascript =
  result.outputFiles[0].text;

const css = read('src/styles.css');

let html = read('lab.html');

const mentorCSS = read('src/mentor.css');

html = html.replace(
  '<link rel="stylesheet" href="./src/mentor.css">',
  () => '<style>\n' + mentorCSS + '\n</style>'
);

html = html.replace(
  '<link rel="stylesheet" href="./src/styles.css">',
  () => '<style>\n' + css + '\n</style>'
);

html = html.replace(
  '<script type="module" src="./src/ui.mjs"></script>',
  () =>
    '<script type="module">\n' +
    javascript.replace(
      /<\/script/gi,
      '<\\/script'
    ) +
    '\n</script>'
);

writeFileSync(
  resolvePath('dist/KANET.html'),
  html
);

console.log('Built dist/KANET.html');

// =====================================
// 2. Vercel 배포용 게임 파일 생성
// =====================================

if (isDeploy) {
  const htmlFiles = [
    'index.html',
    'lab.html'
  ];

  for (const file of htmlFiles) {
    copyFileSync(
      resolvePath(file),
      resolvePath(`dist/${file}`)
    );

    console.log(`Copied dist/${file}`);
  }

  const sourceFiles = [
    'ai-client.mjs',
    'ai-dialogue.mjs',
    'career.mjs',
    'command-history.mjs',
    'character.mjs',
    'dialogue.mjs',
    'engine.mjs',
    'mentor-context.mjs',
    'mentor-store.mjs',
    'mentor-ui.mjs',
    'mentor.css',
    'mission-ai.mjs',
    'mission-dispatcher.mjs',
    'mission-generator.mjs',
    'mission-store.mjs',
    'network-context.mjs',
    'npc.mjs',
    'office.mjs',
    'quest.mjs',
    'styles.css',
    'ui.mjs'
  ];

  mkdirSync(
    resolvePath('dist/src/'),
    { recursive: true }
  );

  for (const file of sourceFiles) {
    copyFileSync(
      resolvePath(`src/${file}`),
      resolvePath(`dist/src/${file}`)
    );

    console.log(`Copied dist/src/${file}`);
  }

  // 그래픽 및 사운드 리소스 지원
  if (existsSync(resolvePath('assets/'))) {
    cpSync(
      resolvePath('assets/'),
      resolvePath('dist/assets/'),
      { recursive: true }
    );

    console.log('Copied dist/assets/');
  }

  console.log('');
  console.log('====================================');
  console.log(' KANET Deployment Build');
  console.log('====================================');
  console.log(' Static output: dist/');
  console.log(' Server API: api/gemini.mjs');
  console.log(' Deployment build completed.');
  console.log('====================================');
}
