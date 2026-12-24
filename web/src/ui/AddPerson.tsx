import { type FormEvent, useState } from 'react';
import { api } from '../api';
import { type Profile, useSession } from '../app/session';
import { AVATARS, AvatarPicker } from './avatars';
import { Dialog, Problem } from './Dialog';
import { PinField } from './PinField';

export function AddPerson({ onClose }: { onClose(): void }) {
  const { people, setPeople, explain } = useSession();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(() => {
    const taken = new Set(people.map((p) => p.avatar));
    return (AVATARS.find((a) => !taken.has(a.id)) ?? AVATARS[0]!).id;
  });
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function add(event: FormEvent) {
    event.preventDefault();
    try {
      const person = await api.post<Profile>('/profiles', { name, avatar, pin: pin || null });
      setPeople([...people, person]);
      onClose();
    } catch (e) {
      setError(explain(e));
    }
  }
  return (
    <Dialog title="Add a person" onClose={onClose}>
      <form onSubmit={add}>
        <label className="field">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoFocus autoComplete="off" />
        </label>
        <AvatarPicker value={avatar} onChange={setAvatar} />
        <PinField label="PIN (optional)" value={pin} onChange={setPin} note="4 to 8 numbers. It keeps others out of this profile." />
        <Problem text={error} />
        <div className="actions">
          <button className="go">Add</button>
          <button type="button" className="quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}
