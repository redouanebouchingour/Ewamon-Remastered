// Infernomorel (Majin)'s rig: a mushroom demon of half-cooled lava. The model is a sculpt (sculpt/infernomorel_majin.mjs) with its own
// skin weights; the clips are the shared brawler's (rigs/ravatar.mjs fighter()) made heavy: short legs, long arms, claws that rake. The cap
// nods on the head, the blaze (flame1, flame2) flickers and flares with every blow, the smoke drifts off it. Its own fidgets: it
// stokes its crown, eyes its claws one hand after the other, and glares until it belches a gout of smoke.
import { EYE_AXES, HAND_AXES, J } from '../sculpt/infernomorel_majin.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { fighter } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })),
  { name: 'cap', parent: 'head', at: J.cap }, { name: 'flame1', parent: 'cap', at: J.flame[0] }, { name: 'flame2', parent: 'flame1', at: J.flame[1] }, { name: 'smoke', parent: 'flame2', at: J.smoke },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s], rot: rotOf(HAND_AXES[s]) }]),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const { arm, arms } = armPoser(J, {
  high: [[0.98, 0.15, -0.08], [0.85, -0.35, 0.35]], rake: [[0.12, -0.98, -0.08], [-0.35, -0.93, -0.08]], low: [[0.75, -0.35, -0.5], [0.25, -0.7, -0.6]], block: [[0.5, -0.8, 0.0], [-0.55, -0.6, 0.55]],
  wide: [[0.97, -0.05, -0.02], [0.66, -0.5, 0.5]], flung: [[0.92, 0.1, 0.0], [0.8, -0.5, 0.25]], salute: [[0.6, -0.72, -0.4], [-0.75, -0.62, 0.15]], open: [[0.75, -0.5, -0.35], [0.3, -0.9, 0.1]],
  look: [[0.5, -0.8, 0.0], [-0.12, -0.75, 0.6]],
});
const grip = (l, r = l) => ({ fingL: { r: [-48 * l, 0, 0] }, fingR: { r: [-48 * r, 0, 0] } });
/** The blaze: `n` flickers a clip, `k` how high it burns, `lean` how far it streams back. */
function fire(u, n = 3, k = 1, lean = 0) {
  const f = (p, a) => a * (0.6 * osc(u, n, p) + 0.4 * osc(u, n * 2, p * 1.7 + 0.3)); const S = (x) => Math.max(1e-3, x);
  return {
    flame1: { s: [S(0.55 + 0.45 * k + f(0.1, 0.03)), S(0.55 + 0.45 * k + f(0.45, 0.03)), S(k * (1 + f(0, 0.09)))], r: [-lean * 0.4 + 1.5 * osc(u, n, 0.2), 1.8 * osc(u, n, 0.55), 0] },
    flame2: { s: [S(1 + f(0.6, 0.05)), S(1 + f(0.9, 0.05)), S(1 + f(0.35, 0.1))], r: [-lean * 0.6 + 2.5 * osc(u, n, -0.1), 3.5 * osc(u, n, 0.3), 0] },
    smoke: { p: [0.5 * osc(u, 1, 0.1), 0, 0.6 * osc(u, 1, 0.35)], r: [-lean * 0.5, 5 * osc(u, 1), 6 * osc(u, 1, 0.2)] },
  };
}
// `loose` stands in for hair and tail: it only knows how lively and how far back, so the fire is laid over each clip below
const loose = (u, { back = 0, g = 1, cycles = 2 } = {}) => ({ cap: { r: [-back * 0.18 + 0.9 * g * osc(u, cycles, 0.1), 0.7 * g * osc(u, cycles, 0.35), 0] } });
const base = fighter({ J, stance, arm, arms, grip, loose, h: 0.72, tailUp: () => ({}) });
delete base.idle_swish;

