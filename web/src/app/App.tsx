import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { api, ApiError, STOPPED } from '../api';
import { About } from '../pages/About';
import { Chords } from '../pages/Chords';
import { FirstRun } from '../pages/FirstRun';
import { Home } from '../pages/Home';
import { MetronomePage } from '../pages/Metronome';
import { Settings } from '../pages/Settings';
import { TunerPage } from '../pages/Tuner';
import { WhosPlaying } from '../pages/WhosPlaying';
import { type Profile, type Session, SessionContext } from './session';
import { Shell } from './Shell';
import { tab } from './tab';

const CHECK_MS = 10_000;

/** Who is signed in, or null for nobody. */
async function whoIsPlaying(): Promise<Profile | null> {
  if (!tab.signedIn()) return null;
  try {
    return await api.get<Profile>('/session');
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error;
    tab.signOut();
    return null;
  }
}

type State = 'loading' | 'ready' | 'stopped' | 'closed' | { problem: string };

export function App() {
  const [state, setState] = useState<State>('loading');
  const [people, setPeople] = useState<Profile[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const navigate = useNavigate();

  const explain = useCallback((error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.status === 0) setState((s) => (s === 'closed' ? s : 'stopped'));
      return error.message;
    }
    console.error(error);
    return 'Something went wrong. Try again.';
  }, []);

  const load = useCallback(async () => {
    try {
      const [everyone, current] = await Promise.all([api.get<Profile[]>('/profiles'), whoIsPlaying()]);
      setPeople(everyone);
      setMe(current);
      setState('ready');
    } catch (error) {
      const problem = explain(error);
      setState((s) => (s === 'stopped' ? s : { problem }));
    }
  }, [explain]);
  useEffect(() => void load(), [load]);

  // Notice when the app stops, restarts, or someone else signs in from another tab
  useEffect(() => {
    if (state !== 'ready' && state !== 'stopped') return;
    const check = () => {
      if (document.hidden) return;
      if (state === 'stopped') api.get('/health').then(() => location.reload(), () => {});
      else if (me) whoIsPlaying().then((now) => now?.id !== me.id && setMe(now), explain);
    };
    const timer = setInterval(check, CHECK_MS);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [state, me, explain]);

  const session = useMemo<Session | null>(
    () =>
      me && {
        me,
        setMe(next) {
          setMe(next);
          setPeople((all) => all.map((p) => (p.id === next.id ? next : p)));
        },
        people,
        setPeople,
        async switchPerson() {
          try {
            await api.del('/session');
            tab.signOut();
            setPeople(await api.get<Profile[]>('/profiles'));
            navigate('/');
            setMe(null);
          } catch (error) {
            explain(error);
          }
        },
        explain,
        async quit() {
          try {
            await api.post('/quit');
            setState('closed');
          } catch (error) {
            explain(error);
          }
        },
        reload() {
          navigate('/');
          setMe(null);
          setState('loading');
          void load();
        },
      },
    [me, people, explain, load, navigate],
  );

  if (state === 'loading') return null;
  if (state === 'closed') return <Notice text="Guitar Lessons is closed. You can close this tab." />;
  if (state === 'stopped') return <Notice text={STOPPED} />;
  if (state !== 'ready') return <Notice text={state.problem} />;
  if (people.length === 0) return <FirstRun onDone={load} explain={explain} />;
  if (!session) return <WhosPlaying people={people} onSignedIn={setMe} explain={explain} />;
  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="tuner" element={<TunerPage />} />
          <Route path="metronome" element={<MetronomePage />} />
          <Route path="chords/:id?" element={<Chords />} />
          <Route path="settings" element={<Settings />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </SessionContext.Provider>
  );
}

const Notice = ({ text }: { text: string }) => (
  <main className="notice" role="alert">
    <p className="display">{text}</p>
  </main>
);
