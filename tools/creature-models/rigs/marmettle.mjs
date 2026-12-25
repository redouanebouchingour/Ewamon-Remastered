// Marmettle's rig: a marmot that is a kettle. The model is a sculpt (sculpt/marmettle.mjs) with its own skin weights; this file has the skeleton and the clips.
// Everybody knows the song: here is the handle, here is the spout, tip it over and pour it out. That is its attack. Frightened, it goes down into the kettle until the
// mug on its head is a lid again. Its fidgets: somebody is coming (it boils, the lid rattles, it whistles), and lifting its hat to whoever that is.
import { ARM, E, J, TIP, WAY } from '../sculpt/marmettle.mjs';
import { eyeJointsOf } from '../sculpt/lib/snail.mjs';
import { HIDE, K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { blinkAt, ears, eyes, gaze, mouth, steps, swingArm, tail } from './lib/marmot.mjs';

const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'ruff', parent: 'body', at: J.ruff }, { name: 'neck', parent: 'body', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'lid', parent: 'head', at: J.lid },
  ...['L', 'R'].flatMap((s) => [{ name: `foot${s}`, parent: 'root', at: J.foot[s] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `stalk${s}`, parent: 'head', at: E[s] }, { name: `brow${s}`, parent: 'head', at: [E[s][0], E[s][1], E[s][2] + 3.2] }]), ...eyeJointsOf(E, true),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'arm', parent: 'body', at: ARM.sh }, { name: 'fore', parent: 'arm', at: ARM.el }, { name: 'hand', parent: 'fore', at: ARM.wr },
  ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), ...J.spout.map((at, i) => ({ name: `spout${i + 1}`, parent: i ? `spout${i}` : 'body', at })),
  { name: 'jet', parent: 'spout3', at: TIP, scale: HIDE }, ...[0, 1, 2].map((i) => ({ name: `steam${i}`, parent: 'spout3', at: TIP, scale: HIDE })),
];
/** The kettle: leaning to a side or forward over its feet, squashed; `up` off the ground with its feet. */
const kettle = ({ side = 0, fwd = 0, turn = 0, y = 0, dip = 0, sq = 0 } = {}) => ({ body: { r: [fwd, side, turn], p: [0, y, -dip], s: [1 + 0.5 * sq, 1 + 0.5 * sq, 1 - sq] } });
/** The head on it: `down` 1 is in the kettle, with the mug for a lid (that keeps its own size). */
const top = ({ down = 0, nod = 0, tilt = 0, look = 0, up = 0 } = {}) => { const d = Math.max(0, Math.min(1, down)); const k = 1 - 0.42 * d; return { neck: { p: [0, 0, up - 9.6 * d], r: [nod * 0.3, tilt * 0.3, look * 0.25] }, head: { r: [nod * 0.7, tilt * 0.7, look * 0.75], s: k }, lid: { s: 1 / k, r: [0, -9 * d, 0], p: [-1.0 * d, 0, 0] }, ruff: { s: [1 - 0.16 * d, 1 - 0.16 * d, 1 - 0.5 * d], p: [0, 0, -1.6 * d] } }; };
/** The mug on its head: hopping, rattling. */
const lid = (up = 0, tilt = 0, nod = 0) => ({ lid: { p: [0, 0, up], r: [nod, tilt, 0] } });
const brows = (up = 0, frown = 0, one = 0) => ({ browL: { p: [0, 0, up + one], r: [0, 9 * frown, 0] }, browR: { p: [0, 0, up], r: [0, -9 * frown, 0] } });
const spout = (up = 0, sway = 0, tip = 0) => ({ spout1: { r: [0, up * 0.3, sway * 0.3] }, spout2: { r: [0, up * 0.6, sway * 0.5] }, spout3: { r: [0, up + tip, sway * 0.6] } });
/** Steam: puffs that leave the spout, swell and are gone; `k` how much, whole `cycles` for a loop. */
const steam = (u, k = 0, cycles = 1, far = 1) => Object.fromEntries([0, 1, 2].map((i) => { const f = (((u * cycles + i / 3) % 1) + 1) % 1; const s = Math.max(HIDE, k * 1.15 * Math.sin(Math.PI * f) ** 0.8 * (0.35 + 0.75 * f)); return [`steam${i}`, { s, p: [WAY[0] * (2 + 13 * f) * far, WAY[1] * (2 + 13 * f) * far + 1.6 * Math.sin(f * 5 + i), WAY[2] * (1.5 + 5 * f) * far + 7 * f * f] }]; }));
const jet = (k = 0) => ({ jet: { s: k > 0.02 ? [k, k, Math.min(1, 0.4 + 0.6 * k)] : HIDE } });
/** The free arm: `k` of the way from its hip to where `up` and `fore` point. */
const reach = (up, fore, k) => { const q = swingArm(ARM, up, fore, k); return { arm: { r: q.arm }, fore: { r: q.fore } }; };
const HAT = [[0.66, -0.24, 0.72], [-0.44, 0.02, 0.9]]; const LOOKOUT = [[0.74, -0.44, 0.52], [-0.72, -0.36, 0.6]]; const CHEER = [[0.93, -0.05, 0.36], [0.16, -0.12, 1]];
/** Rolling onto its back over its own round belly: `a` degrees. */
const roll = (a, slide = 0) => { const t = (-a * Math.PI) / 180; const c = [0, 0, 16.6]; const k = Math.min(1, a / 60); return { root: { r: [-a, 0, 0], p: [0, 15.5 * -t * 0.55 + slide + c[2] * Math.sin(t), c[2] - 0.9 * k - c[2] * Math.cos(t)] } }; };
const SHUT = 52;

