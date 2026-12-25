// Gampire's rig: an umbrella that is a bat. The model is a sculpt (sculpt/gampire.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips.
// Eight fingers of two joints each leave one hub and carry the canopy: folded towards the body it shuts like a cloak, spread it breathes, turned the other way it is
// blown inside out. It stands on the crook of its tail, so all of it balances over one point, and it travels in hops: shut on the way up, open on the way down.
// Its fidgets: a slow twirl of the canopy that throws the rain off, and shutting by accident, a peek out, and pretending that nothing happened.
import { A, E, FINGERS, HUB, J, N } from '../sculpt/gampire.mjs';
import { HIDE, K, both, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { euler } from './lib/limbs.mjs';
import { eyeJointsOf } from '../sculpt/lib/snail.mjs';

const D = Math.PI / 180;
/** `deg` degrees round the unit axis `u`, as the angles a joint takes. */
const about = ([x, y, z], deg) => { const c = Math.cos(deg * D); const s = Math.sin(deg * D); const t = 1 - c; return euler([[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]); };

const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'tail', parent: 'root', at: J.tail }, { name: 'body', parent: 'tail', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  ...['L', 'R'].flatMap((s) => [{ name: `ear${s}`, parent: 'head', at: J.ear[s] }, { name: `stalk${s}`, parent: 'head', at: E[s] }, { name: `foot${s}`, parent: 'body', at: J.foot[s] }]), ...eyeJointsOf(E, true),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'hub', parent: 'chest', at: HUB }, ...FINGERS.flatMap((f, i) => [{ name: `rib${i}`, parent: 'hub', at: f.hinge }, { name: `tip${i}`, parent: `rib${i}`, at: f.knuckle }]),
];

/**
 * The canopy. `fold` degrees towards the body (48 is shut, below 0 it lifts, -62 is inside out), `tip` how much further the outer half goes, `wave` a breath that runs
 * round it (`u`, whole `cycles`), `twirl` degrees round its own axis, `each(i)` extra for one finger.
 */
const canopy = ({ fold = 0, tip = 0, wave = 0, u = 0, cycles = 1, twirl = 0, each = () => 0 } = {}) => ({
  ...(twirl ? { hub: { r: about(A, twirl) } } : {}),
  ...Object.fromEntries(FINGERS.flatMap((f, i) => { const w = wave * osc(u, cycles, -i / N); const q = fold + w + each(i); return [[`rib${i}`, { r: about(f.axis, q) }], [`tip${i}`, { r: about(f.axis, tip + 1.3 * w + 0.4 * each(i)) }]]; })),
});
const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : null; return Object.assign({}, ...['L', 'R'].map((s) => ({ [`eye${s}`]: { s: l ? HIDE : wide }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE }, [`lid${s}`]: l ? { s: HIDE } : { r: [86 * blink, 0, 0] } }))); };
const gaze = (p = 0, y = 0) => both('eye', { r: [p, 0, y] }, { r: [p, 0, -y] });
const mouth = (o = 0) => ({ smile: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.6 + 0.4 * o, 1, 0.35 + 0.65 * o] : HIDE } });
/** Ears: up (1 straight, -1 laid back), turned to the side. */
const ears = (up = 0, turn = 0, l = 0) => ({ earL: { r: [-16 * Math.max(0, -up) * 2.2, 13 * -up - l, turn] }, earR: { r: [-16 * Math.max(0, -up) * 2.2, -13 * -up + l, turn] } });
const feet = (swing = 0, u = 0, amp = 0) => both('foot', { r: [swing + amp * osc(u, 1, 0.1), 0, 0] }, { r: [swing + amp * osc(u, 1, 0.35), 0, 0] });
/** Balancing on the crook: the whole of it leans about the ground, body, chest and head give a part of that back. */
const lean = ({ fwd = 0, side = 0, turn = 0, up = 0, y = 0, nod = 0, tilt = 0, look = 0, back = 0.75 } = {}) => ({ root: { r: [fwd, side, turn], p: [0, y, up] }, body: { r: [-fwd * back * 0.4, -side * 0.35, 0] }, chest: { r: [0, 0, look * 0.25] }, head: { r: [-fwd * back * 0.5 + nod, -side * 0.35 + tilt, look * 0.75] } });
const blinkAt = (u, ...at) => Math.max(0, ...at.map((q) => win(u, q - 0.016, q + 0.02, 0.016)));

