import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { addPeople, expect, play, test } from './app';

const FAMILY = [{ name: 'Parent' }, { name: 'Riley' }];

test('learner sees only their own settings', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Riley', '/settings');
  await expect(page.getByRole('heading', { name: 'My settings' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Household' })).toHaveCount(0);
});

test('left-handed mode is saved', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Riley', '/settings');
  await page.getByLabel('Left-handed').check();
  await expect(page.getByText('Saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Left-handed')).toBeChecked();
  await page.getByRole('button', { name: 'Switch person' }).click();
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible();
  await page.getByRole('button', { name: 'Riley' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByLabel('Left-handed')).toBeChecked();
});

test('name, picture, goal and PIN are saved', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Riley', '/settings');
  await page.getByLabel('Name', { exact: true }).fill('Ry');
  await page.getByLabel('Name', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Ry Switch person' })).toBeVisible();
  await page.getByRole('radio', { name: 'Star' }).check();
  await page.getByLabel('Daily goal').selectOption('30');
  await page.getByRole('button', { name: 'Add a PIN' }).click();
  await page.getByLabel('New PIN').fill('2468');
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByRole('button', { name: 'Change PIN' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Star' })).toBeChecked();
  await expect(page.getByLabel('Daily goal')).toHaveValue('30');
});

test('back up, then restore', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Parent', '/settings');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a backup' }).click();
  const file = await (await downloading).path();
  await page.getByRole('listitem').filter({ hasText: 'Riley' }).getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove Riley' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Riley' })).toHaveCount(0);
  await page.getByLabel('Restore a backup').setInputFiles({ name: 'b.zip', mimeType: 'application/zip', buffer: await import('node:fs/promises').then((f) => f.readFile(file)) });
  await page.getByRole('button', { name: 'Replace everything' }).click();
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riley' })).toBeVisible();
});

test('restore asks first, and refuses other files', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Parent', '/settings');
  await page.getByLabel('Restore a backup').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('nope') });
  await expect(page.getByRole('alert')).toContainText(/backup/i);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a backup' }).click();
  await page.getByLabel('Restore a backup').setInputFiles(await (await downloading).path());
  await expect(page.getByRole('dialog')).toContainText(/This replaces everyone's progress with the backup from .*\d{4}/);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('backup folder', async ({ page, app }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Parent', '/settings');
  await expect(page.getByText('Weekly backups are off. Save a folder to turn them on.')).toBeVisible();
  await page.getByLabel('Backup folder').fill('nowhere');
  await page.getByRole('button', { name: 'Save folder' }).click();
  await expect(page.getByRole('alert')).toContainText('Type the whole folder path');
  await mkdir(join(app.dataDir, 'copies'));
  await page.getByLabel('Backup folder').fill(join(app.dataDir, 'copies'));
  await page.getByRole('button', { name: 'Save folder' }).click();
  await expect(page.getByText(/^Last backup: .*\d{4}/)).toBeVisible();
});

test('failed backup is shown', async ({ page, app }) => {
  await addPeople(page, ...FAMILY);
  app.python('db.set_setting(conn, "backup_folder", "/gone"); db.set_setting(conn, "last_backup_error", "x")');
  await play(page, 'Parent', '/settings');
  await expect(page.getByText("The last backup didn't work. Check the folder.")).toBeVisible();
});

test('quit stops the app', async ({ page }) => {
  await addPeople(page, ...FAMILY);
  await play(page, 'Riley');
  await page.getByRole('button', { name: 'Quit' }).click();
  await expect(page.getByText('Guitar Lessons is closed. You can close this tab.')).toBeVisible();
  await expect.poll(() => page.request.get('/api/health').then(() => 'up', () => 'down')).toBe('down');
});
