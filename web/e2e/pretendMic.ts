import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { executablePath } from '../playwright.config';

/** A recording of a steady note, for Chromium's pretend microphone. */
function recording(hz: number): string {
  const rate = 48000;
  const count = Math.round((rate * Math.round(hz * 4)) / hz); // whole waves, so it repeats without a click
  const wav = Buffer.alloc(44 + count * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + count * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    const t = (2 * Math.PI * hz * i) / rate;
    wav.writeInt16LE(Math.round(9000 * (Math.sin(t) + 0.5 * Math.sin(2 * t) + 0.3 * Math.sin(3 * t))), 44 + i * 2);
  }
  const dir = join(tmpdir(), 'guitar-recordings');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${hz}.wav`);
  writeFileSync(file, wav);
  return file;
}
/** Settings for a browser whose microphone always hears this note. */
export const pretendMic = (hz: number) => ({
  permissions: ['microphone'],
  launchOptions: {
    executablePath,
    args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${recording(hz)}`],
  },
});
