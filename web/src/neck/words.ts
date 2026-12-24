import type { Chord } from '../music/chords';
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
