import { test, expect } from '@playwright/test';

import { createMapManager } from '../src/map-manager.mjs';
import { getDoors, findNearestDoor } from '../src/door-system.mjs';
import { checkHallwayCollision } from '../src/hallway.mjs';

import {
  CAFETERIA_SPAWN,
  checkCafeteriaCollision
} from '../src/cafeteria.mjs';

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

async function startAt(page, mapId, position, mobile = false) {
  await page.goto(mobile ? '/?mobilePreview=1' : '/');

  await page.locator('#new-game').click();
  await page.locator('#nickname').fill('CafeteriaTest');
  await page.locator('#create-profile').click();

  await expect(page.locator('#title-screen')).toBeHidden();

  const profile = await page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    PROFILE_KEY
  );

  await page.addInitScript(({ profile, save, profileKey, saveKey }) => {
    if (window.top !== window.self) return;

    const marker = 'kanet-cafeteria-fixture';

    if (sessionStorage.getItem(marker)) return;

    localStorage.setItem(profileKey, JSON.stringify(profile));
    localStorage.setItem(saveKey, JSON.stringify(save));

    sessionStorage.setItem(marker, '1');
  }, {
    profile,
    profileKey: PROFILE_KEY,
    saveKey: SAVE_KEY,
    save: {
      nickname: profile.nickname,
      map: {
        version: createMapManager().serialize().version,
        mapId,
        previousMapId: null
      },
      player: {
        ...position,
        direction: 'down'
      },
      money: profile.money ?? 0
    }
  });

  await page.reload();
  await page.locator('#continue-game').click();

  await expect(page.locator('#title-screen')).toBeHidden();
}

async function expectLocation(page, name) {
  await expect(
    page.locator('#compact-location')
  ).toHaveText(name);

  await expect(
    page.locator('#map-transition-overlay')
  ).toBeHidden();
}

function nearDoor(mapId, destination) {
  const door = getDoors(mapId).find(
    item => item.destination === destination
  );

  expect(door).toBeTruthy();

  const collision = mapId === 'hallway'
    ? checkHallwayCollision
    : checkCafeteriaCollision;

  let best = null;
  let distance = Infinity;

  for (let y = 44; y <= 292; y += 2) {
    for (let x = 32; x <= 576; x += 2) {
      if (collision(x, y)) continue;

      const player = { x, y, width: 32, height: 48 };

      if (findNearestDoor(player, mapId)?.id !== door.id) {
        continue;
      }

      const d = Math.hypot(
        x + 16 - door.interactionX,
        y + 44 - door.interactionY
      );

      if (d < distance) {
        best = { x, y };
        distance = d;
      }
    }
  }

  expect(best).not.toBeNull();

  return best;
}

async function enterCafeteria(page, mobile = false) {
  await startAt(
    page,
    'hallway',
    nearDoor('hallway', 'cafeteria'),
    mobile
  );

  await expectLocation(page, '중앙 복도');

  await expect(
    page.locator('#door-interaction')
  ).toBeVisible();

  await page.keyboard.press('e');

  await expectLocation(page, '구내식당');
}

async function readSave(page) {
  return page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    SAVE_KEY
  );
}

test('49 - Hallway to cafeteria', async ({ page }) => {
  await enterCafeteria(page);
});

test('50 - Cafeteria to hallway', async ({ page }) => {
  await startAt(
    page,
    'cafeteria',
    nearDoor('cafeteria', 'hallway')
  );

  await expectLocation(page, '구내식당');

  await expect(
    page.locator('#door-interaction')
  ).toBeVisible();

  await page.keyboard.press('e');

  await expectLocation(page, '중앙 복도');
});

test('51 - Cafeteria renders canvas', async ({ page }) => {
  await enterCafeteria(page);

  await expect(page.locator('#game')).toBeVisible();

  const rendered = await page.locator('#game').evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, 640, 360).data;
    const colors = new Set();

    for (let i = 0; i < pixels.length; i += 64) {
      colors.add(
        `${pixels[i]},${pixels[i+1]},${pixels[i+2]}`
      );
    }

    return colors.size > 10;
  });

  expect(rendered).toBe(true);
});

test('52 - Cafeteria saves and restores after reload', async ({ page }) => {
  await enterCafeteria(page);

  await expect.poll(async () =>
    (await readSave(page))?.map?.mapId,
    { timeout: 10000 }
  ).toBe('cafeteria');

  await page.reload();

  await page.locator('#continue-game').click();

  await expectLocation(page, '구내식당');
});

test('53 - Cafeteria restores valid spawn', async ({ page }) => {
  await startAt(
    page,
    'cafeteria',
    CAFETERIA_SPAWN
  );

  await expectLocation(page, '구내식당');

  await expect.poll(async () => {
    const saved = await readSave(page);

    return checkCafeteriaCollision(
      saved.player.x,
      saved.player.y
    );
  }).toBe(false);
});

test('54 - Invalid saved position is recovered', async ({ page }) => {
  await startAt(page, 'cafeteria', {
    x: -100,
    y: -100
  });

  await expectLocation(page, '구내식당');

  await expect.poll(async () => {
    const saved = await readSave(page);

    return checkCafeteriaCollision(
      saved.player.x,
      saved.player.y
    );
  }, { timeout: 10000 }).toBe(false);
});

test('55 - Cafeteria supports mobile layout', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844
  });

  await enterCafeteria(page, true);

  await expect(page.locator('html'))
    .toHaveClass(/kanet-mobile/);

  await expect(page.locator('#game')).toBeVisible();
});

test('56 - Server device panel stays closed in cafeteria', async ({ page }) => {
  await startAt(page, 'cafeteria', {
    x: 110,
    y: 200
  });

  await expectLocation(page, '구내식당');

  await page.keyboard.press('e');

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  await expect(
    page.locator('#computer-overlay')
  ).toBeHidden();
});