import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useProfile } from '../app/session';
import { getAudio } from '../audio/context';
import { loadSamples, playNote, strum } from '../audio/sampler';
import { ClipPlayer } from '../clips/ClipPlayer';
import { clipsFor } from '../clips/clips';
import { type Chord, CHORDS, soundingNotes } from '../music/chords';
import type { StringNo } from '../music/notes';
import { ChordDiagram } from '../neck/ChordDiagram';
import { FINGER_COLORS } from '../neck/dots';
import { Neck3D } from '../neck/Neck3D';
import type { NeckView } from '../neck/scene';
import { fingerPlaces, whatToStrum } from '../neck/words';
import { Problem } from '../ui/Dialog';

const GROUPS = [
  [1, 'First chords'],
  [2, 'Next chords'],
  [3, 'Barre chords'],
] as const;
const VIEWS: [NeckView, string][] = [
  ['front', 'From the front'],
  ['player', 'As you play'],
  ['angled', 'Angled'],
];
const SPEEDS = [
  { speed: 0.5, text: '½×', label: '½× half speed' },
  { speed: 0.75, text: '¾×', label: '¾× three-quarter speed' },
  { speed: 1, text: '1×', label: '1× full speed' },
];
const FIRST = CHORDS.find((c) => c.id === 'G')!;

export function Chords() {
  const { id } = useParams();
  const chord = CHORDS.find((c) => c.id === id) ?? FIRST;
  return (
    <div className="page chords">
      <nav className="chord-list" aria-label="Chords">
        {GROUPS.map(([level, title]) => (
          <section key={level}>
            <h2>{title}</h2>
            <ul>
              {CHORDS.filter((c) => c.level === level).map((c) => (
                <li key={c.id}>
                  <Link to={`/chords/${c.id}`} aria-current={c === chord ? 'page' : undefined} preventScrollReset>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <ChordView chord={chord} />
    </div>
  );
}

function ChordView({ chord }: { chord: Chord }) {
  const { leftHanded } = useProfile();
  const [view, setView] = useState<NeckView>('front');
  const [ringing, setRinging] = useState<StringNo[]>();
  const [speed, setSpeed] = useState(0.5);
  const [otherId, setOtherId] = useState('');
  const [away, setAway] = useState(false); // showing the other chord
  const [error, setError] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const other = CHORDS.find((c) => c.id === otherId && c !== chord) ?? CHORDS.find((c) => c.level === 1 && c !== chord)!;
  const shown = away ? other : chord;
  const changeMs = 900 / speed;

  const stopTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => {
    setAway(false);
    setError('');
    return stopTimers;
  }, [chord]);

  async function sound(play: () => Promise<void>) {
    setError('');
    try {
      await play();
    } catch {
      setError("The sound didn't load. Try again.");
    }
  }
  const hear = () =>
    sound(async () => {
      await strum(shown);
      setRinging(soundingNotes(shown).map((n) => n.string));
    });
  const hearEach = () =>
    sound(async () => {
      await loadSamples();
      stopTimers();
      const begin = getAudio().currentTime + 0.05;
      soundingNotes(shown).forEach(({ string, midi }, i) => {
        void playNote(midi, begin + i * 0.6);
        timers.current.push(setTimeout(() => setRinging([string]), 50 + i * 600));
      });
    });
  function showChange() {
    stopTimers();
    setAway(true);
    timers.current.push(setTimeout(() => setAway(false), changeMs + 1300));
  }

  return (
    <div className="chord-view">
      <div className="top">
        <h1>{chord.name}</h1>
        <p>{whatToStrum(chord)}</p>
        <div className="actions">
          <button type="button" className="go" onClick={hear}>
            Hear it
          </button>
          <button type="button" className="quiet" onClick={hearEach}>
            Hear each string
          </button>
        </div>
      </div>
      <Problem text={error} />
      {chord.easier && (
        <p className="easier">
          This one is hard on the hand, and that's normal. <Link to={`/chords/${chord.easier}`}>Start with {chord.easier}</Link>
        </p>
      )}
      <div className="neck-frame">
        <Neck3D chord={shown} leftHanded={leftHanded} view={view} ringing={ringing} changeMs={changeMs} />
        <p className="showing display" aria-hidden="true">
          {shown.name}
        </p>
        <div className="segments" role="group" aria-label="View">
          {VIEWS.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="change">
        <label className="inline">
          Change to
          <select
            value={other.id}
            onChange={(e) => {
              stopTimers();
              setAway(false);
              setOtherId(e.target.value);
            }}
          >
            {CHORDS.filter((c) => c !== chord).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="segments" role="group" aria-label="Speed of the change">
          {SPEEDS.map((s) => (
            <button key={s.speed} type="button" aria-label={s.label} aria-pressed={speed === s.speed} onClick={() => setSpeed(s.speed)}>
              {s.text}
            </button>
          ))}
        </div>
        <button type="button" className="quiet" onClick={showChange}>
          Show the change
        </button>
      </div>
      <div className="low">
        <ChordDiagram chord={chord} leftHanded={leftHanded} />
        <ul className="fingers">
          {fingerPlaces(chord).map(({ finger, name, place }) => (
            <li key={finger}>
              <i style={{ background: FINGER_COLORS[finger] }}>{finger}</i>
              {name}: {place}
            </li>
          ))}
        </ul>
        <ClipPlayer clips={clipsFor(chord.id)} leftHanded={leftHanded} />
      </div>
    </div>
  );
}
