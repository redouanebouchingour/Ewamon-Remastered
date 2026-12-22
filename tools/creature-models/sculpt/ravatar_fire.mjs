// Ravatar, fire relic: Ravatar's body (sculpt/ravatar.mjs) in obsidian. From the sprite: a red arrow with a yellow heart,
// blazing eyes, jagged black armour with ember cracks (a cuirass open over the belly, lava swirls on the pecs, orange gems
// on breastbone, belt, shoulders and back), pauldrons and bracers bristling with shards, both fists on fire, the bark of the
// base gone black with ember edges, and a tail whose fur turns to flame: russet, orange, a yellow heart, red tongues and
// black smoke off its outer edge. Fire licks at its feet.
import { across, add, cross, lerp3, mix, mul, spline, sub, unit } from '../src/sculpt.mjs';
import { J as BJ, armW, bodyW, decal, gem, headPlace, make, plate, rock, settleOn, shell, side, spiral, strand, stream, tailW } from './ravatar.mjs';

const RAMPS = {
  bark: [[0, '#0d090d'], [0.25, '#271b1c'], [0.5, '#45312a'], [0.75, '#6c4c38'], [1, '#a0704a']],
  obsidian: [[0, '#07060b'], [0.3, '#1c181f'], [0.6, '#373038'], [0.85, '#5e5257'], [1, '#93827c']],
  ember: [[0, '#6b1406'], [0.4, '#d63c0a'], [0.75, '#ff7a14'], [1, '#ffc23a']],
  flame: [[0, '#4a0d08'], [0.2, '#c22a06'], [0.45, '#ee520c'], [0.7, '#ff8c16'], [0.88, '#ffc22e'], [1, '#ffe98a']],
  russet: [[0, '#2a120e'], [0.35, '#6a2c1a'], [0.7, '#b2552a'], [1, '#ec8f3e']],
  smoke: [[0, '#0c080c'], [0.5, '#2c2024'], [1, '#5b3a34']],
  fireEye: [[0, '#f04a08'], [0.6, '#ff9a18'], [1, '#ffd84a']],
  paw: [[0, '#2a0a08'], [0.4, '#8a200a'], [0.75, '#e2560e'], [1, '#ffb030']],
  hair: [[0, '#151014'], [0.25, '#302523'], [0.5, '#503f36'], [0.75, '#7a6250'], [1, '#a08466']],
};
const SIDES = ['L', 'R'];
const only = (j) => () => [[j, 1]];
const TAIL = [[0.2, 3.0, 13.6], [2.8, 5.6, 9.2], [7.4, 7.0, 6.6], [12.6, 6.8, 8.0], [15.8, 6.2, 13.0], [16.6, 5.8, 18.4], [18.4, 5.4, 23.0], [19.4, 5.2, 26.6]];

/** A tongue of fire from `p` along `d`, licking to and fro: hot at the root, red at the tip. */
export function tongue(S, name, p, d, L, W, { R, bend = 0.35, m = 'flame', hot = 0.98, cool = 0.3, out = [0, -1, 0.2], glow = 0.6, skin, seg = 6, n = 1, flank = 0.22 }) {
  const D = unit(d); const b = unit(cross(D, out)); const k = L * bend * (R() < 0.5 ? -1 : 1) * (0.5 + 0.5 * R());
  const pts = [p, add(add(p, mul(D, L * 0.33)), mul(b, k * 0.45)), add(add(p, mul(D, L * 0.68)), mul(b, -k * 0.2)), add(add(p, mul(D, L)), mul(b, k * 0.55))];
  strand(S, name, { pts, out, W, seg, m, base: hot, tipS: cool, flank, full: 0.36, head: 0.2, thick: 0.5, glow: glow ? (t, x) => glow * (1 - 0.55 * t) * (1 - 0.4 * Math.abs(x)) : null, ao: 0, ghost: true, skin });
  void n;
}

/** Fire round a hand: tongues leaving the palm and the knuckles, streaming up and outwards. */
export function blaze(S, R, { c, y, k, joint, count = 24, size = 1 }) {
  const e1 = across([k, 0, 0.2], y); const e2 = cross(y, e1); const skin = only(joint);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4; const v = -2.6 + 6.0 * (((i * 0.618) % 1)); const r = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
    const p = add(add(c, mul(y, v)), mul(r, 1.3 * size)); const L = (5.0 + 3.6 * R()) * size * (v > 0.5 ? 1.15 : 0.9);
    tongue(S, `${joint} ${i}`, p, add(add(mul(r, 0.42), [k * 0.32, 0.14, 1]), mul(y, -0.25)), L, (1.0 + 0.4 * R()) * size, { R, out: r, skin, hot: 0.92 + 0.08 * R(), cool: 0.28 + 0.25 * R(), seg: 6, bend: 0.28 });
  }
}

