import { test, expect } from '@playwright/test';

async function prepare(page) {
  await page.goto('/');

  await expect(
    page.locator(
      '#kanet-pwa-panel [data-ready="true"]'
    )
  ).toBeVisible({
    timeout: 30000
  });

  await page.waitForFunction(() =>
    Boolean(navigator.serviceWorker.controller)
  );
}

test('PWA 01 - all resources cached', async ({ page }) => {
  await prepare(page);

  const result = await page.evaluate(async () => {
    const manifest = await fetch(
      '/offline-assets.json'
    ).then(response => response.json());

    const cache = await caches.open(
      'kanet-offline-' + manifest.version
    );

    const missing = [];

    for (const file of manifest.files) {
      const url = new URL(
        file, location.origin + '/'
      ).href;

      if (!await cache.match(url)) {
        missing.push(file);
      }
    }

    return {
      total: manifest.files.length,
      missing
    };
  });

  expect(result.total).toBeGreaterThan(80);
  expect(result.missing).toEqual([]);
});

test('PWA 02 - title screen reloads offline',
  async ({ page, context }) => {
    await prepare(page);

    await context.setOffline(true);
    await page.reload();

    await expect(
      page.locator('#title-screen')
    ).toBeVisible();

    await expect(
      page.locator('#new-game')
    ).toBeVisible();

    await expect(
      page.locator(
        '#kanet-pwa-panel [data-online="false"]'
      )
    ).toBeVisible();
  }
);

test('PWA 03 - new game starts offline',
  async ({ page, context }) => {
    await prepare(page);

    const errors = [];

    page.on('pageerror', error =>
      errors.push(error.message)
    );

    await context.setOffline(true);
    await page.reload();

    await page.locator('#new-game').click();

    await expect(
      page.locator('#profile-screen')
    ).toBeVisible();

    await page.locator('#nickname').fill(
      'OfflineTester'
    );

    await page.locator('#create-profile').click();

    await expect(
      page.locator('#title-screen')
    ).toBeHidden();

    await expect(
      page.locator('#game')
    ).toBeVisible();

    expect(errors).toEqual([]);
  }
);

test('PWA 04 - offline save and continue',
  async ({ page, context }) => {
    await prepare(page);

    await context.setOffline(true);
    await page.reload();

    await page.locator('#new-game').click();

    await page.locator('#nickname').fill(
      'OfflineSave'
    );

    await page.locator('#create-profile').click();

    await expect(
      page.locator('#title-screen')
    ).toBeHidden();

    await page.evaluate(() => {
      window.dispatchEvent(
        new Event('pagehide')
      );
    });

    await expect.poll(async () =>
      page.evaluate(() =>
        Boolean(localStorage.getItem(
          'router-academy-office-v1'
        ))
      )
    ).toBe(true);

    await page.reload();

    await expect(
      page.locator('#continue-game')
    ).toBeVisible();

    await page.locator('#continue-game').click();

    await expect(
      page.locator('#title-screen')
    ).toBeHidden();

    await expect(
      page.locator('#game')
    ).toBeVisible();

    const profile = await page.evaluate(() =>
      JSON.parse(localStorage.getItem(
        'router-academy-profile'
      ))
    );

    expect(profile.nickname).toBe('OfflineSave');
  }
);

test('PWA 05 - CLI page loads offline',
  async ({ page, context }) => {
    await prepare(page);

    const errors = [];

    page.on('pageerror', error =>
      errors.push(error.message)
    );

    await context.setOffline(true);

    const response = await page.goto('/lab.html');

    expect(response.status()).toBe(200);
    expect(response.fromServiceWorker()).toBe(true);

    await page.waitForLoadState('load');

    expect(errors).toEqual([]);
  }
);

test('PWA 06 - mission query survives offline navigation',
  async ({ page, context }) => {
    await prepare(page);
    await context.setOffline(true);

    const response = await page.goto(
      '/lab.html?mission=sales_network&mobilePreview=1'
    );

    expect(response.status()).toBe(200);
    expect(response.fromServiceWorker()).toBe(true);

    expect(
      new URL(page.url()).searchParams.get('mission')
    ).toBe('sales_network');
  }
);

test('PWA 07 - offline mentor runs in browser',
  async ({ page, context }) => {
    await prepare(page);
    await context.setOffline(true);

    const result = await page.evaluate(async () => {
      const { generateHint } = await import(
        '/src/ai-client.mjs'
      );

      return generateHint({
        hintLevel: 3,
        network: {
          evaluation: {
            missionSolved: false
          }
        },
        findings: [{
          type: 'interface-disabled',
          routerId: 'R1',
          interface: 'G0/0'
        }]
      });
    });

    expect(result.success).toBe(true);
    expect(result.source).toBe('local');
    expect(result.text).toContain('no shutdown');
    expect(result.text).toContain('R1');
  }
);

test('PWA 08 - reconnect restores online indicator',
  async ({ page, context }) => {
    await prepare(page);

    await context.setOffline(true);

    await expect(
      page.locator(
        '#kanet-pwa-panel [data-online="false"]'
      )
    ).toBeVisible();

    await context.setOffline(false);

    await expect(
      page.locator(
        '#kanet-pwa-panel [data-online="true"]'
      )
    ).toBeVisible();

    await expect(
      page.locator(
        '#kanet-pwa-panel [data-ready="true"]'
      )
    ).toBeVisible();
  }
);

test('PWA 09 - mobile offline startup',
  async ({ page, context }) => {
    await page.setViewportSize({
      width: 390,
      height: 844
    });

    await prepare(page);
    await context.setOffline(true);
    await page.reload();

    await expect(
      page.locator('#new-game')
    ).toBeVisible();

    await expect(
      page.locator(
        '#kanet-pwa-panel [data-ready="true"]'
      )
    ).toBeVisible();
  }
);

test('PWA 10 - fresh tab opens without network',
  async ({ page, context }) => {
    await prepare(page);
    await context.setOffline(true);

    const second = await context.newPage();

    const response = await second.goto(
      'http://127.0.0.1:5175/'
    );

    expect(response.fromServiceWorker()).toBe(true);

    await expect(
      second.locator('#new-game')
    ).toBeVisible();

    await second.close();
  }
);