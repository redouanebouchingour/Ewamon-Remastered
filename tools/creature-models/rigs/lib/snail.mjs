// The clips of a snail that keeps a lamp (Periwick, Glowhelk, Beaconch): a sole that creeps in waves, a neck that stretches and gives, two stalks that look about on
// their own, a shell that rolls a beat behind, and a lantern that hangs or stands true whatever is under it. `snail` writes every clip of the contract; a creature
// says how heavy it is, how its lids sit and what it does when nobody is looking.
//
// Joints: root > foot1..3 (front to back), tail1, tail2 off foot3; neck > head > stalkL/R > eye, lid?, shut, happy; head > smile, mouth; root > shell > lamp > flame, glass? (a lantern's lit panes: `J.glass`, dark when the flame is out).
import { HIDE, K, both, merge, osc, rigDef, shake, win } from './anim.mjs';
import { eyeJointsOf } from '../../sculpt/lib/snail.mjs';

export const snailJoints = ({ J, E }, { lid = false, extra = [], lampOn = 'shell' } = {}) => [
  { name: 'root', at: [0, 0, 0] },
  ...[1, 2, 3].map((i) => ({ name: `foot${i}`, parent: 'root', at: J.foot[i - 1] })), { name: 'tail1', parent: 'foot3', at: J.tail[0] }, { name: 'tail2', parent: 'tail1', at: J.tail[1] },
  { name: 'neck', parent: 'root', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'stalkL', parent: 'head', at: J.stalk.L }, { name: 'stalkR', parent: 'head', at: J.stalk.R }, ...eyeJointsOf(E, lid),
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  { name: 'shell', parent: 'root', at: J.shell }, ...extra, { name: 'lamp', parent: lampOn, at: J.lamp }, { name: 'flame', parent: 'lamp', at: J.flame }, ...(J.glass ? [{ name: 'glass', parent: 'lamp', at: J.flame }] : []),
];

/**
 * `w` how heavy (0 a pebble, 1 a lighthouse): slower, smaller, later. `lids` { rest: extra degrees the lids are shut at rest, close: degrees to shut them } for eyes with lids.
 * `home` [L, R] turns that bring each eye from where it was drawn looking to straight ahead. `hideBy` how far the head goes back into the shell, `hideS` how small it gets.
 * `add` { clip: (t, u) => pose } layers a creature's own touches, `more` holds clips of its own (they get the same tools).
 */
