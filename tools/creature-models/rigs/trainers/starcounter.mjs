// The Starcounter: upright, her staff planted beside her, the other hand open before the waist. The staff is kept in her fist by working out
// where the body puts the hand in every frame: planted, it stays on its spot on the floor and leans as she moves; carried, it hangs clear of it.
import { ASTRO, GRIP, HANG, P, STAFF, handAxes } from '../../sculpt/trainers/starcounter.mjs';
import { merge, smooth, win } from '../lib/anim.mjs';
import { add, cross, dot, euler, lerp, matR, mm, mul, mv, sub, tr, turn, unit } from '../lib/limbs.mjs';
import { armPoser, planted } from '../lib/pose.mjs';
import { people } from './_people.mjs';

const { J } = P;
const HOLD = [[0.62, -0.3, -1], [0.62, -1, 0.3]];             // right arm (x > 0 outwards): the staff hand
const OPEN = [[0.44, -0.1, -1], [-0.12, -1, 0.22]];           // left arm: the open hand before the waist
const R0 = (p, n) => matR(p[n]?.r ?? [0, 0, 0]);
/** The world place of the joints from the root to a hand: { M, t } of the hand's parent, and the hand's pivot. */
function reach(pose, s) {
  let M = R0(pose, 'root'); let t = pose.root?.p ?? [0, 0, 0]; let at = [0, 0, 0];
  for (const [n, q] of [['chest', J.chest], [`arm${s}`, J.shoulder[s]], [`fore${s}`, J.elbow[s]]]) { t = add(t, mv(M, sub(q, at))); M = mm(M, R0(pose, n)); at = q; }
  return { M, wrist: add(t, mv(M, sub(J.wrist[s], at))) };
}
const cols = (x, y, z) => [0, 1, 2].map((i) => [x[i], y[i], z[i]]);
/** Turns a hand so that its fingers point along `fingers` and its palm to `palm` (world directions). Returns the hand's world turn. */
function aim(pose, s, fingers, palm) {
  const { M, wrist } = reach(pose, s); const z = unit(fingers); const y = unit(sub(palm, mul(z, dot(palm, z)))); const [x0, y0, z0] = handAxes(s);
  const x = mul(cross(y, z), dot(cross(y0, z0), x0) < 0 ? -1 : 1); const D = mm(cols(x, y, z), tr(cols(x0, y0, z0)));
  pose[`hand${s}`] = { r: euler(mm(tr(M), D)) }; return { D, wrist };
}
/** The staff in the right fist. `plant`: the spot its foot stands on; `carry`: the direction it is held in, and how high its foot stays. */
function staff(pose, { plant = null, carry = [0, 0, 1], low = 1.4, slide = null, face = 0 }) {
  const { M, wrist } = reach(pose, 'R'); const f = mv(M, unit(sub(J.wrist.R, J.elbow.R)));
  const g0 = add(wrist, mul(f, 1.6)); const up = unit(plant ? sub(g0, plant) : carry);
  const fingers = unit(sub(f, mul(up, dot(f, up)))); const inward = cross(up, fingers); const palm = inward[0] < 0 && fingers[1] < 0.2 ? mul(inward, -1) : inward;
  const { D } = aim(pose, 'R', fingers, palm); const grip = add(wrist, mv(D, sub(GRIP, J.wrist.R)));
  const up2 = unit(plant ? sub(grip, plant) : carry); const S = mm(turn([0, 0, 1], up2), matR([0, 0, face]));
  // the fist slides along the wood so that the foot is where it should be
  const h = STAFF.at[2] - STAFF.foot; const len = plant ? Math.hypot(...sub(grip, plant)) : slide ?? (grip[2] - low) / up2[2]; const at = add(grip, mul(up2, h - len));
  pose.staff = { p: sub(add(J.wrist.R, mv(tr(D), sub(at, wrist))), STAFF.at), r: euler(mm(tr(D), S)) };
  return pose;
}
/** The bell of a sleeve falls straight down from the wrist, whatever the arm does (`k` how freely). */
function droop(pose, s, k = 0.85, max = 60) {
  const { M } = reach(pose, s); const d = unit(sub(J.wrist[s], J.elbow[s])); const bag = unit(sub([0, 1, 0], mul(d, d[1])));
  const now = mv(M, bag); const T = turn(now, [0, 0, -1], Math.min(k, max / Math.max(1, (Math.acos(Math.max(-1, Math.min(1, -now[2]))) * 180) / Math.PI)));
  const q = pose[`sleeve${s}`]?.r ?? [0, 0, 0]; pose[`sleeve${s}`] = { r: add(euler(mm(tr(M), mm(T, M))), q.map((v) => v * 0.6)) };
}
const PLANT = [-10.6, -4.4, 0.05];
const { arm } = armPoser(J, { hold: HOLD, open: OPEN, carry: [[0.62, -0.12, -1], [0.62, -1, 0.2]], lift: [[0.8, -0.6, -0.45], [0.35, -0.7, 0.8]], sky: [[0.75, -0.6, -0.2], [0.45, -0.6, 0.9]], hail: [[0.62, -0.5, -0.45], [0.35, -0.75, 1]] });

