import { type FormEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import type { Profile } from '../app/session';
import { tab } from '../app/tab';
import { Avatar, PICK } from '../ui/avatars';
import { Dialog, Problem } from '../ui/Dialog';
import { PinField } from '../ui/PinField';
import { Strings } from '../ui/Strings';

interface Props {
  people: Profile[];
  onSignedIn(me: Profile): void;
  explain(error: unknown): string;
}

const RING_MS = 550;

export function WhosPlaying({ people, onSignedIn, explain }: Props) {
  const [asking, setAsking] = useState<{ person: Profile; adding: boolean } | null>(null);
  const [ringing, setRinging] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const parent = people.find((p) => p.isParent);

  async function enter(person: Profile, adding: boolean, pin: string | null) {
    const me = await api.post<Profile>('/session', { profileId: person.id, pin });
    tab.signIn();
    setAsking(null);
    if (adding) navigate('/settings', { state: { add: true } });
    else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRinging(true);
      await new Promise((done) => setTimeout(done, RING_MS));
    }
    onSignedIn(me);
  }
  function choose(person: Profile, adding = false) {
    setError('');
    if (person.hasPin) setAsking({ person, adding });
    else enter(person, adding, null).catch((e: unknown) => setError(explain(e)));
  }

  return (
    <main className="who">
      <h1>Who's playing?</h1>
      <Problem text={error} />
      <div className="people">
        <Strings ringing={ringing} />
        {people.map((p) => (
          <button key={p.id} type="button" className="person" onClick={() => choose(p)}>
            <Avatar id={p.avatar} />
            <span>{p.name}</span>
            {p.hasPin && <small>Has a PIN</small>}
          </button>
        ))}
        {parent && (
          <button type="button" className="person add" onClick={() => choose(parent, true)}>
            <svg className="pick" viewBox="0 0 100 112" aria-hidden="true">
              <path d={PICK} fill="var(--night)" stroke="var(--soft)" strokeWidth="2.500" strokeDasharray="7 6" />
              <path d="M50 30v36M32 48h36" stroke="var(--soft)" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span>Add a person</span>
          </button>
        )}
      </div>
      {asking && (
        <AskPin
          title={asking.adding ? 'A parent can add people' : `Welcome back, ${asking.person.name}`}
          label={asking.adding ? "Parent's PIN" : 'PIN'}
          isParent={asking.person.isParent}
          onPin={(pin) => enter(asking.person, asking.adding, pin)}
          explain={explain}
          onClose={() => setAsking(null)}
        />
      )}
    </main>
  );
}

interface AskPinProps {
  title: string;
  label: string;
  isParent: boolean;
  onPin(pin: string): Promise<void>;
  explain(error: unknown): string;
  onClose(): void;
}

function AskPin({ title, label, isParent, onPin, explain, onClose }: AskPinProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await onPin(pin);
    } catch (e) {
      setError(explain(e));
      setPin('');
      input.current?.focus();
    }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <PinField label={label} value={pin} onChange={setPin} required autoFocus inputRef={input} />
        <Problem text={error} />
        <div className="actions">
          <button className="go">Play</button>
          <button type="button" className="quiet" onClick={onClose}>
            Back
          </button>
        </div>
        <details>
          <summary>Forgot the PIN?</summary>
          <p>
            {isParent
              ? "It can be removed with the app's reset-pin command. The steps are under “Forgotten parent PIN” on the app's GitHub page."
              : 'A parent can change it in Settings.'}
          </p>
        </details>
      </form>
    </Dialog>
  );
}
