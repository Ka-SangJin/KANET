import { test, expect } from '@playwright/test';
import { createMapManager } from '../src/map-manager.mjs';
import {
  ACTIVITY_STATIONS
} from '../src/activity-stations.mjs';

const SAVE_KEY = 'router-academy-office-v1';
const PROFILE_KEY = 'router-academy-profile';

const errors = new WeakMap();

test.beforeEach(async ({page, context}) => {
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
        error: 'AI disabled during tests'
      })
    })
  );
});

test.afterEach(async ({page}) => {
  expect(errors.get(page)).toEqual([]);
});

async function startAt(page, mapId, x, y, url = '/', hour = 9) {
  await page.goto(url);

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
    ({ saveKey, profileKey, profile, mapId, x, y, version, hour }) => {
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

          gameTime: {day:1,hour,minute:0,elapsed:0},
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
      hour,
      version: createMapManager().serialize().version
    }
  );

  await page.reload();

  await page.locator('#continue-game').click();

  await expect(
    page.locator('#title-screen')
  ).toBeHidden();
}

function position(station) {
  return {
    x: station.x + station.width / 2 - 16,
    y: station.bottom - 36
  };
}

const uniqueStations = [
  ...new Map(
    ACTIVITY_STATIONS.map(s => [s.gameId, s])
  ).values()
];

for (const station of uniqueStations) {
  test(`${station.gameId}: physical interaction`, async ({page}) => {
    const {x,y} = position(station);

    await startAt(page, station.mapId, x, y);

    await expect(
      page.locator('#minigame-open')
    ).toBeHidden();

    await expect(
      page.locator('#door-interaction')
    ).toBeVisible();

    await expect(
      page.locator('#door-destination')
    ).toHaveText(station.label);

    await page.keyboard.press('e');

    await expect(
      page.locator('#minigame-panel')
    ).toBeVisible();

    await expect(
      page.locator('#minigame-menu .minigame-card')
    ).toHaveCount(1);

    await page.locator('.minigame-start-button').click();

    await expect(
      page.locator('#minigame-play-area')
    ).toBeVisible();

    await page.locator('#minigame-close').click();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();

    await expect(
      page.locator('#minigame-open')
    ).toBeHidden();
  });
}

for (const gameId of [
  'restroom-hygiene',
  'lounge-coffee',
  'cafeteria-order'
]) {
  test(`${gameId}: existing facility preserved`, async ({page}) => {
    const station = uniqueStations.find(
      s => s.gameId === gameId
    );

    const {x,y} = position(station);

    await startAt(page, station.mapId, x, y);

    await page.keyboard.press('e');

    await expect(
      page.locator('.minigame-utility-button')
    ).toBeVisible();

    await page.locator('.minigame-utility-button').click();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();

    await expect(
      page.locator(`#${station.mapId}-panel`)
    ).toBeVisible();
  });
}

test('Distant player cannot start activity', async ({page}) => {
  await startAt(page, 'restroom', 304, 220);

  await page.keyboard.press('e');

  await expect(
    page.locator('#minigame-panel')
  ).toBeHidden();

  await expect(
    page.locator('#minigame-open')
  ).toBeHidden();
});

for (const viewport of [
  {width:390,height:844},
  {width:844,height:390}
]) {
  test(`Mobile ${viewport.width}x${viewport.height}: activity panel`, async ({page}) => {
    await page.setViewportSize(viewport);

    const station = uniqueStations.find(
      s => s.gameId === 'restroom-hygiene'
    );

    const {x,y} = position(station);

    await startAt(
      page,
      station.mapId,
      x,
      y,
      '/?mobilePreview=1'
    );

    await expect(
      page.locator('html')
    ).toHaveClass(/kanet-mobile/);

    await page.keyboard.press('e');

    await expect(
      page.locator('#minigame-panel')
    ).toBeVisible();

    await page.locator('.minigame-start-button').click();

    await expect(
      page.locator('#minigame-play-area')
    ).toBeVisible();

    await page.locator('#minigame-close').click();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();
  });
}

