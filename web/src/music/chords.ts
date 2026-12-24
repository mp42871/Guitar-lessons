import { OPEN_MIDI, STRINGS, type StringNo } from './notes';

export type Finger = 1 | 2 | 3 | 4;

export interface Press {
  string: StringNo;
  fret: number;
  finger: Finger;
}

export interface Barre {
  fret: number;
  from: StringNo;
  to: StringNo;
  finger: 1;
}

export interface Chord {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  /** Fingertips, thickest string first. A barre finger is in `barre` instead. */
  press: Press[];
  open: StringNo[];
  muted: StringNo[];
  barre?: Barre;
  /** The id of an easier chord to use until this one is ready. */
  easier?: string;
}

// Frets, then fingers, from string 6 to string 1. x is a string that isn't played.
const TABLE: [level: 1 | 2 | 3, id: string, frets: string, fingers: string, easier?: string][] = [
  [1, 'Em', '022000', '023000'],
  [1, 'Am', 'x02210', '002310'],
  [1, 'C', 'x32010', '032010'],
  [1, 'G', '320003', '210003'],
  [1, 'D', 'xx0232', '000132'],
  [1, 'A', 'x02220', '001230'],
  [1, 'E', '022100', '023100'],
  [2, 'Dm', 'xx0231', '000231'],
  [2, 'Fmaj7', 'xx3210', '003210'],
  [2, 'Cadd9', 'x32033', '021034'],
  [2, 'Dsus4', 'xx0233', '000134'],
  [2, 'Dsus2', 'xx0230', '000130'],
  [2, 'A7', 'x02020', '002030'],
  [2, 'E7', '020100', '020100'],
  [2, 'D7', 'xx0212', '000213'],
  [2, 'G7', '320001', '320001'],
  [2, 'C7', 'x32310', '032410'],
  [2, 'B7', 'x21202', '021304'],
  [2, 'Bm7', 'x20202', '010203'],
  [3, 'F', '133211', '134211', 'Fmaj7'],
  [3, 'Bm', 'x24432', '013421', 'Bm7'],
];

function parse([level, id, frets, fingers, easier]: (typeof TABLE)[number]): Chord {
  const chord: Chord = { id, name: id, level, press: [], open: [], muted: [] };
  if (easier) chord.easier = easier;
  const first = STRINGS.filter((_, i) => fingers[i] === '1');
  const barred = first.length > 1;
  STRINGS.forEach((string, i) => {
    if (frets[i] === 'x') chord.muted.push(string);
    else if (frets[i] === '0') chord.open.push(string);
    else if (!(barred && fingers[i] === '1')) {
      chord.press.push({ string, fret: Number(frets[i]), finger: Number(fingers[i]) as Finger });
    }
  });
  if (barred) {
    const fret = Number(frets[STRINGS.indexOf(first[0]!)]);
    chord.barre = { fret, from: first[0]!, to: first.at(-1)!, finger: 1 };
  }
  return chord;
}

export const CHORDS: Chord[] = TABLE.map(parse);

export function chordById(id: string): Chord {
  const chord = CHORDS.find((c) => c.id === id);
  if (!chord) throw new Error(`There is no chord called ${id}`);
  return chord;
}

/** What rings when the chord is strummed, thickest string first. */
export function soundingNotes(chord: Chord): { string: StringNo; midi: number }[] {
  return STRINGS.filter((s) => !chord.muted.includes(s)).map((string) => {
    const fret = chord.press.find((p) => p.string === string)?.fret ?? 0;
    const { barre } = chord;
    const barred = barre && string <= barre.from && string >= barre.to ? barre.fret : 0;
    return { string, midi: OPEN_MIDI[string] + Math.max(fret, barred) };
  });
}
