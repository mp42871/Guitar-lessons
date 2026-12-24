// Downloads the guitar sounds the app uses. The files are committed, so this only runs when they change.
import { writeFile } from 'node:fs/promises';

const FROM = 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/acoustic_guitar_steel-mp3';
const NOTES = ['E2', 'G2', 'Bb2', 'Db3', 'E3', 'G3', 'Bb3', 'Db4', 'E4', 'G4', 'Bb4', 'Db5', 'E5'];

for (const note of NOTES) {
  const response = await fetch(`${FROM}/${note}.mp3`);
  if (!response.ok) throw new Error(`${note}: ${response.status}`);
  await writeFile(new URL(`../public/samples/${note}.mp3`, import.meta.url), Buffer.from(await response.arrayBuffer()));
}
console.log(`Saved ${NOTES.length} sounds`);
