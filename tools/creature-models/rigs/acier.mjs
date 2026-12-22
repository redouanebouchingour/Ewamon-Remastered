// Acier's rig: the four-armed iron golem. The model is a sculpt (sculpt/acier.mjs) with its own skin weights. It stands on
// the same pivots as its Majin form and moves like it, so the skeleton and most clips come from rigs/acier_majin.mjs; what
// is its own: two sparks that light up in the hollow of its face, and what the old iron one did for show.
import { A, J, SWORD } from '../sculpt/acier.mjs';
import majin from './acier_majin.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { armPoser } from './lib/pose.mjs';
import { add, euler, matR, mm, mul, mv, sub, tr, turn, unit } from './lib/limbs.mjs';

const joints = [...majin.joints, { name: 'eyes', parent: 'head', at: J.eyes, scale: HIDE }];

/** A turn of `deg` about the blade in that fist, as joint angles. */
function spin(k, deg) {
  const [x, y, z] = SWORD[k].dir; const a = (deg * Math.PI) / 180; const c = Math.cos(a); const s = Math.sin(a); const t = 1 - c;
  return euler([[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]]);
}
const AT = new Map(joints.map((j) => [j.name, j]));
/** How a joint is turned and where its pivot is in this pose: { R, p }. */
function world(pose, n) {
  const j = AT.get(n); const q = pose[n] ?? {}; const up = j.parent ? world(pose, j.parent) : { R: matR([0, 0, 0]), p: [0, 0, 0] }; const from = j.parent ? AT.get(j.parent).at : [0, 0, 0];
  return { R: mm(up.R, matR(q.r ?? [0, 0, 0])), p: add(up.p, mv(up.R, add(sub(j.at, from), q.p ?? [0, 0, 0]))) };
}
/** Beaten, it props its lower fists wide instead of letting them sink into the ground. */
const lower = armPoser(A.D, { wide: [[1, -0.1, -0.05], [0.85, -0.35, 0.3]], prop: [[0.9, -0.3, -0.3], [0.82, -0.55, 0.02]] });
const slump = (u) => Object.fromEntries(Object.entries(lower.arms(u, [[0, 'guard'], [0.14, 'wide'], [0.74, 'prop']])).map(([k, v]) => [k.replace(/^(arm|fore)/, '$12'), v]));
/** The ground it stands on, and how far each lower sword reaches past the wrist: to its point, and back to its pommel. */
const FLOOR = 4.9; const REACH = { DL: [14.2, 5.6], DR: [18.6, 6.0] };
/** No sword goes through the floor: a lower wrist gives just enough to keep point and pommel above it. */
function clear(pose) {
  const out = { ...pose };
  for (const [k, [tip, back]] of Object.entries(REACH)) {
    const n = `hand2${k[1]}`; const { R, p } = world(pose, n); const d = mv(R, SWORD[k].dir); const h = p[2] - FLOOR - 0.6;
    const z = Math.min(0.98, Math.max(-0.98, Math.max(Math.min(d[2], h / back), -h / tip)));   // the point matters most
    if (Math.abs(z - d[2]) < 1e-4) continue;
    const flat = unit([d[0], d[1], 0]); const goal = add(mul(flat, Math.sqrt(1 - z * z)), [0, 0, z]); const { R: P } = world(pose, AT.get(n).parent);
    out[n] = { ...pose[n], r: euler(mm(tr(P), mm(turn(d, goal), R))) };
  }
  return out;
}
/** The sparks in the helm: 0 dark, 1 lit; they open like a slit. */
const sparks = (k) => ({ eyes: { s: k > 0.03 ? [1, 1, Math.min(1.25, k)] : HIDE } });
/** How brightly they burn through each clip. */
const LIT = {
  idle: (u) => win(u, 0.3, 0.5, 0.03) * (0.9 + 0.1 * osc(u, 20)),
  idle_look: (u) => win(u, 0.2, 0.8, 0.05), idle_clash: (u) => win(u, 0.26, 0.7, 0.04), idle_flourish: (u) => win(u, 0.12, 0.9, 0.05),
  windup: (u) => smooth(u / 0.5), lunge: (u) => 1.25 * K(u, [[0, 0.8], [0.35, 1], [0.7, 1], [1, 0]]), hurt: (u) => (u < 0.1 ? 0.8 : 0), recoil: (u) => 0.6 * win(u, 0.1, 0.9, 0.2),
  faint: (u) => (Math.floor(u * 16) % 2 ? 0 : 1) * (u < 0.45 ? 1 : 0), celebrate: (u) => 1.2 * win(u, 0.2, 0.98, 0.1), enter: (u) => win(u, 0.45, 0.98, 0.12), exit: (u) => 1 - smooth(u / 0.6),
};

const { idle, idle_look, idle_clash, ...rest } = Object.fromEntries(Object.entries(majin.clips).filter(([n]) => n !== 'idle_seethe'));
const clips = {
  idle, idle_look, idle_clash, ...rest,

  // fidget: showing off: each raised blade is twirled about its own point, first the one, then the other
  idle_flourish: {
    seconds: 2.8,
    pose: (t, u) => {
      const base = idle.pose((t * 4) / 2.8, u); const on = win(u, 0.04, 0.96, 0.14); const turn = (a, b) => 360 * smooth((u - a) / (b - a)); const l = win(u, 0.08, 0.52, 0.12); const r = win(u, 0.44, 0.9, 0.12);
      const { head, ...still } = base;
      return merge(still, {
        chest: { r: [-3 * on, 0, 6 * l - 6 * r] }, head: { r: [-3 * on, 0, 20 * l - 20 * r] }, armL: { r: [0, -9 * l, 0] }, armR: { r: [0, 9 * r, 0] },
        handL: { r: spin('UL', turn(0.12, 0.5)) }, handR: { r: spin('UR', -turn(0.48, 0.86)) }, beads: { r: [0, 14 * l * Math.sin(TAU * 2 * u), 0] }, cloth1: { r: [0, 14 * r * Math.sin(TAU * 2 * u), 0] },
      });
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => clear(merge(n === 'faint' ? merge({ ...c.pose(t, u), ...slump(u) }, { head: { r: [-24 * smooth((u - 0.16) / 0.6), 0, 0] } }) : c.pose(t, u), sparks(LIT[n]?.(u) ?? 0))) }])) });
