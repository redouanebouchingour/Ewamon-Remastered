// A clip looked at without a browser, a GPU or a build: the sculpt, posed by its own rig, in look.mjs' software renderer.
//   node src/pose.mjs <id> [--list 'idle:0,walk:0.25,faint:1' | --clip idle_out:8] [--view 40:18] [--cols 6] [--size 300] [--span 52] [--centre 0,2,21] [--out file.png]
// `--clip name:n` is n even steps through one clip. Good for silhouettes, faces, timing and torn skin; the game's light and size are still judged in the sandbox.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { PKG, PREVIEW_DIR } from './paths.mjs';
import { DEG, render } from './sculpt.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const id = process.argv[2]; const load = (dir) => import(pathToFileURL(join(PKG, dir, `${id}.mjs`)).href);
const mesh = (await load('sculpt')).build(); const { joints, clips } = (await load('rigs')).default;
const FULL = 'idle:0,idle:0.4,idle_look:0.3,idle_look:0.7,walk:0,walk:0.25,walk:0.5,walk:0.75,windup:1,lunge:0.36,hurt:0.3,recoil:0.5,celebrate:0.25,celebrate:0.6,enter:0.45,enter:0.68,exit:1,faint:0.35,faint:0.6,faint:1';
const [one, steps] = (arg('--clip', '') || ':').split(':');
const list = one ? Array.from({ length: Number(steps || 8) }, (_, i) => [one, i / (Number(steps || 8) - 1)]) : arg('--list', FULL).split(',').map((q) => { const [c, u] = q.split(':'); return [c, Number(u)]; });
const [yaw, pitch] = arg('--view', '40:18').split(':').map(Number); const S = Number(arg('--size', 300)); const at = Object.fromEntries(joints.map((j) => [j.name, j]));

/** Column vectors, 3 x 4: rotate([rx, ry, rz]) of OpenSCAD is Rz Ry Rx. */
const rot = ([x, y, z]) => { const [a, b, c] = [x, y, z].map((v) => v * DEG); const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)]; return [[cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa], [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa], [-sb, cb * sa, cb * ca]]; };
const mm = (A, B) => A.map((r) => [0, 1, 2].map((k) => r[0] * B[0][k] + r[1] * B[1][k] + r[2] * B[2][k]));
const mv = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
function posed(clip, u) {
  const c = clips[clip]; if (!c) throw new Error(`${id} has no clip '${clip}'`); const q = c.pose(u * c.seconds, u); const G = {};
  for (const j of joints) {
    const e = q[j.name] ?? {}; const s = [e.s ?? j.scale ?? 1].flat(); const sc = s.length === 3 ? s : [s[0], s[0], s[0]]; const R0 = rot(j.rot ?? [0, 0, 0]); const P = j.parent ? G[j.parent] : { M: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0], at: [0, 0, 0] };
    const R = mm(R0, rot(e.r ?? [0, 0, 0])); const M = mm(P.M, R.map((r) => r.map((v, k) => v * sc[k]))); const off = j.at.map((v, k) => v - P.at[k]); const t = mv(P.M, off.map((v, k) => v + mv(R0, e.p ?? [0, 0, 0])[k])).map((v, k) => v + P.t[k]);
    G[j.name] = { M: mm(M, [0, 1, 2].map((k) => R0.map((r) => r[k]))), M0: M, t, at: j.at }; G[j.name].M = M;
  }
  // the skin goes from the bind pose (every joint at rest, scale 1) to this one
  const B = Object.fromEntries(joints.map((j) => { let R = rot(j.rot ?? [0, 0, 0]); for (let p = j.parent; p; p = at[p].parent) R = mm(rot(at[p].rot ?? [0, 0, 0]), R); return [j.name, [0, 1, 2].map((k) => R.map((r) => r[k]))]; }));
  const K = Object.fromEntries(joints.map((j) => [j.name, mm(G[j.name].M, B[j.name])])); const n = mesh.pos.length / 3; const pos = new Array(n * 3).fill(0); const nrm = new Array(n * 3).fill(0);
  for (let i = 0; i < n; i++) { const p = [0, 1, 2].map((k) => mesh.pos[i * 3 + k]); const m = [0, 1, 2].map((k) => mesh.nrm[i * 3 + k]); for (const [j, w] of mesh.skin[i]) { const g = G[j]; if (!g) throw new Error(`no joint '${j}'`); const a = mv(K[j], p.map((v, k) => v - g.at[k])); const b = mv(K[j], m); for (let k = 0; k < 3; k++) { pos[i * 3 + k] += w * (a[k] + g.t[k]); nrm[i * 3 + k] += w * b[k]; } } const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nrm[i * 3 + k] /= l; }
  return { ...mesh, pos, nrm };
}
const tiles = list.map(([c, u]) => render(posed(c, u), { yaw, pitch, S, span: Number(arg('--span', 52)), centre: arg('--centre', '0,2,21').split(',').map(Number) }));
const cols = Math.min(Number(arg('--cols', 6)), tiles.length); const out = arg('--out', join(PREVIEW_DIR, `${id}.pose.png`));
const label = (i) => ({ input: Buffer.from(`<svg width="${S}" height="22"><text x="6" y="16" font-family="monospace" font-size="14" fill="#fff">${list[i][0]} ${list[i][1].toFixed(2)}</text></svg>`), left: (i % cols) * S, top: Math.floor(i / cols) * S });
await sharp({ create: { width: S * cols, height: S * Math.ceil(tiles.length / cols), channels: 3, background: '#000' } }).composite(tiles.flatMap((input, i) => [{ input, raw: { width: S, height: S, channels: 3 }, left: (i % cols) * S, top: Math.floor(i / cols) * S }, label(i)])).png().toFile(out);
console.log(`${id}: ${list.length} poses -> ${out}`);
