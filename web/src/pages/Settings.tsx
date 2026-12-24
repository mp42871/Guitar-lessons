import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../api';
import { type Profile, useSession } from '../app/session';
import { AddPerson } from '../ui/AddPerson';
import { Avatar, AvatarPicker } from '../ui/avatars';
import { Confirm, Dialog, Problem } from '../ui/Dialog';
import { PinField } from '../ui/PinField';

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });

export function Settings() {
  const { me } = useSession();
  return (
    <div className="page settings">
      <h1>Settings</h1>
      <Mine key={me.id} />
      {me.isParent && <Household />}
      <p>
        <Link to="/about">About this app</Link>
      </p>
    </div>
  );
}

function Mine() {
  const { me, setMe, explain } = useSession();
  const [name, setName] = useState(me.name);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pinFor, setPinFor] = useState(false);

  async function save(changes: Partial<Profile>) {
    setSaved(false);
    setError('');
    if (!changes.name) setMe({ ...me, ...changes }); // a name can be refused, so it waits for the answer
    try {
      setMe(await api.patch<Profile>(`/profiles/${me.id}`, changes));
      setSaved(true);
    } catch (e) {
      setMe(me);
      setError(explain(e));
    }
  }
  return (
    <section aria-labelledby="mine">
      <div className="section-head">
        <h2 id="mine">My settings</h2>
        <span role="status">{saved && 'Saved'}</span>
      </div>
      <Problem text={error} />
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ name });
        }}
      >
        <label className="field">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="off" />
        </label>
        <button className="quiet" disabled={name.trim() === me.name}>
          Save name
        </button>
      </form>
      <AvatarPicker value={me.avatar} onChange={(avatar) => save({ avatar })} />
      <label className="check">
        <input type="checkbox" checked={me.leftHanded} onChange={(e) => save({ leftHanded: e.target.checked })} />
        <span>
          Left-handed
          <small className="soft">Turns the guitar and the chord charts around.</small>
        </span>
      </label>
      <label className="field">
        Daily goal
        <select value={me.dailyGoalMin} onChange={(e) => save({ dailyGoalMin: Number(e.target.value) })}>
          {[...new Set([5, 10, 15, 20, 30, 45, 60, me.dailyGoalMin])]
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
        </select>
      </label>
      <button type="button" className="quiet" onClick={() => setPinFor(true)}>
        {me.hasPin ? 'Change PIN' : 'Add a PIN'}
      </button>
      {pinFor && <PinDialog person={me} onSaved={setMe} onClose={() => setPinFor(false)} />}
    </section>
  );
}

