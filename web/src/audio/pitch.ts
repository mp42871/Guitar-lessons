const MIN_HZ = 60;
const MAX_HZ = 700;
const THRESHOLD = 0.12;
const QUIET = 10 ** (-55 / 20);

/** Finds the note in a short piece of sound with the YIN method, or null if there isn't a clear one. */
export function detectPitch(samples: Float32Array, sampleRate: number): { hz: number; clarity: number } | null {
  let energy = 0;
  for (const v of samples) energy += v * v;
  if (Math.sqrt(energy / samples.length) < QUIET) return null;

  const minLag = Math.floor(sampleRate / MAX_HZ);
  const maxLag = Math.ceil(sampleRate / MIN_HZ);
  const window = samples.length - maxLag - 1;
  if (window < maxLag) return null;

  // How different the sound is from itself, shifted by each lag, compared with the shorter lags
  const difference = new Float32Array(maxLag + 2).fill(1);
  let total = 0;
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < window; i++) {
      const d = samples[i]! - samples[i + lag]!;
      sum += d * d;
    }
    total += sum;
    difference[lag] = total > 0 ? (sum * lag) / total : 1;
  }

  for (let lag = minLag; lag <= maxLag; lag++) {
    if (difference[lag]! >= THRESHOLD) continue;
    while (lag < maxLag && difference[lag + 1]! < difference[lag]!) lag++;
    const [before, here, after] = [difference[lag - 1]!, difference[lag]!, difference[lag + 1]!];
    const curve = before - 2 * here + after;
    const exact = lag + (curve > 0 ? (before - after) / (2 * curve) : 0);
    return { hz: sampleRate / exact, clarity: 1 - here };
  }
  return null;
}
