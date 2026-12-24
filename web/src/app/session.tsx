import { createContext, useContext } from 'react';

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  isParent: boolean;
  leftHanded: boolean;
  dailyGoalMin: number;
  hasPin: boolean;
}

export interface Session {
  me: Profile;
  setMe(me: Profile): void;
  people: Profile[];
  setPeople(people: Profile[]): void;
  switchPerson(): Promise<void>;
  /** Show an error in the page, or the "app has stopped" screen if that's what happened. */
  explain(error: unknown): string;
  quit(): Promise<void>;
  /** Start over from what the server has, as after a restore. */
  reload(): void;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Nobody is signed in here');
  return session;
}

export const useProfile = (): Profile => useSession().me;
