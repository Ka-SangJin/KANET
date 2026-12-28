import { checkHallwayCollision } from '../src/hallway.mjs';

import {
  findNearestDoor,
  getDoorDistance
} from '../src/door-system.mjs';
import { createMapManager } from '../src/map-manager.mjs';
import { test, expect } from '@playwright/test';

import { getDoors } from '../src/door-system.mjs';

import {
  SERVER_DEVICES,
  checkServerRoomCollision,
  findNearbyServerDevice
} from '../src/server-room.mjs';

const SAVE_KEY = 'router-academy-office-v1';
const PROFILE_KEY = 'router-academy-profile';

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

async function startAt(page, mapId, x, y) {
  await page.goto('/');

  await page.locator('#new-game').click();
  await page.locator('#nickname').fill('MapTest');
  await page.locator('#create-profile').click();

  await expect(
    page.locator('#title-screen')
  ).toBeHidden();

  const profile = await page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    PROFILE_KEY
  );

  await page.addInitScript(
    ({ saveKey, profileKey, profile, mapId, x, y, version }) => {
      localStorage.setItem(
        profileKey,
        JSON.stringify(profile)
      );

      localStorage.setItem(
        saveKey,
        JSON.stringify({
          nickname: profile.nickname,

          map: {
            version,
            mapId,
            previousMapId: null
          },

          player: {
            x,
            y,
            direction: 'down'
          },

          money: profile.money ?? 0
        })
      );
    },
    {
      saveKey: SAVE_KEY,
      profileKey: PROFILE_KEY,
      profile,
      mapId,
      x,
      y,
      version: createMapManager().serialize().version
    }
  );

  await page.reload();

  await page.locator('#continue-game').click();

  await expect(
    page.locator('#title-screen')
  ).toBeHidden();
}

async function expectLocation(page, name) {
  await expect(
    page.locator('#compact-location')
  ).toHaveText(name);

  await expect(
    page.locator('#map-transition-overlay')
  ).toBeHidden();
}

async function startNearDoor(page, from, destination) {
  const door = getDoors(from).find(
    item => item.destination === destination
  );

  expect(door).toBeTruthy();

  const collision =
    from === 'hallway'
      ? checkHallwayCollision
      : from === 'server-room'
        ? checkServerRoomCollision
        : () => false;

  let position = null;
  let bestDistance = Infinity;

  for (let y = 44; y <= 292; y += 2) {
    for (let x = 32; x <= 576; x += 2) {
      if (collision(x, y)) continue;

      const player = {
        x,
        y,
        width: 32,
        height: 48
      };

      const nearest = findNearestDoor(player, from);

      if (nearest?.id !== door.id) continue;

      const distance = getDoorDistance(player, door);

      if (
        distance <= door.range - 8 &&
        distance < bestDistance
      ) {
        bestDistance = distance;
        position = { x, y };
      }
    }
  }

  expect(position).not.toBeNull();

  await startAt(
    page,
    from,
    position.x,
    position.y
  );
}

async function useDoor(page) {
  await expect(
    page.locator('#door-interaction')
  ).toBeVisible();

  await page.keyboard.press('e');
}

async function startNearRack(page, id) {
  const rack = SERVER_DEVICES.find(
    item => item.id === id
  );

  expect(rack).toBeTruthy();

  let position = null;

  for (let offset = 8; offset <= 32; offset++) {
    const x = rack.x + rack.width / 2 - 16;
    const y = rack.bottom + offset - 44;

    if (
      !checkServerRoomCollision(x, y) &&
      findNearbyServerDevice({ x, y })?.id === id
    ) {
      position = { x, y };
      break;
    }
  }

  expect(position).not.toBeNull();

  await startAt(
    page,
    'server-room',
    position.x,
    position.y
  );

  await expectLocation(page, '서버실');
}

async function openRack(page, id) {
  await startNearRack(page, id);

  await page.keyboard.press('e');

  if (id === 'RACK-02') {
    await expect(
      page.locator('#minigame-panel')
    ).toBeVisible();

    const utility = page.locator('.minigame-utility-button');

    await expect(utility).toBeVisible();
    await utility.click();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();
  }

  await expect(
    page.locator('#device-panel')
  ).toBeVisible();
}

test('13 - Office to hallway', async ({ page }) => {
  await startNearDoor(
    page,
    'office',
    'hallway'
  );

  await expectLocation(page, '네트워크 사무실');

  await useDoor(page);

  await expectLocation(page, '중앙 복도');
});

test('14 - Hallway to server room', async ({ page }) => {
  await startNearDoor(
    page,
    'hallway',
    'server-room'
  );

  await expectLocation(page, '중앙 복도');

  await useDoor(page);

  await expectLocation(page, '서버실');
});

test('15 - Server room to hallway', async ({ page }) => {
  await startNearDoor(
    page,
    'server-room',
    'hallway'
  );

  await expectLocation(page, '서버실');

  await useDoor(page);

  await expectLocation(page, '중앙 복도');
});

test('16 - Hallway to office', async ({ page }) => {
  await startNearDoor(
    page,
    'hallway',
    'office'
  );

  await expectLocation(page, '중앙 복도');

  await useDoor(page);

  await expectLocation(page, '네트워크 사무실');
});

test('17 - RACK-01 device panel opens', async ({ page }) => {
  await openRack(page, 'RACK-01');

  await expect(
    page.locator('#device-panel')
  ).toContainText('코어 라우터');
});

test('18 - RACK-01 CLI requires active mission', async ({ page }) => {
  await openRack(page, 'RACK-01');

  const button = page.locator('#device-panel-cli');

  await expect(button).toBeVisible();
  await expect(button).toBeDisabled();
});

test('19 - RACK-02 has no CLI button', async ({ page }) => {
  await openRack(page, 'RACK-02');

  await expect(
    page.locator('#device-panel-cli')
  ).toBeHidden();
});

test('20 - Escape closes device panel', async ({ page }) => {
  await openRack(page, 'RACK-01');

  await page.keyboard.press('Escape');

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  await expectLocation(page, '서버실');
});

test('21 - Confirm closes device panel', async ({ page }) => {
  await openRack(page, 'RACK-01');

  await page.locator(
    '#device-panel-confirm'
  ).click();

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  await expectLocation(page, '서버실');
});

test('22 - Distant player cannot open rack', async ({ page }) => {
  let position = null;

  for (let y = 80; y <= 280 && !position; y += 4) {
    for (let x = 48; x <= 560; x += 4) {
      const player = {
        x,
        y,
        width: 32,
        height: 48
      };

      if (checkServerRoomCollision(x, y)) continue;
      if (findNearbyServerDevice(player)) continue;
      if (findNearestDoor(player, 'server-room')) continue;

      position = { x, y };
      break;
    }
  }

  expect(position).not.toBeNull();

  await startAt(
    page,
    'server-room',
    position.x,
    position.y
  );

  await expectLocation(page, '서버실');

  await expect(
    page.locator('#door-interaction')
  ).toBeHidden();

  await page.keyboard.press('e');

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  await expect(
    page.locator('#computer-overlay')
  ).toBeHidden();
});