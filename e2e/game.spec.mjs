import { test, expect } from '@playwright/test';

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
  expect(
    errors.get(page),
    'Unexpected JavaScript errors'
  ).toEqual([]);
});

async function startGame(page, name = 'KANETTest') {
  await page.goto('/');

  await page.locator('#new-game').click();

  await expect(
    page.locator('#profile-screen')
  ).toBeVisible();

  await page.locator('#nickname').fill(name);

  await page.locator('#create-profile').click();

  await expect(
    page.locator('#title-screen')
  ).toBeHidden();

  await expect(
    page.locator('#game')
  ).toBeVisible();
}

test('01 - Title screen loads', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.locator('#title-screen')
  ).toBeVisible();

  await expect(
    page.locator('#new-game')
  ).toBeEnabled();

  await expect(
    page.locator('#continue-game')
  ).toBeDisabled();
});

test('02 - Profile registration opens', async ({ page }) => {
  await page.goto('/');

  await page.locator('#new-game').click();

  await expect(
    page.locator('#profile-screen')
  ).toBeVisible();

  await expect(
    page.locator('#nickname')
  ).toBeVisible();
});

test('03 - Avatar selection works', async ({ page }) => {
  await page.goto('/');

  await page.locator('#new-game').click();

  const avatar = page.locator('#avatar-name');

  const before = await avatar.innerText();

  await page.locator('#next-avatar').click();

  await expect(avatar).not.toHaveText(before);

  await page.locator('#prev-avatar').click();

  await expect(avatar).toHaveText(before);
});

test('04 - New game starts', async ({ page }) => {
  await startGame(page);

  await expect(
    page.locator('#compact-name')
  ).toHaveText('KANETTest');

  await expect(
    page.locator('#kanet-topbar')
  ).toBeVisible();
});

test('05 - Profile survives reload', async ({ page }) => {
  await startGame(page, 'SaveTest');

  await page.reload();

  await expect(
    page.locator('#continue-game')
  ).toBeEnabled();

  await page.locator('#continue-game').click();

  await expect(
    page.locator('#compact-name')
  ).toHaveText('SaveTest');
});

test('06 - HUD can be hidden and restored', async ({ page }) => {
  await startGame(page);

  await page.locator('#compact-hud-hide').click();

  await expect(
    page.locator('#kanet-topbar')
  ).toBeHidden();

  await page.locator('#compact-hud-show').click();

  await expect(
    page.locator('#kanet-topbar')
  ).toBeVisible();
});

test('07 - CLI loads', async ({ page }) => {
  await page.goto('/lab.html');

  await expect(
    page.locator('#terminal')
  ).toBeVisible();

  await expect(
    page.locator('#command')
  ).toBeVisible();

  await expect(
    page.locator('#topology')
  ).toBeVisible();
});

test('08 - CLI accepts enable command', async ({ page }) => {
  await page.goto('/lab.html');

  const command = page.locator('#command');

  await expect(command).toBeVisible();

  await command.fill('enable');

  await command.press('Enter');

  await expect(command).toHaveValue('');

  await expect(
    page.locator('#prompt')
  ).toContainText('#');
});

test('09 - Mobile portrait starts', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844
  });

  await page.goto('/?mobilePreview=1');

  await expect(
    page.locator('html')
  ).toHaveClass(/kanet-mobile/);

  await page.locator('#new-game').click();

  await page.locator('#nickname').fill('MobileTest');

  await page.locator('#create-profile').click();

  await expect(
    page.locator('#game')
  ).toBeVisible();
});

test('10 - Mobile landscape starts', async ({ page }) => {
  await page.setViewportSize({
    width: 844,
    height: 390
  });

  await page.goto('/?mobilePreview=1');

  await expect(
    page.locator('html')
  ).toHaveClass(/kanet-mobile/);

  await page.locator('#new-game').click();

  await page.locator('#nickname').fill('Landscape');

  await page.locator('#create-profile').click();

  await expect(
    page.locator('#game')
  ).toBeVisible();
});

test('11 - Mobile CLI layout loads', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844
  });

  await page.goto('/lab.html?mobilePreview=1');

  await expect(
    page.locator('html')
  ).toHaveClass(/kanet-lab-mobile/);

  await expect(
    page.locator('#command')
  ).toBeVisible();
});

test('12 - Browser save data is isolated', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.locator('#continue-game')
  ).toBeDisabled();
});