export function snail({ J, E, w = 0, lids = null, home = [[0, 0, 0], [0, 0, 0]], hideBy = [0, 7, -1.5], hideS = 0.6, idle = 4, walk = 1, swing = 1, hold = 0.55, lampOn = 'shell', extra = [], add = {}, more = () => ({}) }) {
  const g = 1 - 0.55 * w;   // how lively
  const eyes = (kind = 'open', blink = 0, wide = 1) => {
    const l = kind !== 'open' ? kind : !lids && blink > 0.5 ? 'shut' : null;
    return Object.assign({}, ...['L', 'R'].map((s) => ({ [`eye${s}`]: { s: l ? HIDE : wide }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE }, ...(lids ? { [`lid${s}`]: l ? { s: HIDE } : { r: [lids.close * blink, 0, 0] } } : {}) })));
  };
  /** Where the eyes point: [pitch (+ down), yaw (+ to its left)] for both or for each; `k` how far they leave the way they were drawn. */
  const gaze = (k, L = [0, 0], R = L) => ({ eyeL: { r: [home[0][0] * k + L[0], 0, home[0][2] * k + L[1]] }, eyeR: { r: [home[1][0] * k + R[0], 0, home[1][2] * k + R[1]] } });
  const stalks = ({ back = 0, out = 0, turn = 0, L = [0, 0], R = [0, 0], s = 1 } = {}) => ({ stalkL: { r: [-back + L[0], out + L[1], turn], s }, stalkR: { r: [-back + R[0], -out + R[1], turn], s } });
  /** Neck and head: `up` stretches (or squashes) them, `fwd` degrees of bow, `side`, `turn`; the head gives back `level` of the bow. */
  const neck = ({ up = 0, fwd = 0, side = 0, turn = 0, level = 0.7, nod = 0, p = [0, 0, 0] } = {}) => { const z = 1 + up; const q = 1 / Math.sqrt(z); return { neck: { r: [fwd, side, turn * 0.45], s: [q, q, z], p }, head: { r: [-fwd * level + nod, -side * 0.5, turn * 0.55], s: [1 / q, 1 / q, 1 / z] } }; };
  /** The shell rolls; the lamp on it gives `hold` of that back and trails by `lag`. */
  const shell = ([rx, ry, rz] = [0, 0, 0], lag = [0, 0], p = [0, 0, 0], s = 1) => ({ shell: { r: [rx, ry, rz], p, s }, lamp: { r: [-rx * hold + lag[0] * swing, -ry * hold + lag[1] * swing, 0] } });
  const flame = (u, size = 1, beats = 5) => { const f = 0.5 * osc(u, beats) + 0.3 * osc(u, beats * 2, 0.3) + 0.2 * osc(u, beats * 3, 0.6); const k = Math.max(HIDE, size); return { flame: { s: size < 0.02 ? HIDE : [k * (1 - 0.06 * f), k * (1 - 0.06 * f), k * (1 + 0.13 * f)], r: [3.5 * osc(u, beats, 0.2), 3.5 * osc(u, beats - 1, 0.5), 0] }, ...(J.glass ? { glass: { s: size < 0.35 ? HIDE : 1 } } : {}) }; };
  const mouth = (o = 0) => ({ smile: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.55 + 0.45 * o, 1, 0.35 + 0.65 * o] : HIDE } });
  /** The sole: a wave of `amp` running back along it (whole `cycles` a clip), the tail behind. */
  const sole = (u, amp = 0, cycles = 1, tail = 5) => ({ ...Object.fromEntries([1, 2, 3].map((i) => [`foot${i}`, { p: [0, -0.55 * amp * osc(u, cycles, -0.3 * i + 0.25), Math.max(0, amp * osc(u, cycles, -0.3 * i))], r: [amp * 2.2 * osc(u, cycles, -0.3 * i + 0.25), 0, 0] }])), tail1: { r: [0, 0, tail * osc(u, cycles, -0.1)] }, tail2: { r: [0, 0, tail * 1.4 * osc(u, cycles, -0.28)] } });
  /** Head and neck drawn back into the shell by `k` (0..1). */
  const hide = (k) => { const c = Math.max(0, k); const s = 1 - (1 - hideS) * c; return { neck: { p: hideBy.map((v) => v * k), s, r: [-6 * c, 0, 0] }, foot1: { p: [0, 5.2 * c, 0], s: [1 - 0.35 * c, 1 - 0.45 * c, 1 - 0.3 * c] }, foot2: { s: [1 - 0.18 * c, 1 - 0.12 * c, 1] }, tail1: { s: 1 - 0.4 * c }, ...stalks({ back: 38 * c, out: -4 * c, s: 1 - 0.45 * c }) }; };
  const T = { K, both, eyes, flame, g, gaze, hide, merge, mouth, neck, osc, shake, shell, sole, stalks, win, HIDE };
  /** A blink around u = at. */
  const blinkAt = (u, ...at) => Math.max(0, ...at.map((a) => win(u, a - 0.018, a + 0.022, 0.018)));

  const clips = {
    idle: { seconds: idle, pose: (t, u) => merge(neck({ up: 0.018 * osc(u, 2) * (1 + g), fwd: 1.2 * osc(u, 1, 0.1), side: 1.4 * g * osc(u, 1), turn: 3 * g * osc(u, 1, 0.3) }), stalks({ back: 2 * osc(u, 2, 0.1), out: 2.5 * g * osc(u, 1, 0.2), L: [3 * g * osc(u, 1, 0.4), 0], R: [3 * g * osc(u, 2, 0.7), 0] }), shell([0.9 * osc(u, 2, -0.1), 1.3 * g * osc(u, 1, -0.12), 0], [1.6 * osc(u, 2, -0.3), 2.2 * osc(u, 1, -0.3)]), sole(u, 0.12 * g, 1, 4 * g), flame(u, 1, Math.round(idle * 2)), eyes('open', blinkAt(u, 0.31, 0.36, 0.82)), mouth(0)) },
    walk: { seconds: walk, pose: (t, u) => { const s = osc(u, 1); const c = osc(u, 1, 0.25); return merge(neck({ up: 0.03 + 0.12 * g * s, fwd: 7 + 9 * g * c, side: 3.4 * g * osc(u, 1, 0.4), p: [0, -1.5 * g * s, 0] }), stalks({ back: 8 + 11 * g * osc(u, 1, -0.12), out: 3 * s, L: [4 * g * osc(u, 1, -0.2), 0] }), shell([4.2 * g * osc(u, 1, -0.2), 5.0 * g * osc(u, 1, -0.05), 2.4 * g * c], [8 * g * osc(u, 1, -0.42), 7 * g * osc(u, 1, -0.3)], [0, -1.1 * g * osc(u, 1, -0.22), 0.8 * g * Math.max(0, osc(u, 1, -0.3))]), sole(u, 1.0 - 0.35 * w, 1, 8 * g), flame(u, 1, 3), eyes(), mouth(0)); } },
    idle_look: { seconds: 3.2, pose: (t, u) => { const a = K(u, [[0, 0], [0.14, 1], [0.4, 1], [0.54, -1], [0.82, -1], [1, 0]]); const b = K(u, [[0, 0], [0.24, 1], [0.44, 1], [0.64, -1], [0.86, -1], [1, 0]]); const h = win(u, 0.06, 0.94, 0.1); return merge(neck({ up: 0.05 * h, turn: 15 * b * g + 5 * b, fwd: -2 * h }), stalks({ back: -3 * h, L: [0, 9 * a * g], R: [0, 9 * b * g], turn: 14 * a }), gaze(h, [2, 9 * a], [2, 9 * b]), shell([0, 1.2 * b, 2 * b * g], [0, -2 * b]), sole(u, 0.1, 1, 4), flame(u, 1, 7), eyes('open', blinkAt(u, 0.47, 0.9)), mouth(0)); } },
    windup: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.85, 1]]); return merge(neck({ up: -0.10 * k, fwd: -9 * k * (g + 0.2), p: [0, 2.0 * k, -0.2 * k] }), stalks({ back: 16 * k, out: -3 * k }), gaze(k, [4, 0]), shell([-6 * k * (g + 0.2), 0, 0], [7 * k, 0], [0, 1.0 * k, 0]), sole(u, 0), flame(u, 1 + 0.45 * k, 3), eyes(), mouth(0)); } },
    lunge: { seconds: 0.3, pose: (t, u) => { const k = K(u, [[0, -0.7], [0.36, 1], [0.6, 0.8], [1, 0]]); const f = K(u, [[0, 1.45], [0.36, 1.9], [1, 1]]); return merge(neck({ up: 0.12 * Math.max(0, k), fwd: 17 * k * (0.45 + 0.55 * g), p: [0, -3.4 * k * (0.5 + 0.5 * g), 0.6 * Math.max(0, k)], level: 0.55 }), stalks({ back: -14 * k + 20 * win(u, 0.55, 1.1, 0.2) * (1 - u) }), gaze(1 - Math.max(0, u - 0.6) * 2.5), shell([8 * k * (0.4 + 0.6 * g), 0, 0], [-14 * k, 0], [0, -1.8 * Math.max(0, k) * (0.4 + 0.6 * g), 0]), { foot1: { p: [0, -2.2 * Math.max(0, k) * g, 0] } }, flame(u, f, 3), eyes(), mouth(K(u, [[0, 0], [0.25, 1], [0.6, 0.9], [0.9, 0]]))); } },
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.22, 1], [0.6, 0.7], [1, 0]]); const q = shake(u, 3) * k; return merge(hide(0.32 * k), neck({ up: -0.08 * k, fwd: -8 * k * g, side: 5 * q, turn: 8 * q }), stalks({ back: 14 * k, out: -5 * k, L: [0, 6 * q], R: [0, 6 * q] }), shell([-5 * k * g, 5 * q * g, 0], [9 * k, -8 * q]), sole(u, 0), flame(u, 1 - 0.6 * k, 4), eyes(k > 0.25 ? 'shut' : 'open'), mouth(0.75 * k)); } },
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.65, 1], [1, 0]]); return merge(hide(0.9 * k), shell([-3.5 * k * g, 2 * shake(u, 3) * g, 0], [5 * k, 0], [0, 0, -0.4 * k]), sole(u, 0), flame(u, 1 - 0.35 * k, 3), eyes(k > 0.5 ? 'shut' : 'open'), mouth(0)); } },
    faint: { seconds: 0.9, pose: (t, u) => {
      // the lamp goes first; then the neck gives, the shell leans over, and it shuts its eyes
      const out = K(u, [[0, 1], [0.1, 1.25], [0.34, 0]]); const k = K(u, [[0.12, 0], [0.62, 1]]); const over = K(u, [[0.3, 0], [0.74, 1.12], [0.88, 0.95], [1, 1]]);
      return merge(neck({ up: -0.14 * k, fwd: 30 * k, side: -6 * k, level: 0.25, nod: 5 * k, p: [0, -1.0 * k, -2.6 * k] }), stalks({ back: -22 * k, out: 13 * k, L: [-6 * k, 10 * k], R: [4 * k, 0] }), shell([2 * over, (7 + 5 * g) * over, -4 * over], [2 * over, -4 * over], [0, 0, -0.5 * over]), sole(u, 0), { tail1: { r: [0, 0, 7 * k] } }, flame(u, out, 4), eyes(u > 0.42 ? 'shut' : 'open'), mouth(0.4 * win(u, 0.05, 0.4, 0.1)));
    } },
    celebrate: { seconds: 0.6, pose: (t, u) => { const h = Math.abs(osc(u, 1)); const k = win(u, 0, 1, 0.14); const side = osc(u, 1); return merge(neck({ up: (0.04 + 0.14 * h) * k * (0.5 + 0.5 * g), side: 9 * side * g * k, fwd: -4 * k }), stalks({ back: -2, out: (10 + 8 * h) * k, L: [0, 6 * side], R: [0, 6 * side] }), gaze(k), shell([-2 * h * k, -5 * side * g * k, 0], [0, 9 * osc(u, 1, -0.15) * k], [0, 0, 1.4 * h * k * g]), { root: { p: [0, 0, 1.7 * h * k * g * g] } }, sole(u, 0, 1, 10 * g), flame(u, 1 + 0.75 * k, 4), eyes(k > 0.4 ? 'happy' : 'open'), mouth(0.95 * k)); } },
    enter: { seconds: 0.45, pose: (t, u) => { const k = K(u, [[0, 1], [0.3, 1], [0.68, -0.14], [1, 0]]); const f = K(u, [[0, 0], [0.4, 0], [0.62, 1.8], [1, 1]]); return merge(hide(Math.max(0, k)), neck({ up: 0.5 * Math.max(0, -k) }), stalks({ back: 30 * Math.min(0, k) }), shell([-7 * Math.max(0, -k) * g, 7 * shake(u, 2.5) * (1 - u) * g, 0], [8 * shake(u, 2), 5 * shake(u, 3)]), sole(u, 0), flame(u, f, 3), eyes(k > 0.6 ? 'shut' : 'open'), mouth(0)); } },
    exit: { seconds: 0.35, pose: (t, u) => { const k = K(u, [[0, 0], [0.7, 1]]); return merge(hide(k), shell([-2 * k, 3 * shake(u, 2) * g, 0]), sole(u, 0), flame(u, 1 - K(u, [[0.3, 0], [0.8, 1]]), 3), eyes(k > 0.55 ? 'shut' : 'open'), mouth(0)); } },
    ...more(T),
  };
  for (const [n, fn] of Object.entries(add)) { const c = clips[n]; clips[n] = { ...c, pose: (t, u) => merge(c.pose(t, u), fn(t, u, T)) }; }
  return rigDef({ joints: snailJoints({ J, E }, { lid: !!lids, extra, lampOn }), clips });
}
