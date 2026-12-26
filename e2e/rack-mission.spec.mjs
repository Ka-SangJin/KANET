import { test, expect } from '@playwright/test';

import {
  createMissionStore,
  MISSION_STORE_KEY
} from '../src/mission-store.mjs';

import {
  createMissionDispatcher
} from '../src/mission-dispatcher.mjs';

import { createMapManager } from '../src/map-manager.mjs';
import { execute, evaluate } from '../src/engine.mjs';
import { getRoomReport } from '../src/device-live.mjs';
import { analyzeServerSignal } from '../src/server-signals.mjs';

import {
  SERVER_DEVICES,
  checkServerRoomCollision,
  findNearbyServerDevice
} from '../src/server-room.mjs';

const QUEST_KEY = 'router-academy-quests-v1';
const PROFILE_KEY = 'router-academy-profile';
const SAVE_KEY = 'router-academy-office-v1';

const trainingIds = [
  'sales_network',
  'server_network',
  'branch_network',
  'internet_network',
  'routing_error',
  'device_inventory'
];

const errors = new WeakMap();

test.beforeEach(async ({ page, context }) => {
  errors.set(page, []);

  page.on('pageerror', error => {
    errors.get(page).push(error.message);
  });

  await context.route('**/api/**', route =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        error: 'AI disabled during automated tests'
      })
    })
  );
});

test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

function commandsFor(lab, router) {
  const commands = [
    'enable',
    'configure terminal'
  ];

  for (const req of lab.requirements.interfaces ?? []) {
    if (req.routerId !== router.id) continue;

    commands.push(`interface ${req.port}`);

    if (req.ip && req.mask) {
      commands.push(`ip address ${req.ip} ${req.mask}`);
    }

    if (req.up === true) {
      commands.push('no shutdown');
    }

    commands.push('exit');
  }

  for (const req of lab.requirements.routes ?? []) {
    if (req.routerId !== router.id) continue;

    commands.push(
      `ip route ${req.network} ${req.mask} ${req.via}`
    );
  }

  commands.push('end');

  return commands;
}

function createFixture(completed = false) {
  const memory = new Map();

  const storage = {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: key => memory.delete(key)
  };

  const store = createMissionStore(storage);
  const dispatcher = createMissionDispatcher(storage);

  const quest = dispatcher.dispatch(0);

  expect(dispatcher.acceptQuest(quest.id)).toBe(true);

  const lab = store.getLab(quest.id);

  expect(evaluate(lab).success).toBe(false);

  if (completed) {
    for (const router of lab.routers) {
      for (const command of commandsFor(lab, router)) {
        execute(lab, router.id, command);
      }
    }

    for (const id of lab.required) {
      execute(
        lab,
        id,
        'copy running-config startup-config'
      );
    }

    expect(store.saveLab(quest.id, lab)).toBe(true);
    expect(store.complete(quest.id)).toBe(true);
  }

  return {
    quest,
    lab,
    missionData: memory.get(MISSION_STORE_KEY),
    questData: JSON.stringify({
      activeQuestId: completed ? null : quest.id,
      quests: trainingIds.map(id => ({
        id,
        status: 'completed',
        stage: 2
      }))
    })
  };
}

function rackPosition() {
  const rack = SERVER_DEVICES.find(
    item => item.id === 'RACK-01'
  );

  for (let offset = 8; offset <= 32; offset++) {
    const x = rack.x + rack.width / 2 - 16;
    const y = rack.bottom + offset - 44;

    if (
      !checkServerRoomCollision(x, y) &&
      findNearbyServerDevice({ x, y })?.id === rack.id
    ) {
      return { x, y };
    }
  }

  throw new Error('No valid rack position');
}

async function startMission(
  page,
  { completed = false, mobile = false } = {}
) {
  const fixture = createFixture(completed);
  const url = mobile ? '/?mobilePreview=1' : '/';

  await page.goto(url);

  await page.locator('#new-game').click();
  await page.locator('#nickname').fill('RackTest');
  await page.locator('#create-profile').click();

  await expect(
    page.locator('#title-screen')
  ).toBeHidden();

  const profile = await page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    PROFILE_KEY
  );

  const entries = {
    [PROFILE_KEY]: JSON.stringify(profile),
    [QUEST_KEY]: fixture.questData,
    [MISSION_STORE_KEY]: fixture.missionData,
    [SAVE_KEY]: JSON.stringify({
      nickname: profile.nickname,
      map: {
        version: createMapManager().serialize().version,
        mapId: 'server-room',
        previousMapId: null
      },
      player: {
        ...rackPosition(),
        direction: 'up'
      },
      money: profile.money ?? 0
    })
  };

  await page.addInitScript(entries => {
    if (window.top !== window.self) return;

    const marker = 'kanet-e2e-fixture-loaded';

    if (sessionStorage.getItem(marker)) return;

    for (const [key, value] of Object.entries(entries)) {
      localStorage.setItem(key, value);
    }

    sessionStorage.setItem(marker, '1');
  }, entries);

  await page.reload();

  await page.locator('#continue-game').click();

  await expect(
    page.locator('#compact-location')
  ).toHaveText('서버실');

  await expect(
    page.locator('#map-transition-overlay')
  ).toBeHidden();

  return fixture;
}

