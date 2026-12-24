import type { StringNo } from './notes';

/**
 * Real guitar measurements in centimetres. The nut is at x = 0 and the body is toward -x.
 * The thickest string is at the top (+y), as the player's listener sees a right-handed guitar.
 */
export const SCALE = 64.5;

/** How far behind the fret wire a fingertip sits. */
export const FRET_BACK = 0.92;

export const fretX = (fret: number): number => -SCALE * (1 - 2 ** (-fret / 12));

const taper = (x: number): number => Math.max(0, -x) / (SCALE / 2);

/** Half the width of the fretboard, and of the six strings, at x. */
export const halfWidth = (x: number): number => (4.35 + Math.min(taper(x), 1.4)) / 2;
const halfSpread = (x: number): number => (3.55 + 0.75 * taper(x)) / 2;

export const stringY = (string: number, x: number): number => halfSpread(x) * ((string - 1) / 2.5 - 1);

export function dotPosition(p: { string: StringNo; fret: number }): { x: number; y: number } {
  const x = fretX(p.fret) + FRET_BACK;
  return { x, y: stringY(p.string, x) };
}
