// Ultraze's rig: a war machine that never stands quite still. The model is a sculpt (sculpt/ultraze.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips, which are the standing brawler's (fighter() in rigs/ravatar.mjs). Hard parts ride one joint each. Hocked legs: the IK plants the hock, the
// long foot tips under it and is lifted by as much as its claws swing down. The jaw is drawn wide open, so at rest it closes a little; the core pulses, the eyes are
// slits that narrow, three stacks smoke. Fidgets, as before: a target scan in servo steps (idle_scan) and venting its stacks (idle_vent).
import { EYES, HANDS, J } from '../sculpt/ultraze.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { armPoser, eyeSlits, planted } from './lib/kit.mjs';
import { lick, rotOf, upright } from './darkone.mjs';
import { fighter } from './ravatar.mjs';

const SIDES = ['L', 'R']; const BEND = 1.7;
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, { name: 'core', parent: 'chest', at: J.core },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: EYES[s].at, rot: rotOf(EYES[s].axes) }, { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `grip${s}`, parent: `hand${s}`, at: J.wrist[s].map((v, i) => v + BEND * HANDS[s][1][i]), rot: rotOf(HANDS[s]) }]),
  ...J.smoke.map((at, i) => ({ name: `smoke${i + 1}`, parent: 'chest', at })),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** Where the hock goes for a foot that is tipped by r: up by what the toes in front of it (or the heel) swing down, and back over them. */
