import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Avatar } from '../ui/avatars';
import { useSession } from './session';

const PAGES = [
  ['/', 'Home'],
  ['/tuner', 'Tuner'],
  ['/metronome', 'Metronome'],
  ['/chords', 'Chords'],
  ['/settings', 'Settings'],
] as const;

export function Shell() {
  const { me, switchPerson, quit } = useSession();
  const { pathname } = useLocation();
  useEffect(() => {
    scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <header className="bar">
        <span className="display">Guitar Lessons</span>
        <nav aria-label="Main">
          {PAGES.map(([to, text]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              {text}
            </NavLink>
          ))}
          <button type="button" onClick={quit}>
            Quit
          </button>
        </nav>
        <button type="button" className="me" onClick={switchPerson} aria-label={`${me.name}. Switch person`}>
          <Avatar id={me.avatar} />
          <span>
            {me.name}
            <small>Switch person</small>
          </span>
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