const clips = {
  // it waits: a breath of steam now and then, and one foot that has been waiting longer than the rest of it
  idle: { seconds: 4, pose: (t, u) => { const tap = win(u, 0.52, 0.84, 0.03); return merge(kettle({ side: 1.0 * osc(u, 1), sq: 0.008 * osc(u, 2) }), top({ nod: 1.3 * osc(u, 2, 0.3), tilt: 1.6 * osc(u, 1, 0.2), look: 4 * osc(u, 1, 0.4) }), lid(0.12 + 0.12 * osc(u, 2, 0.2), 0.6 * osc(u, 2, 0.1)), spout(1.6 * osc(u, 2, 0.15), 1.5 * osc(u, 1, 0.3)), steam(u, 0.72, 2, 0.8), jet(0), { footL: { r: [-15 * tap * Math.max(0, osc(u, 12.5)), 0, 0] }, arm: { r: [0, 1.6 * osc(u, 2, 0.1), 0] }, fore: { r: [0, -1.6 * osc(u, 2, 0.1), 0] } }, brows(0.12 * osc(u, 1), 0.2 * tap), ears(0.1 * osc(u, 2, 0.4), 13 * win(u, 0.2, 0.28, 0.025) * osc(u, 14)), tail(u, { wave: 6 }), eyes('open', 50 * blinkAt(u, 0.36, 0.9)), mouth(0)); } },
  walk: { seconds: 0.86, pose: (t, u) => { const s = osc(u, 1); return merge({ root: { p: [0, 0, 0.8 * Math.abs(s)] } }, steps(u, 4.2, 3.0), kettle({ side: -6.5 * s, fwd: 3, turn: 6 * osc(u, 1, 0.25), sq: 0.02 * osc(u, 2, 0.3) }), top({ nod: -2 + 1.6 * osc(u, 2, 0.2), tilt: 5 * s, look: -5 * osc(u, 1, 0.25) }), lid(0.5 + 0.5 * osc(u, 2, 0.05), 2.4 * osc(u, 1, 0.1)), spout(4 * osc(u, 2, 0.1), 4 * osc(u, 1, 0.4)), steam(u, 0.65, 1, 0.8), jet(0), { arm: { r: [0, 3 * osc(u, 2, 0.1), 0] }, fore: { r: [0, -3 * osc(u, 2, 0.1), 0] } }, brows(), ears(0.3 * osc(u, 2, -0.1)), tail(u, { wave: 13, lift: 6 }), eyes(), mouth(0)); } },
  idle_look: { seconds: 3.4, pose: (t, u) => { const a = K(u, [[0, 0], [0.16, 1], [0.42, 1], [0.58, -1], [0.84, -1], [1, 0]]); const h = win(u, 0.05, 0.95, 0.1); return merge(kettle({ side: 1.6 * a, turn: 6 * a }), top({ look: 36 * a, tilt: 4 * a, nod: 2 * h }), gaze(0, 7 * a), lid(0.1, 2 * a), spout(3 * h, 5 * a), steam(u, 0.72, 2, 0.8), jet(0), brows(0.1 * h, 0.4 * h, 0.7 * win(u, 0.2, 0.44, 0.05)), ears(0.35 * h), tail(u, { wave: 6 }), eyes('open', 7 * h + 46 * blinkAt(u, 0.5, 0.9)), mouth(0)); } },
  // here is my handle, here is my spout
  windup: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.85, 1]]); return merge(kettle({ side: 15 * k, fwd: -5 * k, turn: 26 * k, sq: 0.05 * k }), top({ tilt: -8 * k, look: -16 * k, nod: 3 * k }), lid(0.3 * k, 6 * k), spout(16 * k, 0, 12 * k), steam(0.3 + 0.4 * u, 0.8 * k, 1), jet(0), { footR: { p: [0, 0, 1.6 * k], r: [-10 * k, 0, 0] } }, brows(-0.3 * k, 0.7 * k), ears(-0.5 * k), tail(u, { side: 14 * k, wave: 2 }), eyes('open', 6 * k), mouth(0)); } },
  // tip me over and pour me out
  lunge: { seconds: 0.36, pose: (t, u) => {
    const k = K(u, [[0, -0.55], [0.34, 1], [0.66, 0.92], [1, 0]]); const g = Math.max(0, k); const w = K(u, [[0.24, 0], [0.4, 1], [0.66, 1], [0.8, 0]]);
    return merge({ root: { r: [0, 0, 62 * g], p: [0, -2.4 * g, 0] } }, kettle({ side: -27 * k, fwd: 4 * g, turn: 14 * g }), top({ tilt: 15 * g, look: -44 * g, nod: -2 * g }), lid(1.5 * w + 0.9 * w * osc(u, 9), -9 * g), spout(10 * g, 0, 12 * g), steam(u, 0, 1), jet(w), { footL: { p: [0, 0, 3.0 * g], r: [16 * g, -14 * g, 0] }, arm: { r: [0, -10 * g, 0] } }, brows(-0.2 * g, 0.8 * g), ears(-0.3 * g), tail(u, { side: -26 * g, wave: 0, lift: 10 * g }), eyes(), mouth(K(u, [[0, 0], [0.28, 1], [0.66, 0.85], [0.92, 0]])));
  } },
  hurt: { seconds: 0.28, pose: (t, u) => { const k = K(u, [[0, 0], [0.2, 1], [0.6, 0.7], [1, 0]]); const q = shake(u, 4) * k; return merge(kettle({ fwd: -9 * k, side: 6 * q, y: 1.2 * k, sq: 0.05 * osc(u, 4) * k }), top({ nod: -7 * k, tilt: 9 * q }), lid(4.6 * win(u, 0.06, 0.8, 0.22), 14 * q, -8 * k), spout(9 * q, 8 * q), steam(u, 0.7 * k, 1), jet(0), { arm: { r: [0, -9 * k, 0] }, fore: { r: [0, 7 * k, 0] } }, brows(0.4 * k, -0.6 * k), ears(-1 * k), tail(u, { wave: 14 * k, cycles: 3 }), eyes(k > 0.25 ? 'shut' : 'open'), mouth(0.75 * k)); } },
  // the lid is on
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.66, 1], [1, 0]]); return merge(kettle({ sq: 0.05 * k, side: 2 * osc(u, 4) * k }), top({ down: k }), spout(-8 * k, 0), steam(u, 0, 1), jet(0), ears(-0.7 * k), brows(0, 0.4 * k), tail(u, { wave: 2, side: 12 * k }), eyes(k > 0.4 ? 'shut' : 'open'), mouth(0)); } },
  faint: { seconds: 1.0, pose: (t, u) => {
    // boils over once, sways, and goes round on its own belly until it lies on its back, feet up, hat over its eyes
    const p = win(u, 0.0, 0.34, 0.06); const a = K(u, [[0.26, 0], [0.36, -6], [0.64, 88], [0.74, 66], [0.84, 80], [0.92, 74], [1, 76]]); const d = K(u, [[0.36, 0], [0.62, 1]]); const h = K(u, [[0.5, 0], [0.7, 1]]);
    return merge(a > 0 ? roll(a) : { root: { r: [-a, 0, 0] } }, kettle({ sq: 0.05 * osc(u, 6) * p, side: 5 * osc(u, 4) * p }), top({ nod: -20 * d, tilt: 6 * osc(u, 3) * p }), { lid: { p: [-0.6 * h, -5.4 * h, 5 * win(u, 0.08, 0.4, 0.06) - 5.0 * h], r: [30 * h, 12 * osc(u, 5) * p, 0] } }, spout(10 * p - 14 * d, 6 * d), steam(u, 1.1 * p, 4), jet(0), { footL: { r: [-18 * d + 9 * osc(u, 6) * win(u, 0.64, 0.94, 0.06), 0, 0] }, footR: { r: [-26 * d, 0, 0] } }, reach([0.86, 0.5, -0.1], [0.5, 0.6, -0.62], d), brows(0.5 * p, -0.7 * Math.max(p, d)), ears(-0.8 * d), tail(u, { side: 145 * K(u, [[0.24, 0], [0.42, 1]]), wave: 3 * (1 - d) }), { tail1: { s: 1 - 0.3 * K(u, [[0.3, 0], [0.5, 1]]) } }, eyes(u > 0.5 ? 'shut' : 'open', -8 * p, 1 + 0.12 * p), mouth(u < 0.62 ? 0.7 * Math.max(p, d) : 0));
  } },
  celebrate: { seconds: 0.7, pose: (t, u) => { const h = Math.abs(osc(u, 1)); const k = win(u, 0, 1, 0.12); return merge({ root: { p: [0, 0, 3.6 * h * k] } }, { footL: { r: [14 * h * k, 0, 0] }, footR: { r: [14 * h * k, 0, 0] } }, kettle({ side: 7 * osc(u, 1) * k, sq: 0.05 * (1 - h) * k }), top({ nod: -9 * k, tilt: -5 * osc(u, 1) * k }), lid((1 + 7.0 * h) * k, 10 * osc(u, 1) * k), reach(...CHEER, k), spout(14 * k + 6 * osc(u, 2) * k, 0, 10 * k), steam(u, 1.25 * k, 3), jet(0), brows(0.9 * k, -0.4 * k), ears(0.7 * k), tail(u, { wave: 16, cycles: 2 }), eyes(k > 0.4 ? 'happy' : 'open'), mouth(0.95 * k)); } },
  // a kettle is put down; then somebody lifts the lid
  enter: { seconds: 0.5, pose: (t, u) => { const f = 1 - K(u, [[0, 0], [0.3, 1]]); const d = K(u, [[0, 1], [0.46, 1], [0.7, 0]]); const l = win(u, 0.28, 0.56, 0.05); return merge({ root: { p: [0, 0, 8 * f] } }, kettle({ sq: 0.1 * win(u, 0.26, 0.44, 0.06), side: 5 * shake(u, 3) * win(u, 0.28, 1, 0.06) }), top({ down: d, up: 1.6 * win(u, 0.6, 0.92, 0.1), nod: -4 * win(u, 0.62, 0.96, 0.1) }), lid(1.4 * l * Math.abs(osc(u, 9)), 6 * osc(u, 9) * l), spout(8 * win(u, 0.3, 0.8, 0.12), 0), steam(u, 0.7 * win(u, 0.4, 0.98, 0.1), 2), jet(0), brows(0.5 * win(u, 0.6, 0.98, 0.1), 0.2), ears(0.5 * win(u, 0.6, 0.98, 0.1)), tail(u, { wave: 5 }), eyes(d > 0.6 ? 'shut' : 'open'), mouth(0)); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = K(u, [[0, 0], [0.62, 1]]); return merge(kettle({ sq: 0.05 * win(u, 0.45, 0.85, 0.12) }), top({ down: k }), lid(0.9 * win(u, 0.55, 0.85, 0.08)), spout(-10 * k, 0), steam(u, 0, 1), jet(0), ears(-0.6 * k), brows(), tail(u, { wave: 2, side: 12 * k }), eyes(k > 0.5 ? 'shut' : 'open'), mouth(0)); } },
  // somebody is coming up the stair: paw over the eyes, it begins to boil, and it whistles
  idle_whistle: { seconds: 5, pose: (t, u) => {
    const l = win(u, 0.05, 0.86, 0.08); const b = K(u, [[0.26, 0], [0.5, 1], [0.74, 1], [0.82, 0]]); const w = win(u, 0.5, 0.78, 0.025); const r = osc(u * 5, 9) * b; const nod = win(u, 0.84, 0.97, 0.04);
    return merge(kettle({ turn: -9 * l, sq: -0.035 * w + 0.010 * r, side: 0.9 * r }), top({ look: -16 * l, nod: -7 * w + 9 * nod, tilt: 1.1 * osc(u * 5, 11) * b, up: 1.2 * w }), lid((0.5 + 0.5 * osc(u * 5, 7)) * 0.7 * b + 2.6 * w * Math.abs(osc(u * 5, 3.5)), 5 * osc(u * 5, 7, 0.2) * b), reach(...LOOKOUT, l), spout(15 * w + 1.5 * r, 0, 12 * w), steam(u * 5, 0.6 + 0.8 * w, 1 + 0, 1 + 0.7 * w), jet(0), brows(0.4 * l + 0.8 * w, 0.4 * (l - w)), ears(0.8 * l), tail(u, { wave: 4 + 8 * b, cycles: 3, lift: -8 * w }), eyes('open', 6 * win(u, 0.1, 0.46, 0.05) - 16 * w + 46 * blinkAt(u, 0.9), 1 + 0.06 * w), mouth(0));
  } },
  // lifts its hat to whoever it is
  idle_hat: { seconds: 3.4, pose: (t, u) => {
    const g = win(u, 0.06, 0.92, 0.16); const h = win(u, 0.28, 0.7, 0.10); const b = win(u, 0.36, 0.64, 0.10);
    return merge(kettle({ fwd: 5 * b, side: -1.5 * g }), top({ nod: 13 * b, tilt: -4 * g }), { lid: { p: [3.6 * h, 0, 5.6 * h], r: [0, 15 * h, 0] } }, reach([HAT[0][0] - 0.05 * h, HAT[0][1], HAT[0][2] + 0.12 * h], HAT[1], g), { hand: { r: [0, -18 * g, 0] } }, spout(3 * osc(u, 2) + 5 * b, 0), steam(u, 0.72, 2, 0.8), jet(0), brows(0.9 * b, -0.3 * b), ears(0.4 * g), tail(u, { wave: 7, cycles: 2 }), eyes(b > 0.55 ? 'happy' : 'open', 0), mouth(0));
  } },
};

export default rigDef({ joints, clips });
