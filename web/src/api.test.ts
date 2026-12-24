import { afterEach, expect, test, vi } from 'vitest';
import { api, ApiError, STOPPED } from './api';

const answer = (status: number, body?: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());

test('sends what the server needs and returns the answer', async () => {
  answer(200, { id: 1 });
  expect(await api.post('/profiles', { name: 'Riley' })).toEqual({ id: 1 });
  const [url, init] = vi.mocked(fetch).mock.calls[0]!;
  expect(url).toBe('/api/profiles');
  expect(init).toMatchObject({ method: 'POST', body: '{"name":"Riley"}' });
  expect(new Headers(init!.headers).get('X-Guitar-App')).toBe('1');
  expect(new Headers(init!.headers).get('Content-Type')).toBe('application/json');
});

test('an empty answer is fine', async () => {
  answer(204);
  expect(await api.del('/session')).toBeUndefined();
});

test("passes on the server's own message", async () => {
  answer(403, { detail: "That PIN isn't right. Try again." });
  await expect(api.post('/session', {})).rejects.toMatchObject({ status: 403, message: "That PIN isn't right. Try again." });
});

test('never shows technical details', async () => {
  answer(422, { detail: [{ loc: ['body', 'name'], msg: 'String should have at least 1 character' }] });
  await expect(api.post('/profiles', {})).rejects.toMatchObject({ status: 422, message: "That didn't work. Check what you entered." });
  answer(500);
  await expect(api.get('/profiles')).rejects.toMatchObject({ status: 500, message: 'Something went wrong. Try again.' });
});

test('says when the app has stopped', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
  const error = await api.get('/session').catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 0, message: STOPPED });
  expect(STOPPED).toBe('The app has stopped. Open it again from the desktop icon.');
});
