import { test, expect } from '@playwright/test';

const tablets = [
  {
    name: 'iPad Safari',
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    viewport: { width: 820, height: 1180 },
    maxTouchPoints: 5
  },
  {
    name: 'iPadOS desktop site',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    viewport: { width: 1024, height: 1366 },
    maxTouchPoints: 5
  },
  {
    name: 'Android tablet',
    userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-X920) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    viewport: { width: 800, height: 1280 },
    maxTouchPoints: 10
  }
];

async function simulateTouchPoints(page, points) {
  await page.addInitScript(value => {
    Object.defineProperty(navigator, 'maxTouchPoints', {
      configurable: true, get: () => value
    });
  }, points);
}

async function enterGame(page) {
  await page.goto('/');
  await expect(page.locator('#title-screen')).toBeVisible();
  await page.locator('#new-game').click();
  await page.locator('#nickname').fill('TabletTest');
  await page.locator('#create-profile').click();
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#game')).toBeVisible();
}

async function expectTouchControls(page) {
  await expect(page.locator('html')).toHaveClass(/\bkanet-mobile\b/);
  for (const selector of ['#mobile-joystick', '#mobile-interact', '#mobile-escape']) {
    const control = page.locator(selector);
    await expect(control).toBeVisible();
    await expect(control).toBeInViewport();
  }
}

for (const device of tablets) {
  test.describe(device.name, () => {
    test.use({
      viewport: device.viewport,
      userAgent: device.userAgent,
      isMobile: true,
      hasTouch: true
    });
    test.beforeEach(async ({ page }) => {
      await simulateTouchPoints(page, device.maxTouchPoints);
    });

    test('automatic joystick and actions in both orientations', async ({ page, context }) => {
      await enterGame(page);
      expect(new URL(page.url()).searchParams.has('mobilePreview')).toBe(false);
      await expectTouchControls(page);
      await page.setViewportSize({
        width: device.viewport.height,
        height: device.viewport.width
      });
      await expectTouchControls(page);

      // Use a genuine browser touch sequence to exercise pointer capture.
      const joystick = page.locator('#mobile-joystick');
      const rect = await joystick.boundingBox();
      expect(rect).not.toBeNull();
      const session = await context.newCDPSession(page);
      try {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{
            x: rect.x + rect.width * 0.7,
            y: rect.y + rect.height * 0.5
          }]
        });
        await expect(joystick).toHaveClass(/\bactive\b/);
      } finally {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchEnd', touchPoints: []
        });
        await session.detach();
      }
      await expect(joystick).not.toHaveClass(/\bactive\b/);
    });

    if (device.name === 'iPadOS desktop site') {
      test('tablet CLI enabled without preview', async ({ page }) => {
        await page.goto('/lab.html');
        await expect(page.locator('html')).toHaveClass(/\bkanet-lab-mobile\b/);
        await expect(page.locator('#command')).toBeVisible();
      });
    }
  });
}

test.describe('Windows touch laptop', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
    isMobile: false,
    hasTouch: true
  });
  test('desktop controls stay unchanged', async ({ page }) => {
    await simulateTouchPoints(page, 10);
    await enterGame(page);
    await expect(page.locator('html')).not.toHaveClass(/\bkanet-mobile\b/);
    await expect(page.locator('#mobile-joystick')).toHaveCount(0);
  });
});
