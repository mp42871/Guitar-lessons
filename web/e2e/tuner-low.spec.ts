import { addPeople, expect, play, test } from './app';
import { pretendMic } from './pretendMic';

test.use(pretendMic(107));
test.beforeEach(async ({ page }) => {
  await addPeople(page, { name: 'Riley' });
});

test('says which way to turn', async ({ page }) => {
  await play(page, 'Riley', '/tuner');
  await expect(page.getByText('Too low, tighten')).toBeVisible();
  await expect(page.getByTestId('note')).toHaveText('A');
});
