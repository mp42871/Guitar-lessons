import { expect, test } from 'vitest';
import { CHORDS } from '../music/chords';
import { CLIPS, clipsFor, type Clip } from './clips';

const clip = (id: string, changes: Partial<Clip> = {}): Clip => ({
  id, shows: ['G'], youtubeId: 'abcdefghijk', start: 0, approved: true, ...changes,
});

test('only clips the owner has checked are shown, in order', () => {
  const all = [clip('a', { approved: false }), clip('b'), clip('c', { shows: ['C'] }), clip('d')];
  expect(clipsFor('G', all).map((c) => c.id)).toEqual(['b', 'd']);
  expect(clipsFor('Em', all)).toEqual([]);
});

test('the clip list is well formed', () => {
  const ids = new Set(CHORDS.map((c) => c.id));
  expect(new Set(CLIPS.map((c) => c.id)).size).toBe(CLIPS.length);
  for (const c of CLIPS) {
    expect(c.youtubeId).toMatch(/^[\w-]{11}$/);
    expect(c.shows.length).toBeGreaterThan(0);
    for (const shown of c.shows) expect(ids).toContain(shown);
    if (c.end !== undefined) expect(c.end).toBeGreaterThan(c.start);
  }
});

test('each first chord has a clip and a backup to check', () => {
  for (const chord of CHORDS.filter((c) => c.level === 1)) {
    expect(CLIPS.filter((c) => c.shows.includes(chord.id)).length).toBeGreaterThanOrEqual(2);
  }
});
