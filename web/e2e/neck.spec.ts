import { CHORDS } from '../src/music/chords';
import { chordDots } from '../src/neck/dots';
import type { ScreenDot } from '../src/neck/scene';
import { addPeople, expect, play, test } from './app';

const FIRST = CHORDS.filter((c) => c.level === 1);

for (const leftHanded of [false, true]) {
  test(`each dot is drawn in its place, ${leftHanded ? 'left' : 'right'}-handed`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await addPeople(page, { name: 'Riley' });
    await play(page, 'Riley', '/settings');
    if (leftHanded) {
      await page.getByLabel('Left-handed').check();
      await expect(page.getByText('Saved')).toBeVisible();
    }
    await page.getByRole('link', { name: 'Chords' }).click();
    const neck = page.locator('.neck3d');
    for (const chord of FIRST) {
      await page.getByRole('link', { name: chord.name, exact: true }).click();
      await expect(neck).toHaveAttribute('data-chord', chord.id, { timeout: 20_000 });
      const { width, height } = (await neck.boundingBox())!;
      // The front view looks straight at the neck from 18 cm, with a 30 degree lens
      const away = 18 * Math.max(1, 2.1 / (width / height));
      const pxPerCm = height / 2 / Math.tan(Math.PI / 12) / (away - 0.3);
      const shown = JSON.parse((await neck.getAttribute('data-dots'))!) as ScreenDot[];
      const expected = chordDots(chord).filter((d) => d.visible);
      expect(shown.map((d) => d.finger)).toEqual(expected.map((d) => d.finger));
      for (const [i, d] of expected.entries()) {
        const x = width / 2 + (d.x + 5.7) * pxPerCm * (leftHanded ? -1 : 1);
        const y = height / 2 - d.y * pxPerCm;
        expect(Math.abs(shown[i]!.x - x), `${chord.id} finger ${d.finger} across`).toBeLessThan(3);
        expect(Math.abs(shown[i]!.y - y), `${chord.id} finger ${d.finger} up and down`).toBeLessThan(3);
      }
    }
  });
}

test('shows the flat diagram when 3D is not available', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith('webgl') ? null : (original as Function).call(this, kind, ...rest);
    } as typeof original;
  });
  // three.js reports the missing 3D itself
  await page.addInitScript(() => (console.error = () => {}));
  await addPeople(page, { name: 'Riley' });
  await play(page, 'Riley', '/chords');
  await expect(page.locator('.neck-flat .chord-diagram')).toBeVisible();
});
