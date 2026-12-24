import { addPeople, expect, play, test } from './app';

test('first run, add a person, switch person', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  await page.getByLabel('Your name').fill('Parent');
  await page.getByRole('button', { name: 'Create parent profile' }).click();
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel('Name').fill('Riley');
  await page.getByRole('radio', { name: 'Moon' }).check();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Switch person' }).click();
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible();
  await page.getByRole('button', { name: 'Riley' }).click();
  await expect(page.getByText('Hi, Riley')).toBeVisible();
});

test('asks for a PIN', async ({ page }) => {
  await addPeople(page, { name: 'Parent', pin: '4321' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Parent' }).click();
  await page.getByLabel('PIN').fill('1111');
  await page.keyboard.press('Enter');
  await expect(page.getByText("That PIN isn't right. Try again.")).toBeVisible();
  await expect(page.getByLabel('PIN')).toBeFocused();
  await page.getByLabel('PIN').fill('4321');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Hi, Parent')).toBeVisible();
});

test('only a parent can add people from the first screen', async ({ page }) => {
  await addPeople(page, { name: 'Parent', pin: '4321' }, { name: 'Riley' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel("Parent's PIN").fill('4321');
  await page.keyboard.press('Enter');
  await page.getByLabel('Name', { exact: true }).last().fill('Casey');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Casey' })).toBeVisible();
});

test('works with the keyboard alone', async ({ page }) => {
  await addPeople(page, { name: 'Parent' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Parent' })).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Hi, Parent')).toBeVisible();
  await page.getByRole('link', { name: 'Tuner' }).last().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Tuner' })).toBeVisible();
});

test('says so when the app has stopped', async ({ page, app }) => {
  await addPeople(page, { name: 'Parent' });
  await play(page, 'Parent');
  await app.stop();
  await page.getByRole('button', { name: 'Switch person' }).click();
  await expect(page.getByText('The app has stopped. Open it again from the desktop icon.')).toBeVisible();
});

test('asks who is playing again after the app restarts', async ({ page, app }) => {
  await addPeople(page, { name: 'Parent' });
  await play(page, 'Parent', '/settings');
  await app.stop();
  await app.start();
  await page.reload();
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible();
});