async function openRack(page) {
  await page.keyboard.press('e');

  await expect(
    page.locator('#device-panel')
  ).toBeVisible();
}

async function openCLI(page, fixture) {
  await openRack(page);

  const button = page.locator('#device-panel-cli');

  await expect(button).toBeEnabled();
  await button.click();

  await expect(
    page.locator('#computer-overlay')
  ).toBeVisible();

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  const frame = page.frameLocator('#computer-frame');

  await expect(
    frame.locator('#mission-title')
  ).toHaveText(fixture.lab.title);

  return frame;
}

async function readRecord(page, id) {
  return page.evaluate(
    ({ key, id }) =>
      JSON.parse(localStorage.getItem(key)).missions[id],
    { key: MISSION_STORE_KEY, id }
  );
}

async function command(frame, text) {
  const input = frame.locator('#command');

  await input.fill(text);
  await input.press('Enter');

  await expect(input).toHaveValue('');
}

async function solveCLI(frame, lab) {
  for (const router of lab.routers) {
    await frame.locator('#router-tabs button')
      .filter({
        hasText: router.hostname || router.id
      })
      .click();

    for (const text of commandsFor(lab, router)) {
      await command(frame, text);
    }

    if (lab.required.includes(router.id)) {
      await command(
        frame,
        'copy running-config startup-config'
      );
    }
  }
}

test('23 - Active dynamic mission restored', async ({ page }) => {
  const fixture = await startMission(page);

  await expect(
    page.locator('#quest-hud-title')
  ).toHaveText(fixture.quest.title);

  const record = await readRecord(page, fixture.quest.id);

  expect(record.status).toBe('active');
});

test('24 - Rack CLI enabled for active mission', async ({ page }) => {
  await startMission(page);
  await openRack(page);

  await expect(
    page.locator('#device-panel-cli')
  ).toBeEnabled();
});

test('25 - Rack displays live mission data', async ({ page }) => {
  const fixture = await startMission(page);
  await openRack(page);

  await expect(
    page.locator('#device-data-source')
  ).toHaveAttribute('data-source', 'mission');

  await expect(
    page.locator('#device-panel-content')
  ).toContainText(fixture.quest.title);
});

test('26 - Rack opens correct mission CLI', async ({ page }) => {
  const fixture = await startMission(page);
  await openCLI(page, fixture);

  const src = await page.locator('#computer-frame')
    .getAttribute('src');

  expect(src).toContain(
    `mission=${encodeURIComponent(fixture.quest.id)}`
  );
});

test('27 - CLI commands persist in shared mission store', async ({ page }) => {
  const fixture = await startMission(page);
  const frame = await openCLI(page, fixture);

  await command(frame, 'enable');

  const record = await readRecord(page, fixture.quest.id);
  const router = fixture.lab.routers[0];

  expect(
    record.working.sessions[router.id].mode
  ).not.toBe(
    fixture.lab.sessions[router.id].mode
  );

  expect(record.status).toBe('active');
});

test('28 - Actual CLI repairs and saves network', async ({ page }) => {
  test.setTimeout(90000);

  const fixture = await startMission(page);
  const frame = await openCLI(page, fixture);

  await solveCLI(frame, fixture.lab);

  const record = await readRecord(page, fixture.quest.id);

  expect(evaluate(record.working).success).toBe(true);
  expect(record.status).toBe('active');
});

test('29 - CLI closes and returns to server room', async ({ page }) => {
  const fixture = await startMission(page);
  await openCLI(page, fixture);

  await page.locator('#computer-close').click();

  await expect(
    page.locator('#computer-overlay')
  ).toBeHidden();

  await expect(
    page.locator('#compact-location')
  ).toHaveText('서버실');

  await expect(
    page.locator('#computer-frame')
  ).toHaveAttribute('src', 'about:blank');
});

test('30 - Repair updates quest and live device metrics', async ({ page }) => {
  test.setTimeout(90000);

  const fixture = await startMission(page);
  const frame = await openCLI(page, fixture);

  await solveCLI(frame, fixture.lab);

  await page.locator('#computer-close').click();

  await expect(
    page.locator('#quest-objective-1')
  ).toContainText('네트워크 장애 해결 완료');

  const record = await readRecord(page, fixture.quest.id);

  expect(
    analyzeServerSignal(record.working).state
  ).toBe('normal');

  await openRack(page);

  const report = getRoomReport(
    'RACK-01',
    fixture.quest,
    { get: () => record }
  );

  expect(report.liveAvailable).toBe(true);

  const metrics = page.locator('.device-metric');

  await expect(metrics).toHaveCount(report.metrics.length);

  for (let i = 0; i < report.metrics.length; i++) {
    await expect(metrics.nth(i)).toContainText(
      report.metrics[i][1] + '%'
    );
  }
});

test('31 - Completed mission cannot reopen rack CLI', async ({ page }) => {
  await startMission(page, { completed: true });
  await openRack(page);

  await expect(
    page.locator('#device-panel-cli')
  ).toBeDisabled();
});

test('32 - Mobile rack CLI opens mobile lab', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844
  });

  const fixture = await startMission(page, {
    mobile: true
  });

  const frame = await openCLI(page, fixture);

  await expect(
    frame.locator('html')
  ).toHaveClass(/kanet-lab-mobile/);
});