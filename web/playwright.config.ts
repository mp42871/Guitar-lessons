import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

// Some computers come with a browser already installed
const INSTALLED = '/opt/pw-browsers/chromium';
export const executablePath = existsSync(INSTALLED) ? INSTALLED : undefined;

export default defineConfig({
  testDir: 'e2e',
  workers: 3,
  fullyParallel: true,
  timeout: 30_000,
  forbidOnly: true,
  use: {
    channel: executablePath ? undefined : 'chromium', // the full browser: the slim one has no microphone
    viewport: { width: 1280, height: 800 },
    launchOptions: { executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] },
  },
});
