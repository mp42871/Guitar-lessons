import { useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../app/session';
import { AddPerson } from '../ui/AddPerson';
import { Strings } from '../ui/Strings';

const FRETS = [
  ['/tuner', 'Tuner', 'Get all six strings right'],
  ['/metronome', 'Metronome', 'Keep a steady beat'],
  ['/chords', 'Chords', 'See, hear and try 21 chords'],
] as const;

export function Home() {
  const { me, people } = useSession();
  const [adding, setAdding] = useState(false);
  const alone = me.isParent && people.length === 1;
  return (
    <div className="home">
      <div className="hello">
        <h1>Hi, {me.name}</h1>
        {alone ? (
          <div>
            <p>Who else will play? Everyone gets their own profile, so nobody's settings get mixed up.</p>
            <button type="button" className="go" onClick={() => setAdding(true)}>
              Add a person
            </button>
          </div>
        ) : (
          <p>Tune up first. It takes a minute or two, and everything sounds better after.</p>
        )}
      </div>
      <div className="board">
        <div className="nut" />
        <Strings />
        {FRETS.map(([to, title, text]) => (
          <Link key={to} to={to} className="fret" aria-label={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </Link>
        ))}
        <div className="fret empty">
          <span className="inlay" />
        </div>
      </div>
      <p className="next">Lessons, daily practice and your songs will take the next frets as they're built.</p>
      {adding && <AddPerson onClose={() => setAdding(false)} />}
    </div>
  );
}
