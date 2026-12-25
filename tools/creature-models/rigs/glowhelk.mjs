// Glowhelk's rig: the snail grown lean and proud, a lantern on a crook. The model is a sculpt (sculpt/glowhelk.mjs) with its own skin weights; the clips are the line's
// (`snail`), a little heavier. The crook nods in its own middle a beat after the shell, and the lantern hangs from it plumb, whatever is above it, and swings on.
// Its lids are never quite open. Its fidgets: holding the lantern out to look down the road, both ways; and a barnacle that itches where it cannot reach.
import { E, J } from '../sculpt/glowhelk.mjs';
import { snail } from './lib/snail.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const nod = (rx = 0, ry = 0, rz = 0) => ({ spire: { r: [rx, ry, rz] } });
const def = snail({
  J, E, w: 0.3, idle: 4.8, walk: 1.0, lids: { close: 66 }, hideBy: [0.2, 4.6, -2.8], hideS: 0.76, hold: 0, lampOn: 'spire', swing: 1.5,
  extra: [{ name: 'spire', parent: 'shell', at: J.spire }, { name: 'feelL', parent: 'head', at: J.feel.L }, { name: 'feelR', parent: 'head', at: J.feel.R }],
  add: {
    idle: (t, u, { osc, both }) => ({ ...nod(1.8 * osc(u, 2, -0.3), 1.2 * osc(u, 1, -0.3), 0), ...both('feel', { r: [5 * osc(u, 2, 0.2), 0, 4 * osc(u, 1, 0.3)] }, { r: [5 * osc(u, 2, 0.35), 0, 4 * osc(u, 1, 0.1)] }) }),
    walk: (t, u, { osc, both }) => ({ ...nod(5 * osc(u, 1, -0.38), 2.4 * osc(u, 1, -0.25), 0), ...both('feel', { r: [12 + 9 * osc(u, 1, -0.2), 0, 0] }) }),
    idle_look: (t, u, { osc }) => nod(1.5 * osc(u, 2, -0.2), 0, 0),
    windup: (t, u, { K }) => nod(-9 * K(u, [[0, 0], [0.9, 1]])),
    lunge: (t, u, { K, both }) => ({ ...nod(K(u, [[0, -9], [0.42, 15], [0.66, 8], [1, 0]])), ...both('feel', { r: [-20 * K(u, [[0, 0], [0.36, 1], [1, 0]]), 0, 0] }) }),
    hurt: (t, u, { K, shake }) => nod(-7 * K(u, [[0, 0], [0.3, 1], [1, 0]]), 7 * shake(u, 3)),
    recoil: (t, u, { K }) => nod(-5 * K(u, [[0, 0], [0.45, 1], [1, 0]])),
    faint: (t, u, { K, both }) => ({ ...nod(K(u, [[0.3, 0], [0.76, 10], [0.88, 6], [1, 7]])), ...both('feel', { r: [30 * K(u, [[0.2, 0], [0.7, 1]]), 0, 0] }) }),
    celebrate: (t, u, { osc, win }) => nod(4 * osc(u, 2) * win(u, 0, 1, 0.14), 6 * osc(u, 1, -0.2)),
    enter: (t, u, { shake }) => nod(8 * shake(u, 2)),
  },
  more: ({ K, eyes, flame, gaze, merge, mouth, neck, osc, shell, sole, stalks, win }) => ({
    // holds the light out and looks along the road under it, one side and then the other; the lids come up for that
    idle_road: { seconds: 4.4, pose: (t, u) => {
      const h = win(u, 0.04, 0.96, 0.12); const a = K(u, [[0.06, 0], [0.24, 1], [0.44, 1], [0.6, -1], [0.8, -1], [0.95, 0]]);
      return merge(neck({ up: 0.1 * h, fwd: 5 * h, turn: 24 * a }), stalks({ back: -5 * h, turn: 7 * a, out: -2 * h }), gaze(0, [5 * h, 7 * a]), shell([5 * h, 3.5 * a, 6 * a], [2 * osc(u, 4) * h, -5 * a]), { spire: { r: [7 * h, 0, 5 * a] }, lidL: { r: [-13 * h, 0, 0] }, lidR: { r: [-13 * h, 0, 0] } }, sole(u, 0.1, 2, 4), flame(u, 1 + 0.35 * h, 9), eyes('open', win(u, 0.5, 0.54, 0.018)), mouth(0));
    } },
    // a barnacle itches: looks round at it, wriggles the shell, shuts its eyes, gives up and stares ahead again
    idle_itch: { seconds: 3.6, pose: (t, u) => {
      const see = K(u, [[0.02, 0], [0.16, 1], [0.3, 1], [0.4, 0.2], [0.72, 0.2], [0.84, 0]]); const w = win(u, 0.36, 0.72, 0.05); const q = osc(u * 3.6, 3.2) * w;
      return merge(neck({ up: 0.03 * see - 0.05 * w, turn: 34 * see, side: 6 * see + 3 * q, fwd: -5 * see + 7 * w }), stalks({ back: 14 * see, turn: 12 * see, L: [0, 4 * q], R: [0, 4 * q] }), gaze(0, [0, 10 * see]), shell([2 * w, 7 * q, 9 * q], [4 * q, -9 * q]), { spire: { r: [0, 5 * q, 0] } }, sole(u, 0.25 * w, 4, 6), flame(u, 1 - 0.2 * w, 8), eyes(w > 0.6 ? 'shut' : 'open', win(u, 0.86, 0.9, 0.018)), mouth(0));
    } },
  }),
});

// The lantern hangs plumb: undo every turn above it (root, shell, spire) and add only its own swing.
const order = ['root', 'shell', 'spire'];
for (const c of Object.values(def.clips)) {
  const pose = c.pose;
  c.pose = (t, u) => { const q = pose(t, u); let M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (const j of order) M = mm(M, matR(q[j]?.r ?? [0, 0, 0])); return { ...q, lamp: { ...q.lamp, r: euler(mm(tr(M), matR(q.lamp?.r ?? [0, 0, 0]))) } }; };
}
export default def;
