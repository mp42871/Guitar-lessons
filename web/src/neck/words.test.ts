import { expect, test } from 'vitest';
import { CHORDS, chordById } from '../music/chords';
import { fingerPlaces, whatToStrum } from './words';

test('which strings to strum', () => {
  expect(whatToStrum(chordById('G'))).toBe('Strum all six strings.');
  expect(whatToStrum(chordById('C'))).toBe('Skip string 6, the thickest one.');
  expect(whatToStrum(chordById('D'))).toBe('Strum only the four thinnest strings.');
});

test('the strings that are not played are always the thickest ones', () => {
  for (const { muted } of CHORDS) expect(muted).toEqual([6, 5, 4].slice(0, muted.length));
});

test('where each finger goes, in finger order', () => {
  expect(fingerPlaces(chordById('F'))).toEqual([
    { finger: 1, name: 'Index finger', place: 'flat across strings 6 to 1, fret 1' },
    { finger: 2, name: 'Middle finger', place: 'string 3, fret 2' },
    { finger: 3, name: 'Ring finger', place: 'string 5, fret 3' },
    { finger: 4, name: 'Little finger', place: 'string 4, fret 3' },
  ]);
});
