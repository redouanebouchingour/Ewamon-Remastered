// Joeyjab's rig: the joey who has already joined a gym. The model is a sculpt (sculpt/joeyjab.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. The clips are the two-legged
// creatures' `critter` (rigs/gnashfin.mjs), quick on its feet, a right straight for a blow; it does not walk, it hops. The tail swings in four links, the ears and the ends of the headband come a beat behind.
//
// `boxer` puts a kangaroo together from a sculpt's numbers; Roobrawler stands on it too.
import { EYES, J, JAW } from '../sculpt/joeyjab.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';

const KINDS = ['shut', 'happy'];
/**
 * A kangaroo's skeleton and clips. `poses` its arms' (see `critter`), `open` how far its mouth was sculpted open, `more(u, o)` what else hangs, `hop` { t seconds, A stride, H height, sink }; the rest goes to `critter`.
 */
export function boxer({ J: P, EYES: E, open, poses, more = () => ({}), extra = [], wag = 4, hop = {}, ...o }) {
  const joints = [
    ...trunkJoints(P), ...eyeJoints(E, KINDS), ...SIDES.map((s) => ({ name: `hand${s}`, parent: `fore${s}`, at: P.wrist[s] })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: P.ear[s] })), ...P.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), ...extra,
  ];
  const lids = eyesOf(KINDS, 0.7); const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind === 'wince' ? 'shut' : kind, blink), jaw: { r: [open * (Math.max(0, mouth) - 1), 0, 0] } });
  const loose = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => merge(
    Object.fromEntries(P.tail.map((_, i) => [`tail${i + 1}`, { r: [(i ? 0.25 : 0.5) * up + (i ? 0 : 1.0 * g * osc(u, 2 * c, 0.1)), 0, wag * g * (0.7 + 0.35 * i) * osc(u, c, -0.12 * i)] }])),
    { earL: { r: [-0.9 * back - 1.4 * g * osc(u, 2 * c, 0.2) - 0.3 * up, -0.5 * up + 0.5 * Math.max(0, -back), 0] }, earR: { r: [-0.9 * back - 1.4 * g * osc(u, 2 * c, 0.3) - 0.3 * up, 0.5 * up - 0.5 * Math.max(0, -back), 0] } }, more(u, { g, c, back, up }));
  const C = critter({ J: P, poses, face, loose, attack: 'punch', ...o }); const { stance, trunk, arms } = C;
  const { t = 0.56, A = 3.4, H = 4.2, sink = 1.7, lean = 6 } = hop; const mid = (P.ankle.L[1] + P.ankle.R[1]) / 2;
  // it does not walk: it hops on both feet, the trunk pitching against the tail, the gloves bobbing
  C.clips.walk = { seconds: t, pose: (_, u) => {
    const down = 0.42; const g = u < down; const q = g ? u / down : (u - down) / (1 - down); const y = g ? A * (2 * q - 1) : A * (1 - 2 * smooth(q)); const s = Math.sin(Math.PI * q);
    const r = g ? 30 * smooth((q - 0.6) / 0.4) : K(q, [[0, 30], [0.4, 34], [0.85, -6], [1, 0]]); const foot = (k) => ({ p: [0, y + mid - P.ankle[k][1], g ? 0 : (H + 0.8) * s], r: [r, 0, 0] }); const v = g ? -s : s;
    return merge(stance([0, 0, g ? -sink * s : (H * s)], [lean * 0.4, 0, 0], { L: foot('L'), R: foot('R') }), trunk([lean * 0.5 - 1.6 * v, 0, 0], [lean * 0.3 - 1.4 * v, 0, 0], [-lean * 0.9 + 2.0 * v, 0, 0], 0.02 * -v), face('open', 0.05, 0.1), arms(0, [[0, 'guard']], [0, 0, 0.1 * osc(u, 1, 0.1)]), loose(u, { g: 0.5, c: 1, back: 8 + 4 * v, up: -5 * v }));
  } };
  return { ...C, joints, face, loose };
}

export const poses = {
  back: [[0.7, 0.75, -0.35], [0.1, -0.6, 0.8]], strike: [[0.42, -1, 0.1], [-0.3, -1, 0.1]], low: [[0.75, -0.2, -0.65], [0.2, -0.9, 0.3]], block: [[0.5, -0.75, -0.2], [-0.35, -0.6, 0.8]], wide: [[1, 0.1, -0.1], [0.7, -0.5, 0.5]], sky: [[0.8, -0.15, 0.6], [0.1, -0.15, 1]],
  drop: [[0.85, -0.3, -0.45], [0.6, -0.75, -0.1]], bow: [[0.75, -0.5, -0.4], [-0.75, -0.7, 0.2]], jab: [[0.45, -0.95, 0], [-0.1, -1, 0.1]], hook: [[0.9, -0.5, 0.1], [-0.9, -0.55, 0.1]],
};
const C = boxer({
  J, EYES, open: JAW.open, poses, h: 0.9, soft: 0.03, quick: 1, stride: { x: 1.4, A: 2.6, H: 2, toe: 5.6, heel: 1.6 }, faintZ: 3.4, nod: 0.6, z0: 0.25, swing: 0.2, wag: 4,
  extra: [{ name: 'band', parent: 'head', at: J.band }, ...[1, 2].map((i) => ({ name: `end${i}`, parent: 'band', at: [J.band[0] + 1.4, J.band[1] + 0.5, J.band[2] + (i === 1 ? 0.4 : -0.9)] }))],
  more: (u, { g, c, back, up }) => ({ band: { r: [4 * g * osc(u, 2 * c, 0.1), -0.3 * up, 1.6 * back + 4 * g * osc(u, 2 * c, 0.3)] }, end1: { r: [0, 8 * g * osc(u, 2 * c, 0) - 0.5 * up, 0.8 * back + 6 * g * osc(u, 2 * c, 0.15)] }, end2: { r: [0, 8 * g * osc(u, 2 * c, -0.15) - 0.5 * up, 0.8 * back + 6 * g * osc(u, 2 * c, 0)] } }),
});
const { stance, trunk, arm, arms, face, loose } = C;

const fidgets = {
  // fidget: shadow boxing: jab, jab, cross, a hook for luck, all of it bouncing
  idle_shadowbox: { seconds: 2.4, pose: (t, u) => {
    const j = win(u, 0.1, 0.22, 0.045) + win(u, 0.26, 0.38, 0.045); const x = win(u, 0.44, 0.6, 0.06); const h = win(u, 0.64, 0.8, 0.06); const on = win(u, 0.03, 0.93, 0.08); const b = Math.abs(osc(u, 4)) * on; const tw = -9 * j + 22 * x - 20 * h; const lift = { p: [0, 0, 0.6 * b], r: [5 * b, 0, 0] };
    return merge(stance([0.5 * osc(u, 2) * on, -0.5 * j - 1.2 * x - 0.8 * h, -0.5 * on + 0.8 * b], [0, 0, 0], { L: lift, R: lift }), trunk([2 * on, 0, 0.35 * tw], [2 * on, 0, 0.8 * tw], [-1 * on, 0, -tw]), face('open', 0.3 * on, 0.3 * (x + h)), arm('L', u, [[0, 'guard'], [0.1, 'guard'], [0.16, 'jab'], [0.22, 'guard'], [0.26, 'guard'], [0.32, 'jab'], [0.4, 'guard'], [0.62, 'low'], [0.72, 'hook'], [0.86, 'guard'], [1, 'guard']]), arm('R', u, [[0, 'guard'], [0.4, 'back'], [0.52, 'strike'], [0.64, 'guard'], [1, 'guard']]), loose(u, { g: 1.1, c: 4, back: 5 * x }));
  } },
  // fidget: one ear flicks, then the other; it stretches up on its toes and its tail to see what that was
  idle_ears: { seconds: 2.2, pose: (t, u) => {
    const fl = (a) => osc((u - a) / 0.16, 3) * win(u, a, a + 0.16, 0.03); const up = K(u, [[0.4, 0], [0.54, 1], [0.84, 1], [0.98, 0]]); const heel = { p: [0, 0, 0], r: [16 * up, 0, 0] };
    return merge(stance([0, 0, 0.9 * up], [0, 0, 0], { L: heel, R: heel }), trunk([-2 * up, 0, 5 * up], [-3 * up, 0, 5 * up], [-6 * up, 5 * up, 12 * up]), face('open', 0.95 * win(u, 0.62, 0.7, 0.03), 0.25 * up), arms(up, [[0, 'guard'], [1, 'low']]), loose(u, { g: 0.8, c: 2, up: 6 * up }), { earL: { r: [-20 * fl(0.08), 10 * fl(0.08), 0] }, earR: { r: [-20 * fl(0.24), -10 * fl(0.24), 0] } });
  } },
};
export default rigDef({ joints: C.joints, clips: C.finish(fidgets) });
