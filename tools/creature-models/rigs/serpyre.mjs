// Serpyre's rig: a young dragon serpent that sways on its own coil. The model is a sculpt (sculpt/serpyre.mjs) with its own skin weights; the pivots come from it. Every contract clip
// is the serpents' own (rigs/lib/serpent.mjs): the coil stays on the ground, the body waves up from it. Here it is tuned for this one: the head stays nearly level when it bows, so
// the horn does not hide the face, the mane flares and lies down with its temper, the frost collar shivers after every move, the claws hang loose, the barbed leaf lags behind the tail.
import { EYES, J, TAIL_JOINTS } from '../sculpt/serpyre.mjs';
import { eyeJoints, eyesOf } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { serpentClips } from './lib/serpent.mjs';

const SIDES = ['L', 'R']; const spine = ['spine1', 'spine2', 'neck', 'neck2']; const tail = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...spine.map((n, i) => ({ name: n, parent: i ? spine[i - 1] : 'root', at: J[n] })), { name: 'head', parent: 'neck2', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'spine2', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `frill${s}`, parent: 'head', at: J.frill[s] }]),
  { name: 'crest', parent: 'head', at: J.crest }, { name: 'ruff', parent: 'neck', at: J.ruff }, ...tail.map((n, i) => ({ name: n, parent: i ? tail[i - 1] : 'root', at: J.tail[i] })), { name: 'fan', parent: tail.at(-1), at: J.fan },
];
const lids = eyesOf(); const KIND = { squeeze: 'wince', dizzy: 'shut' };
const face = { pose: (kind, blink = 0) => lids(KIND[kind] ?? kind, blink) };
/** The mane: `up` spreads it off the head, below 0 it lies flat; `g` how lively it trembles. */
const mane = (u, up, g = 1, n = 2) => ({ frillL: { r: [1.5 * g * osc(u, n, 0.1), 0, -16 * up + 3 * g * osc(u, n)] }, frillR: { r: [1.5 * g * osc(u, n, 0.3), 0, 16 * up - 3 * g * osc(u, n, 0.2)] }, crest: { r: [-9 * up + 2 * g * osc(u, n, 0.4), 0, 0] } });
const loose = (u, g = 1, n = 2) => ({ ruff: { r: [1.6 * g * osc(u, n, -0.1), 1.4 * g * osc(u, n, 0.2), 0] }, fan: { r: [0, 0, 8 * g * osc(u, n, -0.45)] }, handL: { r: [6 * g * osc(u, n, 0.1), 0, 0] }, handR: { r: [6 * g * osc(u, n, 0.55), 0, 0] } });
const hold = (u, a, b, f) => win(u, a, b, f);
const add = {
  idle: (t, u) => merge(mane(u, 0.1 * osc(u, 1)), loose(u)), walk: (t, u) => merge(mane(u, -0.45, 1.4, 1), loose(u, 1.6, 1), { spine1: { r: [1, 0, 0] }, neck2: { r: [-4, 0, 0] }, head: { r: [-7, 0, 0] } }),
  idle_hiss: (t, u) => { const k = hold(u, 0.12, 0.78, 0.1); return merge(mane(u, 0.95 * k, 1 + k, 6), loose(u, 1.2, 4), { head: { r: [-9 * k, 0, 0] }, jaw: { r: [-6 * k, 0, 0] } }); },
  idle_rear: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.95, 0]]); return merge(mane(u, 0.35 * k), loose(u), { head: { r: [-7 * k, 0, 0] } }); },
  windup: (t, u) => { const w = smooth(u / 0.8); return merge(mane(u, 0.8 * w, 0.4), loose(u, 0.4, 1), { head: { r: [-8 * w, 0, 0] }, handL: { r: [-20 * w, 0, 0] }, handR: { r: [-20 * w, 0, 0] }, neck2: { r: [10 * w, 0, 0] } }); },
  lunge: (t, u) => { const pre = K(u, [[0, 1], [0.3, 0]]); const h = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return merge(mane(u, 0.8 * pre - 0.7 * h, 0.4), loose(u, 0.5, 1), { head: { r: [-8 * pre - 22 * h, 0, 0] }, neck: { r: [-4 * h, 0, 0] }, neck2: { r: [10 * pre - 9 * h, 0, 0] }, jaw: { r: [-9 * K(u, [[0, 0.3], [0.25, 1], [0.4, 0]]), 0, 0] } }); },
  hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); return merge(mane(u, -0.6 * k, 1.5, 3), loose(u, 1.6, 3), { ruff: { r: [0, 5 * shake(u, 5), 0] }, head: { r: [8 * k, 0, 0] } }); },
  recoil: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [1, 0]]); return merge(mane(u, -0.6 * k), loose(u, 0.6, 1), { head: { r: [7 * k, 0, 0] }, foreL: { r: [-30 * k, 0, 20 * k] }, foreR: { r: [-30 * k, 0, -20 * k] } }); },
  // the slump: shared out over four links it would lay the head on the ground, so the chest takes it and the neck gives some back
  faint: (t, u) => { const d = smooth((u - 0.15) / 0.6); return merge(mane(u, -1.0 * d, 1 - d), loose(u, 1 - d), { spine1: { r: [-3 * d, -4 * d, 0] }, spine2: { r: [-3 * d, -4 * d, 0] }, neck: { r: [-4 * d, -4 * d, 0] }, neck2: { r: [-7 * d, -4 * d, 0] }, head: { r: [-31 * d, 2 * d, 6 * d] }, jaw: { r: [-6 * d, 0, 0] }, handL: { r: [16 * d, 0, 0] }, handR: { r: [16 * d, 0, 0] }, ...Object.fromEntries(tail.map((n) => [n, { r: [12 * d, 0, 0] }])), fan: { r: [0, 0, 24 * d] } }); },
  celebrate: (t, u) => { const k = win(u, 0, 1, 0.15); return merge(mane(u, 0.9 * k, 1.5, 3), loose(u, 1.6, 3), { head: { r: [5 * k, 0, 0] }, handL: { r: [-24 * k, 0, 0] }, handR: { r: [-24 * k, 0, 0] } }); },
  enter: (t, u) => { const c = 1 - smooth((u - 0.1) / 0.45); return merge(mane(u, -0.9 * c + 0.9 * win(u, 0.45, 0.9, 0.12)), loose(u, 1, 1), { head: { r: [-20 * c, 0, 0] }, spine1: { r: [-4 * c, 0, 0] }, spine2: { r: [-4 * c, 0, 0] }, neck: { r: [-6 * c, 0, 0] }, neck2: { r: [-9 * c, 0, 0] }, jaw: { r: [16 * win(u, 0.45, 0.9, 0.12), 0, 0] } }); },
  exit: (t, u) => merge(mane(u, 0.3 * win(u, 0, 0.85, 0.2)), loose(u, 1, 1), { head: { r: [-5 * Math.max(0, Math.sin(TAU * u)), 0, 0] }, handL: { r: [-20 * win(u, 0, 0.85, 0.2), 0, 0] } }),
};
const clips = serpentClips({ face, spine, tail, add });
// a look round, as every other creature has it: the neck leads, the mane pricks up
clips.idle_look = { seconds: 2.6, pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); return merge({ spine1: { r: [-2 * on, 0, 3 * on] }, spine2: { r: [2 * on, 0, 5 * on] }, neck: { r: [3 * on, 3 * on, 6 * on] }, neck2: { r: [2 * on, 4 * on, 6 * on] }, head: { r: [-3 * on, 8 * on, 12 * on] } }, face.pose('open', win(u, 0.44, 0.5, 0.025)), mane(u, 0.55 * on), loose(u), Object.fromEntries(tail.map((n, i) => [n, { r: [2 * on, 0, 5 * osc(u, 2, -0.15 * i)] }]))); } };
export default rigDef({ joints, clips });
