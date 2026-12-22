// Slushpup's rig: the frost pup that would rather sit. The model is a sculpt (sculpt/slushpup.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. The trunk rocks about its seat; the front paws are planted by IK, the hind paws lie before it on joints of their own and tip from
// soles up (sitting) to flat on the ground when it hops along like a seal. The cloud at its mouth is blown out and let go again in every loop.
import { EYES, HIND, J, JAW, LEG, PIVOT } from '../sculpt/slushpup.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { legIk } from './lib/kit.mjs';
import { euler, mm, tr } from './lib/limbs.mjs';
import { eyeJoints, faceOf } from './shiveruff.mjs';

const SIDES = ['L', 'R']; const sideOf = (s) => (s === 'L' ? 1 : -1); const FRONT = ['FL', 'FR'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: PIVOT }, { name: 'chest', parent: 'body', at: J.chest },
  ...FRONT.flatMap((n) => [{ name: `leg${n}`, parent: 'body', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  ...SIDES.map((s) => ({ name: `paw${s}`, parent: 'root', at: HIND[s].at })),
  { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'breath', parent: 'head', at: J.breath }, { name: 'tail', parent: 'body', at: J.tail },
];
const face = faceOf(JAW.open, 0.75);
const ears = (up, turn = 0) => ({ earL: { r: [-6 * up, -7 * up, turn] }, earR: { r: [-6 * up, 7 * up, turn] } });

// ---- the hind paws ------------------------------------------------------------------------------------------------------

/** How each hind paw turns from sitting (0, sole ahead) to standing (1, sole down, toes ahead and a little out), as an axis and an angle. */
const FLAT = Object.fromEntries(SIDES.map((s) => {
  const o = sideOf(s); const c = Math.cos(0.3); const q = Math.sin(0.3); const to = [[c, q * o, 0], [0, 0, 1], [q * o, -c, 0]]; const from = HIND[s].axes;   // x across, y away from the sole, z to the toes
  const col = (A) => [0, 1, 2].map((i) => A.map((v) => v[i])); const x = from[0]; const flip = x[0] * to[0][0] < 0 ? -1 : 1; to[0] = to[0].map((v) => v * flip);
  const M = mm(col(to), tr(col(from))); const a = Math.acos(Math.max(-1, Math.min(1, (M[0][0] + M[1][1] + M[2][2] - 1) / 2))); const k = 1 / (2 * Math.sin(a)); return [s, { a, u: [(M[2][1] - M[1][2]) * k, (M[0][2] - M[2][0]) * k, (M[1][0] - M[0][1]) * k] }];
}));
const about = ([x, y, z], a) => { const c = Math.cos(a); const s = Math.sin(a); const t = 1 - c; return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]]; };
/** One hind paw: tipped flat by `k`, moved by `p`, and a nod of `r` degrees about its heel. */
const paw = (s, k = 0, p = [0, 0, 0], r = 0) => ({ p: [p[0] - 3.2 * sideOf(s) * k, p[1] + 5.2 * k, p[2] - 0.3 * k], r: euler(mm(about([1, 0, 0], (r * Math.PI) / 180), about(FLAT[s].u, FLAT[s].a * k))) });

/** The trunk moved by `p` and turned by `r` about its seat, the front paws staying put or going to `feet`; `hop` lifts everything, `flat` tips the hind paws, `hind` moves them. */
function sit({ p = [0, 0, 0], r = [0, 0, 0], feet = {}, hop = 0, flat = 0, hind = {}, nod = {}, s = 1 } = {}) {
  const q = [p[0], p[1], p[2] + hop]; const out = { body: { p: q, r, s } };
  for (const n of FRONT) { const f = feet[n] ?? {}; const g = legIk(LEG[n], { p: q, r, pivot: PIVOT }, LEG[n].ankle.map((v, i) => v + (f.p?.[i] ?? 0) + (i === 2 ? hop : 0)), f.r ?? [0, 0, 0]); out[`leg${n}`] = { r: g.leg }; out[`shin${n}`] = { r: g.shin }; out[`foot${n}`] = { r: g.foot }; }
  for (const x of SIDES) { const h = hind[x] ?? hind.both ?? [0, 0, 0]; out[`paw${x}`] = paw(x, typeof flat === 'number' ? flat : flat[x], [h[0] * (hind[x] ? 1 : sideOf(x)), h[1], h[2] + hop], nod[x] ?? nod.both ?? 0); }
  return out;
}
/** The cloud `n` times a loop: it swells out of the mouth, drifts off and is gone; `size` how big. */
const breath = (u, n = 2, size = 1, from = 0) => { const v = (((u * n - from) % 1) + 1) % 1; const g = K(v, [[0, 0], [0.34, 1], [0.72, 1.06], [1, 0]]); const d = smooth((v - 0.3) / 0.7); return { breath: { s: Math.max(HIDE, size * g), p: [-0.8 * d, -1.4 * d, 1.6 * d] } }; };
const none = { breath: { s: HIDE } };
const tail = (up = 0, side = 0) => ({ tail: { r: [up, side, 0] } });

