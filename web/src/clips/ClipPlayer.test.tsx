// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ClipPlayer, type Player, type PlayerApi, type PlayerOptions } from './ClipPlayer';
import type { Clip } from './clips';

const GONE = "This clip isn't available right now. The dots show the same chord.";
const A: Clip = { id: 'a', shows: ['G'], youtubeId: 'aaaaaaaaaaa', start: 5, end: 9, approved: true };
const B: Clip = { id: 'b', shows: ['G'], youtubeId: 'bbbbbbbbbbb', start: 0, approved: true };

let made: PlayerOptions[];
let player: Player & { time: number };
let api: PlayerApi;

beforeEach(() => {
  vi.useFakeTimers();
  made = [];
  player = {
    time: 5, getCurrentTime: () => player.time,
    seekTo: vi.fn(), setPlaybackRate: vi.fn(), playVideo: vi.fn(), pauseVideo: vi.fn(), destroy: vi.fn(),
  };
  api = { create: (_el, options) => (made.push(options), player) };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function open(clips: Clip[], load: () => Promise<PlayerApi> = async () => api, leftHanded = false) {
  const view = render(<ClipPlayer clips={clips} leftHanded={leftHanded} loadApi={load} />);
  fireEvent.click(screen.getByRole('button', { name: /Watch a real hand/ }));
  await act(async () => {});
  act(() => made.at(-1)?.onReady());
  return view;
}

test('contacts YouTube only after the button is pressed', () => {
  const load = vi.fn(async () => api);
  render(<ClipPlayer clips={[A]} leftHanded={false} loadApi={load} />);
  expect(load).not.toHaveBeenCalled();
});

test('shows nothing when no clip has been approved', () => {
  expect(render(<ClipPlayer clips={[]} leftHanded={false} />).container.innerHTML).toBe('');
});

test.each([100, 101, 150, 153])('YouTube error %i moves to the backup clip', async (code) => {
  await open([A, B]);
  expect(made[0]).toMatchObject({ videoId: 'aaaaaaaaaaa', start: 5 });
  await act(async () => made[0]!.onError(code));
  expect(made[1]).toMatchObject({ videoId: 'bbbbbbbbbbb' });
});

test('says so when every clip has failed, and lets you try again', async () => {
  await open([A, B]);
  await act(async () => made[0]!.onError(100));
  await act(async () => made[1]!.onError(100));
  expect(screen.getByText(GONE)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await act(async () => {});
  expect(made[2]).toMatchObject({ videoId: 'aaaaaaaaaaa' });
});

test('gives up after 8 seconds if YouTube never answers', async () => {
  await open([A], () => new Promise(() => {}));
  expect(screen.queryByText(GONE)).toBeNull();
  await act(async () => vi.advanceTimersByTime(8000));
  expect(screen.getByText(GONE)).toBeTruthy();
});

test('says so straight away when there is no internet', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  await open([A]);
  expect(screen.getByText(GONE)).toBeTruthy();
  expect(made).toHaveLength(0);
});

test('repeats the part between start and end', async () => {
  await open([A]);
  player.time = 8.5;
  act(() => vi.advanceTimersByTime(300));
  expect(player.seekTo).not.toHaveBeenCalled();
  player.time = 9.1;
  act(() => vi.advanceTimersByTime(300));
  expect(player.seekTo).toHaveBeenCalledWith(5, true);
});

test('repeats from the start when the video itself ends', async () => {
  await open([B]);
  act(() => made[0]!.onEnded());
  expect(player.seekTo).toHaveBeenCalledWith(0, true);
  expect(player.playVideo).toHaveBeenCalled();
});

test('speeds', async () => {
  await open([A]);
  expect(screen.getAllByRole('button', { name: /speed$/ }).map((b) => b.textContent)).toEqual(['½×', '¾×', '1×']);
  fireEvent.click(screen.getByRole('button', { name: /half speed/ }));
  expect(player.setPlaybackRate).toHaveBeenLastCalledWith(0.5);
});

test('left-handed learners can flip the video and still play and pause it', async () => {
  const { container } = await open([A], undefined, true);
  fireEvent.click(screen.getByRole('button', { name: 'Flip the video' }));
  expect(container.querySelector('[data-flipped="true"]')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(player.pauseVideo).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(player.playVideo).toHaveBeenCalled();
});

test('changing chord closes the old clip', async () => {
  const view = await open([A]);
  view.rerender(<ClipPlayer clips={[B]} leftHanded={false} loadApi={async () => api} />);
  expect(player.destroy).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: /Watch a real hand/ })).toBeTruthy();
});
