// Veilpup's rig: the blindfolded wolf pup. The model is a sculpt (sculpt/veilpup.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. It stands on two planted feet and moves on the shared brawler's clips (`fighter`), made small and cocky: a grin that opens on one jaw joint (sculpted open:
// the clips shut it), one eye that burns through the cloth, clawed hands that play with red and blue wisps, a mane in five parts and a brush of a tail.
//
// `wolf` turns the brawler's clips into a wolf's: Hollowolf uses it too, with its own poses, its orbs and its own fidgets.
import { EYES, HAND, J, JAW, TAIL_JOINTS, eulerOf } from '../sculpt/veilpup.mjs';
import { HIDE, K, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { armPoser, fighter, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
/** The wolves' skeleton: legs, a trunk of two, arms with hooked fingers, a jaw, one eye with its shut and glad lines, ears, the mane, the brush. */
export const wolfJoints = ({ J: P, HAND: A, EYES: E, tail }) => [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: P.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: P.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: P.ankle[s] }]),
  { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw },
  { name: 'eyeL', parent: 'head', at: E.L.at, rot: E.L.rot }, { name: 'shutL', parent: 'head', at: E.L.at, rot: E.L.rot, scale: HIDE }, { name: 'happyL', parent: 'head', at: E.L.at, rot: E.L.rot, scale: HIDE },
  ...SIDES.flatMap((s) => [{ name: `ear${s}`, parent: 'head', at: P.ear[s] }, { name: `arm${s}`, parent: 'chest', at: P.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: P.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: P.wrist[s], rot: eulerOf(A[s]) }, { name: `fing${s}`, parent: `hand${s}`, at: P.fing[s], rot: eulerOf(A[s]) }]),
  { name: 'maneT', parent: 'head', at: P.maneT }, { name: 'maneL', parent: 'head', at: P.maneS.L }, { name: 'maneR', parent: 'head', at: P.maneS.R }, { name: 'mane1', parent: 'head', at: P.mane1 }, { name: 'mane2', parent: 'mane1', at: P.mane2 },
  ...Array.from({ length: tail }, (_, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at: P.tail[i] })),
];
/** The mane and the brush: `g` the wind, `back` how far all of it streams behind, `up` the hair standing on end, `lift` the tail raised. */
export const wolfAir = (n) => (u, { g = 1, back = 0, cycles = 1, tail = 4, tailCycles = 1, up = 0, lift = 0 } = {}) => {
  const tails = Array.from({ length: n }, (_, i) => `tail${i + 1}`); const o = (c, p) => osc(u, c, p);
  return merge(wave(tails, u, { cycles: tailCycles, lag: 0.12, amp: [0.25 * tail, 0.2 * tail, tail], grow: 0.22 }), {
    tail1: { r: [2 * lift, 0, 0] }, tail2: { r: [2 * lift, 0, 0] }, maneT: { r: [1.6 * g * o(cycles, 0.2) - 0.35 * back - 0.6 * up, 0.8 * g * o(cycles, 0.45), 0], s: 1 + 0.003 * Math.max(0, up) },
    maneL: { r: [0, -1.6 * g * o(cycles, 0.1) - 0.3 * up, 1.8 * g * o(cycles, 0) + 0.4 * back] }, maneR: { r: [0, 1.6 * g * o(cycles, 0.6) + 0.3 * up, -1.8 * g * o(cycles, 0.5) - 0.4 * back] },
    mane1: { r: [1.8 * g * o(cycles, 0.35) + 0.4 * back + 0.3 * up, 0, 1.2 * g * o(cycles, 0.6)] }, mane2: { r: [2.6 * g * o(cycles, 0.6) + 0.5 * back + 0.4 * up, 0, 2 * g * o(cycles, 0.75)] },
  });
};
/**
 * The brawler's clips as a wolf's: the jaw it asks for (degrees from shut) is counted back from the sculpted gape `open`, the eye goes to a line instead of a slit, the fists of
 * `grip` hook the fingers. `smirk` keeps the lips a little apart, `extra(n, u)` is laid over each clip, `head(n, u)` lifts the head where the pose bows it too far.
 */
