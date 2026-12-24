import { midiToHz, noteName, OPEN_MIDI, STRINGS, type StringNo } from '../music/notes';

export interface Reading {
  string: StringNo;
  note: string;
  /** How far off the string is. Below 0 is too low. */
  cents: number;
}

const IN_TUNE_CENTS = 5;
const HOLD_MS = 500;
const MAX_GAP_MS = 450;

export function readTuning(hz: number, capo: number, lock?: StringNo): Reading {
  const readings = (lock ? [lock] : STRINGS).map((string) => {
    const midi = OPEN_MIDI[string] + capo;
    return { string, note: noteName(midi), cents: 1200 * Math.log2(hz / midiToHz(midi)) };
  });
  return readings.reduce((a, b) => (Math.abs(b.cents) < Math.abs(a.cents) ? b : a));
}

/** Steadies the readings, and decides when a string is in tune. */
export class TuningMeter {
  private recent: number[] = [];
  private string: StringNo | null = null;
  private goodSince: number | null = null;
  private lastTime = 0;

  add(hz: number, timeMs: number, capo: number, lock?: StringNo): Reading & { inTune: boolean } {
    const reading = readTuning(hz, capo, lock);
    if (reading.string !== this.string || timeMs - this.lastTime > MAX_GAP_MS) {
      this.recent = [];
      this.goodSince = null;
      this.string = reading.string;
    }
    this.lastTime = timeMs;
    this.recent = [...this.recent, reading.cents].slice(-5);
    const cents = this.recent.toSorted((a, b) => a - b)[Math.floor(this.recent.length / 2)]!;
    if (Math.abs(cents) > IN_TUNE_CENTS) this.goodSince = null;
    else this.goodSince ??= timeMs;
    return { ...reading, cents, inTune: this.goodSince !== null && timeMs - this.goodSince >= HOLD_MS };
  }
}
