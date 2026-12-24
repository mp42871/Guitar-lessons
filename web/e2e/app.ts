import { test as base, expect, type Page } from '@playwright/test';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SERVER = resolve(import.meta.dirname, '../../server');
const VENV = join(SERVER, '.venv/bin/python');
const PYTHON = existsSync(VENV) ? VENV : 'python';

export class App {
  private process: ChildProcess | null = null;
  constructor(
    readonly dataDir: string,
    private port: number,
  ) {}

  private answers = () => fetch(`http://127.0.0.1:${this.port}/api/health`).then((r) => r.ok, () => false);

  async start(): Promise<void> {
    if (await this.answers()) throw new Error(`Something else is using port ${this.port}`);
    this.process = spawn(PYTHON, ['-m', 'guitar_lessons', 'serve'], { cwd: SERVER, env: this.env, stdio: 'inherit' });
    await expect.poll(this.answers, { timeout: 15_000, intervals: [50] }).toBe(true);
  }

  async stop(): Promise<void> {
    const running = this.process;
    this.process = null;
    if (!running || running.exitCode !== null) return;
    const ended = new Promise((done) => running.once('exit', done));
    running.kill();
    await ended;
  }

  /** Run a little Python with a connection to the app's data. */
  python(code: string): void {
    const setup = 'from pathlib import Path; import os; from guitar_lessons import db; conn = db.connect(Path(os.environ["GL_DATA_DIR"]));';
    execFileSync(PYTHON, ['-c', setup + code], { cwd: SERVER, env: this.env });
  }

  private get env() {
    return { ...process.env, GL_DATA_DIR: this.dataDir, GL_PORT: String(this.port) };
  }
}

/** Starts the real app with empty data, and fails the test if the page has script errors or uses the internet. */
export const test = base.extend<{ app: App }, { port: number }>({
  // Every worker runs its own copy of the app
  port: [async ({}, use, worker) => use(47900 + worker.parallelIndex), { scope: 'worker' }],
  baseURL: ({ port }, use) => use(`http://127.0.0.1:${port}`),
  app: [
    async ({ page, port }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(m.text());
      });
      await page.route(
        (url) => url.hostname !== '127.0.0.1' && url.protocol.startsWith('http'),
        (route) => {
          problems.push(`used the internet: ${route.request().url()}`);
          return route.abort();
        },
      );
      const app = new App(await mkdtemp(join(tmpdir(), 'guitar-')), port);
      await app.start();
      await use(app);
      await app.stop();
      await rm(app.dataDir, { recursive: true, force: true });
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

const headers = { 'X-Guitar-App': '1' };

/** Add people without going through the screens. The first one is the parent. */
export async function addPeople(page: Page, ...people: { name: string; pin?: string }[]): Promise<void> {
  let parent: { id: string; pin?: string } | null = null;
  for (const { name, pin } of people) {
    const made = await page.request.post('/api/profiles', { headers, data: { name, avatar: 'road', pin } });
    expect(made.ok()).toBe(true);
    if (!parent) {
      parent = { id: (await made.json()).id, pin };
      const signedIn = await page.request.post('/api/session', { headers, data: { profileId: parent.id, pin } });
      expect(signedIn.ok()).toBe(true);
    }
  }
  await page.request.delete('/api/session', { headers });
}

export async function play(page: Page, name: string, path = '/'): Promise<void> {
  await page.goto(path);
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('button', { name: 'Switch person' })).toBeVisible();
}