const stance = (p, r, feet = {}) => stand([p[0], p[1], p[2] + 0.35], r, Object.fromEntries(Object.entries(feet).map(([s, f]) => { const a = ((f.r?.[0] ?? 0) * 0.8 * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const h = J.ankle[s][2]; const drop = (a > 0 ? 8.6 : 2.4) * Math.abs(Math.sin(a)) - h * (1 - Math.cos(a)); return [s, { r: [(f.r?.[0] ?? 0) * 0.8, f.r?.[1] ?? 0, f.r?.[2] ?? 0], p: [q[0], q[1], Math.max(q[2], drop + 0.45 * q[2])] }]; })));
/** [upper arm, forearm] directions for the left arm; the right one mirrors x. Its shoulders are wide: the hands stay outside the jaw. */
const { arm, arms } = armPoser(J, {
  high: [[0.9, 0.4, 0.45], [0.45, -0.35, 0.95]], rake: [[0.35, -0.95, -0.25], [-0.35, -0.95, -0.3]], low: [[0.8, -0.35, -0.45], [0.4, -0.95, 0.12]], block: [[0.6, -0.85, -0.1], [-0.35, -0.6, 0.75]],
  wide: [[1, -0.05, 0.05], [0.7, -0.35, 0.75]], flung: [[0.95, 0.15, -0.1], [0.85, -0.4, 0.3]], salute: [[0.7, -0.6, -0.5], [-0.35, -0.9, 0.2]], open: [[0.85, -0.4, -0.5], [0.45, -0.85, 0.2]], vent: [[0.85, 0.2, -0.6], [0.8, -0.2, -0.6]],
});
const grip = (l, r = l) => ({ gripL: { r: [-34 * l, 0, 0] }, gripR: { r: [-34 * r, 0, 0] } });
/** The machine's own life: smoke in whole puffs, `heat` how hard it burns; the core beats. */
const run = (u, n, heat = 1) => ({ core: { s: 1 + 0.05 * heat * osc(u, Math.max(1, Math.round(n / 2))) }, smoke1: { s: lick(u, n, 0.1, heat, 0.16) }, smoke2: { s: lick(u, n, 0.45, heat, 0.16) }, smoke3: { s: lick(u, n, 0.8, heat, 0.16) } });
const HEAT = { idle: 1, walk: 1.1, windup: 1.25, lunge: 1.4, hurt: 0.75, recoil: 0.85, celebrate: 1.6, enter: 1.3, exit: 0.8 };

const base = fighter({ J: { ...J, ankle: Object.fromEntries(SIDES.map((s) => [s, [J.ankle[s][0], J.ankle[s][1] - 3.0, J.ankle[s][2]]])) }, stance, arm, arms, grip, loose: () => ({}), tailUp: () => ({}), h: 0.85 });
delete base.idle_roar; delete base.idle_swish;
const eyes = eyeSlits;
const clips = {
  ...base,
  // fidget: a target scan. The head ratchets left and right in servo steps, the eyes narrow to slits on each stop, the body locked
  idle_scan: {
    seconds: 2.6,
    pose: (t, u) => {
      const look = K(u, [[0.02, 0], [0.07, 11], [0.13, 11], [0.17, 22], [0.32, 22], [0.37, 8], [0.42, 8], [0.47, -8], [0.52, -8], [0.57, -21], [0.76, -21], [0.84, 0]]); const on = win(u, 0.03, 0.88, 0.06);
      return { ...stance([0, 0, -0.55 - 0.3 * on]), body: { r: [1.5 * on, 0, 0.12 * look] }, chest: { r: [1.5 * on, 0, 0.2 * look] }, head: { r: [-2 * on, 0.15 * look, look] }, jaw: { r: [-7 * on, 0, 0] }, ...eyes(0.55 * Math.max(win(u, 0.18, 0.32, 0.03), win(u, 0.58, 0.76, 0.03))), ...arms(on, [[0, 'guard'], [1, 'low']]), ...grip(0.5 * on) };
    },
  },
  // fidget: it vents. A shudder, the stacks belch, the jaw drops on the fire
  idle_vent: {
    seconds: 2.4,
    pose: (t, u) => {
      const pre = win(u, 0.02, 0.28, 0.1); const on = K(u, [[0.2, 0], [0.32, 1], [0.66, 1], [0.9, 0]]); const sh = Math.sin(TAU * 13 * u) * win(u, 0.06, 0.6, 0.08);
      return { ...stance([0.14 * sh, 0.4 * pre, -0.55 - 1.6 * pre - 0.7 * on]), body: { r: [7 * pre + 3 * on, 0, 0.6 * sh] }, chest: { r: [7 * pre - 5 * on, 0, 0.9 * sh], s: [1 + 0.02 * on, 1 + 0.03 * on, 1] }, head: { r: [2 * pre - 3 * on, 0, 1.2 * sh] }, jaw: { r: [-10 * pre + 12 * on, 0, 0] }, ...eyes(0.7 * pre + 0.15 * on), ...arms(u, [[0, 'guard'], [0.2, 'low'], [0.36, 'vent'], [0.66, 'vent'], [0.92, 'guard']]), ...grip(0.7 * pre - 0.2 * on), heat: 0.7 + 0.3 * (1 - pre) + 0.9 * on };
    },
  },
};
const all = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => {
  const { heat, ...q } = c.pose(t, u); const m = merge(q);
  // the jaw is modelled wide open: a brawler's 0 to 32 degrees become the last two thirds of its way
  const j = m.jaw?.r[0] ?? 0; m.jaw = { r: [n.startsWith('idle_s') || n.startsWith('idle_v') ? j : -8 + 0.42 * j, 0, 0] };
  if (n === 'faint' || n === 'enter') m.head.r[0] -= n === 'faint' ? 22 * smooth((u - 0.16) / 0.6) : 14 * (1 - smooth((u - 0.22) / 0.5));   // seen from above: the face stays up when the chest bows
  const d = n === 'faint' ? 1 - 0.75 * smooth((u - 0.1) / 0.6) : heat ?? HEAT[n] ?? 1; let w = merge(m, run(u, n === 'idle' ? 10 : n.startsWith('idle') ? 7 : n === 'walk' ? 3 : 2, d));
  for (const k of [1, 2, 3]) w = upright(w, `smoke${k}`, ['body', 'chest'], 0.8);
  return w;
} }]));

export default rigDef({ joints, clips: all });