const clips = {
  idle: { seconds: 4, pose: (t, u) => merge(lean({ side: 1.8 * osc(u, 1), fwd: 1.0 * osc(u, 2, 0.1), up: 0, nod: 1.2 * osc(u, 2, 0.35), look: 3 * osc(u, 1, 0.3) }), { tail: { r: [0.8 * osc(u, 2, 0.2), -0.8 * osc(u, 1, 0.1), 0] }, body: { s: 1 + 0.008 * osc(u, 2) } }, canopy({ fold: 1.2 * osc(u, 2, 0.15), tip: 1.8 * osc(u, 2, 0.02), wave: 1.1, u }), ears(0.08 * osc(u, 2, 0.4), 0, 9 * win(u, 0.55, 0.64, 0.025) * osc(u, 16)), feet(3, u, 5), eyes('open', blinkAt(u, 0.28, 0.33, 0.78)), mouth(0)) },
  // hops: shut on the way up, open on the way down
  walk: { seconds: 0.8, pose: (t, u) => { const h = Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.72))); const fold = K(u, [[0, 6], [0.16, 24], [0.34, 14], [0.5, -9], [0.72, -4], [0.84, 9], [1, 6]]); const sq = win(u, 0.74, 1.0, 0.1); return merge(lean({ fwd: 8 + 3 * osc(u, 1, 0.1), up: 4.6 * h, side: 2.4 * osc(u, 1, 0.2), nod: -3 * osc(u, 1, 0.05) }), { tail: { s: [1 + 0.05 * sq, 1 + 0.05 * sq, 1 - 0.09 * sq] }, body: { r: [-4 * sq, 0, 0] } }, canopy({ fold, tip: 0.8 * (6 - fold) }), ears(-0.25 + 0.5 * osc(u, 1, -0.1)), feet(18 * osc(u, 1, 0.02) + 6), eyes(), mouth(0)); } },
  idle_look: { seconds: 3.2, pose: (t, u) => { const a = K(u, [[0, 0], [0.16, 1], [0.42, 1], [0.58, -1], [0.84, -1], [1, 0]]); const h = win(u, 0.05, 0.95, 0.1); return merge(lean({ side: -1.6 * a, look: 34 * a, tilt: 5 * a, nod: -2 * h }), gaze(0, 0), { eyeL: { r: [0, 0, 7 * a] }, eyeR: { r: [0, 0, 7 * a] } }, canopy({ fold: -3 * h, tip: -2 * h, wave: 1, u, twirl: -7 * a }), ears(0.35 * h, 8 * a), feet(3, u, 4), eyes('open', blinkAt(u, 0.5, 0.9)), mouth(0)); } },
  windup: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.85, 1]]); return merge(lean({ fwd: -11 * k, y: 1.6 * k, nod: 4 * k }), { tail: { s: [1 + 0.05 * k, 1 + 0.05 * k, 1 - 0.1 * k] } }, canopy({ fold: 30 * k, tip: 8 * k }), ears(-0.7 * k), feet(-16 * k), eyes(), mouth(0)); } },
  // out like a shot: it snaps open in your face
  lunge: { seconds: 0.3, pose: (t, u) => { const k = K(u, [[0, -0.6], [0.38, 1], [0.62, 0.75], [1, 0]]); const f = K(u, [[0, 30], [0.2, 26], [0.4, -15], [0.6, -8], [1, 0]]); return merge(lean({ fwd: 21 * k, y: -3.6 * k, up: 2.8 * Math.max(0, k), back: 1.0 }), canopy({ fold: f, tip: 0.5 * f }), ears(-0.5 * Math.max(0, k) + 0.3 * u * (1 - u)), feet(34 * k), eyes(), mouth(K(u, [[0, 0], [0.26, 1], [0.62, 0.9], [0.92, 0]]))); } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.22, 1], [0.6, 0.7], [1, 0]]); const q = shake(u, 3) * k; return merge(lean({ fwd: -10 * k, side: 7 * q, y: 1.2 * k, tilt: 7 * q }), canopy({ fold: 13 * k, tip: 7 * k, each: (i) => 7 * q * (i % 2 ? 1 : -1) }), ears(-1 * k), feet(-14 * k + 10 * q), eyes(k > 0.25 ? 'shut' : 'open'), mouth(0.75 * k)); } },
  // the cloak: it shuts itself in
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.66, 1], [1, 0]]); return merge(lean({ fwd: -5 * k, nod: 7 * k, up: 0 }), { tail: { s: [1, 1, 1 - 0.08 * k] }, head: { s: 1 - 0.14 * k } }, canopy({ fold: 39 * k, tip: 15 * k }), ears(-1.15 * k), feet(-10 * k), eyes(k > 0.5 ? 'shut' : 'open'), mouth(0)); } },
  faint: { seconds: 0.9, pose: (t, u) => {
    // a gust turns the canopy inside out, it looks up at it, and then it sits down with its handle flat on the ground beside it
    const inv = K(u, [[0.04, 0], [0.12, 14], [0.27, -78], [0.36, -62], [0.44, -68], [1, -64]]); const see = win(u, 0.26, 0.6, 0.07); const d = K(u, [[0.44, 0], [0.68, 1.06], [0.78, 0.97], [0.86, 1]]);
    return merge({ root: { p: [11 * d, 0, 0.6 * Math.min(1, d)] }, tail: { r: [0, -80 * Math.min(1, d), 0] }, body: { r: [0, 76 * d, 0] }, head: { r: [-22 * see + 15 * d, 7 * d, 0] } }, canopy({ fold: inv, tip: 0.18 * inv + 24 * d, wave: 3 * (1 - d) * win(u, 0.2, 0.7, 0.1), u, cycles: 2 }), ears(0.7 * see - 1.0 * d, 0), feet(-26 * d), eyes(u > 0.6 ? 'shut' : 'open', 0, 1 + 0.12 * see), mouth(0.5 * see));
  } },
  celebrate: { seconds: 0.6, pose: (t, u) => { const h = Math.abs(osc(u, 1)); const k = win(u, 0, 1, 0.14); return merge(lean({ up: 3.4 * h * k, side: 8 * osc(u, 1) * k, fwd: -4 * k, back: 0.4 }), canopy({ fold: -8 * k + 7 * (1 - h) * k, tip: -5 * k, twirl: 45 * K(u, [[0, 0], [1, 1]]) }), ears(0.55 * k), feet(20 * osc(u, 2) * k), eyes(k > 0.4 ? 'happy' : 'open'), mouth(0.95 * k)); } },
  enter: { seconds: 0.45, pose: (t, u) => { const f = K(u, [[0, 47], [0.42, 50], [0.58, -20], [0.76, 7], [1, 0]]); const k = K(u, [[0, 1], [0.42, 1], [0.6, 0]]); return merge(lean({ up: 5 * (1 - K(u, [[0, 0], [0.36, 1]])), side: 6 * shake(u, 2) }), { head: { s: 1 - 0.2 * k }, tail: { s: [1, 1, 1 - 0.12 * win(u, 0.34, 0.6, 0.08)] } }, canopy({ fold: f, tip: 0.42 * f }), ears(-1.2 * k + 0.4 * win(u, 0.56, 0.95, 0.12)), feet(-10 * k + 20 * win(u, 0.5, 0.95, 0.12)), eyes(k > 0.6 ? 'shut' : 'open'), mouth(0)); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = K(u, [[0, 0], [0.6, 1]]); return merge(lean({ fwd: -3 * k, nod: 8 * k }), { head: { s: 1 - 0.2 * k } }, canopy({ fold: 48 * k, tip: 20 * k }), ears(-1.2 * k), feet(-10 * k), eyes(k > 0.5 ? 'shut' : 'open'), mouth(0)); } },
  // throws the rain off: half a turn round, eyes shut with pleasure (the canopy looks the same after every eighth)
  idle_twirl: { seconds: 3.6, pose: (t, u) => { const k = win(u, 0.05, 0.95, 0.1); const a = K(u, [[0.06, 0], [0.18, -20], [0.7, 405], [0.86, 360]]); const v = win(u, 0.2, 0.68, 0.12); return merge(lean({ side: 5 * osc(u, 2) * v, up: 0.8 * Math.abs(osc(u, 2)) * v, fwd: -4 * v, tilt: 5 * osc(u, 2, 0.05) * v }), canopy({ fold: -7 * v, tip: -6 * v, twirl: a }), ears(0.3 * v, 0), feet(4, u * 4, 14 * v), eyes(v > 0.5 ? 'happy' : 'open', blinkAt(u, 0.9)), mouth(0.35 * v * (k > 0.5 ? 1 : 0))); } },
  // shuts by accident; dark in here; one look out; open again, and nobody saw that
  idle_oops: { seconds: 4.2, pose: (t, u) => {
    const f = K(u, [[0.06, 0], [0.1, -5], [0.16, 47], [0.2, 43], [0.4, 45], [0.46, 25], [0.6, 25], [0.65, 38], [0.7, 38], [0.74, -14], [0.8, 4], [0.86, 0]]); const c = Math.max(0, f) / 47; const peek = win(u, 0.44, 0.62, 0.03); const inn = win(u, 0.76, 0.98, 0.05);
    return merge(lean({ nod: 7 * c - 9 * peek, side: 2.5 * osc(u, 6) * win(u, 0.18, 0.42, 0.04), look: 20 * peek * Math.sign(osc(u - 0.44, 3) || 1) * 0.6 + 26 * inn, fwd: -2 * inn, tilt: -4 * inn }), { head: { s: 1 - 0.16 * c } }, canopy({ fold: f, tip: 0.36 * Math.max(0, f), each: (i) => (i === 5 || i === 6 ? -14 * peek : 0) }), ears(-1.15 * c + 0.35 * inn), gaze(-6 * inn, 0), { eyeL: { r: [-10 * inn, 0, 10 * inn] }, eyeR: { r: [-10 * inn, 0, 10 * inn] } }, feet(-8 * c, u * 3, 5), eyes('open', Math.max(0.35 * inn, blinkAt(u, 0.24, 0.3, 0.53, 0.9)), 1 + 0.1 * peek), mouth(0));
  } },
};

export default rigDef({ joints, clips });
