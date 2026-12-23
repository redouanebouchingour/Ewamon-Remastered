// The acting clips of the cutscenes for every person: rigs/trainers/_acting.mjs -> packages/client/public/people/acting.json, one small
// file for the whole cast, its row in people.json and there each person's `eyeM`.     node src/acting.mjs
//
// { version, rest: { up, fore }, clips: { id: { seconds, frames, loop, props, gaze, ch: [channel], data } } }. `data`: base64 of little-endian int16,
// frame after frame, `frames` of them evenly over `seconds`; a frame holds the channels of `ch` in order. In the GLB's frame (Y up, the face along
// +Z, +X their own left):
//   q:<joint>  three numbers, x y z of a unit quaternion (w >= 0) / 32767      joint: hips chest neck head arml forel handl armr forer handr footl footr
//   p:<joint>  three numbers / 32767 * 2, in leg lengths (hip joint to ankle)  joint: hips footl footr
//   k:l, k:r   one number / 32767: how much of that arm is the clip's
// A channel that never moves is left out. `rest`: how the left arm of the reference body hangs as modelled; the game turns an arm that hangs
// differently by the difference.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ARM_REST, CLIPS } from '../rigs/trainers/_acting.mjs';
import { matR } from '../rigs/lib/limbs.mjs';
import { ROOT } from './paths.mjs';

const FPS = 15;
const LEG = 16.2;                                             // plan({}): hip joint to ankle
const OUT = join(ROOT, 'packages/client/public/people');
const JOINTS = ['hips', 'chest', 'neck', 'head', 'arml', 'forel', 'handl', 'armr', 'forer', 'handr', 'footl', 'footr'];
const glb = ([x, y, z]) => [x, z, -y];

/** Unit quaternion [x, y, z, w] (w >= 0, scad frame) of a rotation matrix. */
export function quat(M) {
  const t = M[0][0] + M[1][1] + M[2][2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(M[2][1] - M[1][2]) / s, (M[0][2] - M[2][0]) / s, (M[1][0] - M[0][1]) / s, s / 4]; } else {
    const i = [0, 1, 2].reduce((a, b) => (M[b][b] > M[a][a] ? b : a), 0); const j = (i + 1) % 3; const k = (i + 2) % 3; const s = Math.sqrt(1 + M[i][i] - M[j][j] - M[k][k]) * 2;
    q = [0, 0, 0, (M[k][j] - M[j][k]) / s]; q[i] = s / 4; q[j] = (M[j][i] + M[i][j]) / s; q[k] = (M[k][i] + M[i][k]) / s;
  }
  const n = Math.hypot(...q) * (q[3] < 0 ? -1 : 1); return q.map((v) => v / n);
}
const right = ([x, y, z, w]) => [x, -y, -z, w];               // the mirror image

/** Every channel of a pose, by name. */
function channels(p) {
  const out = {}; const none = [0, 0, 0]; const q = (n, Q) => { out[`q:${n}`] = [...glb(Q.slice(0, 3)), Q[3]]; };
  q('hips', quat(matR(p.hips?.r ?? none))); out['p:hips'] = glb(p.hips?.p ?? none).map((v) => v / LEG / 2);
  for (const n of ['chest', 'neck', 'head']) q(n, quat(matR(p[n] ?? none)));
  for (const s of ['L', 'R']) {
    const a = p[s]; const m = s === 'L' ? (x) => x : right; const i = s.toLowerCase(); const f = p.feet?.[s];
    for (const [n, k] of [['arm', 'up'], ['fore', 'fore'], ['hand', 'hand']]) q(`${n}${i}`, a ? m(quat(a[k])) : [0, 0, 0, 1]);
    q(`foot${i}`, quat(matR(f?.r ?? none))); out[`p:foot${i}`] = glb(f?.p ?? none).map((v) => v / LEG / 2); out[`k:${i}`] = [a?.k ?? 0];
  }
  return out;
}

export function bake() {
  const clips = {}; const r4 = (x) => Math.round(x * 1e4) / 1e4;
  for (const [id, c] of Object.entries(CLIPS)) {
    const frames = Math.round(c.seconds * FPS) + 1; const F = Array.from({ length: frames }, (_, i) => channels(c.pose((i / (frames - 1)) * c.seconds)));
    const names = [...JOINTS.map((j) => `q:${j}`), 'p:hips', 'p:footl', 'p:footr', 'k:l', 'k:r']; const ch = names.filter((n) => F.some((f) => f[n].slice(0, 3).some((v) => Math.abs(v) > 2e-4)));
    for (const n of ch) {
      if (F.some((f) => f[n].some((v) => !Number.isFinite(v) || Math.abs(v) > 1 + 1e-9))) throw new Error(`${id} ${n}: out of range`);
      // w is not stored: a turn that passes half a circle would flip between two frames
      if (n.startsWith('q:')) F.forEach((f, i) => { if (i > 0 && f[n].reduce((s, v, k) => s + v * F[i - 1][n][k], 0) < 0.5) throw new Error(`${id} ${n}: jumps at ${((i / (frames - 1)) * c.seconds).toFixed(2)} s`); });
    }
    const width = (n) => (n.startsWith('k:') ? 1 : 3); const w = ch.reduce((s, n) => s + width(n), 0); const data = new Int16Array(frames * w);
    F.forEach((f, i) => { let o = i * w; for (const n of ch) for (let k = 0; k < width(n); k++) data[o++] = Math.round(Math.max(-1, Math.min(1, f[n][k])) * 32767); });
    clips[id] = { seconds: c.seconds, frames, loop: c.loop.map(r4), props: c.props, gaze: c.gaze, ch, data: Buffer.from(data.buffer).toString('base64') };
  }
  return { version: 1, rest: { up: glb(ARM_REST[0]).map(r4), fore: glb(ARM_REST[1]).map(r4) }, clips };
}

/** Writes acting.json; returns its row for people.json. */
export function writeActing() {
  const bytes = Buffer.from(`${JSON.stringify(bake())}\n`); writeFileSync(join(OUT, 'acting.json'), bytes);
  return { url: 'acting.json', bytes: bytes.length, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 16) };
}

/** How high the eyes of a packed person stand, as a share of the whole height: the rest places of their joints, read from the GLB's JSON. */
export function eyeShare(glb) {
  const nodes = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')).nodes; const up = new Map(); nodes.forEach((n, i) => { for (const c of n.children ?? []) up.set(c, i); });
  let y = 0; for (let i = nodes.findIndex((n) => n.name === 'eyeL'); i !== undefined; i = up.get(i)) y += nodes[i].translation?.[1] ?? 0;
  return y;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('src/acting.mjs')) {
  const file = join(OUT, 'people.json'); const m = JSON.parse(readFileSync(file, 'utf8')); const acting = writeActing();
  for (const p of Object.values(m.models)) p.eyeM = Math.round(p.heightM * eyeShare(readFileSync(join(OUT, p.url))) * 1e4) / 1e4;
  writeFileSync(file, `${JSON.stringify({ version: m.version, acting, models: m.models, looks: m.looks }, null, 1)}\n`);
  console.log(`acting: ${Object.keys(CLIPS).join(', ')}, ${(acting.bytes / 1024).toFixed(1)} KB`);
}
