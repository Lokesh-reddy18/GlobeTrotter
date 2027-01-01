// Downloads talking gestures from the Microsoft Rocketbox library (MIT) and reduces them to the
// JSON that loadMotion reads: bone rotations and hip position, 15 keys a second. Run: node scripts/build-motion.mjs
import { writeFileSync } from 'node:fs';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const SOURCE =
  'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Animations/all_animations_max_motextr_static';
const CLIPS = { talk: 'm_gestic_talk_neutral_01', 'talk-female': 'f_gestic_talk_neutral_01' };
const SECONDS = 12;

globalThis.self = globalThis.window = globalThis;
const round = (value) => Math.round(value * 1e4) / 1e4;

for (const [name, clip] of Object.entries(CLIPS)) {
  const response = await fetch(`${SOURCE}/${clip}.max.fbx`);
  if (!response.ok) throw new Error(`${clip}: ${response.status}`);
  const [animation] = new FBXLoader().parse(await response.arrayBuffer(), '').animations;
  const tracks = animation.tracks
    .filter((track) => track.name === 'Bip01.position' || track.name.endsWith('.quaternion'))
    .map((track) => {
      const width = track.getValueSize();
      const keys = [...track.times.keys()].filter((i) => i % 2 === 0 && track.times[i] <= SECONDS);
      return {
        name: track.name,
        times: keys.map((i) => round(track.times[i])),
        values: keys.flatMap((i) => Array.from(track.values.slice(i * width, (i + 1) * width), round)),
      };
    });
  const duration = tracks[0].times.at(-1);
  writeFileSync(`public/animations/${name}.json`, JSON.stringify({ duration, tracks }));
  console.log(name, `${duration}s, ${tracks.length} tracks`);
}
