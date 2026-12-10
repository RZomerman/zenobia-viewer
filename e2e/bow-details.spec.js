import { test, expect } from '@playwright/test';

test('forward facade, chain interpretation, hatches and wing detail remain inspectable', async ({ page }, testInfo) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/tank-top.html');
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.locator('#labels').uncheck();
  await page.locator('#skin-opacity').fill('0');
  for (const [feature, mode] of [['bow-ventilation', 'upper'], ['bow-access-hatches', 'upper'],
    ['bow-mooring', 'upper'], ['bow-chain-trunks', 'main'], ['bow-store', 'main'], ['bow-searchlight', 'main'],
    ['wing-service-spaces', 'main'], ['spare-blade-room', 'main']]) {
    await page.locator('#feature').selectOption(feature);
    await page.locator('#focus').click();
    await expect(page.locator('#deck-mode')).toHaveValue(mode);
    await page.screenshot({ path: testInfo.outputPath(`${feature}.png`) });
  }
  await expect(page.locator('#feature-description')).toContainText('enter toward the bow');
  await page.locator('#wing-services').uncheck();
  await page.locator('#full-height').check();
  await expect(page.locator('#wing-services')).not.toBeChecked();
  await page.locator('#full-height').uncheck();
  await page.locator('#feature').selectOption('wing-service-spaces');
  await expect(page.locator('#wing-services')).toBeChecked();
  await page.locator('#feature').selectOption('bow-access-hatches');
  await page.locator('#focus').click();
  await page.locator('#bow-hatches').check();
  await page.screenshot({ path: testInfo.outputPath('upper-bow-hatches-inspection.png') });
  await page.locator('#feature').selectOption('bow-store');
  await page.locator('#focus').click();
  await page.screenshot({ path: testInfo.outputPath('store-bow-hatch-inspection.png') });
  await page.locator('#deck-mode').selectOption('all');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise, chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);
  const asset = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString());
  expect(asset.nodes.filter(node => node.extras?.ventilationPanel)).toHaveLength(7);
  expect(asset.nodes.filter(node => node.extras?.chainBinInterpreted)).toHaveLength(2);
  expect(asset.nodes.filter(node => node.extras?.wingLadder)).toHaveLength(2);
  expect(asset.nodes.filter(node => node.extras?.sourceCallout === 'GATE IN BULWARK')).toHaveLength(1);
  expect(asset.nodes.filter(node => node.extras?.inspectionLidRemoved)).toHaveLength(3);
  for (const hatch of asset.nodes.filter(node => node.extras?.inspectionLidRemoved)) {
    expect((hatch.children ?? []).some(index => /hatch lid/i.test(asset.nodes[index].name))).toBe(false);
  }
  await page.locator('#bow-hatches').uncheck();
  await page.locator('#sources').click();
  await page.locator('#drawing-select').selectOption('wing-casings-user-plan');
  await expect.poll(() => page.locator('#drawing-image').evaluate(img => img.complete && img.naturalWidth > 1000)).toBe(true);
  await page.locator('#close-drawings').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#feature').selectOption('bow-ventilation');
  await page.locator('#focus').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
