// Scraphog's rig: the boar of stone. The model is a sculpt (sculpt/scraphog.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Four cloven feet planted by IK on Shiveruff's
// four-legged clips (`beast`): short, stamping steps, a head that hooks upwards with its tusks when it charges, ears that twitch, half a curl of a tail that will not keep still.
import { EYES, J, LEG, PIVOT } from '../sculpt/scraphog.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';
import { scrape } from './shagtusk.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'tail1', parent: 'body', at: J.tail[0] },
];
const f0 = faceOf(0, 0.8); const face = (kind, blink, o = 0) => ({ ...f0(kind, blink, 0), jaw: { r: [19 * o, 0, 0] } });
const ears = (up, turn = 0) => ({ earL: { r: [-6 * up, 9 * -up, turn] }, earR: { r: [-6 * up, 9 * up, turn] } });
const air = (u, { g = 1, up = 0, down = 0, cycles = 1 } = {}) => ({ tail1: { r: [5 * g * osc(u, cycles * 2, 0.2) + 14 * up - 10 * down, 0, 16 * g * osc(u, cycles * 4, 0.35)] } });
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.0, lift: 1.8, pace: 0.56, sink: 3.4, rest: 0, bounce: 0.35, narrow: 0.6, look: 12, toe: 3.4, low: 0.1, rear: 8, glare: 0.1 });

/** The strike of a boar: the head goes in low and hooks up. */
const lunge = clips.lunge.pose;
clips.lunge = { ...clips.lunge, pose: (t, u) => { const lo = win(u, 0.02, 0.4, 0.14); const hi = K(u, [[0.3, 0], [0.48, 1], [0.66, 0.8], [1, 0]]); return merge(lunge(t, u), { head: { r: [12 * lo - 16 * hi, 0, 0] } }); } };

Object.assign(clips, {
  // fidget: it lowers its tusks, scrapes the ground and snorts
  idle_snort: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.05, 0.9, 0.12); const v = (u - 0.14) / 0.22; const act = v > 0 && v < 2; const sn = Math.max(0, osc(u, 6, 0.1)) * win(u, 0.6, 0.9, 0.05);
    return merge(stand([-0.8 * on, 0.9 * on, -0.8 * on], [2 * on, -1.5 * on, 0], act ? { FL: scrape(v % 1, 2.4) } : {}), air(u, { cycles: 2 }), { chest: { r: [2 * on, 0, 0] }, head: { r: [6 * on - 4 * sn, 0, 5 * osc(u, 1.5) * on] } }, face('open', 0.4 * on, 0.35 * sn), ears(-0.8 * on + 0.5 * sn));
  } },
  // fidget: it roots about, nose to the ground, tosses something up, and shakes the grit off its plates
  idle_root: { seconds: 2.8, pose: (t, u) => {
    const d = win(u, 0.06, 0.52, 0.1); const toss = K(u, [[0.48, 0], [0.56, 1], [0.64, 0.6], [0.72, 0]]); const sh = osc(u, 16) * win(u, 0.68, 0.94, 0.05);
    return merge(stand([0.1 * sh, -0.6 * d, -1.5 * d + 0.3 * toss], [4 * d - 2 * toss, 1.6 * sh, 0]), air(u, { cycles: 2, up: 0.6 * d }), { chest: { r: [3 * d, 1.2 * sh, 0] }, head: { r: [9 * d - 15 * toss + 2.5 * osc(u, 7) * d, 4 * sh, 7 * osc(u, 4) * d] } }, face(Math.abs(sh) > 0 && u > 0.7 && u < 0.92 ? 'shut' : 'open', 0.35 * d, 0.6 * toss), ears(-0.7 * d + 0.6 * toss + 0.7 * sh));
  } },
});

export default rigDef({ joints, clips });
