import { expect, test } from 'vitest';
import { midiToHz } from '../music/notes';
import { readTuning, TuningMeter } from './tuning';

test('names the nearest string and how far off it is', () => {
  expect(readTuning(82.41, 0)).toMatchObject({ string: 6, note: 'E' });
  expect(readTuning(82.41, 0).cents).toBeCloseTo(0, 0);
  expect(readTuning(80, 0).string).toBe(6);
  expect(readTuning(80, 0).cents).toBeCloseTo(-51, 0);
  expect(readTuning(330, 0)).toMatchObject({ string: 1, note: 'E' });
});

test('with a capo on fret 2 the thickest string should be F#', () => {
  const r = readTuning(midiToHz(42), 2);
  expect(r).toMatchObject({ string: 6, note: 'F#' });
  expect(r.cents).toBeCloseTo(0);
});

test('a chosen string stays chosen', () => {
  expect(readTuning(100, 0, 6).string).toBe(6);
  expect(readTuning(100, 0).string).toBe(5);
});

test('one bad reading does not move the needle', () => {
  const meter = new TuningMeter();
  for (const t of [0, 50, 100, 150]) meter.add(110, t, 0);
  expect(meter.add(118, 200, 0).cents).toBeCloseTo(0, 5);
});

test('in tune means within 5 cents for half a second', () => {
  const meter = new TuningMeter();
  const off = (c: number) => 110 * 2 ** (c / 1200);
  expect(meter.add(off(4), 0, 0).inTune).toBe(false);
  expect(meter.add(off(4), 400, 0).inTune).toBe(false);
  expect(meter.add(off(4), 500, 0).inTune).toBe(true);
  for (const t of [600, 700, 800]) meter.add(off(9), t, 0);
  expect(meter.add(off(9), 900, 0).inTune).toBe(false);
});

test('moving to another string starts fresh', () => {
  const meter = new TuningMeter();
  for (let t = 0; t <= 1000; t += 100) meter.add(110, t, 0);
  const next = meter.add(146.83, 1100, 0);
  expect(next).toMatchObject({ string: 4, inTune: false });
  expect(next.cents).toBeCloseTo(0, 0);
});

test('a pause between plucks does not count toward half a second', () => {
  const meter = new TuningMeter();
  meter.add(110, 0, 0);
  expect(meter.add(110, 3000, 0).inTune).toBe(false);
});
