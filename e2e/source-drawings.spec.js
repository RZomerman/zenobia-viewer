import { test, expect } from '@playwright/test';
import { SOURCE_DRAWINGS } from '../src/source-drawings.js';

test('new source photographs and crops load in both galleries', async ({ page, request }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const manifestResponse = await request.get('/references/source-2026-12-09/manifest.json');
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.inputs).toHaveLength(8);
  expect(new Set(manifest.inputs.map(input => input.sha256)).size).toBe(7);
  expect(manifest.assets).toHaveLength(SOURCE_DRAWINGS.length);
  await page.goto('/tank-top.html');
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.locator('#sources').click();
  for (const [id, title, caption, url] of SOURCE_DRAWINGS) {
    const asset = manifest.assets.find(item => url.endsWith(`/${item.file}`));
    await page.locator('#drawing-select').selectOption(id);
    await expect(page.locator('#drawing-title')).toHaveText(title);
    await expect(page.locator('#drawing-caption')).toHaveText(caption);
    await expect(page.locator('#drawing-image')).toHaveAttribute('src', url);
    await expect.poll(() => page.locator('#drawing-image').evaluate(img =>
      img.complete ? [img.naturalWidth, img.naturalHeight] : null)).toEqual([asset.width, asset.height]);
  }
  await page.goto('/');
  await page.locator('#references').click();
  await expect(page.locator('#drawing-select option')).toHaveCount(17);
  for (const [, title, , url] of SOURCE_DRAWINGS) {
    await page.locator('#drawing-select').selectOption({ label: `New / ${title}` });
    await expect(page.locator('#drawing-image')).toHaveAttribute('src', url);
    await expect.poll(() => page.locator('#drawing-image').evaluate(img => img.complete && img.naturalWidth > 100)).toBe(true);
  }
  expect(errors).toEqual([]);
});