function PinDialog({ person, onSaved, onClose }: { person: Profile; onSaved(p: Profile): void; onClose(): void }) {
  const { explain } = useSession();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function save(value: string | null) {
    try {
      onSaved(await api.put<Profile>(`/profiles/${person.id}/pin`, { pin: value }));
      onClose();
    } catch (e) {
      setError(explain(e));
    }
  }
  return (
    <Dialog title={`PIN for ${person.name}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(pin);
        }}
      >
        <PinField label="New PIN" value={pin} onChange={setPin} required autoFocus note="4 to 8 numbers." />
        <Problem text={error} />
        <div className="actions">
          <button className="go">Save PIN</button>
          {person.hasPin && (
            <button type="button" className="quiet" onClick={() => save(null)}>
              Remove PIN
            </button>
          )}
          <button type="button" className="quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Household() {
  return (
    <section aria-labelledby="household">
      <div className="section-head">
        <h2 id="household">Household</h2>
      </div>
      <People />
      <Backups />
    </section>
  );
}

function People() {
  const { me, setMe, people, setPeople, explain } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState<{ kind: 'pin' | 'remove'; person: Profile } | null>(null);
  const [error, setError] = useState('');
  const adding = (location.state as { add?: boolean } | null)?.add === true;
  const setAdding = (add: boolean) => navigate('/settings', { replace: true, state: add ? { add } : null });
  const close = () => {
    setOpen(null);
    setError('');
  };

  async function remove(person: Profile) {
    try {
      await api.del(`/profiles/${person.id}`);
      setPeople(people.filter((p) => p.id !== person.id));
      close();
    } catch (e) {
      setError(explain(e));
    }
  }
  return (
    <>
      <h3>People</h3>
      <ul className="family">
        {people.map((p) => (
          <li key={p.id}>
            <Avatar id={p.avatar} />
            <span>
              {p.name}
              <small className="soft">{[p.isParent && 'Parent', p.hasPin && 'Has a PIN'].filter(Boolean).join(', ')}</small>
            </span>
            {p.id !== me.id && (
              <>
                <button type="button" className="quiet" aria-label={`PIN for ${p.name}`} onClick={() => setOpen({ kind: 'pin', person: p })}>
                  PIN
                </button>
                <button type="button" className="quiet" aria-label={`Remove ${p.name}`} onClick={() => setOpen({ kind: 'remove', person: p })}>
                  Remove
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <button type="button" className="quiet" onClick={() => setAdding(true)}>
        Add a person
      </button>
      {adding && <AddPerson onClose={() => setAdding(false)} />}
      {open?.kind === 'pin' && (
        <PinDialog
          person={open.person}
          onSaved={(p) => (p.id === me.id ? setMe(p) : setPeople(people.map((q) => (q.id === p.id ? p : q))))}
          onClose={close}
        />
      )}
      {open?.kind === 'remove' && (
        <Confirm
          title={`Remove ${open.person.name}?`}
          text="Their profile and progress are deleted. You can only get them back from a backup."
          action={`Remove ${open.person.name}`}
          error={error}
          onConfirm={() => remove(open.person)}
          onClose={close}
        />
      )}
    </>
  );
}

interface BackupSettings {
  backupFolder: string | null;
  suggestedFolder: string | null;
  lastBackupAt: string | null;
  lastBackupError: string | null;
}

function Backups() {
  const { explain, reload } = useSession();
  const [settings, setSettings] = useState<BackupSettings | null>(null);
  const [folder, setFolder] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState<{ file: File; createdAt: string } | null>(null);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  const show = (s: BackupSettings) => {
    setSettings(s);
    setFolder(s.backupFolder ?? s.suggestedFolder ?? '');
  };
  useEffect(() => {
    void run(async () => show(await api.get<BackupSettings>('/settings')));
  }, []);

  const saveFolder = (path: string | null) => run(async () => show(await api.patch<BackupSettings>('/settings', { backupFolder: path })));
  function submit(event: FormEvent) {
    event.preventDefault();
    void saveFolder(folder);
  }
  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so the same file can be chosen again
    if (!file) return;
    void run(async () => {
      const { createdAt } = await api.upload<{ createdAt: string }>('/restore/check', file);
      setRestoring({ file, createdAt });
    });
  }

  let status: ReactNode = null;
  if (settings && !settings.backupFolder) {
    status = <p className="problem">Weekly backups are off. Save a folder to turn them on.</p>;
  } else if (settings?.lastBackupError) {
    status = <p className="problem">The last backup didn't work. Check the folder.</p>;
  } else if (settings?.backupFolder && settings.lastBackupAt) {
    status = <p>Last backup: {when(settings.lastBackupAt)}</p>;
  }

  return (
    <>
      <h3>Backups</h3>
      <p className="soft">Once a folder is saved, the app keeps a copy of everyone's progress there every week. A OneDrive folder also keeps it safe if this computer breaks.</p>
      {status}
      <form className="row" onSubmit={submit}>
        <label className="field wide">
          Backup folder
          <input value={folder} onChange={(e) => setFolder(e.target.value)} required spellCheck={false} autoComplete="off" />
        </label>
        <button className="quiet" disabled={busy}>
          {settings?.backupFolder && folder === settings.backupFolder ? 'Back up now' : 'Save folder'}
        </button>
        {settings?.backupFolder && (
          <button type="button" className="quiet" disabled={busy} onClick={() => saveFolder(null)}>
            Stop weekly backups
          </button>
        )}
      </form>
      {!restoring && <Problem text={error} />}
      <div className="actions">
        <button type="button" className="quiet" disabled={busy} onClick={() => run(() => api.download('/backup', 'guitar-lessons-backup.zip'))}>
          Download a backup
        </button>
        <label className="quiet file">
          Restore a backup
          <input type="file" accept=".zip" disabled={busy} onChange={chooseFile} />
        </label>
      </div>
      {restoring && (
        <Confirm
          title="Restore this backup?"
          text={`This replaces everyone's progress with the backup from ${when(restoring.createdAt)}.`}
          action="Replace everything"
          error={error}
          busy={busy}
          onConfirm={() =>
            run(async () => {
              await api.upload('/restore', restoring.file);
              reload();
            })
          }
          onClose={() => {
            setRestoring(null);
            setError('');
          }}
        />
      )}
    </>
  );
}
