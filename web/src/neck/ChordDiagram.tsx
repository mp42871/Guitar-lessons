import type { Chord, Finger } from '../music/chords';
import { STRINGS, type StringNo } from '../music/notes';
import { FINGER_COLORS } from './dots';
import { chordInWords } from './words';

interface Props {
  chord: Chord;
  leftHanded: boolean;
  activeFinger?: Finger;
}

const FRETS = 4;
const COLUMN = 24;
const ROW = 38;
const LEFT = 24;
const TOP = 40;

/** The classic chord box. The nut is at the top and string 6 is on the left, or on the right for left-handers. */
export function ChordDiagram({ chord, leftHanded, activeFinger }: Props) {
  const x = (s: StringNo) => LEFT + COLUMN * (leftHanded ? s - 1 : 6 - s);
  const y = (fret: number) => TOP + ROW * (fret - 0.5);
  const right = LEFT + COLUMN * 5;
  const bottom = TOP + ROW * FRETS;
  const { barre } = chord;
  const outline = (finger: Finger) => (finger === activeFinger ? 'var(--cream)' : 'none');

  return (
    <svg className="chord-diagram" viewBox={`0 0 ${right + LEFT} ${bottom + 8}`} role="img" aria-label={chordInWords(chord)}>
      <rect x={LEFT - 2} y={TOP - 6} width={COLUMN * 5 + 4} height="7" rx="1.5" fill="var(--cream)" />
      {Array.from({ length: FRETS }, (_, i) => (
        <line key={i} x1={LEFT} x2={right} y1={TOP + ROW * (i + 1)} y2={TOP + ROW * (i + 1)} stroke="var(--edge)" strokeWidth="2" />
      ))}
      {STRINGS.map((s) => (
        <g key={s}>
          <line x1={x(s)} x2={x(s)} y1={TOP} y2={bottom} stroke="var(--soft)" strokeWidth={0.8 + s * 0.3} />
          {chord.open.includes(s) && (
            <circle data-open cx={x(s)} cy={TOP - 20} r="6.5" fill="none" stroke="var(--cream)" strokeWidth="2.5" />
          )}
          {chord.muted.includes(s) && (
            <path data-muted d={`M${x(s) - 6} ${TOP - 26}l12 12m0-12l-12 12`} stroke="var(--soft)" strokeWidth="2.5" />
          )}
        </g>
      ))}
      {barre && (
        <g data-barre data-x={x(barre.from)}>
          <rect
            x={Math.min(x(barre.from), x(barre.to)) - 11}
            y={y(barre.fret) - 11}
            width={Math.abs(x(barre.from) - x(barre.to)) + 22}
            height="22"
            rx="11"
            fill={FINGER_COLORS[1]}
            stroke={outline(1)}
            strokeWidth="3"
          />
          <Label x={x(barre.from)} y={y(barre.fret)} text="1" />
        </g>
      )}
      {chord.press.map((p) => (
        <g key={p.finger} data-finger={p.finger} data-x={x(p.string)}>
          <circle cx={x(p.string)} cy={y(p.fret)} r="11.5" fill={FINGER_COLORS[p.finger]} stroke={outline(p.finger)} strokeWidth="3" />
          <Label x={x(p.string)} y={y(p.fret)} text={String(p.finger)} />
        </g>
      ))}
    </svg>
  );
}

const Label = ({ x, y, text }: { x: number; y: number; text: string }) => (
  <text x={x} y={y + 5.5} textAnchor="middle" fontSize="16" fontWeight="700" fill="#121a2b">
    {text}
  </text>
);
