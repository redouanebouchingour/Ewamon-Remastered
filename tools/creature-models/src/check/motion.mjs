// What stills cannot show, for every sculpted creature (or the ids given): loops that jump where they close, joints that
// snap within one frame, missing contract clips, NaN keys.   node src/check/motion.mjs [id ...]
// Fast strikes and rings that repeat every few degrees show up as well: read each line, not the count.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { OUT_DIR } from '../paths.mjs';
import { SCULPT_DIR } from '../sculpt-build.mjs';

const CONTRACT = ['idle', 'walk', 'windup', 'lunge', 'hurt', 'recoil', 'faint', 'celebrate', 'enter', 'exit', 'idle_look'];
const FRAME = 1 / 60;
const SNAP = 40;            // degrees in one frame
const SEAM = { rotation: 3, translation: 0.03, scale: 0.03 };

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, x, i) => s + x * b[i], 0)))) * (180 / Math.PI);

/** The track's value at a time, as the game's mixer reads it: linear, quaternions the short way round. */
function sampler(times, keys, turns) {
  return (t) => {
    let lo = 0; let hi = times.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
    const u = Math.max(0, Math.min(1, (t - times[lo]) / (times[hi] - times[lo])));
    const flip = turns && keys[lo].reduce((s, x, k) => s + x * keys[hi][k], 0) < 0 ? -1 : 1;
    const v = keys[lo].map((x, k) => x + (flip * keys[hi][k] - x) * u);
    const l = turns ? Math.hypot(...v) : 1;
    return v.map((x) => x / l);
  };
}

const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ids = named.length > 0 ? named : readdirSync(SCULPT_DIR).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
let clips = 0; let found = 0;
const say = (line) => { found++; console.log(line); };
for (const id of ids) {
  const doc = await io.readBinary(new Uint8Array(readFileSync(join(OUT_DIR, `${id}.rig.glb`))));
  const anim = doc.getRoot().listAnimations()[0];
  const table = anim.getExtras().ewaClips;
  clips += Object.keys(table).length;
  for (const c of CONTRACT) if (!table[c]) say(`${id}: no ${c}`);
  for (const ch of anim.listChannels()) {
    const path = ch.getTargetPath(); const joint = ch.getTargetNode().getName();
    const times = ch.getSampler().getInput().getArray(); const out = ch.getSampler().getOutput();
    const keys = Array.from({ length: times.length }, (_, i) => out.getElement(i, []));
    if (keys.flat().some((x) => !Number.isFinite(x))) say(`${id} ${joint} ${path}: NaN`);
    if (times.length < 2) continue;
    const at = sampler(times, keys, path === 'rotation');
    for (const [name, [a, b]] of Object.entries(table)) {
      if (['idle', 'walk', 'fly'].includes(name)) {
        const d = path === 'rotation' ? angle(at(a), at(b)) : Math.hypot(...at(a).map((x, k) => x - at(b)[k]));
        if (d > SEAM[path]) say(`${id} ${name} ${joint} ${path}: the loop jumps ${d.toFixed(2)}`);
      }
      if (path !== 'rotation') continue;
      let most = 0; let when = 0;
      for (let t = a; t + FRAME <= b; t += FRAME) { const d = angle(at(t), at(t + FRAME)); if (d > most) { most = d; when = t - a; } }
      if (most > SNAP) say(`${id} ${name} ${joint}: ${most.toFixed(0)} degrees in one frame at ${when.toFixed(2)} s of ${(b - a).toFixed(2)}`);
    }
  }
}
console.log(`${ids.length} creatures, ${clips} clips, ${found} to look at`);
