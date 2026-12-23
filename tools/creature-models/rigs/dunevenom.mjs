// Dunevenom's rig: Scorpit grown up and no longer playing. The model is a sculpt (sculpt/dunevenom.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. The scorpion of rigs/scorpit.mjs on four arched legs planted by IK: slower, lower, the tail in seven links. Fidgets: `idle_clack` (both
// pincers up, clacking, the tail swaying behind them like a cobra), `idle_lurk` (it sinks to the sand, only eyes and sting still moving).
import { EYES, J, LEGS, MOUTH, TAIL_N } from '../sculpt/dunevenom.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { scorpion } from './scorpit.mjs';

const jaws = (k, j = 0) => ({ mandL: { r: [-0.3 * k, 0, k] }, mandR: { r: [-0.3 * k, 0, -k] }, jaw: { r: [j, 0, 0] } });
const rig = scorpion({
  J, eyes: EYES, mouth: MOUTH, legs: LEGS, tailN: TAIL_N, pivot: [0, 1, 16], drop: 4.6, rear: 0.3, walk: { A: 2.9, lift: 2.6, seconds: 0.72 }, strike: { back: -7, over: 11, down: -22 }, reach: 1.1, lift: 26,
  extra: [{ name: 'jaw', parent: 'head', at: J.jaw }, ...['L', 'R'].map((s) => ({ name: `mand${s}`, parent: 'head', at: J.mand[s] }))],
  every: (name, t, u) => (name === 'windup' ? jaws(16 * Math.min(1, u * 1.3)) : name === 'lunge' ? jaws(16 * K(u, [[0, 1], [0.3, 1], [0.42, -0.4], [1, 0]])) : name === 'hurt' ? jaws(14 * win(u, 0, 1.3, 0.15)) : name === 'celebrate' ? jaws((8 + 8 * osc(u, 4)) * win(u, 0, 1, 0.15)) : name === 'faint' ? jaws(8 * win(u, 0.1, 2, 0.2)) : name.startsWith('idle') ? jaws(3 * Math.max(0, osc(u, name === 'idle' ? 6 : 4))) : null),
  fidgets: ({ tail, arms, arm }) => ({
    // fidget: both pincers up, clack, clack, clack, the tail swaying behind them
    idle_clack: { seconds: 2.6, pose: (t, u, { stand, head, abd, face }) => { const up = K(u, [[0, 0], [0.16, 1], [0.74, 1], [0.9, 0]]); const c = Math.max(0, osc(u, 6)) * win(u, 0.2, 0.7, 0.04); return merge(stand([0, 0.8 * up, 0.5 * up], [-4 * up, 0, 0]), head(-1 * up, 4 * osc(u, 2) * up, 0), abd(0, 2 * up), face('open', 0.2 * up, 0), tail(u, { amp: 1.6 + 5 * up, n: 2 }), arms(46 * up, 14 * up - 4 * c, 24 * up - 30 * c)); } },
    // fidget: it goes to ground and waits; only its eyes and the sting still move, then up it comes
    idle_lurk: { seconds: 3.6, pose: (t, u, { stand, head, abd, face, feet }) => { const d = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.84, 0]]); const look = K(u, [[0.24, 0], [0.32, 13], [0.46, 13], [0.54, -13], [0.68, -13], [0.74, 0]]); const sh = Math.sin(TAU * 9 * u) * win(u, 0.8, 0.96, 0.05); return merge(stand([0, 0, -4.0 * d], [0, 1.5 * sh, 0], feet((n, k) => ({ p: [1.0 * k * d, 0, 0] }))), head(2 * d, 0, look), abd(0.4 * osc(u, 3), 0, 0), face('open', Math.max(0.3 * d, blinks(u, [[0.49, 0.53], [0.9, 0.93]]))), tail(u, { amp: 2, n: 2, curl: 12 * d, side: 0.6 * look }), arm('L', 20 * d + 5 * sh, 12 * d, 8 * d), arm('R', 20 * d - 5 * sh, 12 * d, 8 * d)); } },
  }),
});
export default rigDef({ joints: rig.joints, clips: rig.clips });