test.describe('Real mobile interaction', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: {width:390,height:844}
  });

  test('Touch E opens sink activity', async ({page}) => {
    const station = uniqueStations.find(
      s => s.gameId === 'restroom-hygiene'
    );

    const {x,y} = position(station);

    await startAt(
      page,
      station.mapId,
      x,
      y,
      '/?mobilePreview=1'
    );

    await expect(
      page.locator('#mobile-interact')
    ).toBeVisible();

    await page.locator('#mobile-interact').tap();

    await expect(
      page.locator('#minigame-panel')
    ).toBeVisible();

    await expect(
      page.locator('.minigame-card')
    ).toHaveCount(1);

    await page.locator('.minigame-start-button').tap();

    await expect(
      page.locator('#minigame-play-area')
    ).toBeVisible();

    await page.locator('#minigame-close').tap();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();

    await expect(
      page.locator('#mobile-interact')
    ).toBeVisible();
  });
});

for (const gameId of [
  'server-cabling',
  'server-diagnosis'
]) {
  test(`${gameId}: device inspection remains accessible`, async ({page}) => {
    const station = uniqueStations.find(
      s => s.gameId === gameId
    );

    const {x,y} = position(station);

    await startAt(page, station.mapId, x, y);

    await page.keyboard.press('e');

    await expect(
      page.locator('.minigame-utility-button')
    ).toBeVisible();

    await page.locator('.minigame-utility-button').click();

    await expect(
      page.locator('#minigame-panel')
    ).toBeHidden();

    await expect(
      page.locator('#door-interaction')
    ).toBeHidden();

    await expect.poll(async () => {
      return page.evaluate(() => {
        const buttons = [...document.querySelectorAll('button')];

        return buttons.some(button =>
          button.getBoundingClientRect().width > 0 &&
          button.getBoundingClientRect().height > 0 &&
          button.closest('[class*="device"]') &&
          !button.closest('[hidden]')
        );
      });
    }).toBe(true);
  });
}

async function advanceToActivity(page, gameId) {
  const choice = page.locator(
    `[data-choice="activity:${gameId}"]`
  );

  await expect(
    page.locator('#dialogue-box')
  ).toBeVisible();

  for (let i = 0; i < 30; i++) {
    if (await choice.isVisible()) break;

    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
  }

  await expect(choice).toBeVisible();

  await choice.click();

  await expect(
    page.locator('#dialogue-box')
  ).toBeHidden();

  await expect(
    page.locator('#minigame-panel')
  ).toBeVisible();

  await expect(
    page.locator('.minigame-card')
  ).toHaveCount(1);

  await page.locator('.minigame-start-button').click();

  await expect(
    page.locator('#minigame-play-area')
  ).toBeVisible();

  await page.locator('#minigame-close').click();

  await expect(
    page.locator('#minigame-panel')
  ).toBeHidden();
}

test('Security NPC opens security activity', async ({page}) => {
  await startAt(page, 'lobby', 262, 260);

  await page.keyboard.down('ArrowLeft');

  try {
    await expect(
      page.locator('#npc-interaction')
    ).toBeVisible({timeout:1500});
  } finally {
    await page.keyboard.up('ArrowLeft');
  }

  await expect(
    page.locator('#npc-interaction')
  ).toBeVisible();

  await expect(
    page.locator('#npc-name')
  ).toContainText('강태훈');

  await page.keyboard.press('e');

  await advanceToActivity(page, 'lobby-security');
});

test('Hallway NPC opens event activity', async ({page}) => {
  await startAt(page, 'hallway', 356, 160, '/', 10);

  await page.keyboard.down('ArrowLeft');

  try {
    await expect(
      page.locator('#npc-interaction')
    ).toBeVisible({timeout:1500});
  } finally {
    await page.keyboard.up('ArrowLeft');
  }

  await expect(
    page.locator('#npc-name')
  ).toContainText('강태훈');

  await page.keyboard.press('e');

  await advanceToActivity(page, 'hallway-event');
});