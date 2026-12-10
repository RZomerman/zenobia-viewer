import { test, expect } from '@playwright/test';

test('superstructure side profile, stepped plan and original photographic reference', async ({ page }, testInfo) => {
  test.setTimeout(240000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/tank-top.html');
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.locator('#labels').uncheck();
  await page.locator('#frames').uncheck();
  await page.locator('#feature').selectOption('superstructure-side');
  await page.locator('#focus').click();
  await expect(page.locator('#accommodation-level')).toHaveValue('all');
  await expect(page.locator('#full-height')).toBeChecked();
  await expect(page.locator('#feature-description')).toContainText('narrow crew body begins around frame 155');
  await expect(page.locator('#feature-description')).toContainText('entire green-marked accommodation wall');
  const settle = () => page.evaluate(async () => {
    for (let i = 0; i < 20; i++) await new Promise(resolve => requestAnimationFrame(resolve));
  });
  await settle();
  await page.screenshot({ path: testInfo.outputPath('superstructure-aft-starboard.png') });
  const canvas = await page.locator('#scene canvas').boundingBox();
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width / 2 - canvas.height / 2, canvas.y + canvas.height / 2, { steps: 24 });
  await page.mouse.up();
  await settle();
  await page.screenshot({ path: testInfo.outputPath('superstructure-port.png') });
  for (const view of ['Side', 'Top']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await settle();
    await page.screenshot({ path: testInfo.outputPath(`superstructure-${view.toLowerCase()}.png`) });
  }
  await page.locator('#feature').selectOption('side-access');
  await page.locator('#focus').click();
  await expect(page.locator('#feature-description')).toContainText('inner-side access');
  await settle();
  await page.screenshot({ path: testInfo.outputPath('inner-stairs-starboard.png') });
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width / 2 - canvas.height * 125 / 360, canvas.y + canvas.height / 2, { steps: 24 });
  await page.mouse.up();
  await settle();
  await page.screenshot({ path: testInfo.outputPath('inner-stairs-port.png') });
  for (const view of ['Side', 'Top']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await settle();
    await page.screenshot({ path: testInfo.outputPath(`inner-stairs-${view.toLowerCase()}.png`) });
  }
  await page.locator('#sources').click();
  await page.locator('#drawing-select').selectOption('zenobia-superstructure-side');
  await page.locator('#drawing-image').evaluate(img => img.decode());
  expect(await page.locator('#drawing-image').evaluate(img => img.naturalWidth)).toBeGreaterThan(1500);
  await expect(page.locator('#drawing-caption')).toContainText('diagonal inner-side stair flights');
  for (const source of ['zenobia-side-stairs-markup', 'zenobia-side-hull-correction',
    'zenobia-continuous-sidewall', 'zenobia-sidewall-indent-correction']) {
    await page.locator('#drawing-select').selectOption(source);
    await page.locator('#drawing-image').evaluate(img => img.decode());
    expect(await page.locator('#drawing-image').evaluate(img => img.naturalWidth)).toBeGreaterThan(600);
  }
  expect(errors).toEqual([]);
});
