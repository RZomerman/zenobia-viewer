import { test, expect } from '@playwright/test';

test('upper cargo, mooring detail, loading ramps and accommodation remain inspectable', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/tank-top.html');
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.locator('#labels').uncheck();
  for (const [feature, image] of [['upper-deck', 'upper-cargo-deck'], ['upper-services', 'upper-service-spaces'],
    ['bow-mooring', 'bow-mooring-hatches'], ['bow-anchors', 'bow-anchors'],
    ['stern-mooring', 'stern-mooring'], ['stern-ramps', 'stern-ramps-folded']]) {
    await page.locator('#feature').selectOption(feature);
    await page.locator('#focus').click();
    await page.screenshot({ path: testInfo.outputPath(`${image}.png`) });
    if (feature === 'bow-mooring') {
      await page.getByRole('button', { name: 'Top', exact: true }).click();
      const canvas = await page.locator('#scene canvas').boundingBox();
      await page.mouse.move(canvas.x + canvas.width * 0.87, canvas.y + canvas.height / 2);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2, { steps: 12 });
      await page.mouse.up({ button: 'right' });
      await page.mouse.wheel(0, -3000);
      await page.evaluate(async () => {
        for (let i = 0; i < 24; i++) await new Promise(resolve => requestAnimationFrame(resolve));
      });
      await page.screenshot({ path: testInfo.outputPath('bow-wall-returns-and-machinery-top.png') });
    }
  }
  await page.locator('#stern-ramps').check();
  await page.getByRole('button', { name: 'Top', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('stern-ramps-deployed.png') });
  await page.locator('#stern-ramps').uncheck();
  for (const id of ['a', 'b', 'c', 'nav', 'd']) {
    await page.locator('#feature').selectOption(`accommodation-${id}`);
    await page.locator('#focus').click();
    await expect(page.locator('#deck-mode')).toHaveValue('accommodation');
    await expect(page.locator('#accommodation-level')).toHaveValue(id);
    await expect(page.locator('[data-feature="engine-room"]')).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath(`accommodation-${id}.png`) });
  }
  await page.locator('#accommodation-level').selectOption('a');
  await page.locator('#accommodation-room').selectOption({ label: 'Galley' });
  await expect(page.locator('#feature-title')).toHaveText('Galley');
  await expect(page.locator('#feature-description')).toContainText('doorway');
  await page.screenshot({ path: testInfo.outputPath('a-deck-galley.png') });
  await page.locator('#full-height').check();
  await page.locator('#full-height').uncheck();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise, chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);
  const asset = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString());
  expect(asset.nodes.some(node => node.extras?.levelId === 'a')).toBe(true);
  expect(asset.nodes.some(node => node.extras?.levelId === 'c')).toBe(false);
  expect(asset.nodes.some(node => node.name === 'Galley')).toBe(true);
  await page.locator('#deck-mode').selectOption('all');
  await expect(page.locator('#accommodation-level')).toHaveValue('all');
  await page.locator('#fit').click();
  await page.screenshot({ path: testInfo.outputPath('all-decks-assembled.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#accommodation-level').selectOption('nav');
  await expect(page.locator('#deck-mode')).toHaveValue('accommodation');
  await page.locator('#accommodation-room').selectOption({ label: 'Wheelhouse' });
  await expect(page.locator('#feature-title')).toHaveText('Wheelhouse');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
