import { test, expect } from '@playwright/test';

test('deck controls, orientations, documentation and model export work', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
  await expect(page.locator('canvas')).toBeVisible();
  await page.locator('[data-select="middle"]').click();
  await expect(page.locator('#selection-title')).toHaveText('Main cargo deck');
  await page.locator('#isolate').click();
  await expect(page.locator('.deck-card.hidden')).toHaveCount(2);
  await page.locator('#explode').fill('12');
  await expect(page.locator('#explode-value')).toHaveText('12 m');
  await page.locator('#wreck').click();
  await expect(page.locator('#wreck')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-view="top"]').click();
  await expect(page.locator('[data-view="top"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#dimensions').click();
  await expect(page.locator('.dimension-label').first()).toBeVisible();
  await page.locator('#labels').uncheck();
  await expect(page.locator('.deck-label:visible')).toHaveCount(0);
  await page.locator('#frames').uncheck();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('zenobia-approximate-cargo-decks.glb');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const glb = Buffer.concat(chunks);
  expect(glb.subarray(0, 4).toString()).toBe('glTF');
  const jsonLength = glb.readUInt32LE(12);
  const asset = JSON.parse(glb.subarray(20, 20 + jsonLength).toString());
  expect(asset.nodes.some(node => node.name?.startsWith('Main cargo deck'))).toBe(true);
  expect(asset.nodes.some(node => node.name?.startsWith('Upper cargo deck'))).toBe(false);
  expect(asset.nodes.some(node => node.name?.includes('Illustrative cargo'))).toBe(false);
  const vesselNode = asset.nodes.find(node => node.name?.startsWith('MS Zenobia'));
  expect(vesselNode.extras.sources).toContain('https://www.proscubadiver.net/dive-sites-cyprus/zenobia-wreck-cyprus/');
  expect(vesselNode.extras.sources).toContain('https://www.grijalvo.com/Jar/Zenobia.htm');
  await page.locator('#reset').click();
  await expect(page.locator('.deck-card.hidden')).toHaveCount(0);
  await expect(page.locator('#explode-value')).toHaveText('0 m');
  await expect(page.locator('#hull-value')).toHaveText('100%');
  await page.locator('#references').click();
  await expect(page.locator('#source-dialog')).toBeVisible();
  await expect(page.locator('#evidence-ledger')).toContainText('6.40 m nominal spacing');
  await expect(page.locator('#source-dialog')).not.toContainText('No construction drawings were supplied');
  await page.locator('#drawing-image').scrollIntoViewIfNeeded();
  await expect(page.locator('#drawing-image')).toHaveJSProperty('naturalWidth', 1600);
  await page.locator('#drawing-select').selectOption('5');
  await expect(page.locator('#drawing-caption')).toContainText('Coloured hand-drawn markings are not modelled as routes');
  await page.keyboard.press('Escape');
  await expect(page.locator('#source-dialog')).not.toBeVisible();
  await page.locator('.sidebar').evaluate(element => { element.scrollTop = 0; });
  await page.waitForTimeout(800);
  await page.screenshot({ path: testInfo.outputPath('desktop.png') });
  expect(errors).toEqual([]);
});

test('mobile layout keeps the model and deck controls accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('[data-select="lower"]').click();
  await expect(page.locator('#selection-title')).toHaveText('Lower cargo hold');
  await page.locator('#isolate').click();
  await expect(page.locator('.deck-card.hidden')).toHaveCount(2);
});

test('researched cargo handling and all six local drawings are available', async ({ page }) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.locator('#accommodation').uncheck();
  await page.locator('#lift').fill('100');
  await expect(page.locator('#lift-value')).toHaveText('Main deck');
  await page.locator('#stern-mode').selectOption('slewed');
  await page.locator('#explode').fill('8');
  await expect(page.locator('#lift')).toBeDisabled();
  await expect(page.locator('#lift-value')).toHaveText('Tank top');
  await page.locator('#explode').fill('0');
  await expect(page.locator('#lift')).toBeEnabled();
  await page.locator('#reset').click();
  await expect(page.locator('#stern-mode')).toHaveValue('stowed');
  await expect(page.locator('#accommodation')).toBeChecked();
  await page.locator('#references').click();
  for (let i = 0; i < 6; i++) {
    await page.locator('#drawing-select').selectOption(String(i));
    await expect.poll(() => page.locator('#drawing-image').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    const url = await page.locator('#drawing-link').getAttribute('href');
    expect((await page.request.get(url)).status()).toBe(200);
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-select="middle"]').click();
  await expect(page.locator('#deck-notes')).toContainText('lift');
  await page.locator('#port-interior').click();
  await expect(page.locator('#selection-title')).toHaveText('Main cargo deck');
  await expect(page.locator('#selection-description')).toContainText('Internal port elevation');
  await expect(page.locator('.deck-card.hidden')).toHaveCount(2);
  await expect(page.locator('[data-view="side"]')).toHaveAttribute('aria-pressed', 'true');
  expect(failures).toEqual([]);
});

