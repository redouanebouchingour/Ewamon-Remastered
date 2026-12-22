// Nerohat's rig: a sooty pot of a ghost, bobbing, its lid its mouth. The model is a sculpt (sculpt/nerohat.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, on the ghosts' shared engine spirit() (rigs/darkone.mjs). The ball is hinged at the back: `jaw` is its upper half, eyes and
// hat with it, and tips open along the zigzag (so it opens with rx < 0); the tongue lolls out; the hat hops a beat late. Fidgets, both as before: it tips
// its hat (idle_tiphat) and drums its fingers (idle_drum).
import { EYES, HANDS, J } from '../sculpt/nerohat.mjs';
import { spirit } from './darkone.mjs';
import { K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';

const parts = [{ name: 'hat', parent: 'jaw', at: J.hat }, { name: 'tongue1', parent: 'head', at: J.tongue1 }];
/** How far the hat hops off, tips back and leans in each clip. */
const HAT = {
  idle: (u) => [0.25 * Math.max(0, osc(u, 2, -0.2)), 1.5 * osc(u, 2, -0.15), 1.5 * osc(u, 1, 0.1)], walk: (u) => [0.5 * Math.max(0, osc(u, 1, -0.15)), -5 + 3 * osc(u, 1, 0.3), 3 * osc(u, 1, 0.1)],
  windup: (u) => [1.2 * u, -4 * u, 0], lunge: (u) => [2.6 * win(u, 0.25, 1, 0.22), -10 * win(u, 0.2, 1, 0.2), 0], hurt: (u) => [3.6 * win(u, 0, 1, 0.3), 8 * shake(u, 3), 14 * win(u, 0, 1.2, 0.2)], recoil: (u) => [0.8 * win(u, 0, 1, 0.3), 0, 0],
  faint: (u) => [3.4 * win(u, 0.02, 0.4, 0.16) + 0.8 * K(u, [[0.3, 0], [0.7, 1]]), -8 * K(u, [[0.3, 0], [0.7, 1]]), 9 * K(u, [[0.3, 0], [0.7, 1]])], celebrate: (u) => [6 * Math.sin(Math.PI * K(u, [[0.2, 0], [0.8, 1]])), 0, 12 * osc(u, 1)], enter: (u) => [5 * win(u, 0.3, 0.85, 0.24), 0, 0], exit: (u) => [0.6 * win(u, 0, 1, 0.3), 6 * u, 0],
};
const TILT = (u) => K(u, [[0, 0], [0.2, 0], [0.36, 1], [0.62, 1], [0.82, 0]]);
function layer(u, fx, clip) {
  const [up, back, side] = (HAT[clip] ?? (() => [0, 0, 0]))(u); const wag = 6 * osc(u, clip === 'idle' ? 2 : 1, 0.2);
  return { hat: { p: [0, 0, up], r: [back, side, 0] }, tongue1: { r: [2, 0, wag] } };
}
/** The tongue follows the lid: out as it opens. */
const after = (pose) => { const o = Math.max(0, Math.min(1, -(pose.jaw?.r?.[0] ?? 0) / 26)); return merge(pose, { tongue1: { p: [0, -6.4 * o, 3.2 * o], s: [0.8 + 0.25 * o, 0.7 + 0.45 * o, 1] } }); };

const { joints, clips } = spirit({
  J, E: EYES, faceOn: 'jaw', hands: HANDS, parts, layer, after, bend: 3.0, bob: 1.3, pep: 1.3, lean: 6, dip: 0.6, open: -30, nod: 0.1, bow: 0.1, chin: -3,
  poses: { up: [[1, -0.15, 0.45], [0.6, -0.2, 1]], limp: [[1, -0.1, 0.05], [0.9, -0.2, 0.3]], wide: [[1, 0.05, 0.25], [1, -0.1, 0.3]], trail: [[0.95, 0.4, -0.3], [0.9, 0.3, 0.35]], ward: [[0.75, -0.75, 0.15], [-0.1, -0.8, 1]], back: [[0.9, 0.35, 0.3], [0.7, 0.2, 0.9]], swipe: [[0.65, -0.85, 0.1], [-0.2, -1, 0.5]], brim: [[0.45, -0.25, 1], [-0.42, 0, 1]], drum: [[0.9, -0.7, -0.1], [0.35, -0.9, 0.4]] },
  fidgets: ({ say, hover }) => ({
    // fidget: a hand goes up to the brim and it tips its hat to you, eyes happy
    idle_tiphat: { seconds: 2.4, pose: (t, u) => { const o = TILT(u); const q = say(u, 'idle_tiphat', { p: [0, 0, hover(u, 1) - 0.4 * o], r: [5 * o, -3 * o, 5 * o], h: [2 * o, 0, 0], eye: [o > 0.55 ? 'happy' : 'open', 0], jaw: 0.1 * o, L: [[0, 'guard'], [0.2, 'brim'], [0.72, 'brim'], [0.95, 'guard']], R: [[0, 'guard'], [0.3, 'trail'], [0.7, 'trail'], [1, 'guard']], grip: [22 * win(u, 0.16, 0.74, 0.08), 4], wrist: [-24 * win(u, 0.12, 0.8, 0.12), 0] }); return merge(q, { hat: { p: [0.5 * o, 0.4 * o, 1.8 * o], r: [-16 * o, 8 * o, 0] } }); } },
    // fidget: bored, it drums its fingers in the air and rolls its eyes, then smacks its lid
    idle_drum: { seconds: 2.6, pose: (t, u) => { const o = win(u, 0.03, 0.8, 0.1); const tap = Math.abs(osc(u, 5)) * o; const clack = win(u, 0.8, 0.98, 0.06); const q = say(u, 'idle_drum', { p: [0, 0, hover(u, 1) * (1 - o) + 0.5 * o + 0.8 * clack], r: [0, 4 * o, 0], h: [0, 0, -9 * o], eye: ['open', 0.45 * o - 0.2 * clack], jaw: 0.6 * clack, L: [[0, 'guard'], [0.12, 'drum'], [0.78, 'drum'], [1, 'guard']], grip: [16 * osc(u, 5) * o, 16 * osc(u, 5, 0.25) * o], wrist: [6 * tap, 6 * tap] }); return merge(q, { hat: { p: [0, 0, 0.3 * tap + 1.4 * clack], r: [0, 3 * osc(u, 5, 0.1) * o, 0] } }); } },
  }),
});
export default rigDef({ joints, clips });
