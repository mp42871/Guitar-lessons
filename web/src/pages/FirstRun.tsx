import { type FormEvent, useState } from 'react';
import { api } from '../api';
import type { Profile } from '../app/session';
import { tab } from '../app/tab';
import { AVATARS, AvatarPicker } from '../ui/avatars';
import { Problem } from '../ui/Dialog';
import { PinField } from '../ui/PinField';
import { Strings } from '../ui/Strings';

export function FirstRun({ onDone, explain }: { onDone(): Promise<void>; explain(error: unknown): string }) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]!.id);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const me = await api.post<Profile>('/profiles', { name, avatar, pin: pin || null });
      await api.post('/session', { profileId: me.id, pin: pin || null });
      tab.signIn();
      await onDone();
    } catch (e) {
      setError(explain(e));
    }
  }
  return (
    <main className="first">
      <Strings />
      <h1>Welcome</h1>
      <p className="lead">Start with a parent profile. Parents add people and look after backups. You can add everyone else next.</p>
      <form onSubmit={create}>
        <label className="field">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoFocus autoComplete="off" />
        </label>
        <AvatarPicker value={avatar} onChange={setAvatar} />
        <PinField
          label="Parent PIN (a good idea)"
          value={pin}
          onChange={setPin}
          note="4 to 8 numbers. Without one, anyone can change the household settings."
        />
        <Problem text={error} />
        <button className="go">Create parent profile</button>
      </form>
    </main>
  );
}