for (const width of [1440, 390]) {
  test(`wreck information preserves source conflicts and model state at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.locator('[data-select="upper"]').click();
    const dimensionsBefore = await page.locator('.ship-facts').innerText();
    await page.locator('#wreck-info').click();
    await expect(page.getByRole('dialog', { name: 'From ferry to wreck.' })).toBeVisible();
    await expect(page.locator('#wreck-source')).toHaveAttribute('href', 'https://www.proscubadiver.net/dive-sites-cyprus/zenobia-wreck-cyprus/');
    await expect(page.locator('#wreck-site-facts')).toContainText('7 June 1980');
    await expect(page.locator('#wreck-particulars')).toContainText('18,760 bhp');
    await expect(page.locator('#wreck-cargo')).toContainText('104 and 108');
    await expect(page.locator('#wreck-conflicts')).toContainText('172.02 m, 174 m and 178 m');
    await expect(page.locator('#wreck-conflicts')).toContainText('Keep the working hull length of 165.20 m');
    await expect(page.locator('#wreck-dialog')).toContainText('not assigned to the cargo decks');
    expect(await page.locator('#wreck-dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
    await page.locator('#compare-evidence').click();
    await expect(page.locator('#wreck-dialog')).not.toBeVisible();
    await expect(page.locator('#source-dialog')).toBeVisible();
    await expect(page.locator('#public-sources')).toContainText('Easy Divers / ProScubaDiver');
    await page.keyboard.press('Escape');
    await expect(page.locator('#selection-title')).toHaveText('Upper cargo deck');
    expect(await page.locator('.ship-facts').innerText()).toBe(dimensionsBefore);
    await page.locator('#wreck-info').click();
    await page.locator('#close-wreck').click();
    await expect(page.locator('#wreck-dialog')).not.toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

for (const width of [1440, 390]) {
  test(`freight-plan overlays compare decks without changing the model at ${width}px`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.locator('#loading')).toHaveCount(0);
    await page.locator('[data-select="middle"]').click();
    await page.locator('#isolate').click();
    await page.locator('#plan-reference').click();
    await expect(page.getByRole('dialog', { name: 'Read the original plan.' })).toBeVisible();
    await expect(page.locator('[data-plan-deck="middle"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#plan-image')).toHaveJSProperty('naturalWidth', 756);
    await expect(page.locator('#plan-load')).toContainText('70 T.');
    const mainOutline = await page.locator('#plan-highlight').getAttribute('points');
    await page.locator('[data-plan-deck="upper"]').click();
    await expect(page.locator('#plan-load')).toContainText('55 T.');
    expect(await page.locator('#plan-highlight').getAttribute('points')).not.toBe(mainOutline);
    await page.locator('[data-plan-deck="lower"]').click();
    await expect(page.locator('#plan-load')).toContainText('Profile region only');
    const imageBounds = await page.locator('#plan-image').boundingBox();
    const overlayBounds = await page.locator('.plan-sheet svg').boundingBox();
    expect(Math.abs(imageBounds.width - overlayBounds.width)).toBeLessThan(1);
    expect(Math.abs(imageBounds.height - overlayBounds.height)).toBeLessThan(1);
    expect(await page.locator('#plan-dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#selection-title')).toHaveText('Main cargo deck');
    await expect(page.locator('.deck-card.hidden')).toHaveCount(2);
    expect(errors).toEqual([]);
  });

  test(`upper-structure inspection and source drawings work at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.locator('#loading')).toHaveCount(0);
    await expect(page.locator('#cargo')).toHaveCount(0);
    await page.locator('#structure-level').selectOption('a');
    await expect(page.locator('#selection-title')).toContainText('A-deck');
    await expect(page.locator('#structure-cutaway')).toBeChecked();
    await expect(page.locator('[data-view="top"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.locator('.room-label:visible').count()).toBeGreaterThan(0);
    await page.locator('#structure-drawing').click();
    await expect(page.locator('#source-dialog')).toBeVisible();
    await expect(page.locator('#drawing-select')).toHaveValue('5');
    await expect(page.locator('#drawing-caption')).toContainText('port-side bar');
    await page.keyboard.press('Escape');
    for (const [id, name] of [['b', 'B-deck'], ['c', 'C-deck'], ['nav', 'Navigation'], ['d', 'D-deck']]) {
      await page.locator('#structure-level').selectOption(id);
      await expect(page.locator('#selection-title')).toContainText(name);
      await expect(page.locator('#structure-note')).not.toBeEmpty();
    }
    await page.locator('#labels').uncheck();
    await expect(page.locator('.room-label:visible')).toHaveCount(0);
    await page.locator('#reset').click();
    await expect(page.locator('#structure-level')).toHaveValue('all');
    await expect(page.locator('#structure-cutaway')).not.toBeChecked();
    await expect(page.locator('#selection-title')).toHaveText('Complete vessel');
    await page.locator('[data-view="front"]').click();
    await expect(page.locator('[data-view="front"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 1440) {
      await page.locator('.sidebar').evaluate(element => { element.scrollTop = 0; });
      await page.waitForTimeout(800);
      await page.screenshot({ path: testInfo.outputPath('front-elevation.png') });
      await page.locator('[data-view="side"]').click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: testInfo.outputPath('side-elevation.png') });
      await page.locator('#structure-level').selectOption('a');
      await page.locator('.sidebar').evaluate(element => { element.scrollTop = 0; });
      await page.waitForTimeout(800);
      await page.screenshot({ path: testInfo.outputPath('a-deck-interior.png') });
    }
    expect(errors).toEqual([]);
  });
}

test('technical article, interpreted photographs and local schematics are attributed', async ({ page }) => {
  await page.goto('/');
  await page.locator('#references').click();
  await expect(page.locator('#technical-source')).toHaveAttribute('href', 'https://www.grijalvo.com/Jar/Zenobia.htm');
  await expect(page.locator('#technical-facts')).toContainText('24.5 × 7.2 m');
  await expect(page.locator('#technical-facts')).toContainText('2,140 lane metres');
  await expect(page.locator('#photo-interpretation')).toContainText('port side');
  await expect(page.locator('#technical-caution')).toContainText('main-plan scale');
  const figures = page.locator('#technical-figures img');
  await expect(figures).toHaveCount(3);
  for (const image of await figures.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    expect((await page.request.get(await image.getAttribute('src'))).status()).toBe(200);
  }
});
