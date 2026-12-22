// Hollowolf's rig: the blindfolded wolf, half grown. The model is a sculpt (sculpt/hollowolf.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Bones, mane, brush, eye and jaw work as in rigs/veilpup.mjs (`wolf`): the brawler's clips on planted feet, with this one's arms: the left claws hooked low, the right
// hand open under three orbs. The orbs hang off the chest on joints of their own: they bob out of step, sweep forward with a blow, scatter when it is hit and go out when it falls.
import { EYES, HAND, J, JAW, ORBS, TAIL_JOINTS } from '../sculpt/hollowolf.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { wolf, wolfJoints } from './veilpup.mjs';

const joints = [...wolfJoints({ J, HAND, EYES, tail: TAIL_JOINTS }), { name: 'knot', parent: 'head', at: J.knot }, { name: 'orbR', parent: 'chest', at: ORBS.red }, { name: 'orbV', parent: 'chest', at: ORBS.vortex }, { name: 'orbB', parent: 'chest', at: ORBS.blue }];
const poses = {
  low: [[0.6, 0.25, -0.75], [0.35, -0.75, -0.5]], wide: [[0.92, 0.1, 0.3], [0.7, -0.3, 0.7]], high: [[0.8, 0.2, 0.5], [0.1, -0.2, 1]], open: [[0.8, -0.35, -0.4], [0.1, -0.95, 0.25]], rake: [[0.35, -0.88, -0.1], [-0.35, -0.9, -0.2]],
  block: [[0.45, -0.8, -0.1], [-0.45, -0.45, 0.75]], flung: [[0.9, 0.15, 0.0], [0.7, -0.2, 0.5]], salute: [[0.6, -0.5, -0.55], [-0.6, -0.75, 0.2]], cast: [[0.7, -0.6, -0.1], [0.3, -0.75, 0.6]],
};
/** The orbs: bob, and `turn` degrees of rocking round one another; `out` spreads them, `fly` throws them forward, `k` their size. */
const orbit = (u, { k = 1, out = 0, fly = 0, c = 1, spin = 0, rise = 0 } = {}) => {
  const mid = [-15, -6.8, 20.8]; const q = (p, i) => { const a = (spin * Math.PI) / 180; const [x, z] = [p[0] - mid[0], p[2] - mid[2]]; const r = 1 + out; const n = [mid[0] + (x * Math.cos(a) - z * Math.sin(a)) * r, mid[1] + (p[1] - mid[1]) * r, mid[2] + (x * Math.sin(a) + z * Math.cos(a)) * r]; return { p: [n[0] - p[0] + 0.3 * osc(u, c, i * 0.31), n[1] - p[1] - fly * (1 + 0.25 * i), n[2] - p[2] + rise + 0.7 * osc(u, c * 2, i * 0.33)], s: Math.max(HIDE, k * (1 + 0.05 * osc(u, c * 2, i * 0.4))) }; };
  return { orbR: q(ORBS.red, 0), orbV: { ...q(ORBS.vortex, 1), r: [0, 24 * osc(u, c, 0.1), 0] }, orbB: q(ORBS.blue, 2) };
};
const SHOW = {
  idle: (u) => orbit(u, { spin: 16 * osc(u, 1, 0.1) }), walk: (u) => orbit(u, { spin: 10 * osc(u, 1), rise: 0.4 }), windup: (u) => orbit(u, { spin: 40 * u, out: -0.2 * u, rise: 1.5 * u }), lunge: (u) => { const h = K(u, [[0.05, 0], [0.4, 1], [0.62, 1], [1, 0]]); return orbit(u, { spin: 40 * (1 - u), fly: 8 * h, rise: 1.5 * (1 - u) - 2 * h, out: -0.2 }); },
  hurt: (u) => orbit(u, { out: 0.55 * win(u, 0.02, 1.1, 0.2), k: 1 - 0.4 * win(u, 0.05, 0.8, 0.1) }), recoil: (u) => orbit(u, { out: -0.25 * win(u, 0.05, 0.95, 0.3) }), faint: (u) => orbit(u, { k: 1 - smooth((u - 0.15) / 0.5), rise: -5 * smooth(u) }), celebrate: (u) => orbit(u, { out: 0.35 * win(u, 0.15, 0.95, 0.2), rise: 3 * win(u, 0.15, 0.95, 0.2), spin: 30 * osc(u, 1) }), enter: (u) => orbit(u, { k: smooth((u - 0.4) / 0.4), out: 0.6 * (1 - smooth((u - 0.4) / 0.5)) }), exit: (u) => orbit(u, { k: 1 - 0.95 * smooth(u / 0.7), out: -0.5 * smooth(u / 0.7) }),
};
const LIFT = { faint: (u) => -20 * smooth(u / 0.7), enter: (u) => -10 * (1 - smooth(u / 0.6)), lunge: (u) => -5 * win(u, 0.1, 0.9, 0.2) };
const beast = wolf({ J, poses, h: 0.85, open: JAW.open, tail: TAIL_JOINTS, smirk: 0.04, extra: (n, u) => merge(SHOW[n]?.(u) ?? (n.startsWith('idle_o') ? null : orbit(u, { c: 1, spin: 12 * osc(u, 1) })), { knot: { r: [3 * osc(u, 2, 0.3), 0, 5 * osc(u, 1, 0.1)] } }, LIFT[n] ? { head: { r: [LIFT[n](u), 0, 0] } } : null, n === 'hurt' || n === 'faint' ? { tail1: { r: [13 * win(u, 0, 1.4, 0.2), 0, 0] }, tail2: { r: [5 * win(u, 0, 1.4, 0.2), 0, 0] } } : null) });
const { base, stance, arm, arms, grip, loose } = beast;
delete base.idle_roar; delete base.idle_swish;

