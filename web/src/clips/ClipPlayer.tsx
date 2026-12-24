import { useEffect, useRef, useState } from 'react';
import type { Clip } from './clips';
import { loadYouTube } from './youtube';

export interface PlayerOptions {
  videoId: string;
  start: number;
  onReady(): void;
  onError(code: number): void;
  onEnded(): void;
}

export interface Player {
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setPlaybackRate(rate: number): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

export interface PlayerApi {
  create(element: HTMLElement, options: PlayerOptions): Player;
}

interface Props {
  /** In order of preference. The later ones are backups. */
  clips: Clip[];
  leftHanded: boolean;
  loadApi?: () => Promise<PlayerApi>;
}

const GIVE_UP_MS = 8000;
const SPEEDS = [
  { rate: 0.5, text: '½×', label: '½× half speed' },
  { rate: 0.75, text: '¾×', label: '¾× three-quarter speed' },
  { rate: 1, text: '1×', label: '1× full speed' },
];

export function ClipPlayer(props: Props) {
  if (props.clips.length === 0) return null;
  // A new set of clips is a new player
  return <Opened key={props.clips.map((c) => c.id).join()} {...props} />;
}

function Opened({ clips, leftHanded, loadApi = loadYouTube }: Props) {
  const [index, setIndex] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [rate, setRate] = useState(1);
  const [flipped, setFlipped] = useState(false);
  const [playing, setPlaying] = useState(true);
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const clip = index === null ? undefined : clips[index];

  useEffect(() => {
    if (!clip) return;
    const { start, end } = clip;
    const giveUp = () => setIndex(clips.length);
    if (!navigator.onLine) return giveUp();

    let current = true;
    let isReady = false;
    let mine: Player | null = null;
    const restart = () => {
      mine?.seekTo(start, true);
      mine?.playVideo();
    };
    setReady(false);
    const waiting = setTimeout(giveUp, GIVE_UP_MS);
    const repeat = setInterval(() => {
      if (isReady && mine && end !== undefined && mine.getCurrentTime() >= end) restart();
    }, 100);

    loadApi().then(
      (api) => {
        if (!current || !holder.current) return;
        const spot = document.createElement('div'); // YouTube replaces this with its own frame
        holder.current.replaceChildren(spot);
        mine = player.current = api.create(spot, {
          videoId: clip.youtubeId,
          start,
          onReady: () => {
            if (!current) return;
            clearTimeout(waiting);
            isReady = true;
            setReady(true);
            setPlaying(true);
          },
          onError: () => current && setIndex((i) => (i ?? 0) + 1),
          onEnded: () => current && restart(),
        });
      },
      () => current && giveUp(),
    );
    return () => {
      current = false;
      clearTimeout(waiting);
      clearInterval(repeat);
      mine?.destroy();
      player.current = null;
    };
  }, [clip, clips.length, loadApi]);

  useEffect(() => {
    if (ready) player.current?.setPlaybackRate(rate);
  }, [ready, rate]);

  if (index === null) {
    return (
      <button type="button" className="clip-open" onClick={() => setIndex(0)}>
        <span className="clip-play" aria-hidden="true" />
        <span>
          <b>Watch a real hand</b>
          <span className="soft">A real player makes this chord. Plays from YouTube.</span>
        </span>
      </button>
    );
  }
  if (!clip) {
    return (
      <div className="clip-gone" role="status">
        <p>This clip isn't available right now. The dots show the same chord.</p>
        <button type="button" className="quiet" onClick={() => setIndex(0)}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="clip">
      <div className="clip-frame" data-flipped={flipped} ref={holder} />
      <div className="clip-controls">
        {flipped && (
          <button
            type="button"
            onClick={() => {
              if (playing) player.current?.pauseVideo();
              else player.current?.playVideo();
              setPlaying(!playing);
            }}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        )}
        {SPEEDS.map((s) => (
          <button key={s.rate} type="button" aria-label={s.label} aria-pressed={rate === s.rate} onClick={() => setRate(s.rate)}>
            {s.text}
          </button>
        ))}
        {leftHanded && (
          <button type="button" aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
            Flip the video
          </button>
        )}
      </div>
    </div>
  );
}
