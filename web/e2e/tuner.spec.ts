import { addPeople, expect, play, test } from './app';
import { pretendMic } from './pretendMic';

test.use(pretendMic(110));
test.beforeEach(async ({ page }) => {
  await addPeople(page, { name: 'Riley' });
});

test('says when a string is in tune', async ({ page }) => {
  await play(page, 'Riley', '/tuner');
  await expect(page.getByTestId('note')).toHaveText('A');
  await expect(page.getByText('In tune', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'E String 6' }).click();
  // The app's own note must not count as the guitar
  await expect(page.getByText('Listen, then play yours')).toBeVisible();
  await expect(page.getByTestId('note')).toHaveText('E');
  await expect(page.getByText('Too high, loosen')).toBeVisible();
  await page.getByRole('button', { name: 'Auto' }).click();
  await expect(page.getByTestId('note')).toHaveText('A');
});

for (const [error, message] of [
  ['NotAllowedError', 'The microphone is blocked. In Windows, open Settings, then Privacy & security, then Microphone, and let desktop apps use it. Then allow it in the browser\'s address bar.'],
  ['NotFoundError', 'No microphone found. Plug in a USB mic or webcam, then try again.'],
  ['NotReadableError', 'Another app is using the microphone. Close it, then try again.'],
] as const) {
  test(`microphone problem: ${error}`, async ({ page }) => {
    await page.addInitScript((name) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', name));
    }, error);
    await play(page, 'Riley', '/tuner');
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
}
