import { getAudio } from './context';

export const MIN_BPM = 40;
export const MAX_BPM = 208;
export const MAX_BEATS = 12;
const AHEAD = 0.1; // seconds

export interface Beat {
  time: number;
  accent: boolean;
}

export interface MetronomeParts {
  now(): number;
  click(time: number, accent: boolean): void;
  every25ms(callback: () => void): () => void;
}

const limit = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v)));

export function beatTimes(startTime: number, bpm: number, beatsPerBar: number, count: number): Beat[] {
  return Array.from({ length: count }, (_, i) => ({
    time: startTime + (i * 60) / bpm,
    accent: i % beatsPerBar === 0,
  }));
}

/** The tempo of the last few taps (times in milliseconds), or null if there aren't enough yet. */
export function averageTap(taps: number[]): number | null {
  let recent = taps.slice(-4);
  for (let i = recent.length - 1; i > 0; i--) {
    if (recent[i]! - recent[i - 1]! > 2000) {
      recent = recent.slice(i);
      break;
    }
  }
  if (recent.length < 2) return null;
  const gap = (recent.at(-1)! - recent[0]!) / (recent.length - 1);
  return limit(60000 / gap, MIN_BPM, MAX_BPM);
}

export class Metronome {
  bpm = 80;
  beatsPerBar = 4;
  private next: { time: number; beat: number } | null = null;
  private last = 0;
  private stopTimer: (() => void) | null = null;
  private listeners = new Set<(beat: number, time: number) => void>();

  constructor(private parts: MetronomeParts = realParts()) {}

  get running(): boolean {
    return this.next !== null;
  }

  start(bpm: number, beatsPerBar: number): void {
    this.beatsPerBar = limit(beatsPerBar, 1, MAX_BEATS);
    if (this.next) {
      this.next.beat %= this.beatsPerBar;
      this.setBpm(bpm);
      return;
    }
    this.bpm = limit(bpm, MIN_BPM, MAX_BPM);
    this.next = { time: this.parts.now() + 0.05, beat: 0 };
    this.stopTimer = this.parts.every25ms(() => this.schedule());
    this.schedule();
  }

  stop(): void {
    this.stopTimer?.();
    this.stopTimer = null;
    this.next = null;
  }

  setBpm(bpm: number): void {
    if (!Number.isFinite(bpm)) return;
    this.bpm = limit(bpm, MIN_BPM, MAX_BPM);
    if (this.next && this.last) {
      this.next.time = Math.max(this.last + 60 / this.bpm, this.parts.now());
    }
  }

  /** Called a moment before each beat sounds; `time` is when it will. Returns a way to stop listening. */
  onBeat(callback: (beat: number, time: number) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private schedule(): void {
    const now = this.parts.now();
    if (this.next && this.next.time < now - AHEAD) this.next.time = now; // the computer was asleep
    while (this.next && this.next.time < now + AHEAD) {
      const { time, beat } = this.next;
      this.parts.click(time, beat === 0);
      for (const listener of this.listeners) listener(beat, time);
      this.last = time;
      this.next = { time: time + 60 / this.bpm, beat: (beat + 1) % this.beatsPerBar };
    }
  }
}

function realParts(): MetronomeParts {
  return {
    now: () => getAudio().currentTime,
    click(time, accent) {
      const audio = getAudio();
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = accent ? 1568 : 1046;
      volume.gain.setValueAtTime(accent ? 0.5 : 0.3, time);
      volume.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      tone.connect(volume).connect(audio.destination);
      tone.start(time);
      tone.stop(time + 0.06);
    },
    every25ms(callback) {
      const worker = new Worker(new URL('./timerWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = callback;
      return () => worker.terminate();
    },
  };
}
