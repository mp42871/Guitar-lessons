import { expect, test } from 'vitest';
import { chordById } from '../music/chords';
import { nearestSample, SAMPLES, strumNotes } from './sampler';

test('every note is within a half-step of a bundled sound', () => {
  expect(SAMPLES).toHaveLength(13);
  for (let midi = 40; midi <= 76; midi++) {
    const s = nearestSample(midi);
    expect(Math.abs(midi - s.midi)).toBeLessThanOrEqual(1);
    expect(s.playbackRate).toBeCloseTo(2 ** ((midi - s.midi) / 12), 10);
  }
});

test('sound files are named the way the source names them', () => {
  expect(SAMPLES.map((s) => s.file)).toEqual([
    'E2', 'G2', 'Bb2', 'Db3', 'E3', 'G3', 'Bb3', 'Db4', 'E4', 'G4', 'Bb4', 'Db5', 'E5',
  ]);
});

test('a downward strum plays G from string 6 to string 1', () => {
  const notes = strumNotes(chordById('G'), 'down', 0.02);
  expect(notes.map((n) => n.midi)).toEqual([43, 47, 50, 55, 59, 67]);
  notes.forEach((n, i) => expect(n.delay).toBeCloseTo(i * 0.02));
});

test('an upward strum starts with the thinnest string', () => {
  expect(strumNotes(chordById('G'), 'up', 0.02).map((n) => n.midi)).toEqual([67, 59, 55, 50, 47, 43]);
});

test('D leaves out the two thickest strings', () => {
  expect(strumNotes(chordById('D'), 'down', 0.02).map((n) => n.string)).toEqual([4, 3, 2, 1]);
});
