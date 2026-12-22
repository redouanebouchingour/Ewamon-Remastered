// Kygra's rig: a small knight under a big helm. The model is a sculpt (sculpt/kygra.mjs) with its own skin weights; the clips
// are the shared fighter's (rigs/ravatar.mjs) with a child's version of its evolution's sword arms: it means every bit of it.
// The arms end in the blades, so a pose is judged by where a blade points: never into the ground, never over the face. The five plumes each have two links that
// lag behind the head. Its fidgets: a proud flare of the crest, and a look along one blade.
import { EYE_AXES, J, PLUMES } from '../sculpt/kygra.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, fighter, planted } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })),
  ...Object.keys(PLUMES).flatMap((n) => [{ name: `plume${n}1`, parent: 'head', at: J.plume[n][0] }, { name: `plume${n}2`, parent: `plume${n}1`, at: J.plume[n][1] }]),
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** [upper arm, forearm] directions for the left arm; the blade carries on along the forearm. */
const { arm, arms } = armPoser(J, {
  high: [[0.8, 0.2, 0.5], [0.62, 0.35, 0.72]], rake: [[0.35, -0.92, 0.05], [-0.2, -0.97, -0.05]],
  low: [[0.92, 0.25, -0.3], [0.93, 0.05, -0.28]], block: [[0.75, -0.65, 0.1], [0.1, -0.72, 0.66]], wide: [[0.95, 0.1, 0.25], [0.88, 0, 0.5]], flung: [[0.95, 0.25, 0.1], [0.9, 0.3, 0.3]],
  salute: [[0.6, -0.8, -0.1], [-0.35, -0.75, 0.5]], open: [[0.75, -0.6, -0.1], [0.45, -0.88, 0.1]],
  back: [[0.85, 0.5, -0.2], [0.72, 0.66, -0.2]], look: [[0.6, -0.8, 0.1], [0.3, -0.7, 0.62]],
});
/** The plumes: `lean` tips them all back (> 0) or forward, `fan` spreads them, on top of a ripple running outwards. */
function crest(u, { g = 1, lean = 0, fan = 0, cycles = 2 } = {}) {
  const out = {};
  Object.keys(PLUMES).forEach((n, i) => {
    const k = n[0] === 'L' ? 1 : n[0] === 'R' ? -1 : 0; const far = n[1] === '2' ? 1.35 : 0.8; const ph = 0.1 * i;
    out[`plume${n}1`] = { r: [-0.7 * lean + 1.6 * g * osc(u, cycles, ph), k * far * fan + 1.6 * g * osc(u, cycles, ph + 0.2), 0] };
    out[`plume${n}2`] = { r: [-0.9 * lean + 3 * g * osc(u, cycles, ph - 0.14), 0.7 * k * far * fan + 2.6 * g * osc(u, cycles, ph + 0.05), 0] };
  });
  return out;
}
const loose = (u, { g = 1, back = 0, cycles = 2 } = {}) => crest(u, { g, lean: back * 1.2, cycles });
const base = fighter({ J, stance, arm, arms, grip: () => ({}), loose, h: 0.62, tailUp: () => ({}) });
delete base.idle_swish; delete base.idle_roar;

/** Blade work the shared arms leave out: the wrists that aim them. */
const over = {
  lunge: (u) => { const k = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); return { ...arm('L', u, [[0, 'open'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]), ...crest(u, { g: 0.4, cycles: 1, lean: 26 * k }) }; },
};

/** What the big helm needs: kept up when the body bows, or the game's camera sees only its crown. */
const chin = { enter: (u) => -30 * (1 - smooth((u - 0.22) / 0.5)), faint: (u) => -25 * smooth((u - 0.16) / 0.6), windup: (u) => -5 * smooth(u / 0.85), exit: (u) => -8 * win(u, 0, 1.2, 0.38) };
/** Eyes squashed by 'shut' 0..1; shut for good they go away, and the drawn lash under them shows. */
const lids = (pose) => { for (const s of SIDES) { const e = pose[`eye${s}`]; if (e && e.s[2] < 0.2) e.s = HIDE; } return pose; };
const eyes = (shut = 0) => { const v = 1 - 0.93 * Math.min(1, Math.max(0, shut)); return { eyeL: { s: [1, 1, v] }, eyeR: { s: [1, 1, v] } }; };