export function wolf({ J: P, poses, h, open, tail, smirk = 0, extra = () => null, ears = 1, wide = 0.9 }) {
  const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: P.hip[s], knee: P.knee[s], ankle: P.ankle[s] }]))); const { arm, arms } = armPoser(P, poses);
  const grip = (l = 0, r = l) => ({ fingL: { r: [-34 * l, 0, 0] }, fingR: { r: [-34 * r, 0, 0] } }); const loose = wolfAir(tail);
  const base = fighter({ J: P, stance, arm, arms, grip, loose, h, tailUp: (d) => ({ tail1: { r: [2.4 * d, 0, 0] }, tail2: { r: [1.4 * d, 0, 0] } }) });
  const tame = (n, u, pose) => {
    const out = { ...pose }; const a = out.jaw?.r[0] ?? 0; const o = Math.min(1.25, smirk + (wide * Math.max(0, a - 2)) / open); out.jaw = { r: [open * (o - 1), 0, 0] };
    const v = out.eyeL?.s?.[2] ?? 1; const kind = out.glad; delete out.glad; delete out.eyeR; out.eyeL = { s: kind || v < 0.4 ? HIDE : [1, 1, v] }; out.shutL = { s: !kind && v < 0.4 ? 1 : HIDE }; out.happyL = { s: kind ? 1 : HIDE };
    const e = ears * (n === 'hurt' || n === 'faint' ? -1.6 * smooth(u / 0.2) : n === 'windup' || n === 'lunge' ? -1 : 0.25 * osc(u, 2, 0.1)); return merge(out, { earL: { r: [-7 * e, -6 * e, 0] }, earR: { r: [-7 * e, 6 * e, 0] } });
  };
  const wrap = (clips) => Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const q = c.pose(t, u); return tame(n, u, { ...merge(q, extra(n, u)), glad: q.glad }); } }]));
  return { base, wrap, stance, arm, arms, grip, loose };
}

const joints = [...wolfJoints({ J, HAND, EYES, tail: TAIL_JOINTS }), { name: 'wispR', parent: 'handR', at: J.wisp.R }, { name: 'wispB', parent: 'handR', at: J.wisp.R }, { name: 'wispL', parent: 'handL', at: J.wisp.L }];
const poses = {
  low: [[0.75, 0.25, -0.6], [0.45, -0.75, -0.3]], wide: [[0.9, 0.0, 0.3], [0.6, -0.35, 0.75]], high: [[0.75, 0.1, 0.55], [0.0, -0.35, 1]], open: [[0.8, -0.3, -0.35], [0.0, -0.95, 0.25]], rake: [[0.35, -0.85, -0.05], [-0.35, -0.9, -0.1]],
  block: [[0.45, -0.8, 0.05], [-0.45, -0.45, 0.75]], flung: [[0.9, 0.1, 0.1], [0.65, -0.25, 0.55]], salute: [[0.6, -0.5, -0.45], [-0.55, -0.8, 0.2]], juggle: [[0.7, -0.4, -0.35], [0.25, -0.8, 0.55]],
};
/** The wisps: they lick and flicker over the claws; `k` flares them up, 0 puts them out. */
const flick = (u, k = 1, c = 4) => { const s = (p, d) => { const q = 0.9 + 0.16 * osc(u, c, p) + 0.08 * osc(u, c * 2, p * 1.7); return { s: k < 0.05 ? HIDE : [k * (0.95 + 0.1 * osc(u, c, d)), k, k * q], r: [0, 7 * osc(u, c / 2, p), 0], p: [0, 0, 0.25 * osc(u, c / 2, d)] }; }; return { wispR: s(0, 0.3), wispB: s(0.35, 0.6), wispL: s(0.6, 0.1) }; };
const FLARE = { windup: (u) => 1 + 0.5 * u, lunge: (u) => 1.4 - 0.4 * u, hurt: (u) => 1 - win(u, 0.05, 0.9, 0.1) * 0.75, faint: (u) => Math.max(0, 1 - 1.7 * u), celebrate: (u) => 1 + 0.6 * win(u, 0.2, 0.9, 0.15), enter: (u) => smooth((u - 0.35) / 0.4), exit: (u) => 1 - 0.9 * smooth(u / 0.7) };
const pup = wolf({ J, poses, h: 0.55, open: JAW.open, tail: TAIL_JOINTS, smirk: 0.05, extra: (n, u) => merge(flick(u, FLARE[n]?.(u) ?? 1, n === 'walk' ? 2 : 4), n === 'faint' ? { head: { r: [-25 * smooth(u / 0.7), 0, 0] } } : n === 'enter' ? { head: { r: [-6 * (1 - smooth(u / 0.6)), 0, 0] } } : null) });
const { stance, arms, arm, grip, loose, base } = pup;
delete base.idle_roar; delete base.idle_swish;

