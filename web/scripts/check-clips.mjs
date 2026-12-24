// Asks YouTube whether each clip still exists and may be shown in another site.
// Run it by hand on a computer that can reach YouTube: npm run check-clips
import { readFile } from 'node:fs/promises';

const clips = JSON.parse(await readFile(new URL('../src/clips/clips.json', import.meta.url), 'utf8'));
const MEANING = { 400: 'no such video', 401: "can't be shown in the app", 403: "can't be shown in the app", 404: 'missing' };

const results = await Promise.all(
  clips.map(async (clip) => {
    const video = encodeURIComponent(`https://www.youtube.com/watch?v=${clip.youtubeId}`);
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${video}`, { signal: AbortSignal.timeout(15000) });
      return { clip, ok: r.ok, note: r.ok ? (await r.json()).title : (MEANING[r.status] ?? `YouTube answered ${r.status}`) };
    } catch {
      return { clip, ok: false, note: "couldn't reach YouTube" };
    }
  }),
);
for (const { clip, ok, note } of results) {
  console.log(`${ok ? 'ok     ' : 'PROBLEM'} ${clip.id} (${clip.shows.join(', ')}): ${note}`);
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