Object.assign(base, {
  // fidget: it juggles the orbs over its open claw, faster and faster, its head following; a flick, and they settle
  idle_orbs: { seconds: 3.2, pose: (t, u) => {
    const on = win(u, 0.06, 0.86, 0.12); const a = TAU * (2 * u + 2 * u * u); const tilt = Math.sin(a) * on; const snap_ = win(u, 0.8, 0.92, 0.05);
    const ring = (p, i) => { const g = a + (i * TAU) / 3; const goal = [-14.6 + 3.6 * Math.cos(g), -8.6 + 0.8 * Math.sin(g), 25.4 + 3.4 * Math.sin(g)]; return { p: goal.map((v, j) => (v - p[j]) * on), s: 1 + 0.12 * Math.sin(g * 2) * on }; };
    return { ...stance([-0.6 * on, 0, -0.5 - 0.3 * on]), body: { r: [2 * on, 0, -3 * on] }, chest: { r: [2 * on, 0, -5 * on] }, head: { r: [-2 * on + 3 * tilt, 5 * on, -15 * on + 3 * tilt] }, jaw: { r: [2 + 9 * snap_, 0, 0] }, glad: snap_ > 0.5, ...arm('R', u, [[0, 'guard'], [0.16, 'cast'], [0.8, 'cast'], [0.9, 'high'], [1, 'guard']], [0, 0, 0.06 * tilt]), ...arm('L', u, [[0, 'guard']], [0, 0, 0.04 * osc(u, 2)]), ...grip(0.3, 0.2 + 0.35 * Math.sin(a) * on + 0.4 * snap_), ...loose(u, { cycles: 2, tail: 5, up: 4 * on }), orbR: ring(ORBS.red, 0), orbV: { ...ring(ORBS.vortex, 1), r: [0, 24 * Math.sin(a) * on, 0] }, orbB: ring(ORBS.blue, 2) };
  } },
  // fidget: muzzle to the sky, a long howl, the claws spread low, the mane and the brush lifting
  idle_howl: { seconds: 2.8, pose: (t, u) => {
    const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.16, 0], [0.32, 1], [0.72, 1], [0.92, 0]]); const q = osc(u, 16) * k;
    return { ...stance([0, 0.5 * g - 0.2 * k, -0.5 - 1.2 * g - 0.4 * k]), body: { r: [6 * g - 4 * k, 0, 0.4 * q] }, chest: { r: [8 * g - 9 * k, 0, 0], s: [1 + 0.03 * k, 1 + 0.03 * k, 1] }, head: { r: [9 * g - 14 * k, 0, 0.8 * q] }, jaw: { r: [(21 + 3 * osc(u, 8)) * k, 0, 0] }, eyeL: { s: [1, 1, k > 0.4 ? 0.1 : 1] }, ...arms(u, [[0, 'guard'], [0.16, 'low'], [0.34, 'flung'], [0.72, 'flung'], [0.94, 'guard']]), ...grip(0.6 * g - 0.3 * k), ...loose(u, { g: 1.3, cycles: 3, up: 11 * k, tail: 5, lift: 3 * k }) };
  } },
});

export default rigDef({ joints, clips: beast.wrap(base) });
