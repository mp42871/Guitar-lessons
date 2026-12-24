import { beforeEach, expect, test } from 'vitest';
import { averageTap, beatTimes, Metronome } from './metronome';

let now: number;
let tick: (() => void) | null;
let clicks: { time: number; accent: boolean }[];
let metronome: Metronome;

beforeEach(() => {
  now = 0;
  tick = null;
  clicks = [];
  metronome = new Metronome({
    now: () => now,
    click: (time, accent) => clicks.push({ time, accent }),
    every25ms: (callback) => {
      tick = callback;
      return () => (tick = null);
    },
  });
});

function runUntil(end: number) {
  while (now < end - 1e-9) {
    now += 0.025;
    tick?.();
  }
}

test('beat times', () => {
  const beats = beatTimes(0, 120, 4, 5);
  expect(beats.map((b) => b.time)).toEqual([0, 0.5, 1, 1.5, 2]);
  expect(beats.map((b) => b.accent)).toEqual([true, false, false, false, true]);
});

test('clicks are evenly spaced on the audio clock and the first of each bar is accented', () => {
  metronome.start(120, 4);
  runUntil(2.5);
  const start = clicks[0]!.time;
  expect(clicks.length).toBeGreaterThanOrEqual(5);
  clicks.forEach((c, i) => {
    expect(c.time - start).toBeCloseTo(i * 0.5, 9);
    expect(c.accent).toBe(i % 4 === 0);
  });
});

test('changing the tempo keeps the place in the bar', () => {
  const beats: number[] = [];
  metronome.onBeat((beat) => beats.push(beat));
  metronome.start(60, 4);
  runUntil(1.2);
  metronome.setBpm(120);
  runUntil(4);
  expect(beats.slice(0, 6)).toEqual([0, 1, 2, 3, 0, 1]);
  const gaps = clicks.slice(1).map((c, i) => c.time - clicks[i]!.time);
  expect(gaps[0]).toBeCloseTo(1);
  for (const gap of gaps.slice(1)) expect(gap).toBeCloseTo(0.5);
});

test('a big speed-up late in a beat never schedules a click in the past', () => {
  metronome.start(40, 4);
  runUntil(1.3);
  metronome.setBpm(208);
  runUntil(2);
  expect(clicks[1]!.time).toBeGreaterThanOrEqual(1.3 - 1e-9);
});

test('after the computer sleeps it carries on without a burst of clicks', () => {
  metronome.start(120, 4);
  runUntil(1);
  const before = clicks.length;
  now += 60;
  tick!();
  expect(clicks.length - before).toBeLessThanOrEqual(1);
});

test('stop, and start again from beat one', () => {
  metronome.start(120, 3);
  runUntil(0.7);
  metronome.stop();
  expect(tick).toBeNull();
  clicks = [];
  metronome.start(120, 3);
  expect(clicks[0]!.accent).toBe(true);
});

test('starting while it is running changes the settings without extra clicks', () => {
  metronome.start(120, 4);
  metronome.start(120, 3);
  expect(metronome.beatsPerBar).toBe(3);
  runUntil(1);
  expect(new Set(clicks.map((c) => c.time)).size).toBe(clicks.length);
});

test('tempo and beats stay in range', () => {
  metronome.start(10, 99);
  expect([metronome.bpm, metronome.beatsPerBar]).toEqual([40, 12]);
  metronome.setBpm(999);
  expect(metronome.bpm).toBe(208);
  metronome.setBpm(NaN);
  expect(metronome.bpm).toBe(208);
});

test('tap tempo', () => {
  expect(averageTap([0])).toBeNull();
  expect(averageTap([0, 500, 1000])).toBe(120);
  expect(averageTap([900, 1000, 2000, 3000, 4000])).toBe(60); // only the last 4 taps count
  expect(averageTap([0, 500, 1000, 4000])).toBeNull(); // a 2-second gap starts again
  expect(averageTap([0, 500, 1000, 4000, 5000])).toBe(60);
});
