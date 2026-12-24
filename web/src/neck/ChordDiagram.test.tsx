// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { CHORDS, chordById } from '../music/chords';
import { ChordDiagram } from './ChordDiagram';

afterEach(cleanup);
const draw = (id: string, leftHanded = false) =>
  render(<ChordDiagram chord={chordById(id)} leftHanded={leftHanded} />).container;
const x = (el: Element | null) => Number(el!.getAttribute('data-x'));

test('G shows three numbered dots and three open strings', () => {
  const c = draw('G');
  expect([...c.querySelectorAll('[data-finger]')].map((d) => d.textContent)).toEqual(['2', '1', '3']);
  expect(c.querySelectorAll('[data-open]')).toHaveLength(3);
  expect(c.querySelectorAll('[data-muted]')).toHaveLength(0);
});

test('D shows two strings that are not played', () => {
  expect(draw('D').querySelectorAll('[data-muted]')).toHaveLength(2);
});

test('F shows its barre as one bar', () => {
  const c = draw('F');
  expect(c.querySelectorAll('[data-barre]')).toHaveLength(1);
  expect(c.querySelector('[data-barre]')!.textContent).toBe('1');
});

test('right-handed: string 6 is on the left. Left-handed: on the right, with readable numbers', () => {
  const right = draw('G').cloneNode(true) as Element;
  expect(x(right.querySelector('[data-finger="2"]'))).toBeLessThan(x(right.querySelector('[data-finger="3"]')));
  cleanup();
  const left = draw('G', true);
  expect(x(left.querySelector('[data-finger="2"]'))).toBeGreaterThan(x(left.querySelector('[data-finger="3"]')));
  expect(left.innerHTML).not.toContain('scale(-1');
});

test('says the whole chord in words for screen readers', () => {
  draw('C');
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
    'C chord. Finger 3: string 5, fret 3. Finger 2: string 4, fret 2. Finger 1: string 2, fret 1. ' +
      'Open: strings 3 and 1. Not played: string 6.',
  );
});

test('every chord can be drawn', () => {
  for (const c of CHORDS) {
    draw(c.id);
    cleanup();
  }
});