const burn = {
  idle: (u) => fire(u, 6), walk: (u) => fire(u, 1, 1, 10), idle_look: (u) => fire(u, 4), idle_roar: (u) => fire(u, 5, 1 + 0.35 * win(u, 0.25, 0.8, 0.12) - 0.2 * win(u, 0.02, 0.24, 0.1)),
  windup: (u) => fire(u, 1, 1 - 0.18 * smooth(u), -5 * smooth(u)), lunge: (u) => fire(u, 1, 0.82 + 0.6 * win(u, 0.1, 1.2, 0.3), 16 * win(u, 0.1, 0.95, 0.25)),
  hurt: (u) => fire(u, 1, 1 - 0.3 * win(u, 0, 1.4, 0.2), -10 * win(u, 0, 1.4, 0.2)), recoil: (u) => fire(u, 1, 1 - 0.2 * win(u, 0, 1, 0.3), -6 * win(u, 0, 1, 0.3)),
  faint: (u) => { const d = smooth((u - 0.12) / 0.7); return merge(fire(u, 2, 1 - 0.45 * d), { flame1: { r: [-22 * d, 0, 0] } }); }, celebrate: (u) => fire(u, 2, 1 + 0.45 * win(u, 0.2, 0.98, 0.15) - 0.2 * win(u, 0, 0.26, 0.12)),
  enter: (u) => fire(u, 1, K(u, [[0, 0.5], [0.55, 1.3], [1, 1]])), exit: (u) => fire(u, 1), idle_stoke: (u) => fire(u, 5, 1 + 0.5 * win(u, 0.22, 0.72, 0.14)), idle_claws: (u) => fire(u, 5), idle_smoulder: (u) => fire(u, 5, 1 - 0.25 * win(u, 0.05, 0.5, 0.12) + 0.3 * win(u, 0.52, 0.86, 0.08)),
};
// the cap is wide: where the brawler bows its head this one only dips, so the rim stays off the ground and its arms
const lift = { faint: (u) => ({ head: { r: [-24 * smooth((u - 0.16) / 0.6), 0, 0] } }), enter: (u) => ({ head: { r: [-8 * (1 - smooth((u - 0.22) / 0.5)), 0, 0] } }), exit: (u) => ({ head: { r: [-5 * win(u, 0, 1.2, 0.38), 0, 0] } }), recoil: (u) => ({ head: { r: [-6 * win(u, 0, 1, 0.35), 0, 0] } }) };

const clips = {
  ...base,
  // fidget: it stokes its crown: the head ducks, the fire roars up tall, and it shakes out the sparks
  idle_stoke: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.84, 0]]); const shk = Math.sin(TAU * 8 * u) * win(u, 0.62, 0.92, 0.06);
      return {
        ...stance([0, 0, -0.4 - 1.2 * on]), body: { r: [5 * on, 0, 0] }, chest: { r: [5 * on, 0, 2 * shk] }, head: { r: [4 * on, 0, 5 * shk] }, jaw: { r: [2 + 12 * win(u, 0.3, 0.62, 0.1), 0, 0] }, ...eyes(0.08 + 0.6 * on),
        ...arms(on, [[0, 'guard'], [1, 'open']], [0, 0, 0.03 * shk]), ...grip(-0.25 * on), cap: { r: [-3 * on, 3 * shk, 0] },
      };
    },
  },
  // fidget: it flexes its claws, one hand after the other, eyeing them
  idle_claws: {
    seconds: 2.8,
    pose: (t, u) => {
      const a = win(u, 0.06, 0.47, 0.11); const b = win(u, 0.5, 0.93, 0.11);
      return {
        ...stance([0.5 * (a - b), 0, -0.4 - 0.3 * (a + b)]), body: { r: [2 * (a + b), 0, 0] }, chest: { r: [2 * (a + b), 0, 5 * (a - b)] }, head: { r: [3 * (a + b), 0, 17 * (a - b)] }, jaw: { r: [2 + 4 * (a + b), 0, 0] }, ...eyes(0.08 + 0.3 * (a + b)),
        ...arm('L', a, [[0, 'guard'], [1, 'look']]), ...arm('R', b, [[0, 'guard'], [1, 'look']]), ...grip(a * (0.3 + 0.6 * osc(u, 6)), b * (0.3 + 0.6 * osc(u, 6))), cap: { r: [0.8 * osc(u, 2), 0, 0] },
      };
    },
  },
  // fidget: a sullen glare down, then it belches a great gout of smoke off the blaze
  idle_smoulder: {
    seconds: 2.6,
    pose: (t, u) => {
      const glare = K(u, [[0, 0], [0.15, 1], [0.45, 1], [0.56, 0]]); const puff = win(u, 0.52, 0.92, 0.1);
      return {
        ...stance([0, 0, -0.4 - 1.1 * glare + 0.3 * puff]), body: { r: [4 * glare - 4 * puff, 0, 0] }, chest: { r: [4 * glare - 5 * puff, 0, 0], s: [1 + 0.03 * puff, 1 + 0.04 * puff, 1] }, head: { r: [5 * glare - 7 * puff, 0, -11 * glare] },
        jaw: { r: [1 + 16 * puff, 0, 0] }, ...eyes(0.08 + 0.55 * glare), ...arms(0, [[0, 'guard']], [0, 0, -0.06 * glare + 0.06 * puff]), ...grip(0.6 * glare - 0.2 * puff), cap: { r: [-4 * puff, 0, 0] }, smoke: { p: [1.2 * puff, 0, 1.6 * puff], s: 1 + 0.45 * puff },
      };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), burn[n](u), lift[n]?.(u)) }])) });
