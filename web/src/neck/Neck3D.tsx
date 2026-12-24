import { useEffect, useRef, useState } from 'react';
import type { Chord } from '../music/chords';
import type { StringNo } from '../music/notes';
import { ChordDiagram } from './ChordDiagram';
import type { NeckScene, NeckView } from './scene';
import { chordInWords } from './words';

interface Props {
  chord: Chord;
  leftHanded: boolean;
  view: NeckView;
  /** Strings to shake. Pass a new list each time they're played. */
  ringing?: StringNo[] | undefined;
  /** How long the dots take to slide to a new chord. */
  changeMs?: number;
}

export function Neck3D({ chord, leftHanded, view, ringing, changeMs = 900 }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const latest = useRef(chord.id);
  const [scene, setScene] = useState<NeckScene | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    let made: NeckScene | null = null;
    let closed = false;
    const fail = () => !closed && setFailed(true);
    // The 3D code is large, so it loads only on pages that show a neck
    Promise.all([import('./scene'), document.fonts.load('600 82px Barlow')]).then(([{ NeckScene }]) => {
      const element = holder.current;
      if (closed || !element) return;
      made = new NeckScene(element, {
        reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        onLost: fail,
        onSettled: (dots) => {
          element.dataset.dots = JSON.stringify(dots);
          element.dataset.chord = latest.current;
        },
      });
      setScene(made);
    }).catch(fail);
    return () => {
      closed = true;
      made?.dispose();
      setScene(null);
    };
  }, [failed]);

  useEffect(() => scene?.setLeftHanded(leftHanded), [scene, leftHanded]);
  useEffect(() => scene?.setView(view), [scene, view]);
  useEffect(() => {
    latest.current = chord.id;
    delete holder.current?.dataset.dots;
    delete holder.current?.dataset.chord;
    scene?.setChord(chord, changeMs);
    // Changing only the speed shouldn't replay the change
  }, [scene, chord]);
  useEffect(() => {
    if (ringing) scene?.ring(ringing);
  }, [scene, ringing]);

  if (failed) {
    return (
      <div className="neck-flat">
        <ChordDiagram chord={chord} leftHanded={leftHanded} />
      </div>
    );
  }
  return <div className="neck3d" ref={holder} role="img" aria-label={chordInWords(chord)} />;
}
