// Craterhulk's rig: fallen moons that got up. The model is a sculpt (sculpt/craterhulk.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips, which are the standing brawler's (fighter() in rigs/ravatar.mjs) made heavy: small steps, low hands, everything late. The feet are planted by IK; the
// forearms are the fists, so there are no hands; the boulders grind on each other's edges. The stars in its windows beat; the pebbles swing on their arcs beside the
// shoulders and never cross the head. Fidgets, as before: it follows a pebble with its eyes (idle_orbit) and cracks its neck and shoulders (idle_crack).
import { EYES, J } from '../sculpt/craterhulk.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/kit.mjs';
import { rotOf } from './darkone.mjs';
import { fighter } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'coreF', parent: 'chest', at: J.coreF }, { name: 'coreB', parent: 'chest', at: J.coreB },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: EYES[s].at, rot: rotOf(EYES[s].axes) }, { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `orbit${s}`, parent: 'chest', at: J.orbit[s] }]),
];
const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** Big feet that hardly tip, lifted by as much as their toes or heels swing down; steps two thirds as long as a brawler's. */
const stance = (p, r, feet = {}) => stand([p[0], p[1], p[2] + 0.2], r, Object.fromEntries(Object.entries(feet).map(([s, f]) => { const a = ((f.r?.[0] ?? 0) * 0.55 * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 6.8 : 4.6) * Math.abs(Math.sin(a)) - J.ankle[s][2] * (1 - Math.cos(a)); return [s, { r: [(f.r?.[0] ?? 0) * 0.55, 0, f.r?.[2] ?? 0], p: [q[0] * 0.5, q[1] * 0.66, Math.max(q[2] * 0.8, drop)] }]; })));
/** [upper arm, forearm] directions for the left arm; the right one mirrors x. The fists are huge: they stay out from the thighs and off the face. */
const { arm, arms } = armPoser(J, {
  high: [[0.95, 0.4, 0.3], [0.55, 0.05, 1]], rake: [[0.4, -0.95, -0.2], [0.0, -1, -0.15]], low: [[0.75, -0.2, -0.75], [0.35, -0.5, -0.75]], block: [[0.65, -0.85, -0.1], [-0.1, -0.7, 0.75]],
  wide: [[1, -0.05, 0.1], [0.7, -0.2, 0.85]], flung: [[1, 0.15, -0.2], [0.95, -0.2, 0.1]], salute: [[0.7, -0.65, -0.45], [-0.05, -1, 0.0]], open: [[0.8, -0.4, -0.65], [0.45, -0.75, -0.35]], shrug: [[0.85, 0.1, -0.5], [0.45, -0.15, -0.9]],
});
/** The stars beat, the pebbles drift along their arcs. */
const adrift = (u, n, amp, beat = 1) => ({ coreF: { s: 1 + 0.05 * beat * osc(u, n) }, coreB: { s: 1 + 0.05 * beat * osc(u, n, 0.15) }, orbitL: { r: [3 * osc(u, 1, 0.2), amp * osc(u, 1), 0] }, orbitR: { r: [3 * osc(u, 1, 0.7), amp * osc(u, 1, 0.45), 0] } });
const DRIFT = { idle: [4, 14, 1], walk: [2, 9, 1], celebrate: [2, 24, 2], hurt: [1, 0, 1], recoil: [1, 6, 1], windup: [1, 0, 1], lunge: [1, 0, 2], enter: [1, 10, 2], exit: [1, 6, 1], faint: [1, 0, 0.4] };

const base = fighter({ J: { ...J, ankle: Object.fromEntries(SIDES.map((s) => [s, [J.ankle[s][0], 0.6, J.ankle[s][2]]])) }, stance, arm, arms, grip: () => ({}), loose: () => ({}), tailUp: () => ({}), h: 0.55 });
delete base.idle_roar; delete base.idle_swish;
const clips = {
  ...base,
  // fidget: one of its pebbles swings the long way round its arc; it turns its head after it, and back
  idle_orbit: {
    seconds: 3,
    pose: (t, u) => { const a = K(u, [[0, 0], [0.1, 0], [0.4, -34], [0.58, -34], [0.84, 16], [1, 0]]); const o = win(u, 0.08, 0.92, 0.12); return { ...stance([0.5 * o, 0, -0.5 - 0.2 * o]), body: { r: [0, 0, 3 * o] }, chest: { r: [-1 * o, 0, 5 * o] }, head: { r: [2 * o + 0.1 * a, 4 * o, 17 * o] }, ...eyes(0.05), ...arms(o, [[0, 'guard'], [1, 'open']], [0, 0.1 * o, 0]), orbitL: { r: [0, a, 0] }, orbitR: { r: [0, 6 * osc(u, 1), 0] }, coreF: { s: 1 + 0.05 * osc(u, 3) }, coreB: { s: 1 + 0.05 * osc(u, 3) } }; },
  },
  // fidget: it rolls its neck one way and the other, stone on stone, hunches its shoulders and lets them drop
  idle_crack: {
    seconds: 2.8,
    pose: (t, u) => { const r = K(u, [[0, 0], [0.12, 0], [0.3, 1], [0.5, -1], [0.62, 0]]); const h = K(u, [[0.6, 0], [0.74, 1], [0.8, 1], [0.87, -0.15], [0.95, 0]]); const j = Math.sin(TAU * 11 * u) * (win(u, 0.27, 0.33, 0.02) + win(u, 0.47, 0.53, 0.02)); return { ...stance([0.3 * r, 0, -0.5 - 0.5 * Math.max(0, -h) - 0.25 * Math.abs(r)]), body: { r: [0, 1.5 * r, 0] }, chest: { r: [-2 * Math.max(0, h), 2 * r, 0], s: [1, 1, 1 + 0.015 * h] }, head: { r: [2 * Math.abs(r), 13 * r + 1.6 * j, 7 * r] }, ...eyes(0.5 * win(u, 0.14, 0.58, 0.05)), ...merge(arms(Math.max(0, h), [[0, 'guard'], [1, 'shrug']]), { armL: { p: [0, 0, 0.9 * h] }, armR: { p: [0, 0, 0.9 * h] } }), ...adrift(u, 3, 8) }; },
  },
};
const all = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => {
  const m = merge(c.pose(t, u)); const d = DRIFT[n];
  // a head without a neck: it turns less, and stays up when the chest bows (the camera looks down)
  const h = m.head.r; m.head.r = [h[0] * 0.5 - 7, h[1] * 0.7, h[2] * 0.75]; if (n === 'faint') m.head.r[0] -= 18 * smooth((u - 0.16) / 0.6); if (n === 'enter') m.head.r[0] -= 12 * (1 - smooth((u - 0.22) / 0.5)); if (n === 'exit') m.head.r[0] -= 6 * win(u, 0, 1.2, 0.38);
  if (!d) return n === 'idle_look' ? merge(m, adrift(u, 3, 10)) : m; const fling = n === 'hurt' ? 20 * K(u, [[0, 0], [0.2, 1], [1, 0.4]]) : n === 'lunge' ? 22 * K(u, [[0.1, 0], [0.4, 1], [1, 0]]) : n === 'windup' ? -12 * smooth(u / 0.85) : n === 'faint' ? 26 * smooth((u - 0.2) / 0.6) : 0;
  return merge(m, adrift(u, ...d), { orbitL: { r: [0, fling, 0] }, orbitR: { r: [0, -fling, 0] } });
} }]));

export default rigDef({ joints, clips: all });
