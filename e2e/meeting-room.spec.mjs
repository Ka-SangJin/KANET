import { test, expect } from '@playwright/test';

import { createMapManager } from '../src/map-manager.mjs';
import { getDoors, findNearestDoor } from '../src/door-system.mjs';
import { checkHallwayCollision } from '../src/hallway.mjs';

import {
  MEETING_ROOM_SPAWN,
  checkMeetingRoomCollision
} from '../src/meeting-room.mjs';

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
  await page.locator('#nickname').fill('MeetingTest');
  await page.locator('#create-profile').click();

  await expect(page.locator('#title-screen')).toBeHidden();

  const profile = await page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    PROFILE_KEY
  );

  await page.addInitScript(({ profile, save, profileKey, saveKey }) => {
    if (window.top !== window.self) return;

    const marker = 'kanet-meeting-fixture';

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
    : checkMeetingRoomCollision;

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

async function enterMeeting(page, mobile = false) {
  await startAt(
    page,
    'hallway',
    nearDoor('hallway', 'meeting-room'),
    mobile
  );

  await expectLocation(page, '중앙 복도');

  await expect(
    page.locator('#door-interaction')
  ).toBeVisible();

  await page.keyboard.press('e');

  await expectLocation(page, '회의실');
}

async function readSave(page) {
  return page.evaluate(key =>
    JSON.parse(localStorage.getItem(key)),
    SAVE_KEY
  );
}

test('33 - Hallway to meeting room', async ({ page }) => {
  await enterMeeting(page);
});

test('34 - Meeting room to hallway', async ({ page }) => {
  await startAt(
    page,
    'meeting-room',
    nearDoor('meeting-room', 'hallway')
  );

  await expectLocation(page, '회의실');

  await expect(
    page.locator('#door-interaction')
  ).toBeVisible();

  await page.keyboard.press('e');

  await expectLocation(page, '중앙 복도');
});

test('35 - Meeting room renders canvas', async ({ page }) => {
  await enterMeeting(page);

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

test('36 - Meeting room saves and restores after reload', async ({ page }) => {
  await enterMeeting(page);

  await expect.poll(async () =>
    (await readSave(page))?.map?.mapId,
    { timeout: 10000 }
  ).toBe('meeting-room');

  await page.reload();

  await page.locator('#continue-game').click();

  await expectLocation(page, '회의실');
});

test('37 - Meeting room restores valid spawn', async ({ page }) => {
  await startAt(
    page,
    'meeting-room',
    MEETING_ROOM_SPAWN
  );

  await expectLocation(page, '회의실');

  await expect.poll(async () => {
    const saved = await readSave(page);

    return checkMeetingRoomCollision(
      saved.player.x,
      saved.player.y
    );
  }).toBe(false);
});

test('38 - Invalid saved position is recovered', async ({ page }) => {
  await startAt(page, 'meeting-room', {
    x: -100,
    y: -100
  });

  await expectLocation(page, '회의실');

  await expect.poll(async () => {
    const saved = await readSave(page);

    return checkMeetingRoomCollision(
      saved.player.x,
      saved.player.y
    );
  }, { timeout: 10000 }).toBe(false);
});

test('39 - Meeting room supports mobile layout', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844
  });

  await enterMeeting(page, true);

  await expect(page.locator('html'))
    .toHaveClass(/kanet-mobile/);

  await expect(page.locator('#game')).toBeVisible();
});

test('40 - Server device panel stays closed in meeting room', async ({ page }) => {
  await startAt(page, 'meeting-room', {
    x: 110,
    y: 200
  });

  await expectLocation(page, '회의실');

  await page.keyboard.press('e');

  await expect(
    page.locator('#device-panel')
  ).toBeHidden();

  await expect(
    page.locator('#computer-overlay')
  ).toBeHidden();
});