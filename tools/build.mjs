
import {
  assertPublicResources,
  createPublicResourceFilter
} from './public-assets.mjs';

import { buildOfflineSupport } from './pwa-build.mjs';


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

let html = read('lab.html');

// 모든 실습 화면 CSS 삽입
const styleFiles = [
  'styles.css',
  'mentor.css',
  'review.css',
  'mobile-lab.css'
];

for (const file of styleFiles) {
  const css = read(`src/${file}`);

  const link =
    `<link rel="stylesheet" href="./src/${file}">`;

  if (!html.includes(link)) {
    throw new Error(
      `Missing stylesheet link: ${file}`
    );
  }

  html = html.replace(
    link,

    () =>
      '<style>\n' +
      css +
      '\n</style>'
  );
}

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
  assertPublicResources(root);
  const htmlFiles = [
    'index.html',
    'lab.html'
  ];

  for (const file of htmlFiles) {
    copyFileSync(
      resolvePath(file),

      resolvePath(`dist/${file}`)
    );

    console.log(
      `Copied dist/${file}`
    );
  }

  const sourceFiles = [
    'ai-client.mjs',
    'offline-mentor.mjs',
    'ai-dialogue.mjs',
    'career.mjs',
    'command-history.mjs',
    'character.mjs',
    'tilemap-schema.mjs',
    'tilemap-renderer.mjs',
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
    'department-system.mjs',
    'network-visual.mjs',
    'mobile-controls.mjs',
    'mobile-controls.css',
    'mobile-layout.css',
    'mobile-lab.mjs',
    'mobile-lab.css',
    'office.mjs',
    'office-rendering.mjs',
    'office-compact-hud.mjs',
    'office-movement.mjs',
    'office-npc-interaction.mjs',
    'office-clock.mjs',
    'office-save.mjs',
    'office-base.css',
    'office-reward-review.css',
    'office-reward-details.css',
    'office-door.css',
    'office-transition.css',
    'office-hud.css',
    'office-dialogue.css',
    'office-meeting.css',
    'office-condition.css',
    'office-cafeteria.css',
    'office-lounge.css',
    'office-restroom.css',
    'office-economy.css',
    'office-career.css',
    'office-promotion.css',
    'office-minigame.css',
    'office-order.css',
    'office-memory.css',
    'office-coffee.css',
    'office-hygiene.css',
    'office-quiz.css',
    'office-cabling.css',
    'office-diagnosis.css',
    'office-security.css',
    'office-utility.css',
    'furniture-hd.mjs',
    'pwa-client.mjs',
    'pwa.css',
    'map-manager.mjs',
    'research-district.mjs',
    'hq-campus.mjs',
    'hq-work-system.mjs',
    'hq-development-labs.mjs',
    'hq-data-security-labs.mjs',
    'hq-expanded-labs.mjs',
    'hq-project-system.mjs',
    'hq-career-system.mjs',
    'hq-career-ui.mjs',
    'hq-staff.mjs',
    'hq-work-ui.mjs',
    'hq-work.css',
    'hq-lift-ui.mjs',
    'hq-lift.css',
    'hallway.mjs',
    'server-room.mjs',
    'meeting-room.mjs',
    'meeting-system.mjs',
    'condition-system.mjs',
    'cafeteria-system.mjs',
    'lounge-system.mjs',
    'restroom-system.mjs',
    'economy-system.mjs',
    'career-permissions.mjs',
    'minigame-system.mjs',
    'activity-stations.mjs',
    'npc-activities.mjs',
    'executive-awards.mjs',
    'minigame-cafeteria.mjs',
    'minigame-memory.mjs',
    'minigame-coffee.mjs',
    'minigame-hygiene.mjs',
    'minigame-quiz.mjs',
    'minigame-cabling.mjs',
    'minigame-diagnosis.mjs',
    'minigame-security.mjs',
    'minigame-hallway.mjs',
    'lounge.mjs',
    'facility-room.mjs',
    'cafeteria.mjs',
    'restroom.mjs',
    'lobby.mjs',
      'ceo-office.mjs',
    'outside.mjs',
    'city-world.mjs',
    'city-expansion.mjs',
    'city-movement.mjs',
    'network-manual.mjs',
    'network-manual-ui.mjs',
    'warp-system.mjs',
    'warp-ui.mjs',
    'office-expansion.mjs',
    'academy-system.mjs',
    'switching-system.mjs',
    'switching-ui.mjs',
    'practical-desktop-system.mjs',
    'practical-desktop-ui.mjs',
    'advanced-network-system.mjs',
    'advanced-network-ui.mjs',
    'academy-ui.mjs',
    'certification-system.mjs',
    'certification-ui.mjs',
    'ai-study-schema.mjs',
    'ai-study-system.mjs',
    'ai-study-ui.mjs',
    'practical-system.mjs',
    'practical-ui.mjs',
    'cloud-schema.mjs',
    'cloud-save.mjs',
    'cloud-save-ui.mjs',
    'cafe.mjs',
    'home.mjs',
    'home-tiles.mjs',
    'home-art.mjs',
    'city-art.mjs',
    'scene-polish.mjs',
    'game-audio.mjs',
    'game-audio-ui.mjs',
    'game-audio.css',
    'hq-world.mjs',
    'home-layout.mjs',
    'home-system.mjs',
    'shop-world.mjs',
    'restaurant.mjs',
    'seat-system.mjs',
    'finance.mjs',
    'hotel.mjs',
    'tower.mjs',
    'community.mjs',
    'life-system.mjs',
    'city-activity-system.mjs',
    'main-story.mjs',
    'life-ui.mjs',
    'cafe-system.mjs',
    'room-npcs.mjs',
    'npc-schedule.mjs',
    'npc-pathfinding.mjs',
    'npc-travel.mjs',
    'npc-dialogue.mjs',
    'npc-affinity.mjs',
    'device-monitor.mjs',
    'device-live.mjs',
    'server-signals.mjs',
    'device-panel.mjs',
    'device-panel.css',
    'door-system.mjs',
    'map-transition.mjs',
    'quest.mjs',

    // 업무 평가 시스템
    'review-engine.mjs',
    'review-context.mjs',
    'review-store.mjs',
    'review-session.mjs',
    'review-service.mjs',
    'review-ui.mjs',
    'reward-review.mjs',
    'review-report.mjs',
    'review-coaching.mjs',
    'review.css',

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

    console.log(
      `Copied dist/src/${file}`
    );
  }

  // 그래픽 및 사운드 리소스 지원
  if (existsSync(resolvePath('assets/'))) {
    cpSync(
            resolvePath('assets/'),
      resolvePath('dist/assets/'),
      {
        recursive:true,
        filter:createPublicResourceFilter(root)
      }
    );

    console.log(
      'Copied dist/assets/'
    );
  }

  console.log('');
  console.log('====================================');
  copyFileSync(
    resolvePath('manifest.webmanifest'),
    resolvePath('dist/manifest.webmanifest')
  );

  cpSync(
    resolvePath('icons/'),
    resolvePath('dist/icons/'),
    { recursive: true }
  );

  if (existsSync(resolvePath('maps/'))) {
    cpSync(
            resolvePath('maps/'),
      resolvePath('dist/maps/'),
      {
        recursive:true,
        filter:createPublicResourceFilter(root)
      }
    );

    console.log('Copied dist/maps/');
  }

  const offline = buildOfflineSupport(
    fileURLToPath(dist),
    read('tools/sw-template.js')
  );

  console.log(` Offline version: ${offline.version}`);
  console.log(` Offline assets: ${offline.files.length}`);

  console.log(' KANET Deployment Build');
  console.log('====================================');
  console.log(' Static output: dist/');
  console.log(' Server API: api/gemini.mjs');
  console.log(' Deployment build completed.');
  console.log('====================================');
}