const clips = {
  ...base,

  // a quick march: short legs, the blades held back like a runner's, the helm bobbing
  walk: {
    seconds: 0.6,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.54; const A = 3.1; const x = s === 'L' ? -1.3 : 1.3; const y0 = 0.4 - J.ankle[s][1];
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.6 * smooth((q - 0.75) / 0.25)], r: [-10 * smooth(1 - q / 0.16) + 18 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.6 * (1 - q) + 2.2 * Math.sin(Math.PI * q)], r: [K(q, [[0, 18], [0.35, 28], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([0.5 * osc(u, 1, 0.02), -0.3, -0.55 + 0.4 * osc(u, 2, -0.05)], [3, 2.4 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [5, -2 * s, -3 * s] }, chest: { r: [4, 0, -5 * s] }, head: { r: [-8 + 1.8 * osc(u, 2, 0.1), 2 * s, 5 * s] }, jaw: { r: [1, 0, 0] }, ...eyes(0),
        ...arm('L', 0, [[0, 'back']], [0, 0.22 * s, 0.06 * osc(u, 2, 0.2)]), ...arm('R', 0, [[0, 'back']], [0, -0.22 * s, 0.06 * osc(u, 2, 0.2)]), ...crest(u, { g: 1.8, lean: 13 }),
      };
    },
  },

  // fidget: the crest goes up like a peacock's, chin high, very pleased with itself
  idle_crest: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.68, 1], [0.92, 0]]); const sh = Math.sin(TAU * 9 * u) * win(u, 0.24, 0.64, 0.06);
      return {
        ...stance([0, 0.2 * on, -0.35 + 0.3 * on]), body: { r: [-3 * on, 0, 0.5 * sh] }, chest: { r: [-5 * on, 0, 0], s: [1 + 0.05 * on, 1 + 0.05 * on, 1] }, head: { r: [-5 * on, 0, 10 * on * osc(u, 1, -0.05)] }, jaw: { r: [6 * win(u, 0.26, 0.6, 0.06), 0, 0] },
        ...eyes(0.55 * on + blinks(u, [[0.86, 0.9]])), ...arms(u, [[0, 'guard'], [0.2, 'wide'], [0.68, 'wide'], [0.94, 'guard']], [0, 0, -0.12 * on]), ...crest(u, { g: 1 - 0.7 * on, fan: 15 * on + 2.4 * sh, lean: -7 * on }),
      };
    },
  },

  // fidget: it brings one blade up before its beak, sights along the edge, turns it, and flicks it clean
  idle_inspect: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.86, 0]]); const turn = osc((u - 0.2) / 0.5, 1) * win(u, 0.2, 0.7, 0.06); const flick = win(u, 0.76, 0.94, 0.07);
      return {
        ...stance([0.3 * on, 0, -0.35 - 0.2 * on]), body: { r: [1 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [3 * on, -7 * on, 13 * on + 5 * turn] }, jaw: { r: [1, 0, 0] }, ...eyes(0.3 * on + blinks(u, [[0.48, 0.52], [0.9, 0.94]])),
        ...arm('L', u, [[0, 'guard'], [0.18, 'look'], [0.7, 'look'], [0.82, 'flung'], [0.98, 'guard']], [0, 0, 0.1 * flick]), handL: { r: [0, 22 * turn, 0] }, ...arm('R', u, [[0, 'guard'], [0.2, 'back'], [0.72, 'back'], [0.96, 'guard']]), ...crest(u, { lean: 4 * on }),
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => lids({ ...merge(c.pose(t, u), { head: { r: [chin[n]?.(u) ?? 0, 0, 0] } }), ...over[n]?.(u) }) }])) });
