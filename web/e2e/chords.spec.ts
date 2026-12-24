import { CHORDS, chordById } from '../src/music/chords';
import { chordInWords } from '../src/neck/words';
import { addPeople, expect, play, test } from './app';

test.beforeEach(async ({ page }) => {
  await addPeople(page, { name: 'Riley' });
  await play(page, 'Riley', '/chords');
});

test('every chord opens', async ({ page }) => {
  test.setTimeout(90_000);
  for (const chord of CHORDS) {
    await page.getByRole('link', { name: chord.name, exact: true }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(chord.name);
    await expect(page.locator('.chord-diagram')).toHaveAttribute('aria-label', chordInWords(chord));
  }
});

test('changes to another chord and back', async ({ page }) => {
  await page.getByRole('link', { name: 'G', exact: true }).click();
  await page.getByLabel('Change to').selectOption('C');
  await page.getByRole('button', { name: 'Full speed' }).click();
  const neck = page.locator('.neck3d');
  await expect(neck).toHaveAttribute('data-dots', /.+/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Show the change' }).click();
  await expect(neck).toHaveAttribute('aria-label', chordInWords(chordById('C')));
  await expect(neck).toHaveAttribute('aria-label', chordInWords(chordById('G')), { timeout: 10_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('G');
});

test('plays sounds, and offers an easier chord', async ({ page }) => {
  const sound = page.waitForResponse((r) => r.url().includes('/samples/') && r.ok());
  await page.getByRole('button', { name: 'Hear it' }).click();
  await sound;
  await page.getByRole('button', { name: 'Hear each string' }).click();
  await page.getByRole('link', { name: 'F', exact: true }).click();
  await page.getByRole('link', { name: 'Start with Fmaj7' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fmaj7');
});

test('an address with a made-up chord shows the first one', async ({ page }) => {
  await page.goto('/chords/H13');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('G');
});
