import { getAudio } from './context';

export type MicProblem = 'none' | 'blocked' | 'busy';

export class MicError extends Error {
  constructor(readonly kind: MicProblem) {
    super(`Microphone problem: ${kind}`);
  }
}

export interface MicStream {
  sampleRate: number;
  /** The most recent 4096 samples. */
  read(): Float32Array;
  /** Called if the microphone is unplugged. */
  onLost(callback: () => void): void;
  stop(): void;
}

const PROBLEMS: Record<string, MicProblem> = {
  NotFoundError: 'none',
  OverconstrainedError: 'none',
  NotAllowedError: 'blocked',
  SecurityError: 'blocked',
};

export async function openMic({
  devices = navigator.mediaDevices as MediaDevices | undefined,
  context,
}: { devices?: MediaDevices | undefined; context?: AudioContext } = {}): Promise<MicStream> {
  if (!devices) throw new MicError('blocked');
  let stream: MediaStream;
  try {
    // These are made for voice calls, and they distort a guitar.
    stream = await devices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    throw new MicError(PROBLEMS[(error as Error).name] ?? 'busy');
  }
  const audio = context ?? getAudio();
  const source = audio.createMediaStreamSource(stream);
  const analyser = audio.createAnalyser();
  analyser.fftSize = 4096;
  source.connect(analyser);
  const samples = new Float32Array(4096);
  return {
    sampleRate: audio.sampleRate,
    read() {
      analyser.getFloatTimeDomainData(samples);
      return samples;
    },
    onLost(callback) {
      for (const track of stream.getTracks()) track.addEventListener('ended', callback);
    },
    stop() {
      source.disconnect();
      for (const track of stream.getTracks()) track.stop();
    },
  };
}
