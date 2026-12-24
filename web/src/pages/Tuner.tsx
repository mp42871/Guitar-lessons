import { useCallback, useEffect, useRef, useState } from 'react';
import { MicError, type MicProblem, type MicStream, openMic } from '../audio/mic';
import { detectPitch } from '../audio/pitch';
import { playNote } from '../audio/sampler';
import { type Reading, TuningMeter } from '../audio/tuning';
import { noteName, OPEN_MIDI, STRINGS, type StringNo } from '../music/notes';

const MESSAGES: Record<MicProblem, string> = {
  none: 'No microphone found. Plug in a USB mic or webcam, then try again.',
  blocked:
    'The microphone is blocked. In Windows, open Settings, then Privacy & security, then Microphone, and let desktop apps use it. ' +
    "Then allow it in the browser's address bar.",
  busy: 'Another app is using the microphone. Close it, then try again.',
};
const QUIET_MS = 1500;
/** How long one of the app's own notes rings. */
const NOTE_MS = 3000;

type Shown = Reading & { inTune: boolean };

export function TunerPage() {
  // Without a click on this page first, the browser keeps sound switched off
  const [listening, setListening] = useState(() => navigator.userActivation?.hasBeenActive ?? false);
  const [problem, setProblem] = useState<MicProblem | null>(null);
  const [lock, setLock] = useState<StringNo | null>(null);
  const [capo, setCapo] = useState(0);
  const [reading, setReading] = useState<Shown | null>(null);
  const [soundFailed, setSoundFailed] = useState(false);
  const choice = useRef({ lock, capo });
  choice.current = { lock, capo };
  // While the app plays a note, the microphone would hear it and call it in tune
  const [playing, setPlaying] = useState(false);
  const playingNow = useRef(false);
  playingNow.current = playing;
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(noteTimer.current), []);

  useEffect(() => {
    if (!listening) return;
    let closed = false;
    let mic: MicStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const fail = (kind: MicProblem) => {
      if (closed) return;
      setProblem(kind);
      setListening(false);
    };
    openMic().then(
      (opened) => {
        if (closed) return opened.stop();
        mic = opened;
        mic.onLost(() => fail('none'));
        const meter = new TuningMeter();
        let heardAt = 0;
        timer = setInterval(() => {
          if (playingNow.current) return;
          const pitch = detectPitch(opened.read(), opened.sampleRate);
          const now = performance.now();
          if (pitch) {
            heardAt = now;
            setReading(meter.add(pitch.hz, now, choice.current.capo, choice.current.lock ?? undefined));
          } else if (now - heardAt > QUIET_MS) setReading(null);
        }, 60);
      },
      (error: unknown) => fail(error instanceof MicError ? error.kind : 'busy'),
    );
    return () => {
      closed = true;
      clearInterval(timer);
      mic?.stop();
      setReading(null);
    };
  }, [listening]);

  const listen = useCallback(() => {
    setProblem(null);
    setListening(true);
  }, []);
  const pickString = (string: StringNo) => {
    setLock(string);
    setSoundFailed(false);
    setReading(null);
    setPlaying(true);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setPlaying(false), NOTE_MS);
    playNote(OPEN_MIDI[string] + capo).catch(() => {
      setSoundFailed(true);
      setPlaying(false);
    });
  };

  return (
    <div className="page tuner">
      <h1>Tuner</h1>
      {problem ? (
        <div className="panel" role="alert">
          <p>{MESSAGES[problem]}</p>
          <button type="button" className="go" onClick={listen}>
            Try again
          </button>
        </div>
      ) : listening ? (
        <Meter reading={reading} playing={playing} />
      ) : (
        <div className="panel">
          <p>The tuner listens through your microphone. Nothing is recorded.</p>
          <button type="button" className="go" onClick={listen}>
            Start listening
          </button>
        </div>
      )}
      <div className="tuner-strings" role="group" aria-label="Which string">
        <button type="button" aria-pressed={lock === null} onClick={() => setLock(null)}>
          Auto
        </button>
        {STRINGS.map((s) => {
          const note = noteName(OPEN_MIDI[s] + capo);
          const active = (lock ?? reading?.string) === s;
          return (
            <button key={s} type="button" aria-pressed={lock === s} data-heard={active} onClick={() => pickString(s)}>
              <b className="display">{note}</b>
              <small>String {s}{s === 6 ? ', thickest' : s === 1 ? ', thinnest' : ''}</small>
            </button>
          );
        })}
      </div>
      {soundFailed && <p className="problem" role="alert">The sound didn't load. Try again.</p>}
      <div className="tuner-foot">
        <p className="soft">Auto works out which string you're playing. Press a string to hear its note and tune only that one.</p>
        <label className="inline">
          Capo
          <select value={capo} onChange={(e) => setCapo(Number(e.target.value))}>
            <option value={0}>None</option>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                Fret {n}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function Meter({ reading, playing }: { reading: Shown | null; playing: boolean }) {
  const cents = reading ? Math.max(-50, Math.min(50, reading.cents)) : 0;
  const close = reading !== null && Math.abs(reading.cents) <= 5;
  const words = !reading
    ? playing
      ? 'Listen, then play yours'
      : 'Play one string'
    : reading.inTune
      ? 'In tune'
      : close
        ? 'Nearly there, let it ring'
        : reading.cents < 0
          ? 'Too low, tighten'
          : 'Too high, loosen';
  return (
    <div className="meter" data-tuned={reading?.inTune ?? false} data-quiet={!reading}>
      <p className="note display" data-testid="note">
        {reading?.note ?? '–'}
      </p>
      <div className="scale" aria-hidden="true">
        <span className="flat">Low</span>
        <span className="target" />
        <span className="sharp">High</span>
        <svg className="marker" viewBox="0 0 100 112" style={{ left: `${50 + cents}%` }}>
          <path d="M50 108C38 108 6 48 4 26 2 8 22 3 50 3s48 5 46 23c-2 22-34 82-46 82Z" />
          {reading?.inTune && <path className="tick" d="m30 42 15 15 27-29" />}
        </svg>
      </div>
      <p className="words" role="status">
        {words}
      </p>
    </div>
  );
}
