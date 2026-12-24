import { useCallback, useEffect, useRef, useState } from 'react';
import { averageTap, MAX_BEATS, MAX_BPM, Metronome, MIN_BPM } from '../audio/metronome';
import { getAudio } from '../audio/context';

export function MetronomePage() {
  const [metronome] = useState(() => new Metronome());
  const [bpm, setBpm] = useState(metronome.bpm);
  const [beatsPerBar, setBeatsPerBar] = useState(metronome.beatsPerBar);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const taps = useRef<number[]>([]);

  const change = (value: number) => {
    metronome.setBpm(value);
    setBpm(metronome.bpm);
  };
  const toggle = useCallback(() => {
    if (metronome.running) {
      metronome.stop();
      setBeat(null);
    } else metronome.start(bpm, beatsPerBar);
    setRunning(metronome.running);
  }, [metronome, bpm, beatsPerBar]);

  useEffect(() => {
    // Beats are announced a moment early, so the light waits for the sound
    const waiting = new Set<ReturnType<typeof setTimeout>>();
    const stopListening = metronome.onBeat((number, time) => {
      const timer = setTimeout(() => {
        waiting.delete(timer);
        if (!metronome.running) return;
        setBeat(number);
        setCount((c) => c + 1);
      }, Math.max(0, (time - getAudio().currentTime) * 1000));
      waiting.add(timer);
    });
    return () => {
      stopListening();
      waiting.forEach(clearTimeout);
      metronome.stop();
      setRunning(false);
    };
  }, [metronome]);

  // Someone moving around with Tab expects the space bar to press the button they're on.
  // After a mouse click, it should start and stop the beat.
  const tabbing = useRef(false);
  useEffect(() => {
    const onPointer = () => (tabbing.current = false);
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Tab') tabbing.current = true;
      if (event.code !== 'Space' || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest('select') || (tabbing.current && target.closest('a, button'))) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  function tap() {
    taps.current = [...taps.current, performance.now()].slice(-4);
    const tempo = averageTap(taps.current);
    if (tempo) change(tempo);
  }

  return (
    <div className="page metronome">
      <h1>Metronome</h1>
      <ol className="beats" data-beats={count} aria-label={`${beatsPerBar} beats in a bar`}>
        {Array.from({ length: beatsPerBar }, (_, i) => (
          <li key={i} data-on={beat === i}>
            {i + 1}
          </li>
        ))}
      </ol>
      <div className="tempo">
        <button type="button" className="round" aria-label="Slower" onClick={() => change(bpm - 1)}>
          −
        </button>
        <p>
          <b className="display">{bpm}</b>
          <span className="soft">beats a minute</span>
        </p>
        <button type="button" className="round" aria-label="Faster" onClick={() => change(bpm + 1)}>
          +
        </button>
      </div>
      <input type="range" aria-label="Tempo" min={MIN_BPM} max={MAX_BPM} value={bpm} onChange={(e) => change(Number(e.target.value))} />
      <div className="actions">
        <button type="button" className="go big" onClick={toggle}>
          {running ? 'Stop' : 'Start'}
        </button>
        <button type="button" className="quiet" onClick={tap}>
          Tap
        </button>
        <label className="inline">
          Beats per bar
          <select
            value={beatsPerBar}
            onChange={(e) => {
              const beats = Number(e.target.value);
              setBeatsPerBar(beats);
              if (metronome.running) metronome.start(bpm, beats);
            }}
          >
            {Array.from({ length: MAX_BEATS }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="soft">Press the space bar to start and stop. To match a song, press Tap along with it a few times.</p>
    </div>
  );
}
