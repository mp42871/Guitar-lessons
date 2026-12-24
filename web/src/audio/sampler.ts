import { type Chord, soundingNotes } from '../music/chords';
import type { StringNo } from '../music/notes';
import { getAudio } from './context';

export interface Sample {
  midi: number;
  file: string;
}

const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** One recorded note every three half-steps, from E2 to E5. */
export const SAMPLES: Sample[] = Array.from({ length: 13 }, (_, i) => {
  const midi = 40 + 3 * i;
  return { midi, file: `${FLAT_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}` };
});

export function nearestSample(midi: number): Sample & { playbackRate: number } {
  const best = SAMPLES.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
  return { ...best, playbackRate: 2 ** ((midi - best.midi) / 12) };
}

export type Direction = 'down' | 'up';

export function strumNotes(
  chord: Chord,
  direction: Direction,
  spread: number,
): { string: StringNo; midi: number; delay: number }[] {
  const notes = soundingNotes(chord);
  if (direction === 'up') notes.reverse();
  return notes.map((n, i) => ({ ...n, delay: i * spread }));
}

const buffers = new Map<string, Promise<AudioBuffer>>();

function load(file: string): Promise<AudioBuffer> {
  let buffer = buffers.get(file);
  if (!buffer) {
    buffer = fetch(`/samples/${file}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(`The sound ${file} is missing`);
        return r.arrayBuffer();
      })
      .then((data) => getAudio().decodeAudioData(data));
    buffer.catch(() => buffers.delete(file)); // try again next time
    buffers.set(file, buffer);
  }
  return buffer;
}

/** Get every sound ready, so the first strum isn't late. */
export const loadSamples = (): Promise<unknown> => Promise.all(SAMPLES.map((s) => load(s.file)));

function start(buffer: AudioBuffer, playbackRate: number, when: number, gain: number): void {
  const audio = getAudio();
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = playbackRate;
  const volume = audio.createGain();
  volume.gain.value = gain;
  source.connect(volume).connect(audio.destination);
  source.start(when);
}

export async function playNote(midi: number, when?: number, gain = 0.8): Promise<void> {
  const sample = nearestSample(midi);
  const buffer = await load(sample.file);
  start(buffer, sample.playbackRate, Math.max(when ?? 0, getAudio().currentTime), gain);
}

export async function strum(
  chord: Chord,
  { direction = 'down', when, spread = 0.022 }: { direction?: Direction; when?: number; spread?: number } = {},
): Promise<void> {
  const notes = strumNotes(chord, direction, spread);
  const ready = await Promise.all(
    notes.map(async (n) => {
      const sample = nearestSample(n.midi);
      return { ...n, ...sample, buffer: await load(sample.file) };
    }),
  );
  const begin = Math.max(when ?? 0, getAudio().currentTime + 0.01);
  for (const n of ready) start(n.buffer, n.playbackRate, begin + n.delay, 0.5);
}
