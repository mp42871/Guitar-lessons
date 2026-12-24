import { describe, expect, test } from 'vitest';
import { midiToHz, OPEN_MIDI, STRINGS } from '../music/notes';
import { detectPitch } from './pitch';

const SIZE = 4096;
const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

function tone(hz: number, rate: number, harmonics: number[], level = 0.2): Float32Array {
  const out = new Float32Array(SIZE);
  harmonics.forEach((amp, k) => {
    for (let i = 0; i < SIZE; i++) out[i]! += level * amp * Math.sin((2 * Math.PI * hz * (k + 1) * i) / rate + k);
  });
  return out;
}
const PLUCKED = [1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8];

describe.each([44100, 48000])('at %i Hz', (rate) => {
  test.each(STRINGS.map((s) => [s, midiToHz(OPEN_MIDI[s])] as const))('string %i', (_s, hz) => {
    for (const detune of [0.985, 1, 1.013]) {
      const found = detectPitch(tone(hz * detune, rate, PLUCKED), rate);
      expect(found).not.toBeNull();
      expect(Math.abs(cents(found!.hz, hz * detune))).toBeLessThan(2);
    }
  });

  test('a fading note', () => {
    const samples = tone(110, rate, PLUCKED).map((v, i) => v * Math.exp(-i / 6000));
    expect(Math.abs(cents(detectPitch(samples, rate)!.hz, 110))).toBeLessThan(3);
  });
});

test('low E with a loud second harmonic is not heard an octave up', () => {
  const found = detectPitch(tone(82.41, 48000, [1, 3, 0.8, 0.5, 0.4], 0.1), 48000);
  expect(Math.abs(cents(found!.hz, 82.41))).toBeLessThan(5);
});

test('silence, noise and very quiet sounds are not notes', () => {
  expect(detectPitch(new Float32Array(SIZE), 48000)).toBeNull();
  let seed = 1;
  const noise = Float32Array.from({ length: SIZE }, () => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5));
  expect(detectPitch(noise, 48000)).toBeNull();
  expect(detectPitch(tone(110, 48000, [1], 10 ** (-70 / 20)), 48000)).toBeNull();
});
