import { expect, test, vi } from 'vitest';
import { MicError, openMic } from './mic';

const failing = (name: string) =>
  ({ getUserMedia: () => Promise.reject(Object.assign(new Error(name), { name })) }) as unknown as MediaDevices;

test.each([
  ['NotFoundError', 'none'],
  ['OverconstrainedError', 'none'],
  ['NotAllowedError', 'blocked'],
  ['SecurityError', 'blocked'],
  ['NotReadableError', 'busy'],
  ['AbortError', 'busy'],
])('%s means the microphone is: %s', async (name, kind) => {
  await expect(openMic({ devices: failing(name) })).rejects.toMatchObject({ kind });
  await expect(openMic({ devices: failing(name) })).rejects.toBeInstanceOf(MicError);
});

test('a browser without microphone access counts as blocked', async () => {
  await expect(openMic({ devices: undefined })).rejects.toMatchObject({ kind: 'blocked' });
});

test('turns off the voice-call processing that distorts a guitar, and stops cleanly', async () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  const analyser = { fftSize: 0, disconnect: vi.fn(), getFloatTimeDomainData: (a: Float32Array) => a.fill(0.5) };
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  const context = { sampleRate: 48000, createAnalyser: () => analyser, createMediaStreamSource: () => source };
  const mic = await openMic({
    devices: { getUserMedia } as unknown as MediaDevices,
    context: context as unknown as AudioContext,
  });
  expect(getUserMedia).toHaveBeenCalledWith({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  expect(mic.sampleRate).toBe(48000);
  expect(mic.read()).toHaveLength(4096);
  expect(mic.read()[0]).toBe(0.5);
  mic.stop();
  expect(stop).toHaveBeenCalledOnce();
});
