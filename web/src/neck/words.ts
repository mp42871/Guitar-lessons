import type { Chord, Finger } from '../music/chords';
import type { StringNo } from '../music/notes';

const list = (strings: StringNo[]): string =>
  strings.length === 1
    ? `string ${strings[0]}`
    : `strings ${strings.slice(0, -1).join(', ')} and ${strings.at(-1)}`;

/** The whole chord in one line of words. */
export function chordInWords(chord: Chord): string {
  const parts = [`${chord.name} chord.`];
  const { barre } = chord;
  if (barre) parts.push(`Finger 1: flat across strings ${barre.from} to ${barre.to}, fret ${barre.fret}.`);
  for (const p of chord.press) parts.push(`Finger ${p.finger}: string ${p.string}, fret ${p.fret}.`);
  if (chord.open.length) parts.push(`Open: ${list(chord.open)}.`);
  if (chord.muted.length) parts.push(`Not played: ${list(chord.muted)}.`);
  return parts.join(' ');
}

const FINGER_NAMES: Record<Finger, string> = { 1: 'Index finger', 2: 'Middle finger', 3: 'Ring finger', 4: 'Little finger' };

export function fingerPlaces(chord: Chord): { finger: Finger; name: string; place: string }[] {
  const places = chord.press.map(({ finger, string, fret }) => ({ finger, place: `string ${string}, fret ${fret}` }));
  const { barre } = chord;
  if (barre) places.push({ finger: 1, place: `flat across strings ${barre.from} to ${barre.to}, fret ${barre.fret}` });
  return places.sort((a, b) => a.finger - b.finger).map((p) => ({ ...p, name: FINGER_NAMES[p.finger] }));
}

const HOW_MANY = ['', '', '', 'three', 'four', 'five'];

/** In every chord here, the strings that aren't played are the thickest ones. */
export function whatToStrum({ muted }: Chord): string {
  if (muted.length === 0) return 'Strum all six strings.';
  if (muted.length === 1) return 'Skip string 6, the thickest one.';
  return `Strum only the ${HOW_MANY[6 - muted.length]} thinnest strings.`;
}