const clips = {
  // it sits and puffs; the whole ball breathes, a hind paw wiggles
  idle: { seconds: 4, pose: (t, u) => {
    const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.24, 13], [0.46, 13], [0.57, -13], [0.8, -13], [0.92, 0]]); const wig = 9 * osc(u, 12) * win(u, 0.6, 0.76, 0.03);
    return merge(sit({ p: [0.3 * osc(u, 1), 0, 0], r: [0.7 * br, 1.0 * osc(u, 1), 0], nod: { L: wig, R: 0 }, s: [1 + 0.014 * br, 1 + 0.01 * br, 1 + 0.018 * br] }), { chest: { r: [0, 0, look * 0.15] }, head: { r: [1.4 * osc(u, 2, 0.3), look * 0.3, look] } }, face('open', blinks(u, [[0.34, 0.375], [0.82, 0.85], [0.87, 0.9]])), ears(0.3 * osc(u, 2, 0.1) + 1.2 * win(u, 0.5, 0.58, 0.03), 0.25 * look), breath(u, 2, 1.35), tail(1.5 * br, 2 * osc(u, 1, 0.1)));
  } },
  // on all fours, or nearly: it throws the front paws ahead and hops the great round rear after them
  walk: { seconds: 0.62, pose: (t, u) => {
    const h = Math.max(0, Math.sin(Math.PI * Math.min(1, (((u + 0.02) % 1) / 0.62)))); const front = (v0) => { const v = (((u + v0) % 1) + 1) % 1; const down = 0.5; return v < down ? { p: [0, -2.6 + 6.0 * (v / down), 0], r: [18 * smooth((v / down - 0.7) / 0.3), 0, 0] } : { p: [0, 3.4 - 6.0 * smooth((v - down) / (1 - down)), 3.0 * Math.sin((Math.PI * (v - down)) / (1 - down))], r: [K((v - down) / (1 - down), [[0, 18], [0.4, 26], [1, 0]]), 0, 0] }; };
    const back = (v0) => { const v = (((u + v0) % 1) + 1) % 1; const down = 0.45; return v < down ? [0.4, -1.6 + 5.2 * (v / down), 0] : [0.4, 3.6 - 5.2 * smooth((v - down) / (1 - down)), 2.6 * Math.sin((Math.PI * (v - down)) / (1 - down))]; };
    const rock = osc(u, 1, 0.15); const b = back(0.12); b[2] += 0.9 * smooth((b[1] - 1.2) / 2);
    return merge(sit({ p: [0, 0.6 * osc(u, 1, 0.35), 0.8 + 1.7 * h], r: [-4 + 7 * rock, 0, 0], feet: { FL: front(0.46), FR: front(0.54) }, flat: 0.92, hind: { both: b }, nod: { both: 20 * smooth((b[1] - 1.6) / 2) }, s: [1 - 0.02 * rock, 1, 1 + 0.03 * osc(u, 1, 0.05)] }), { chest: { r: [-2 * rock, 0, 0] }, head: { r: [1 - 6 * osc(u, 1, 0.05), 2 * osc(u, 1, 0.3), 0] } }, face('open', 0, 0.12 + 0.12 * rock), ears(-0.8 + 1.1 * osc(u, 1, 0.55)), { breath: { s: 0.7 + 0.12 * osc(u, 1), p: [-0.4, 0.6 + 0.5 * osc(u, 1, 0.2), 0.4] } }, tail(5 * osc(u, 1, 0.4)));
  } },
  // its head tips over at you, one side and then the other
  idle_look: { seconds: 2.4, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]);
    return merge(sit({ p: [-0.8 * k, 0, 0], r: [1, -3 * k, 3 * k], nod: { L: 8 * Math.max(0, k), R: 8 * Math.max(0, -k) } }), { head: { r: [1, 17 * k, 10 * k] } }, face('open', blinks(u, [[0.49, 0.54]])), ears(0.8 * Math.abs(k), 5 * k), breath(u, 1, 0.8, 0.1), tail(0, 5 * k));
  } },
  // fidget: a deep breath swells the ball, and out comes a cloud as big as its head
  idle_puff: { seconds: 2.6, pose: (t, u) => {
    const inh = K(u, [[0, 0], [0.32, 1], [0.42, 1], [0.5, 0], [1, 0]]); const blow = K(u, [[0.42, 0], [0.5, 1], [0.72, 1], [0.86, 0]]); const puff = K(u, [[0.44, 0], [0.62, 2.1], [0.8, 2.3], [0.98, 0]]);
    return merge(sit({ p: [0, 0.5 * inh - 0.5 * blow, 0], r: [-4 * inh + 4 * blow, 0, 0], s: [1 + 0.05 * inh - 0.02 * blow, 1 + 0.03 * inh, 1 + 0.06 * inh - 0.03 * blow] }), { head: { r: [-7 * inh + 4 * blow, 0, 4 * blow] } }, face(blow > 0.5 ? 'happy' : 'open', 0.9 * win(u, 0.24, 0.42, 0.05), 0.3 * blow), ears(1.1 * inh - 0.9 * blow), { breath: { s: Math.max(HIDE, puff), p: [-1.5 * smooth((u - 0.6) / 0.4), 1.2 * blow - 3 * smooth((u - 0.6) / 0.4), 2.6 * blow + 2 * smooth((u - 0.7) / 0.3)] } }, tail(5 * inh - 4 * blow));
  } },
  // fidget: it rocks back on its seat and claps the soles of its hind paws together, like a seal
  idle_clap: { seconds: 2.2, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.94, 0]]); const c = win(u, 0.22, 0.76, 0.04) * (0.5 - 0.5 * osc(u, 5, 0.25 - 5 * 0.22)); const up = (o) => ({ p: [-2.2 * o * on, -1.2 * on, 6.0 * on + 0.8 * c], r: [-42 * on, 0, 0] });
    return merge(sit({ p: [0, 1.6 * on, 0.3 * on], r: [-10 * on, 0, 0], feet: { FL: up(1), FR: up(-1) }, hind: { both: [-2.6 * on - 1.6 * c, -0.6 * on, 2.6 * on] }, nod: { both: -8 * on } }), { head: { r: [5 * on, 5 * osc(u, 2.5) * on, 0] } }, face(on > 0.5 ? 'happy' : 'open', 0, 0.75 * on), ears(0.8 * on - 0.8 * c), none, tail(-3 * on, 4 * osc(u, 5) * on));
  } },
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(sit({ p: [0, 2.2 * w, -0.2 * w], r: [-3 * w, 0, 0], s: [1 + 0.04 * w, 1, 1 - 0.05 * w], nod: { both: -8 * w } }), { chest: { r: [4 * w, 0, 0] }, head: { r: [2 * w, 0, 0] } }, face('open', 0.3 * w), ears(-1.3 * w), none, tail(6 * w)); } },
  // it bowls itself forward, all of its weight behind the forehead
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const fly = win(u, 0.02, 0.46, 0.2); const f = { p: [0, -3.4 * h, 2.6 * fly], r: [-16 * fly, 0, 0] };
    return merge(sit({ p: [0, 2.2 * pre - 4.2 * h, -0.2 * pre + 3.2 * fly + 0.4 * h], r: [-3 * pre + 8 * h, 0, 0], feet: { FL: f, FR: f }, flat: 0.9 * h, hind: { both: [0.4 * h, -2.4 * h, 1.6 * fly] }, nod: { both: -8 * pre + 24 * fly }, s: [1 + 0.04 * pre, 1 + 0.04 * h, 1 - 0.05 * pre] }), { chest: { r: [4 * pre, 0, 0] }, head: { r: [2 * pre - 2 * h, 0, 0] } }, face('open', 0.25, 1.15 * K(u, [[0.05, 0], [0.28, 1], [0.46, 0.3], [1, 0]])), ears(-1.4), none, tail(6 * pre - 8 * h));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(sit({ p: [0.5 * q, 1.8 * k, 0], r: [-7 * k, 3 * q, 2 * q], nod: { both: -14 * k }, hind: { both: [0, 0.6 * k, 0.8 * k] }, s: [1 + 0.03 * q, 1, 1 - 0.03 * q] }), { head: { r: [-6 * k, 8 * q, 7 * q + 5 * k] } }, face(u > 0.06 ? 'shut' : 'open', 0, 0.75 * k), ears(-1.9 * k), none, tail(-5 * k)); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(sit({ p: [0, 1.4 * k, 0], r: [-2 * k, 0, 3 * k], s: [1 + 0.05 * k, 1 + 0.03 * k, 1 - 0.07 * k] }), { chest: { r: [3 * k, 0, 0] }, head: { r: [2 * k, 0, 4 * k] } }, face(k > 0.4 ? 'shut' : 'open'), ears(-1.5 * k), none, tail(4 * k)); } },
  // it wobbles and flops flat, chin on the ground
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d); const f = (o) => ({ p: [3.0 * o * d, -3.0 * d, 0], r: [0, 0, 24 * o * d] });
    return merge(sit({ p: [1.0 * w, 1.0 * j - 0.6 * d, -1.0 * d], r: [-5 * j + 5 * d, 7 * w + 2 * d, 0], feet: { FL: f(1), FR: f(-1) }, hind: { both: [1.4 * d, 0, 0] }, nod: { L: -4 * d, R: -10 * d }, s: [1 + 0.06 * d, 1 + 0.03 * d, 1 - 0.08 * d] }), { chest: { r: [6 * d, 0, 3 * w] }, head: { r: [-8 * j + 2 * d, 10 * d + 6 * w, 6 * d], p: [0, -1.2 * d, -3.4 * d] } }, face(u > 0.05 ? 'shut' : 'open', 0, 0.7 * j + 0.15 * d), ears(-1.8 * d - 0.8 * j), none, tail(-3 * d));
  } },
  // it bounces on its bottom, paws flung up
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.08, 0], [0.3, 1], [0.84, 1], [1, 0]]); const fl = osc(u, 5) * k; const up = (o) => ({ p: [2.0 * o * k, 1.2 * k, 8.4 * k + 0.8 * o * fl], r: [-50 * k, 0, 0] });
    return merge(sit({ p: [0, 0.8 * k, 0], hop: 4.6 * h, r: [-9 * k, 3 * osc(u, 1), 0], feet: { FL: up(1), FR: up(-1) }, hind: { both: [0.6 * k, -0.6 * k, 0.8 * h] }, nod: { both: -14 * h }, s: [1 + 0.05 * g - 0.02 * h, 1 + 0.03 * g, 1 - 0.07 * g + 0.03 * h] }), { head: { r: [3 * k, 7 * osc(u, 2) * k, 0] } }, face(k > 0.3 ? 'happy' : 'open', 0, 1.1 * k), ears(1.0 * h - 0.5 * g), none, tail(4 * h, 4 * osc(u, 3) * k));
  } },
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16); return merge(sit({ p: [0, 0, 0.6 * over], r: [2 * c, 0, 0], nod: { both: -12 * over }, s: [1 + 0.07 * c, 1 + 0.04 * c, 1 - 0.12 * c + 0.05 * over] }), { chest: { r: [3 * c, 0, 0] }, head: { r: [2 * c - 5 * over, 0, 0] } }, face(u < 0.3 ? 'shut' : 'open', 0, 0.8 * over), ears(-1.6 * c + 0.9 * over), none, tail(-3 * c)); } },
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(sit({ p: [0, 1.0 * k, 0], r: [-7 * k, 0, 0], nod: { both: -10 * k } }), { head: { r: [5 * k, 0, 0] } }, face(k > 0.4 ? 'happy' : 'open', 0, 0.4 * k), ears(-0.5 * k), none, tail(0)); } },
};

export default rigDef({ joints, clips });