function extra(S, kit) {
  const { body, head, R, jit } = kit; const hot = { m: 'ember', glow: 0.6, s: 0.8, ao: 0 };
  // the arrow's yellow heart and the fire flaring from the eyes
  decal(S, 'arrow heart', head, { pts: [[0, -2.9, 2.6], [0, -3.1, 1.75], [0, -3.4, 1.0], [0, -3.95, 0.3]], w: (t) => 0.34 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (t < 0.95 ? 1 : 0), seg: 8, m: 'flame', s: 0.94, glow: 0.7, place: headPlace, skin: only('head'), ao: 0, lift: 0.15 });
  for (const k of [1, -1]) decal(S, `eye flare ${k}`, head, { pts: [[2.6 * k, -3.3, -0.05], [3.3 * k, -2.2, 0.55], [3.7 * k, -0.9, 1.6]], w: (t) => 0.38 * (1 - t) + 0.03, seg: 7, m: 'ember', s: 0.55, glow: 0.55, place: headPlace, skin: only('head'), ao: 0, lift: 0.1 });
  // the cuirass: a front plate over the chest, a back plate, both torn along the edge
  const jag = (n, k, ph) => (a) => 1 + k * (Math.abs(((a * n) / (Math.PI * 2) + ph + 10) % 1 - 0.5) * 4 - 1);
  const crack = (x, y, z) => { const c = Math.abs(Math.sin(x * 1.5 + 1.2 * Math.sin(z * 1.4) + 0.6)); const d = Math.abs(Math.sin(z * 1.25 - Math.abs(x) * 0.9 + 0.4)); return c < 0.1 || d < 0.1; };
  const slab = (p, n, { cav, ridge }) => ({ m: 'obsidian', s: 0.5 - 0.8 * cav + 0.6 * (ridge - 0.25) + 0.2 * n[2] + 0.12 * Math.sin(p[0] * 2.3 + p[2] * 1.7) });
  const rough = (x, y, z) => (crack(x, y, z) ? -0.1 : 0.05 * Math.sin(x * 3 + z * 2));
  const front = shell(S, 'cuirass', body, { c: [0, -3.5, 22.1], out: [0, -1, 0.2], rx: 6.3, ry: 4.3, R: jag(11, 0.07, 0.25), th: 0.5, dome: 0.3, depth: 2.6, tris: 700, skin: bodyW, h: 0.2, rough, paint: slab });
  const back = shell(S, 'back plate', body, { c: [0, 4.2, 20.4], out: [0, 1, 0.1], rx: 6.3, ry: 5.0, R: jag(13, 0.08, 0), th: 0.55, dome: 0.3, depth: 2.8, tris: 700, skin: bodyW, h: 0.22, rough, paint: slab });
  for (const s of SIDES) {
    const k = side(s); const aw = only(`arm${s}`);
    // lava eyes on the pecs
    const c = [k * 3.1, -4.7, 21.4]; const X = [k, 0.2, 0.42]; const Yu = [0, 0, 1];
    const rimP = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; const r = Math.abs(Math.sin(a)) ** 1.2 * Math.sign(Math.sin(a)); return add(c, add(mul(X, Math.cos(a) * 2.1), mul(Yu, r * 1.3))); });
    decal(S, `lava rim ${s}`, front, { pts: rimP, w: 0.3, seg: 26, ...hot, s: 0.5, skin: bodyW });
    decal(S, `lava swirl ${s}`, front, { pts: spiral(c, X, Yu, { r: 1.15, r1: 0.15, turns: 1.2, a0: 200, squash: 0.75 }), w: 0.27, seg: 16, m: 'flame', s: 0.85, glow: 0.7, ao: 0, skin: bodyW });
    // embers along the ribs
    [17.9, 16.8, 15.8].forEach((z, i) => decal(S, `rib ember ${s}${i}`, body, { pts: [[k * 2.4, -3.2, z - 0.4], [k * 3.6, -2.6, z + 0.2], [k * 4.6, -1.2, z + 0.7]], w: (t) => 0.27 * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 7, ...hot, s: 0.6, skin: bodyW }));
    // gems in the back, sitting on the plate
    for (const [n, x, z, u, w0, h0] of [['', 2.9, 21.4, [-0.8, 0, 0.7], 0.72, 1.5], [' b', 3.6, 18.2, [-0.9, 0, 0.35], 0.52, 1.15]]) { const q = settleOn(back)([k * x, 6.5, z]); gem(S, `back ember${n} ${s}`, { at: q.p, out: q.n, up: unit([k * u[0], 0, u[2]]), w: w0, h: h0, t: 0.5, m: 'ember', glow: 0.7, skin: bodyW }); }
    // pauldrons: a cap under rows of shards, a gem in front and behind
    const sh = add(BJ.shoulder[s], [k * 0.5, -0.1, 0.35]);
    shell(S, `pauldron ${s}`, body, { c: sh, out: unit([k * 0.85, -0.12, 0.55]), rx: 3.4, ry: 3.4, R: jag(9, 0.07, 0), th: 0.7, dome: 0.15, depth: 0.7, tris: 320, skin: aw, h: 0.24, rough, paint: slab });
    for (let i = 0; i < 11; i++) {
      const row = i < 6 ? 0 : 1; const a = mix(-1.9, 1.9, row ? (i - 6) / 4 : i / 5); const o = unit([k * (0.55 + 0.3 * row), Math.sin(a) * 0.95, 0.75 - 0.3 * row - 0.1 * Math.abs(a)]);
      const dir = unit(add(add(mul(o, 0.6), [k * 0.45, 0.1, 0.75 - 0.35 * row]), [0, Math.sin(a) * 0.3, 0]));
      plate(S, `shard ${s}${i}`, { root: add(sh, mul(o, 2.9)), dir, end: unit(add(dir, [0, 0, 0.35])), out: across(o, dir), L: (row ? 3.6 : 5.0) + jit(0.6), W: 0.95, T: 0.5, m: 'obsidian', lit: 0.5, tone: jit(0.06), flip: i % 2 ? 1 : -1, edge: i % 3 === 1 ? { m: 'ember', s: 0.6, glow: 0.4 } : null, skin: aw, seg: 4, base: 0.85 });
    }
    for (const [i, o] of [unit([k * 0.6, -1, 0.05]), unit([k * 0.7, 0.9, 0.05])].entries()) gem(S, `pauldron ember ${s}${i}`, { at: add(sh, mul(o, 3.65)), out: o, up: unit([k * 0.6, 0, 1]), w: 0.66, h: 1.2, t: 0.45, m: 'ember', glow: 0.7, skin: aw });
    // bracers: black, shards breaking away at the elbow and the wrist
    const e = BJ.elbow[s]; const w = BJ.wrist[s]; const ax = unit(sub(e, w)); const mid = lerp3(e, w, 0.56); const bo = across([k, -0.35, 0.35], ax); const bx = cross(ax, bo); const fw = (p) => armW(s, p);
    shell(S, `bracer ${s}`, body, { c: mid, out: bo, up: ax, rx: 4, ry: 2.3, th: 0.42, dome: 0, depth: 4, tris: 360, skin: fw, h: 0.22, rough, paint: slab });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const o = add(mul(bo, Math.cos(a)), mul(bx, Math.sin(a))); const dir = unit(add(mul(ax, 1), mul(o, 0.42))); plate(S, `bracer shard ${s}${i}`, { root: add(add(mid, mul(ax, 0.4 + 0.5 * (i % 2))), mul(o, 2.25)), dir, out: across(o, dir), L: 3.8 + (i % 2) * 0.9 + jit(0.3), W: 0.85, T: 0.5, m: 'obsidian', lit: 0.5, tone: jit(0.06), edge: i % 3 === 0 ? { m: 'ember', s: 0.6, glow: 0.4 } : null, skin: only(`fore${s}`), seg: 4, base: 0.85 }); }
    blaze(S, R, { c: add(w, mul(ax, -2.7)), y: mul(ax, -1), k, joint: `flame${s}` });
    // fire at the feet: a crescent of tongues behind and outside each foot
    const an = BJ.ankle[s];
    for (let i = 0; i < 10; i++) { const a = mix(-0.9, 2.5, i / 9); const o = [k * Math.cos(a), Math.sin(a) * 0.9, 0]; const p = add([an[0], an[1] - 0.6, 0.1], mul(o, 3.5 + 0.8 * R())); tongue(S, `ground fire ${s}${i}`, p, add(mul(o, 0.55), [k * 0.2, 0.1, 1]), 3.4 + 4.0 * Math.sin(Math.PI * (i / 9)) + 1.4 * R(), 1.05, { R, out: o, skin: only(`fire${s}`), cool: 0.32, bend: 0.3 }); }
  }
  gem(S, 'breast ember', { at: [0, -4.35, 22.0], out: [0, -1, 0.15], w: 0.85, h: 1.45, t: 0.6, m: 'ember', glow: 0.7, skin: bodyW });
  gem(S, 'belt ember', { at: [0, -4.75, 15.0], out: [0, -1, 0], w: 1.0, h: 1.7, t: 0.6, m: 'ember', glow: 0.7, skin: only('body') });
  gem(S, 'spine ember', { at: settleOn(back)([0, 6.5, 23.0]).p, out: [0, 1, 0.2], w: 0.62, h: 1.5, t: 0.45, m: 'ember', glow: 0.7, skin: bodyW });
  // the tail: russet fur that catches fire on its way up
  stream(S, 'tail', {
    path: TAIL, radii: [1.3, 2.3, 3.0, 3.5, 3.7, 3.4, 2.4, 0.4], rows: 8, per: 7, flow: 0.33, W: 1.7, R, core: (t) => (t < 0.4 ? { m: 'russet', s: 0.4 } : { m: 'flame', s: 0.75, glow: 0.2 }),
    style: (u, c, a, i) => {
      const inner = c > 0.1;   // c > 0: the side towards the body and up
      if (u < 0.3) return { m: 'russet', base: 0.42, tipS: 0.85, lift: 0.4, tone: jit(0.1) };
      if (c < -0.55 && i % 2) return { m: 'smoke', base: 0.7, tipS: 0.2, lift: 2.2, flow: 0.95, W: 1.0, tone: 0, tip: [jit(0.5), 0, 0.8] };
      const heat = inner ? 1.0 : 0.85;
      return { m: 'flame', base: heat, tipS: inner ? 0.66 : 0.4, lift: 1.2 + 1.6 * R(), tip: [jit(0.7), jit(0.5), 0.9], flow: 1.05, tone: jit(0.07), flank: 0.2, glow: (t, x) => 0.4 * (1 - t) * (1 - 0.6 * Math.abs(x)), ao: 0.1 };
    },
  });
  const at = (u) => spline(TAIL, u); const skin = () => tailW(1);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4; const q = 0.72 + 0.2 * ((i * 0.618) % 1); const r = [Math.cos(a), Math.sin(a), 0]; const long = i % 3 === 0;
    tongue(S, `tail tongue ${i}`, add(at(q), mul(r, spline([[3.3], [2.4], [1.0]], (q - 0.72) / 0.22)[0] * 0.75)), add(mul(r, 0.34 - 0.75 * (q - 0.72) / 0.22), [0.22, 0, 1]), (long ? 10.0 : 6.2) + 1.6 * R(), long ? 1.7 : 1.35, { R, skin, seg: 7, hot: 0.95, cool: 0.24, bend: 0.3, out: r });
  }
  // sparks and cinders torn off it
  for (let i = 0; i < 9; i++) rock(S, `spark ${i}`, { at: add(at(mix(0.62, 1, i / 8)), [2.6 + jit(1.6) + (i % 3), jit(1.2), 2.4 + jit(2.0)]), r: [0.2, 0.2, 0.42 + 0.2 * R()], R, m: i % 3 ? 'ember' : 'smoke', tone: i % 3 ? 0.35 : 0, glow: i % 3 ? 0.6 : 0, skin: only('sparks') });
}

export const TAIL_TIP = spline(TAIL, 0.95);
export const model = make({
  ramps: RAMPS, marks: { m: 'ember', glow: 0.5, shade: () => 0.34 }, tats: null, eyes: 'fireEye', eyeGlow: 0.6, bracers: true, mantle: 'nape', chestV: false, spine: 30, torsoTris: 1200, thinFur: true, tail: false, tailPath: TAIL,
  handGlow: 0.25, barkEdge: (i) => (i % 3 === 1 ? { m: 'ember', s: 0.45, glow: 0.25 } : null), extra,
});
export const J = model.J;
export const build = model.build;
export default model;
