// Alloylark's rig: a small steel songbird that takes itself for a knight. The model is a sculpt (sculpt/alloylark.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. The feet are planted by IK; chest, neck and head each move on their own; the wings are held up and are two
// joints each; the crest and the tail answer every move, and ring. Fidgets: `idle_sing` (head back, the beak trilling, the blades ringing with it), `idle_preen`.
//
// `steelBird()` is shared with Rivetalon: every contract clip of a bird whose wings are modelled raised, each part tunable.
import { EYES, J } from '../sculpt/alloylark.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { faceRig } from './grubolt.mjs';

const SIDES = ['L', 'R'];
/**
 * steelBird({ J, eyes, toe, heel, jaw: [shut, open], walk: { A, lift, seconds }, heavy }) returns { joints, clips, tools }. Joints: root, legs, body, chest, neck, head, jaw, wing / wing2, crest, tail.
 * `heavy` (0 a songbird, 1 a raptor) slows the bobs and widens the wings' moves.
 */
export function steelBird({ J: P, eyes, toe = 5, heel = 3, jaw = [-4, 26], walk: W0 = {}, heavy = 0, fold = 62, add = {}, clips: more = {} }) {
  const W = { A: 2.2, lift: 1.9, seconds: 0.55, ...W0 }; const { joints: fj, face: eyesOf } = faceRig(eyes, null, 'head');
  const stand0 = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: P.hip[s], knee: P.knee[s], ankle: P.ankle[s] }])));
  /** The whole bird moved by `p`, leaned by `r`, over planted feet; a foot that tips onto its toes or heel is raised by as much as they swing down. */
  const stance = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand0(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const dip = (a > 0 ? toe : -heel) * Math.sin(a) - P.ankle[s][2] * (1 - Math.cos(a)); return [s, { ...f, p: [q[0], q[1], Math.max(q[2], dip)] }]; })));
  const air = (h, t = 0.8, b = 0) => Object.fromEntries(SIDES.map((s) => [s, { p: [0, b, h + t], r: [Math.min(1, h) * 26, 0, 0] }]));
  const step = (u, s) => { const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const x = s === 'L' ? -0.7 : 0.7; if (v < 0.56) { const q = v / 0.56; return { p: [x, W.A * (2 * q - 1), 0], r: [18 * smooth((q - 0.76) / 0.24), 0, 0] }; } const q = (v - 0.56) / 0.44; return { p: [x, W.A * (1 - 2 * smooth(q)), W.lift * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 34], [0.8, -4], [1, 0]]), 0, 0] }; };
  const face = (kind = 'open', blink = 0, open = 0) => ({ ...eyesOf(kind, blink), jaw: { r: [jaw[0] + (jaw[1] - jaw[0]) * open, 0, 0] } });
  /** The wings: `up` lifts them from where they are held (degrees, below 0 folds them down), `back` sweeps them behind, `beat` flaps by so many degrees `n` times a clip, the hand lagging by `lag`; `r` adds to one side. */
  const wings = (u, { up = 0, back = 0, beat = 0, n = 2, hand = 0, r = {} } = {}) => { const o = {}; for (const s of SIDES) { const k = s === 'L' ? -1 : 1; const a = up + (r[s] ?? 0) + beat * osc(u, n); o[`wing${s}`] = { r: [0, k * a, -k * back] }; o[`wing2${s}`] = { r: [0, k * (hand + up * 0.25 + 0.6 * beat * osc(u, n, -0.13)), -k * back * 0.4] }; } return o; };
  const trunk = (body = [0, 0, 0], chest = [0, 0, 0], neck = [0, 0, 0], head = [0, 0, 0], br = 0) => ({ body: { r: body }, chest: { r: chest, s: [1 + 0.012 * br, 1 + 0.02 * br, 1] }, neck: { r: neck }, head: { r: head } });
  const ring = (u, { tip = 0, amp = 1, n = 2, lift = 0, fan = 1 } = {}) => ({ crest: { r: [tip + amp * osc(u, n, 0.1), 0, amp * osc(u, n, 0.35)] }, tail: { r: [lift + 1.2 * amp * osc(u, n, -0.1), 0, 2 * amp * osc(u, n / 2 >= 1 ? Math.round(n / 2) : 1)], s: [fan, 1, 1] } });
  const T = { stance, air, step, face, wings, trunk, ring, W };
  const joints = [
    { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: P.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: P.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: P.ankle[s] }]),
    { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'neck', parent: 'chest', at: P.neck }, { name: 'head', parent: 'neck', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...fj,
    ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: P.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: P.wing2[s] }]), { name: 'crest', parent: 'head', at: P.crest }, { name: 'tail', parent: 'body', at: P.tail },
  ];
  const h = heavy;
  const base = {
    // chest out, quick looks, the wings a little restless
    idle: { seconds: 4, pose: (t, u) => { const br = osc(u, 2); const look = K(u, [[0, 0], [0.13, 0], [0.17 + 0.03 * h, 26], [0.4, 26], [0.45 + 0.03 * h, -20], [0.72, -20], [0.77 + 0.03 * h, 0]]); const tilt = K(u, [[0, 0], [0.24, 0], [0.28, 11], [0.37, 11], [0.41, 0]]); return { ...stance([0.25 * osc(u, 1), 0, -0.2 - 0.12 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]), ...trunk([0.6 * br, 0, osc(u, 1, 0.1)], [-1.2 * br, 0, 0], [1.2 * osc(u, 2, 0.35), 0, look * 0.4], [-osc(u, 2, 0.35), tilt, look * 0.6], br), ...face('open', blinks(u, [[0.14, 0.17], [0.42, 0.45], [0.74, 0.77]])), ...wings(u, { beat: 1.6, r: { L: 6 * win(u, 0.52, 0.62, 0.03) } }), ...ring(u) }; } },
    walk: { seconds: W.seconds, pose: (t, u) => { const s = osc(u, 1, 0.22); const pump = osc(u, 2, 0.1); return { ...stance([0.5 * osc(u, 1, 0.02), 0, -0.4 + 0.3 * osc(u, 2, -0.05)], [3, 2.6 * s, 0], { L: step(u, 'L'), R: step(u, 'R') }), ...trunk([1, 0, -3 * s], [1, 0, -3 * s], [4 * pump, 0, 3 * s], [-3 - 4 * pump, -2 * s, 3 * s]), ...face('open'), ...wings(u, { up: -8, back: 10, beat: 3 }), ...ring(u, { amp: 2, tip: -3 }) }; } },
    idle_look: { seconds: 2.4, pose: (t, u) => { const on = K(u, [[0, 0], [0.1, 1], [0.8, 1], [0.92, 0]]); const f = K(u, [[0, 1], [0.45, 1], [0.5, -1], [1, -1]]); return { ...stance([0.4 * on * f, -0.2 * on, -0.2 - 0.2 * on]), ...trunk([2 * on, 0, 0], [2 * on, 0, 5 * on * f], [3 * on, 0, 9 * on * f], [0, 20 * on * f, 12 * on * f]), ...face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]])), ...wings(u, { beat: 1, up: 3 * on }), ...ring(u) }; } },
    idle_preen: { seconds: 2.8, pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.95, 0]]); const nib = osc(u, 10) * win(u, 0.2, 0.76, 0.05); return { ...stance([0.3 * on, 0, -0.2 - 0.3 * on]), ...trunk([2 * on, 0, 3 * on], [2 * on, 0, 6 * on], [6 * on + 1.5 * nib, 4 * on, 28 * on], [6 * on + 3 * nib, 10 * on, 28 * on]), ...face(on > 0.6 ? 'shut' : 'open', 0, 0.2 * Math.max(0, nib) + 0.1 * on), ...wings(u, { beat: 1, r: { L: -16 * on }, hand: 0 }), ...ring(u) }; } },
    // battle: crouched, wings up and swept back
    windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 1.0 * w, -0.2 - 1.6 * w], [-3 * w, 0, 0]), ...trunk([-3 * w, 0, 0], [-4 * w, 0, 0], [-6 * w, 0, 0], [11 * w, 0, 0]), ...face('open', 0.12 * w, 0.2 * w), ...wings(u, { up: 24 * w, back: 22 * w }), ...ring(u, { tip: -8 * w, amp: 0.4, lift: 6 * w }) }; } },
    // battle: off the ground, beak and wings first; it lands at u = 0.4
    lunge: { seconds: 0.3, pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const a = K(u, [[0.04, 0], [0.26, 1], [0.5, 0.2], [0.9, 0]]); const f = (d) => ({ p: [0, -2.4 * hit + d, 2.6 * a], r: [24 * a, 0, 0] }); return { ...stance([0, pre - 3.0 * hit, -0.2 - 1.6 * pre + 1.8 * a - 0.4 * hit], [-3 * pre + 7 * hit, 0, 0], { L: f(0.7 * a), R: f(1.4 * a) }), ...trunk([-3 * pre + 5 * hit, 0, 0], [-4 * pre + 5 * hit, 0, 0], [-6 * pre + 8 * hit, 0, 0], [11 * pre - 14 * hit, 0, 0]), ...face('open', 0.15, 0.2 * pre + 0.8 * hit), ...wings(u, { up: 24 * pre - 26 * hit, back: 22 * pre - 34 * hit }), ...ring(u, { n: 1, amp: 0.4, tip: -8 * pre - 10 * hit, lift: 6 * pre + 10 * hit }) }; } },
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.4 * sh, 1.3 * k, -0.2 - 0.8 * k], [-5 * k, 0, 2 * sh]), ...trunk([-4 * k, 2 * sh, 0], [-4 * k, 0, 3 * sh], [-7 * k, 0, 5 * sh], [-5 * k, 8 * sh, 7 * sh]), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 14 * k, beat: 8 * k, back: -8 * k }), ...ring(u, { n: 3, amp: 4 * k, tip: 10 * k }) }; } },
    // battle: a smaller blow, taken behind its wings
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.9 * k, -0.2 - 1.0 * k]), ...trunk([1 * k, 0, 4 * k], [2 * k, 0, 6 * k], [2 * k, 0, 0], [3 * k, 0, 4 * k]), ...face(k > 0.4 ? 'shut' : 'open'), ...wings(u, { up: -14 * k, back: -40 * k }), ...ring(u, { amp: 1.5, tip: -6 * k }) }; } },
    // battle: knocked out: it sways, sits down, the wings come down like dropped shields
    faint: { seconds: 0.9, pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const late = smooth((u - 0.4) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.6 * sway, 0.8 * jolt + 0.5 * d, -0.2 - 2.6 * d], [-4 * jolt + 4 * d, 2 * sway - 4 * d, 0]), ...trunk([-3 * jolt + 4 * d, 0, 0], [4 * d, 0, 3 * sway], [-7 * jolt + 2 * d, 0, 5 * sway + 6 * d], [-5 * jolt - 4 * d, 11 * d, 5 * sway + 5 * d]), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.25 * d), ...wings(u, { up: 12 * jolt - (fold - 8) * d, beat: 4 * (1 - d), back: 6 * d }), ...ring(u, { amp: 2 * (1 - d), tip: 9 * late, lift: 10 * d }) }; } },
    celebrate: { seconds: 0.6, pose: (t, u) => { const hop = Math.abs(Math.sin(TAU * u)) * (1 - 0.6 * h); const up = win(u, 0, 1, 0.16); return { ...stance([0, 0, -0.2 + 1.9 * hop], [-2 * hop, 0, 3 * osc(u, 1) * (1 - h)], air(1.9 * hop, 0.4 * hop)), ...trunk([-3 * up, 0, 0], [-4 * up, 0, 0], [-5 * up, 0, 0], [-6 * up, 7 * osc(u, 2) * up, 0], up), ...face('happy', 0, up), ...wings(u, { up: 16 * up, beat: 17 * up, n: 4 }), ...ring(u, { n: 4, amp: 3, tip: -6 * up, lift: 6 * hop, fan: 1 + 0.1 * up }) }; } },
    // sent out: wrapped in its wings, it throws them open
    enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.18) / 0.4); const over = win(u, 0.48, 0.98, 0.18); return { ...stance([0, 0, -0.2 - 2.0 * c + 0.3 * over]), ...trunk([4 * c, 0, 0], [4 * c - 3 * over, 0, 0], [3 * c - 5 * over, 0, 0], [-3 * over, 0, 0]), ...face(u < 0.28 ? 'shut' : 'open', 0, 0.7 * over), ...wings(u, { up: -fold * c + 18 * over, back: -20 * c }), ...ring(u, { n: 3, amp: 2, tip: -7 * over }) }; } },
    // recalled: a short bow, one wing across
    exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.3 * k, -0.2 - 0.5 * k]), ...trunk([5 * k, 0, 0], [5 * k, 0, 0], [3 * k, 0, 0], [0, 0, 0]), ...face(k > 0.4 ? 'happy' : 'open'), ...wings(u, { r: { L: -30 * k }, back: -12 * k }), ...ring(u, { amp: 1 }) }; } },
  };
  const all = { ...base, ...Object.fromEntries(Object.entries(more).map(([n, c]) => [n, { ...c, pose: (t, u) => c.pose(t, u, T) }])) };
  return { joints, tools: T, clips: Object.fromEntries(Object.entries(all).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), add[n]?.(t, u, T)) }])) };
}

const rig = steelBird({
  J, eyes: EYES, toe: 5.0, heel: 3.0, jaw: [-7, 24], walk: { A: 2.1, lift: 1.9, seconds: 0.5 }, fold: 60,
  clips: {
    // fidget: head back, a trill, and every blade on it rings along
    idle_sing: { seconds: 2.2, pose: (t, u, { stance, trunk, face, wings, ring }) => { const up = K(u, [[0, 0], [0.14, 1], [0.8, 1], [0.95, 0]]); const tr = osc(u, 14) * win(u, 0.18, 0.78, 0.05); return { ...stance([0.3 * osc(u, 2) * up, 0, -0.2 + 0.2 * up]), ...trunk([-3 * up, 0, 0], [-4 * up, 0, 0], [-6 * up, 0, 0], [-7 * up + 1.6 * tr, 6 * osc(u, 2) * up, 0], up), ...face(up > 0.5 ? 'happy' : 'open', 0, (0.6 + 0.35 * tr) * up), ...wings(u, { up: 6 * up + 1.2 * tr, beat: 1 }), ...ring(u, { n: 14, amp: 2.4 * up, tip: -6 * up, lift: 4 * up }) }; } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });
