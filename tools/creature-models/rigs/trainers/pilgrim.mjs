// The Pilgrim: upright and loose, the weight on one leg, his left hand open before him. He walks as a man does who does it all day: long, even, unhurried.
// The robe follows the thigh that pushes it, the beard and the beads hang straight down whatever the head and the chest do.
import { HANG, HAT, P } from '../../sculpt/trainers/pilgrim.mjs';
import { merge } from '../lib/anim.mjs';
import { add, euler, matR, mm, mul, mv, sub, tr, turn, unit } from '../lib/limbs.mjs';
import { people } from './_people.mjs';

const R0 = (p, n) => matR(p[n]?.r ?? [0, 0, 0]);
/** The world place of the joints from the root to a hand: the turn of the hand's parent and the hand's pivot. */
function reach({ J }, pose, s) {
  let M = R0(pose, 'root'); let t = pose.root?.p ?? [0, 0, 0]; let at = [0, 0, 0];
  for (const [n, q] of [['chest', J.chest], [`arm${s}`, J.shoulder[s]], [`fore${s}`, J.elbow[s]]]) { t = add(t, mv(M, sub(q, at))); M = mm(M, R0(pose, n)); at = q; }
  return { M, wrist: add(t, mv(M, sub(J.wrist[s], at))) };
}
/** The bag of a sleeve (its joint sleeveL / sleeveR under the forearm) falls straight down, whatever the arm does (`k` how freely, `max` degrees). */
function droop(P, pose, s, k = 0.85, max = 60) {
  const { J } = P; const { M } = reach(P, pose, s); const d = unit(sub(J.wrist[s], J.elbow[s])); const bag = unit(sub([0, 1, 0], mul(d, d[1])));
  const now = mv(M, bag); const T = turn(now, [0, 0, -1], Math.min(k, max / Math.max(1, (Math.acos(Math.max(-1, Math.min(1, -now[2]))) * 180) / Math.PI)));
  const q = pose[`sleeve${s}`]?.r ?? [0, 0, 0]; pose[`sleeve${s}`] = { r: add(euler(mm(tr(M), mm(T, M))), q.map((v) => v * 0.6)) }; return pose;
}

const OPEN = [[0.42, -0.12, -1], [-0.05, -1, -0.12]];
const rig = people(P, {
  extra: [
    { name: 'robeL', parent: 'root', at: HANG.robeL, sway: [0.8, 0.8, 0], wind: [9, -4, 0] }, { name: 'robeR', parent: 'root', at: HANG.robeR, sway: [0.8, 0.8, 0], lag: 0.12, wind: [9, 4, 0] }, { name: 'robeB', parent: 'root', at: HANG.robeB, sway: [0.9, 0.9, 0], lag: 0.06, wind: [16, 0, 0] },
    { name: 'cloak', parent: 'chest', at: HANG.cloak, sway: [0.7, 0.8, 0], lag: 0.1, wind: [15, 0, 0] }, { name: 'hat', parent: 'chest', at: add(HAT.at, [0, -1.5, 3]), sway: [0.7, 1.6, 0], lag: 0.05, wind: [6, 0, 0] },
    { name: 'beads', parent: 'chest', at: HANG.beads, sway: [0.4, 1.4, 0], lag: 0.1 }, { name: 'beard', parent: 'head', at: HANG.beard, sway: [1, 1.8, 0], lag: 0.15, wind: [-3, 3, 0] },
    { name: 'gourd', parent: 'root', at: HANG.gourd, sway: [2, 3, 0], lag: 0.15, wind: [8, 3, 0] }, { name: 'sleeveL', parent: 'foreL', at: HANG.sleeveL, sway: [1.5, 2, 0], lag: 0.1 },
  ],
  sinkEyes: true, arms: { L: OPEN, R: [[0.4, 0.05, -1], [0.16, -0.3, -1]] }, wave: 'L', throwArm: 'R',
  stand: { shift: 0.45, turn: 4, tilt: 1.8, head: [0, 2.5, 1], feet: { L: { p: [0.35, -0.6, 0], r: [0, 0, 8] }, R: { p: [-0.1, 0.3, 0], r: [0, 0, -7] } } },
  gait: { narrow: 0.6, walk: { reach: 3.0, lift: 1.2, heel: 28, drop: 0.7, bob: 0.2, lean: 2, twist: 4 }, run: { reach: 5.0, lift: 3.3, heel: 52, drop: 1.3, bob: 0.5, lean: 8, twist: 7 } },
  clips: { poses: { swingF: [[0.32, -0.4, -1], [0.0, -1, -0.6]], swingB: [[0.4, 0.4, -1], [0.25, -0.1, -1]] } },
});
const SLOW = { walk: 1.1, run: 0.7, cheer: 1.6 };
const follow = (t, u, q) => {
  const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0; const out = {};
  for (const s of ['L', 'R']) { const a = rx(`leg${s}`); out[`robe${s}`] = { r: [Math.max(-34, Math.min(10, 0.62 * a)), 0.5 * rx(`leg${s}`, 1), 0] }; }
  out.robeB = { r: [Math.max(0, 0.5 * Math.max(rx('legL'), rx('legR')) - 2), 0, 0] };
  const up = [0, 1].map((i) => rx('root', i) + rx('chest', i));
  out.beads = { r: [Math.min(2, -0.7 * up[0]), -0.7 * up[1], 0] };
  out.beard = { r: [Math.min(1.5, -0.8 * (up[0] + rx('neck') + rx('head'))), -0.6 * (up[1] + rx('neck', 1) + rx('head', 1)), 0] };
  out.cloak = { r: [Math.max(0, out.robeB.r[0] * 0.5 - up[0] * 0.4), 0, 0] };
  const p = merge(q, out); return droop(P, p, 'L', 0.7, 50);
};
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => { const seconds = SLOW[n] ?? c.seconds; return [n, { ...c, seconds, pose: (t, u) => follow(t, u, c.pose((t * c.seconds) / seconds, u)) }]; })) };
