import { addPeople, expect, play, test } from './app';

test.beforeEach(async ({ page }) => {
  await addPeople(page, { name: 'Riley' });
  await play(page, 'Riley', '/metronome');
});

test('keeps time', async ({ page }) => {
  await page.getByLabel('Tempo').fill('120');
  await page.getByRole('button', { name: 'Start' }).click();
  const beats = page.locator('[data-beats]');
  await expect(beats).not.toHaveAttribute('data-beats', '0');
  const count = () => beats.getAttribute('data-beats').then(Number);
  const before = await count();
  await page.waitForTimeout(5000);
  const heard = (await count()) - before;
  expect(heard).toBeGreaterThanOrEqual(9);
  expect(heard).toBeLessThanOrEqual(11);
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.waitForTimeout(200);
  const after = await count();
  await page.waitForTimeout(700);
  expect(await count()).toBe(after);
});

test('controls', async ({ page }) => {
  const tempo = page.getByLabel('Tempo');
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(tempo).toHaveValue('81');
  await page.keyboard.press('Space'); // starts, and doesn't press Faster again
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  await expect(tempo).toHaveValue('81');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByLabel('Beats per bar').selectOption('3');
  await expect(page.locator('[data-beats] li')).toHaveCount(3);
  const tap = page.getByRole('button', { name: 'Tap' });
  await tap.click();
  await page.waitForTimeout(500);
  await tap.click();
  const tapped = Number(await tempo.inputValue());
  expect(tapped).toBeGreaterThan(80);
  expect(tapped).toBeLessThan(125);
});

test('stops when you leave the page', async ({ page }) => {
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('link', { name: 'Chords' }).click();
  await expect(page.locator('.chords')).toBeVisible();
  await page.getByRole('link', { name: 'Metronome' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});