const stance = planted(Object.fromEntries(['L', 'R'].map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const LEGS = ['L', 'R'].flatMap((s) => [`leg${s}`, `shin${s}`, `foot${s}`]);
const without = (pose, names) => Object.fromEntries(Object.entries(pose).filter(([k]) => !names.includes(k)));

const base = people(P, {
  extra: [
    { name: 'hair1', parent: 'chest', at: HANG.hair1, sway: [0.5, 0.6, 0.6], wind: [2, 0, 0] }, { name: 'hair2', parent: 'hair1', at: HANG.hair2, sway: [0.8, 1.2, 0.6], lag: 0.1, wind: [5, 0, 0] }, { name: 'hair3', parent: 'hair2', at: HANG.hair3, sway: [2, 3, 1], lag: 0.2, wind: [24, 0, 0] },
    { name: 'astro', parent: 'chest', at: ASTRO.at, sway: [0, 4.5, 0], beat: 1 }, { name: 'charmL', parent: 'astro', at: ASTRO.pin.L, sway: [2, 7, 0], beat: 2, lag: 0.15, wind: [10, 0, 0] }, { name: 'charmR', parent: 'astro', at: ASTRO.pin.R, sway: [2, 7, 0], beat: 2, lag: 0.3, wind: [10, 0, 0] },
    { name: 'robeL', parent: 'root', at: HANG.robeL, sway: [0.8, 0.8, 0], wind: [13, -5, 0] }, { name: 'robeR', parent: 'root', at: HANG.robeR, sway: [0.8, 0.8, 0], lag: 0.12, wind: [13, 5, 0] },
    { name: 'robeB1', parent: 'root', at: HANG.robeB1, sway: [0.8, 0.8, 0], lag: 0.06, wind: [17, 0, 0] }, { name: 'robeB2', parent: 'robeB1', at: HANG.robeB2, sway: [1.6, 1.4, 0], lag: 0.2, wind: [16, 0, 0] },
    { name: 'sleeveL', parent: 'foreL', at: HANG.sleeveL, sway: [2, 2.5, 0], lag: 0.1 }, { name: 'sleeveR', parent: 'foreR', at: HANG.sleeveR, sway: [2, 2.5, 0], lag: 0.25 },
    { name: 'orbs', parent: 'root', at: HANG.orbs, sway: [2, 2.5, 0], lag: 0.15, wind: [14, 3, 0] },
    { name: 'staff', node: 'prop_staff', parent: 'handR', at: STAFF.at },
  ],
  sinkEyes: true, arms: { L: OPEN, R: HOLD }, wave: 'L', throwArm: 'L',
  stand: { shift: 0.5, turn: 4, tilt: 1.8, head: [-1.5, 3.2, 1], feet: { L: { p: [0.1, -0.7, 0], r: [0, 0, 5] }, R: { p: [0.2, 0.2, 0], r: [0, 0, -4] } } },
  gait: {
    narrow: 0.75,
    walk: { reach: 2.3, lift: 1.0, heel: 24, drop: 0.5, bob: 0.13, lean: 1, twist: 3, wind: 0.5 },
    run: { reach: 5.6, lift: 3.0, heel: 50, drop: 1.5, air: 0.72, bob: 0.35, lean: 6, twist: 5, wind: 1 },
  },
  clips: {
    poses: { swingF: [[0.34, -0.3, -1], [-0.22, -1, -0.1]], swingB: [[0.38, 0.12, -1], [-0.05, -1, -0.5]], runF: [[0.4, -0.35, -0.95], [-0.25, -1, 0.1]], runB: [[0.5, 0.45, -0.9], [0.05, -1, -0.35]],
      cock: [[0.9, 0.1, -0.25], [0.3, -0.05, 1]], cast: [[0.3, -1, -0.05], [-0.05, -1, 0.12]], down: [[0.2, -0.8, -0.75], [-0.25, -1, -0.25]] },
    // no jumping: she rises on her toes, lifts the lens to the sky and opens her hand to it
    cheer: ({ base: b, hang, blink }) => ({ seconds: 2, pose: (t, u) => { const k = win(u, 0.12, 0.94, 0.2); const dip = win(u, 0, 0.2, 0.1); const F = { L: { p: [0.1, -0.7, 0.8 * k], r: [15 * k, 0, 5] }, R: { p: [0.2, 0.2, 0.8 * k], r: [15 * k, 0, -4] } };
      return merge(without(b(t), ['root', ...LEGS]), stance([-0.3 + 0.15 * k, 0, -0.35 - 0.5 * dip + 1.0 * k], [-1.5 * k, 0, 4 - 3 * k], F), { chest: { r: [-3 * k, 0, 2 * k] }, head: { r: [-7 * k, 0, 0] }, mouth: { s: [1 + 0.2 * k, 1, 1 + 0.5 * k] }, browL: { p: [0, 0, 0.18 * k] }, browR: { p: [0, 0, 0.18 * k] } }, hang(t, { k: 1.4, wind: 0.12 * k, speed: 2 }), blink(u, [0.08])); } }),
  },
});

const wrap = (name, f) => { const c = base.clips[name]; const old = c.pose; c.pose = (t, u) => { const p = Object.fromEntries(Object.entries(old(t, u)).map(([k, v]) => [k, { ...v }])); return f(p, t, u) ?? p; }; };
/** The open left hand: palm up, fingers forward and a little in; k 1 fully. */
const offer = (p, k = 1) => { const { M } = reach(p, 'L'); const f = mv(M, unit(sub(J.wrist.L, J.elbow.L))); aim(p, 'L', lerp(f, [-0.25, -1, 0.12], 0.6), unit(lerp(mv(M, handAxes('L')[1]), [-0.35, -0.15, 1], k))); };
const stand = (p) => { staff(p, { plant: PLANT }); offer(p); droop(p, 'L'); droop(p, 'R'); };
for (const n of ['idle', 'idle_look']) wrap(n, stand);
wrap('wave', (p, t, u) => { const k = win(u, 0.02, 0.98, 0.16); Object.assign(p, arm('L', k, [[0, 'open'], [1, 'hail']]));
  p.foreL.r = add(p.foreL.r, [0, 9 * Math.sin(t * Math.PI * 3) * k, 0]); staff(p, { plant: PLANT }); if (k < 0.5) offer(p, 1 - k * 2); else aim(p, 'L', [0.15 + 0.3 * Math.sin(t * Math.PI * 3), -0.15, 1], [-0.1, -1, 0]); droop(p, 'L'); droop(p, 'R'); });
for (const [n, low, tip] of [['walk', 1.3, 0.05], ['run', 2.6, 0.2]]) wrap(n, (p, t, u) => { const w = Math.sin(u * Math.PI * 2); Object.assign(p, arm('R', 0, [[0, 'carry']], [0, 0.07 * Math.cos(u * Math.PI * 2), 0]));
  staff(p, { carry: unit([-0.03, -tip - 0.04 * w, 1]), low }); droop(p, 'L', 0.7); droop(p, 'R', 0.7); });
wrap('cheer', (p, t, u) => { const k = win(u, 0.14, 0.92, 0.2); Object.assign(p, arm('R', k, [[0, 'hold'], [1, 'lift']]), arm('L', k, [[0, 'open'], [1, 'sky']]));
  const g = reach(p, 'R').wrist; const foot = lerp(PLANT, [g[0] - 0.6, g[1] - 0.6, g[2] - 25.5], smooth(k)); staff(p, { plant: foot }); aim(p, 'L', lerp([-0.25, -1, 0.12], [0.35, -0.5, 1], k), lerp([-0.35, -0.15, 1], [-0.6, -0.35, 0.8], k)); droop(p, 'L'); droop(p, 'R'); });
// the left hand throws; the staff stays upright beside her while she turns, its foot trailing over the ground
wrap('throw', (p, t, u) => { Object.assign(p, arm('R', 0, [[0, 'hold']])); const { M, wrist } = reach(p, 'R'); const g = add(wrist, mul(mv(M, unit(sub(J.wrist.R, J.elbow.R))), 1.9)); const k = win(u, 0, 1, 0.2);
  staff(p, { plant: lerp(PLANT, [g[0] + 0.9, g[1] - 0.2, 0.05], k) }); droop(p, 'L'); droop(p, 'R'); });
// startled or showing off, the staff hand stays on the staff
for (const n of ['flinch', 'use']) wrap(n, (p) => { Object.assign(p, arm('R', 0, [[0, 'hold']])); staff(p, { plant: PLANT }); droop(p, 'L'); droop(p, 'R'); });
export default base;
