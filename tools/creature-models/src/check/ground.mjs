// The lowest point of every clip, for every sculpted creature (or the ids given), in sculpt units (40 = its height at rest):
// swords, claws, tails and coils that dip through the floor. The sheets hide it: the ground covers what is under it.
//   node src/check/ground.mjs [id ...] [--below 1.5]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { OUT_DIR } from '../paths.mjs';
import { SCULPT_DIR } from '../sculpt-build.mjs';

const STEPS = 12;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

/** Column-major 4 x 4 product, and the matrix of a translation, rotation and scale. */
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (t, [x, y, z, w], s) => [
  (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
  2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
  2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];

function valueAt({ times, keys, path }, t) {
  let i = 0; while (i < times.length - 2 && times[i + 1] < t) i++;
  const a = keys[i]; const b = keys[Math.min(i + 1, keys.length - 1)];
  const u = times.length < 2 ? 0 : Math.max(0, Math.min(1, (t - times[i]) / (times[i + 1] - times[i] || 1)));
  const flip = path === 'rotation' && a.reduce((s, x, k) => s + x * b[k], 0) < 0 ? -1 : 1;
  const v = a.map((x, k) => x + (flip * b[k] - x) * u);
  const l = path === 'rotation' ? Math.hypot(...v) : 1;
  return v.map((x) => x / l);
}

const args = process.argv.slice(2);
const at = args.indexOf('--below'); const below = at < 0 ? 1.5 : Number(args[at + 1]);
const named = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
const ids = named.length > 0 ? named : readdirSync(SCULPT_DIR).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
let found = 0;
for (const id of ids) {
  const root = (await io.readBinary(new Uint8Array(readFileSync(join(OUT_DIR, `${id}.rig.glb`))))).getRoot();
  const anim = root.listAnimations()[0]; const skin = root.listSkins()[0]; const joints = skin.listJoints();
  const prim = root.listNodes().find((n) => n.getMesh()).getMesh().listPrimitives()[0];
  const all = (name) => { const a = prim.getAttribute(name); return Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, [])); };
  const [pos, js, ws] = [all('POSITION'), all('JOINTS_0'), all('WEIGHTS_0')];
  const tracks = anim.listChannels().map((c) => { const o = c.getSampler().getOutput(); return { node: c.getTargetNode(), path: c.getTargetPath(), times: c.getSampler().getInput().getArray(), keys: Array.from({ length: o.getCount() }, (_, i) => o.getElement(i, [])) }; });
  const parent = new Map(); for (const a of root.listNodes()) for (const b of a.listChildren()) parent.set(b, a);
  const lowest = (t) => {
    const local = new Map(root.listNodes().map((n) => [n, { translation: n.getTranslation(), rotation: n.getRotation(), scale: n.getScale() }]));
    for (const c of tracks) local.get(c.node)[c.path] = valueAt(c, t);
    const world = new Map();
    const place = (n) => { if (!world.has(n)) { const l = local.get(n); const m = trs(l.translation, l.rotation, l.scale); world.set(n, parent.has(n) ? mul(place(parent.get(n)), m) : m); } return world.get(n); };
    const M = joints.map((j, i) => mul(place(j), skin.getInverseBindMatrices().getElement(i, [])));
    let low = [Infinity, ''];
    for (let i = 0; i < pos.length; i++) {
      const [x, y, z] = pos[i]; let h = 0;
      for (let k = 0; k < 4; k++) if (ws[i][k]) { const m = M[js[i][k]]; h += ws[i][k] * (m[1] * x + m[5] * y + m[9] * z + m[13]); }
      if (h < low[0]) low = [h, joints[js[i][0]].getName()];
    }
    return low;
  };
  for (const [clip, [a, b]] of Object.entries(anim.getExtras().ewaClips)) {
    let low = [Infinity, '', 0];
    for (let f = 0; f <= STEPS; f++) { const l = lowest(a + ((b - a) * f) / STEPS); if (l[0] < low[0]) low = [...l, f / STEPS]; }
    if (low[0] * 40 < -below) { found++; console.log(`${id} ${clip}: ${(-low[0] * 40).toFixed(1)} under the ground (${low[1]}, at ${low[2].toFixed(2)})`); }
  }
}
console.log(`${ids.length} creatures, ${found} clips deeper than ${below}`);