Object.assign(base, {
  // a pup's walk is a swagger: short, quick steps, the shoulders rolling
  walk: { seconds: 0.6, pose: (t, u) => {
    const foot = (s) => { const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 2.5; const x = (s === 'L' ? -1 : 1) * 1.4; const y0 = 0.4 - J.ankle[s][1]; if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.7 * smooth((q - 0.75) / 0.25)], r: [14 * smooth((q - 0.72) / 0.28), 0, 0] }; } const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.7 * (1 - q) + 1.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 22], [0.8, -7], [1, 0]]), 0, 0] }; };
    const s = osc(u, 1, 0.22); return { ...stance([0.7 * osc(u, 1, 0.02), 0, -0.4 + 0.3 * osc(u, 2, -0.05)], [1, 3 * s, 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -2 * s, -4 * s] }, chest: { r: [1, 0, -5 * s] }, head: { r: [-2 + 1.6 * osc(u, 2, 0.1), 2 * s, 6 * s] }, ...arm('L', u, [[0, 'guard']], [0, 0.3 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, -0.3 * s, 0.05 * osc(u, 2, 0.2)]), ...grip(0.2), ...loose(u, { g: 1.2, back: 7, tail: 5 }) };
  } },
  // fidget: a howl at the sky, one paw flung up, the mane on end
  idle_howl: { seconds: 2.6, pose: (t, u) => {
    const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.16, 0], [0.32, 1], [0.72, 1], [0.92, 0]]); const q = osc(u, 16) * k;
    return { ...stance([0, 0.4 * g - 0.1 * k, -0.3 - 0.9 * g - 0.2 * k]), body: { r: [5 * g - 4 * k, 0, 0.4 * q] }, chest: { r: [7 * g - 8 * k, 0, 0], s: [1 + 0.03 * k, 1 + 0.03 * k, 1] }, head: { r: [9 * g - 15 * k, 0, 0.9 * q] }, jaw: { r: [(20 + 3 * osc(u, 8)) * k, 0, 0] }, eyeL: { s: [1, 1, k > 0.4 ? 0.1 : 1] }, ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.34, 'flung'], [0.72, 'flung'], [0.94, 'guard']]), ...grip(0.6 * g - 0.3 * k), ...loose(u, { g: 1.3, cycles: 3, up: 11 * k, tail: 5, lift: 3 * k }) };
  } },
  // fidget: it juggles its wisps: the paws rise by turns, the flames leap from claw to claw, and it grins at you over them
  idle_wisps: { seconds: 2.8, pose: (t, u) => {
    const on = win(u, 0.06, 0.9, 0.12); const a = osc(u, 3) * on; const w = 0.45 * a; const glad = u > 0.62 && u < 0.88;
    return merge({ ...stance([0.5 * a, 0, -0.3 - 0.25 * Math.abs(a)], [0, 1.5 * a, 0]), body: { r: [2 * on, 0, 3 * a] }, chest: { r: [2 * on, 0, 3 * a] }, head: { r: [3 * on - 5 * (glad ? 1 : 0) * on, 5 * a, -5 * a] }, jaw: { r: [2 + 10 * on * win(u, 0.6, 0.9, 0.06), 0, 0] }, glad, ...arm('L', u, [[0, 'guard'], [0.16, 'juggle'], [0.84, 'juggle'], [1, 'guard']], [0, 0, w]), ...arm('R', u, [[0, 'guard'], [0.16, 'juggle'], [0.84, 'juggle'], [1, 'guard']], [0, 0, -w]), ...grip(0.25 + 0.5 * Math.max(0, a), 0.25 + 0.5 * Math.max(0, -a)), ...loose(u, { cycles: 2, tail: 6, tailCycles: 2, up: 4 * on }) }, { wispR: { p: [0, 0, 1.4 * Math.max(0, -a)], s: 1 + 0.45 * on }, wispB: { p: [0, 0, 2.0 * Math.max(0, -a)], s: 1 + 0.35 * on }, wispL: { p: [0, 0, 1.8 * Math.max(0, a)], s: 1 + 0.6 * on } });
  } },
});

export default rigDef({ joints, clips: pup.wrap(base) });
