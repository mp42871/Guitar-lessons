import type { PlayerApi } from './ClipPlayer';

interface YouTube {
  Player: new (element: HTMLElement, options: object) => ReturnType<PlayerApi['create']>;
}
declare global {
  interface Window {
    YT?: YouTube;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const ENDED = 0;
let loading: Promise<PlayerApi> | null = null;

/** Loads YouTube's player code the first time a clip is opened. */
export function loadYouTube(): Promise<PlayerApi> {
  loading ??= new Promise<PlayerApi>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(wrap(window.YT!));
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      script.remove();
      loading = null; // the next try starts again
      reject(new Error('YouTube could not be reached'));
    };
    document.head.append(script);
  });
  return loading;
}

const wrap = (yt: YouTube): PlayerApi => ({
  create: (element, options) =>
    new yt.Player(element, {
      host: 'https://www.youtube-nocookie.com',
      width: '100%',
      height: '100%',
      videoId: options.videoId,
      playerVars: { autoplay: 1, start: options.start, rel: 0, playsinline: 1, origin: location.origin },
      events: {
        onReady: options.onReady,
        onError: (e: { data: number }) => options.onError(e.data),
        onStateChange: (e: { data: number }) => {
          if (e.data === ENDED) options.onEnded();
        },
      },
    }),
});
