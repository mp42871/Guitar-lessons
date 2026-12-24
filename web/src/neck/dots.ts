import type { Chord, Finger } from '../music/chords';
import { dotPosition } from '../music/geometry';

/** One finger on the neck. Always one per finger, in finger order, so changes can be matched up. */
export interface Dot {
  finger: Finger;
  x: number;
  y: number;
  /** 0 is pressing the string, 1 is lifted. */
  lift: number;
  visible: boolean;
}

export const FINGER_COLORS: Record<Finger, string> = {
  1: '#ff7a59',
  2: '#ffd166',
  3: '#62c6f2',
  4: '#b79cf7',
};

const FINGERS: readonly Finger[] = [1, 2, 3, 4];

const unused = (finger: Finger): Dot => ({ finger, x: 0, y: 0, lift: 0, visible: false });

export function chordDots(chord: Chord): Dot[] {
  return FINGERS.map((finger) => {
    const place =
      chord.barre?.finger === finger
        ? { string: chord.barre.from, fret: chord.barre.fret }
        : chord.press.find((p) => p.finger === finger);
    return place ? { finger, ...dotPosition(place), lift: 0, visible: true } : unused(finger);
  });
}

const ease = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** The dots part of the way through a chord change. u runs from 0 to 1. */
export function tweenDots(from: Dot[], to: Dot[], u: number): Dot[] {
  if (u <= 0) return from;
  if (u >= 1) return to;
  const travel = ease(clamp((u - 0.15) / 0.7)); // lift first, move, then press
  return FINGERS.map((finger, i) => {
    const a = from[i]!;
    const b = to[i]!;
    const lift = Math.max(a.lift * clamp(1 - 4 * u), clamp(4 * u) * clamp(4 * (1 - u)));
    if (a.visible && b.visible) {
      if (a.x === b.x && a.y === b.y) return { ...b, lift: a.lift * (1 - u) };
      return { ...b, x: a.x + (b.x - a.x) * travel, y: a.y + (b.y - a.y) * travel, lift };
    }
    if (b.visible && u >= 0.5) return { ...b, lift };
    if (a.visible && u < 0.5) return { ...a, lift };
    return unused(finger);
  });
}
