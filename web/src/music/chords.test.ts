import { describe, expect, test } from 'vitest';
import { CHORDS, chordById, soundingNotes } from './chords';
import { dotPosition, fretX, stringY } from './geometry';
import { midiToHz, noteName, OPEN_MIDI, STRINGS } from './notes';

// Pitch classes each chord may use (C = 0). The root is first.
const PITCH_CLASSES: Record<string, number[]> = {
  Em: [4, 7, 11], Am: [9, 0, 4], C: [0, 4, 7], G: [7, 11, 2], D: [2, 6, 9], A: [9, 1, 4], E: [4, 8, 11],
  Dm: [2, 5, 9], Fmaj7: [5, 9, 0, 4], Cadd9: [0, 4, 7, 2], Dsus4: [2, 7, 9], Dsus2: [2, 4, 9],
  A7: [9, 1, 4, 7], E7: [4, 8, 11, 2], D7: [2, 6, 9, 0], G7: [7, 11, 2, 5], C7: [0, 4, 7, 10],
  B7: [11, 3, 6, 9], Bm7: [11, 2, 6, 9], F: [5, 9, 0], Bm: [11, 2, 6],
};

test('every planned chord is there, and no others', () => {
  expect(CHORDS.map((c) => c.id).sort()).toEqual(Object.keys(PITCH_CLASSES).sort());
});

describe.each(CHORDS.map((c) => [c.id, c] as const))('%s', (id, chord) => {
  const classes = new Set(soundingNotes(chord).map((n) => n.midi % 12));
  const wanted = PITCH_CLASSES[id]!;

  test('sounds only its own notes, including the ones that define it', () => {
    for (const c of classes) expect(wanted).toContain(c);
    expect(classes).toContain(wanted[0]);
    expect(classes).toContain(wanted[1]);
    if (wanted.length === 4) expect(classes).toContain(wanted[3]);
  });

  test('uses each string exactly once', () => {
    const barred = chord.barre ? STRINGS.filter((s) => s <= chord.barre!.from && s >= chord.barre!.to) : [];
    const pressed = new Set([...chord.press.map((p) => p.string), ...barred]);
    expect([...pressed, ...chord.open, ...chord.muted].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test('puts each finger in one place', () => {
    const fingers = chord.press.map((p) => p.finger).concat(chord.barre ? [chord.barre.finger] : []);
    expect(new Set(fingers).size).toBe(fingers.length);
  });
});

test.each(['Em', 'Am', 'C', 'G', 'D', 'A', 'E'])('%s has its root as the lowest note', (id) => {
  expect(soundingNotes(chordById(id))[0]!.midi % 12).toBe(PITCH_CLASSES[id]![0]);
});

test('exact fingering of G, matching the approved example lesson', () => {
  const g = chordById('G');
  expect(g.press).toEqual([
    { string: 6, fret: 3, finger: 2 },
    { string: 5, fret: 2, finger: 1 },
    { string: 1, fret: 3, finger: 3 },
  ]);
  expect(g.open).toEqual([4, 3, 2]);
});

test('sounding notes run from the thickest string to the thinnest', () => {
  expect(soundingNotes(chordById('D'))).toEqual([
    { string: 4, midi: 50 }, { string: 3, midi: 57 }, { string: 2, midi: 62 }, { string: 1, midi: 66 },
  ]);
});

test('barre chords name an easier chord that exists', () => {
  for (const c of CHORDS.filter((c) => c.barre)) expect(chordById(c.easier!).barre).toBeUndefined();
});

test('an unknown chord is an error', () => {
  expect(() => chordById('H')).toThrow('H');
});

test('notes', () => {
  expect(midiToHz(40)).toBeCloseTo(82.41, 2);
  expect(midiToHz(69)).toBe(440);
  expect(noteName(42)).toBe('F#');
  expect(STRINGS.map((s) => noteName(OPEN_MIDI[s]))).toEqual(['E', 'A', 'D', 'G', 'B', 'E']);
});

test('measurements', () => {
  expect(fretX(0)).toBeCloseTo(0);
  expect(fretX(12)).toBeCloseTo(-32.25);
  expect(stringY(6, 0)).toBeGreaterThan(stringY(1, 0));
  expect(dotPosition({ string: 6, fret: 3 }).x).toBeCloseTo(fretX(3) + 0.92, 5);
  expect(dotPosition({ string: 6, fret: 3 }).y).toBeCloseTo(stringY(6, fretX(3) + 0.92), 5);
});
