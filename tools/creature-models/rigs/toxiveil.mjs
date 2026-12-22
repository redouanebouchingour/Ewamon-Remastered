// Toxiveil's rig: Glowtent grown up, and it swims with Glowtent's own clips (`jelly`), slower and wider. The model is a sculpt (sculpt/toxiveil.mjs) with
// its own skin weights. Its eyes are two slits: they narrow and shut to a dark line, never smile. Its own fidget is the glare: it tips forward, narrows its
// eyes, the skull swells with light and the arms draw in and writhe.
import { EYES, J, TEN } from '../sculpt/toxiveil.mjs';
import { K, TAU, merge, osc, rigDef, smooth } from './lib/anim.mjs';
import { eyes as lids, jelly, jellyJoints } from './glowtent.mjs';

const { parts: { arms, bell, drops, base }, ...clips } = jelly({ TEN, slow: 1.15, bob: 1.6, menace: 0.45, reach: 1.1 });
/** Its arms are longer and wider at rest: they end up on the ground, not in it. */
const fall = clips.faint.pose; clips.faint = { ...clips.faint, pose: (t, u) => merge(fall(t, u), { body: { p: [0, 0, 0.9 * smooth((u - 0.3) / 0.5)] } }) };
/** It has no happy line and no mouth: where the little one beams, this one narrows its eyes. */
const grim = (q) => (q.happyL?.s === 1 ? { ...q, ...lids('open', 0.5) } : q);
clips.idle_glare = {
  seconds: 2.6,
  pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]); const beat = Math.max(0, Math.sin(TAU * 4 * u)) ** 2 * on;
    return merge(base([0, -1.8 * on, 2.6 * on], [9 * on, 2.5 * osc(u, 2) * on, 5 * osc(u, 1) * on]), bell(0.8 * on + 0.3 * beat), { core: { s: 1 + 0.1 * beat } }, lids('open', 0.5 * on), arms(u, { out: [-5 * on, 6 * on, 14 * on], amp: 5 + 4 * on, cycles: 3 }), drops(u, 1, 1 + on));
  },
};

export default rigDef({ joints: jellyJoints(J, EYES).filter((j) => !j.name.startsWith('happy')), clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => grim(c.pose(t, u)) }])) });
