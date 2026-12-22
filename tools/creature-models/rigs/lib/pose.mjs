// Posing for sculpted bipeds (rigs/zenryu.mjs is the worked example): planted feet, arms through named poses, eyes that
// narrow to a slit. Each takes the pivots the sculpt exports.
import { smooth } from './anim.mjs';
import { add, aimArm, legIk, lerp, matR, mv, sub, unit } from './limbs.mjs';

const SIDES = ['L', 'R'];

/**
 * planted({ L: { hip, knee, ankle }, R }) returns stance(p, r, feet): the root moved by `p` and leaned by `r` over feet that
 * stay put, or go to `feet.L` / `feet.R` { p: offset, r }. Joints: root, legL/R, shinL/R, footL/R.
 */
export const planted = (LEG) => function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const out = { root: { p, r } };
  for (const s of SIDES) {
    const f = feet[s] ?? {};
    const q = legIk(LEG[s], { p, r }, LEG[s].ankle.map((v, i) => v + (f.p?.[i] ?? 0)), f.r ?? [0, 0, 0]);
    out[`leg${s}`] = { r: q.leg }; out[`shin${s}`] = { r: q.shin }; out[`foot${s}`] = { r: q.foot };
  }
  return out;
};

/**
 * The same for any number of legs under a trunk that turns about its own middle: fourPaws({ FL: { hip, knee, ankle }, … }, pivot)
 * returns stand(p, r, feet). Joints: root, leg<n>, shin<n>, foot<n>, for the names you give (four paws, or six insect legs).
 */
export const fourPaws = (LEG, pivot) => function stand(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const at = add(p, sub(pivot, mv(matR(r), pivot)));   // the root joint turns about the ground: shift it so the trunk turns about its middle
  const out = { root: { p: at, r } };
  for (const [n, leg] of Object.entries(LEG)) {
    const f = feet[n] ?? {};
    const q = legIk(leg, { p: at, r }, leg.ankle.map((v, i) => v + (f.p?.[i] ?? 0)), f.r ?? [0, 0, 0]);
    out[`leg${n}`] = { r: q.leg }; out[`shin${n}`] = { r: q.shin }; out[`foot${n}`] = { r: q.foot };
  }
  return out;
};

/**
 * Arms through named poses. `J` has shoulder / elbow / wrist per side; `poses` are { name: [upper arm, forearm] } directions
 * for the left arm (the right one mirrors x), and 'guard' is the rest pose. arm(side, u, [[u, name], …], sway) eases from
 * pose to pose, `sway` tilting both bones; arms() does both sides.
 */
export function armPoser(J, poses) {
  const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s]))]]));
  const dirs = (s, name) => {
    if (name === 'guard') return REST[s];
    if (!poses[name]) throw new Error(`no arm pose '${name}'`);
    return poses[name].map(([x, y, z]) => unit([s === 'L' ? x : -x, y, z]));
  };
  function arm(s, u, keys, sway = [0, 0, 0]) {
    let a = dirs(s, keys[0][1]); let b = a; let t = 0;
    for (let i = 1; i < keys.length; i++) if (u > keys[i - 1][0]) { a = dirs(s, keys[i - 1][1]); b = dirs(s, keys[i][1]); t = smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); }
    const d = [0, 1].map((i) => unit(lerp(a[i], b[i], t).map((v, k) => v + sway[k])));
    const q = aimArm({ sh: J.shoulder[s], el: J.elbow[s], wr: J.wrist[s] }, d[0], d[1]);
    return { [`arm${s}`]: { r: q.arm }, [`fore${s}`]: { r: q.fore } };
  }
  return { arm, arms: (u, keys, sway) => ({ ...arm('L', u, keys, sway), ...arm('R', u, keys, sway) }) };
}

/** Eyes as flat discs on their own joints (eyeL / eyeR, their z across the lids): 0 wide open, 1 shut to a slit. */
export const eyeSlits = (shut = 0) => { const v = 1 - 0.93 * Math.min(1, Math.max(0, shut)); return { eyeL: { s: [1, 1, v] }, eyeR: { s: [1, 1, v] } }; };
