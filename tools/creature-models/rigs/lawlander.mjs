// Lawlander's rig: the badger sheriff. The model is a sculpt (sculpt/lawlander.mjs) with its own skin weights; the clips are the shared
// brawler's (fighter()) slowed down to a gunslinger: the left paw hangs by its holster, the right one swipes. The hat is a joint of its own (it tips it, and
// it jumps when it is hit), the cape hangs in three links with its left corner loose in the wind, the rope swings, the bandana's ends flutter and it is always
// chewing on its stalk of grass. His Tenjin form (rigs/lawlander_tenjin.mjs) moves the same way.
import { EYE_AXES, HAND_AXES, J } from '../sculpt/lawlander.mjs';
import { K, TAU, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, fighter, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const capes = ['cape1', 'cape2', 'cape3'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: rotOf(EYE_AXES[s]) })), ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  { name: 'hat', parent: 'head', at: J.hat }, { name: 'wheat', parent: 'head', at: J.wheat }, { name: 'knot0', parent: 'chest', at: J.knot }, { name: 'knot1', parent: 'chest', at: J.knot },
  ...capes.map((n, i) => ({ name: n, parent: i === 0 ? 'chest' : capes[i - 1], at: J.cape[i] })), { name: 'capeL', parent: 'cape1', at: J.capeL }, { name: 'lasso', parent: 'body', at: J.lasso },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `fing${s}`, parent: `hand${s}`, at: J.fing[s], rot: rotOf(HAND_AXES[s]) }]),
];

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
const { arm, arms } = armPoser(J, {
  high: [[0.82, 0.25, 0.5], [0.3, -0.5, 0.8]], rake: [[0.15, -0.97, -0.12], [-0.35, -0.92, -0.12]], low: [[0.7, -0.25, -0.68], [0.15, -0.6, -0.78]], block: [[0.5, -0.82, 0.0], [-0.6, -0.5, 0.62]],
  wide: [[0.94, -0.05, 0.05], [0.6, -0.5, 0.6]], flung: [[0.9, 0.05, -0.05], [0.75, -0.55, 0.3]], salute: [[0.55, -0.75, -0.4], [-0.78, -0.6, 0.15]], open: [[0.72, -0.45, -0.52], [0.2, -0.95, 0.05]],
  brim: [[0.62, -0.72, 0.3], [-0.42, -0.12, 0.9]],   // a paw to the brim of the hat
  draw: [[0.62, 0.2, -0.76], [-0.2, -0.8, -0.55]],   // hovering over the holster
});
const grip = (l, r = l) => ({ fingL: { r: [-55 * l, 0, 0] }, fingR: { r: [-55 * r, 0, 0] } });
/** Cloth and rope: `g` how lively, `back` how far they stream behind. The cape only ever swings away from the legs. */
function loose(u, { g = 1, back = 0, cycles = 2 } = {}) {
  const out = Math.max(back, -3);
  return merge(
    wave(capes, u, { cycles, lag: 0.16, amp: [1.5 * g, 0.9 * g, 1.1 * g], grow: 0.5 }), Object.fromEntries(capes.map((n, i) => [n, { r: [out * (0.55 + 0.25 * i), 0, 0] }])),
    { capeL: { r: [out * 0.5 + 3 * g * osc(u, cycles, -0.1), 5 * g * osc(u, cycles, 0.15), 6 * g * osc(u, cycles, -0.05)] }, lasso: { r: [out * 0.7 + 3.5 * g * osc(u, cycles, 0.3), 3 * g * osc(u, cycles, 0.05), 0] },
      knot0: { r: [out * 0.5 + 3 * g * osc(u, cycles, 0.2), 4 * g * osc(u, cycles, 0.45), 0] }, knot1: { r: [out * 0.6 + 3 * g * osc(u, cycles, 0.5), 5 * g * osc(u, cycles, 0.75), 3 * g * osc(u, cycles, 0.1)] },
      wheat: { r: [1.5 * osc(u, cycles * 2, 0.3), 4 * osc(u, cycles * 2), 0] }, earL: { r: [0, 0, 4 * g * osc(u, cycles, 0.3)] }, earR: { r: [0, 0, -4 * g * osc(u, cycles, 0.7)] }, hat: { r: [0.6 * g * osc(u, cycles, 0.4), 0, 0] },
      },
  );
}
const base = fighter({ J, stance, arm, arms, grip, loose, h: 0.85, tailUp: () => ({}) });
delete base.idle_swish; delete base.idle_roar;

