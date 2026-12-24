import { describe, expect, test } from 'vitest';
import { CHORDS, chordById } from '../music/chords';
import { dotPosition, fretX, stringY } from '../music/geometry';
import { chordDots, DOT_SIZE, tweenDots } from './dots';

const dot = (dots: ReturnType<typeof chordDots>, finger: number) => dots.find((d) => d.finger === finger)!;

test.each(CHORDS.map((c) => [c.id, c] as const))('%s: each dot is on its string and fret', (_id, chord) => {
  const dots = chordDots(chord);
  expect(dots.map((d) => d.finger)).toEqual([1, 2, 3, 4]);
  const placed = chord.press.map((p) => ({ finger: p.finger as number, string: p.string, fret: p.fret }));
  if (chord.barre) placed.push({ finger: 1, string: chord.barre.from, fret: chord.barre.fret });
  for (const p of placed) {
    const d = dot(dots, p.finger);
    expect(d).toMatchObject({ lift: 0, visible: true });
    expect(d.y).toBeCloseTo(stringY(p.string, d.x), 6);
    expect(d.x).toBeGreaterThan(fretX(p.fret) + 0.3); // behind its fret wire...
    expect(d.x).toBeLessThan(fretX(p.fret - 1) - 0.3); // ...and in front of the one before
  }
  expect(dots.filter((d) => d.visible)).toHaveLength(placed.length);
});

test.each(CHORDS.map((c) => [c.id, c] as const))('%s: no dot covers another', (_id, chord) => {
  const dots = chordDots(chord).filter((d) => d.visible);
  for (const a of dots) for (const b of dots) {
    if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(DOT_SIZE);
  }
});

test('a finger with no neighbour sits right behind the fret', () => {
  expect(dot(chordDots(chordById('C')), 3)).toMatchObject(dotPosition({ string: 5, fret: 3 }));
});

const FIRST = CHORDS.filter((c) => c.level === 1);
describe.each(FIRST.flatMap((a) => FIRST.filter((b) => b !== a).map((b) => [a.id, b.id] as const)))('%s to %s', (a, b) => {
  const from = chordDots(chordById(a));
  const to = chordDots(chordById(b));

  test('starts and ends exactly on the chords', () => {
    expect(tweenDots(from, to, 0)).toEqual(from);
    expect(tweenDots(from, to, 1)).toEqual(to);
  });

  test('lifts only the fingers that move', () => {
    const half = tweenDots(from, to, 0.5);
    for (const f of [1, 2, 3]) {
      const [s, m, e] = [dot(from, f), dot(half, f), dot(to, f)];
      if (s.visible && e.visible) {
        const stays = Math.abs(s.x - e.x) < 1.5 && Math.abs(s.y - e.y) < 0.3; // same string and fret
        if (stays) expect(m.lift).toBe(0);
        else expect(m.lift).toBeGreaterThan(0.5);
      }
    }
  });
});

test('a finger that joins appears at its place, lifted, and never slides in from elsewhere', () => {
  const from = chordDots(chordById('Em')); // no finger 1
  const to = chordDots(chordById('C'));
  expect(dot(tweenDots(from, to, 0.2), 1).visible).toBe(false);
  const joining = dot(tweenDots(from, to, 0.7), 1);
  expect(joining).toMatchObject({ visible: true, x: dot(to, 1).x, y: dot(to, 1).y });
  expect(joining.lift).toBeGreaterThan(0.5);
});

test('a finger that leaves lifts where it is, then goes', () => {
  const from = chordDots(chordById('C'));
  const to = chordDots(chordById('Em'));
  expect(dot(tweenDots(from, to, 0.3), 1)).toMatchObject({ visible: true, lift: 1, x: dot(from, 1).x });
  expect(dot(tweenDots(from, to, 0.7), 1).visible).toBe(false);
});

test('changing direction halfway carries on from where the dots are', () => {
  const half = tweenDots(chordDots(chordById('G')), chordDots(chordById('C')), 0.5);
  expect(tweenDots(half, chordDots(chordById('D')), 0)).toEqual(half);
});

test('from Am to C, fingers 1 and 2 stay down', () => {
  const half = tweenDots(chordDots(chordById('Am')), chordDots(chordById('C')), 0.5);
  expect([1, 2, 3].map((f) => dot(half, f).lift > 0)).toEqual([false, false, true]);
});
