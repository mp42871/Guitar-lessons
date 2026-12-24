/** Strings are numbered as players do: 1 is the thinnest, 6 is the thickest. */
export type StringNo = 1 | 2 | 3 | 4 | 5 | 6;

/** Thickest to thinnest: the order a downward strum hits them. */
export const STRINGS: readonly StringNo[] = [6, 5, 4, 3, 2, 1];

/** MIDI note numbers of the open strings in standard tuning. */
export const OPEN_MIDI: Record<StringNo, number> = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export const noteName = (midi: number): string => NAMES[((midi % 12) + 12) % 12]!;