const more = {
  hurt: (u) => { const k = win(u, 0, 1.3, 0.22); return { hat: { p: [0, 0.2 * k, 0.35 * k], r: [-6 * k, 6 * k, 0] } }; },
  lunge: (u) => ({ hat: { r: [-7 * win(u, 0.1, 0.95, 0.25), 0, 0] } }),
  faint: (u) => { const d = smooth((u - 0.16) / 0.6); return { head: { r: [-12 * d, 0, 6 * d] }, hat: { r: [4 * d, 0, 0] }, cape1: { r: [-4 * d, 0, 0] } }; },
  celebrate: (u) => { const k = win(u, 0.2, 0.98, 0.16); return { hat: { p: [0, 0, 0.25 * k], r: [-3 * k, 0, 0] }, }; },
  enter: (u) => ({ hat: { p: [0, 0, 0.5 * win(u, 0.24, 0.8, 0.2)] } }),
};
const clips = {
  ...base,
  // fidget: a slow tip of the hat with the right paw, the head dipping under it, eyes half shut
  idle_tip: {
    seconds: 3,
    pose: (t, u) => {
      const up = K(u, [[0.02, 0], [0.24, 1], [0.7, 1], [0.94, 0]]); const tip = win(u, 0.3, 0.68, 0.13);
      return {
        ...stance([0.4 * up, 0, -0.45 - 0.35 * tip]), body: { r: [2 * tip, 0, 0] }, chest: { r: [3 * tip, 0, 4 * up] }, head: { r: [10 * tip - 3 * up, 0, 5 * up] }, jaw: { r: [1 + 2 * tip, 0, 0] }, ...eyes(0.08 + 0.6 * tip),
        ...arm('R', up, [[0, 'guard'], [1, 'brim']], [0, 0, -0.07 * tip]), ...arm('L', u, [[0, 'guard']]), ...grip(0.25, 0.15 + 0.45 * up), ...{ ...loose(u, { cycles: 2 }), hat: { r: [13 * tip, 0, 0], p: [0, -0.3 * tip, 0.1 * tip] } },
      };
    },
  },
  // fidget: high noon: the left paw hovers over the holster, the claws tap twice, a long narrow look, and it settles back
  idle_draw: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const tap = Math.max(0, Math.sin(TAU * 2 * (u - 0.36) / 0.24)) * win(u, 0.34, 0.62, 0.04);
      return {
        ...stance([0.7 * on, 0.2 * on, -0.45 - 0.9 * on], [0, 0, 3 * on]), body: { r: [2 * on, 0, 3 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [4 * on, 3 * on, -6 * on] }, jaw: { r: [1, 0, 0] },
        ...eyes(0.08 + 0.55 * win(u, 0.2, 0.8, 0.08) + blinks(u, [[0.84, 0.87]])), ...arm('L', on, [[0, 'guard'], [1, 'draw']]), ...arm('R', on, [[0, 'guard'], [1, 'open']], [0, 0.1 * on, 0]), ...grip(0.1 - 0.25 * on + 0.7 * tap, 0.2 - 0.3 * on),
        ...loose(u, { cycles: 2 }),
      };
    },
  },
};

/** It looks at the world from under half-shut lids, and shut eyes sink into their sockets, or a camera that looks down sees their upper side (and, below, opens its mouth less wide than the brawler these clips were made for). */
const lids = (q) => Object.fromEntries(SIDES.map((s) => { const z = q[`eye${s}`]?.s; return [`eye${s}`, z ? { s: [z[0], 0.25 + 0.75 * Math.min(1, z[2] / 0.6), Math.min(z[2], 0.86)] } : undefined]; }));
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const q = merge(c.pose(t, u), more[n]?.(u)); return { ...q, ...lids(q), jaw: { r: [0.62 * Math.max(0, (q.jaw?.r[0] ?? 0) - 1), 0, 0] } }; } }])) });
