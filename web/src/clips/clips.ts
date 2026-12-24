import list from './clips.json';

/** A short stretch of a YouTube video that shows a real player's hand. */
export interface Clip {
  id: string;
  shows: string[];
  youtubeId: string;
  start: number;
  end?: number;
  /** True once the owner has watched it: the hand is clear and the fingers match the dots. */
  approved: boolean;
}

export const CLIPS: Clip[] = list;

export const clipsFor = (chordId: string, clips: Clip[] = CLIPS): Clip[] =>
  clips.filter((c) => c.approved && c.shows.includes(chordId));
