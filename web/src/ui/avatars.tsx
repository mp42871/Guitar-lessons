import { type ReactNode, useId } from 'react';

export const PICK = 'M50 108C38 108 6 48 4 26 2 8 22 3 50 3s48 5 46 23c-2 22-34 82-46 82Z';

const GOLD = '#ffd166';
const CREAM = '#f4e7cc';
const NIGHT = '#121a2b';

/** Pictures on guitar picks. The ids are saved with each person, so don't rename them. */
export const AVATARS: { id: string; name: string; back: string; art: ReactNode }[] = [
  {
    id: 'road', name: 'Road', back: '#ff7a59',
    art: (
      <>
        <circle cx="50" cy="56" r="19" fill={GOLD} />
        <path d="M0 62h100v50H0z" fill="#2a3557" />
        <path d="M46 62h8l14 50H32z" fill={NIGHT} />
        <path d="M49.500 66h1l1 8h-3zM49 80h2l1 12h-4z" fill={CREAM} />
      </>
    ),
  },
  {
    id: 'moon', name: 'Moon', back: '#2f4a86',
    art: (
      <>
        <path d="M60 24a24 24 0 1 0 12 38 20 20 0 0 1-12-38z" fill={CREAM} />
        <circle cx="74" cy="28" r="2.500" fill={GOLD} />
        <circle cx="26" cy="24" r="2" fill={GOLD} />
        <circle cx="66" cy="78" r="2" fill={GOLD} />
      </>
    ),
  },
  {
    id: 'pine', name: 'Pine tree', back: '#62c6f2',
    art: <path d="M50 16 70 44H60l14 22H60v14H40V66H26l14-22H30z" fill="#17423f" />,
  },
  { id: 'bolt', name: 'Lightning', back: '#b79cf7', art: <path d="M58 12 30 56h17l-6 36 30-48H53z" fill={GOLD} /> },
  {
    id: 'star', name: 'Star', back: '#8f2f4b',
    art: <path d="m50 16 8.500 19 20.500 2.200-15.300 13.900 4.300 20.300L50 61l-18 10.400 4.300-20.300L21 37.200 41.500 35z" fill={CREAM} />,
  },
  {
    id: 'flame', name: 'Flame', back: NIGHT,
    art: (
      <>
        <path d="M52 12c4 16 24 24 22 46-1 16-12 26-24 26S27 74 27 59c0-11 7-17 9-26 6 4 8 8 9 13 6-9 8-20 7-34z" fill="#ff7a59" />
        <path d="M51 48c2 9 10 12 9 22-1 7-5 11-10 11s-10-4-10-11c0-8 8-12 11-22z" fill={GOLD} />
      </>
    ),
  },
  {
    id: 'wave', name: 'Wave', back: CREAM,
    art: (
      <>
        <path d="M0 58c14-30 40-42 62-28 10 7 11 20 2 24-6 3-12-1-11-7-10 4-12 20 1 28 12 7 30 5 46-4v45H0z" fill="#2773a5" />
        <path d="M0 78c16-8 28 4 42 8s34 2 58-8v36H0z" fill="#17466c" />
      </>
    ),
  },
  {
    id: 'peak', name: 'Mountain', back: '#e9a23b',
    art: (
      <>
        <path d="M-6 90 44 24l58 66v24H-6z" fill="#3b3f73" />
        <path d="m44 24 17 19-9 8-7-6-8 9-9-8z" fill={CREAM} />
      </>
    ),
  },
  {
    id: 'cactus', name: 'Cactus', back: '#f3a98f',
    art: (
      <path
        d="M50 88V26M50 64H34q-6 0-6-6V46M50 56h15q7 0 7-7V38"
        fill="none" stroke="#1f5a4a" strokeWidth="13" strokeLinecap="round"
      />
    ),
  },
  {
    id: 'record', name: 'Record', back: GOLD,
    art: (
      <>
        <circle cx="50" cy="46" r="32" fill={NIGHT} />
        <circle cx="50" cy="46" r="23" fill="none" stroke="#47547a" strokeWidth="2" />
        <circle cx="50" cy="46" r="11" fill="#ff7a59" />
        <circle cx="50" cy="46" r="3" fill={CREAM} />
      </>
    ),
  },
  {
    id: 'bird', name: 'Bird', back: '#2f7f7a',
    art: <path d="M14 34c16-6 28 0 36 14 8-14 20-20 36-14-14 2-22 12-26 26L50 74 40 60c-4-14-12-24-26-26z" fill={CREAM} />,
  },
  {
    id: 'heart', name: 'Heart', back: '#1c2742',
    art: <path d="M50 80C22 60 20 46 22 36c3-14 21-16 28-3 7-13 25-11 28 3 2 10 0 24-28 44z" fill="#ff7a59" />,
  },
];

export function Avatar({ id }: { id: string }) {
  const clip = useId();
  const { back, art } = AVATARS.find((a) => a.id === id) ?? AVATARS[0]!;
  return (
    <svg className="pick" viewBox="0 0 100 112" aria-hidden="true">
      <clipPath id={clip}>
        <path d={PICK} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d="M0 0h100v112H0z" fill={back} />
        {art}
      </g>
      <path d={PICK} fill="none" stroke={CREAM} strokeOpacity=".35" strokeWidth="2" />
    </svg>
  );
}

export function AvatarPicker({ value, onChange }: { value: string; onChange(id: string): void }) {
  const group = useId();
  return (
    <fieldset className="avatars">
      <legend>Picture</legend>
      {AVATARS.map((a) => (
        <label key={a.id} title={a.name}>
          <input type="radio" name={group} aria-label={a.name} checked={a.id === value} onChange={() => onChange(a.id)} />
          <Avatar id={a.id} />
        </label>
      ))}
    </fieldset>
  );
}
