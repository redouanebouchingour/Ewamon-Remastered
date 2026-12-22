// Resilith's rig: the nymph grown into a hunter. The model is a sculpt (sculpt/resilith.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips, on the insects' shared engine bug() (rigs/resilian.mjs): six planted claws, the armoured pair in front. On top of it the raised hooks (two joints a
// side) that threaten, slash and wave, and the crystal sprigs on the abdomen. Fidgets: the crystals chime (idle_pompom), as before, and it whets its hooks (idle_whet).
import { EYES, J, LEG } from '../sculpt/resilith.mjs';
import { SIDES, pair } from './darkone.mjs';
import { K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { bug } from './resilian.mjs';

const parts = SIDES.flatMap((s) => [{ name: `sprig${s}`, parent: 'tail5', at: J.sprig[s] }, { name: `hook${s}`, parent: 'body', at: J.hook[s] }, { name: `talon${s}`, parent: `hook${s}`, at: J.talon[s] }]);
/** The hooks, [raise, reach forward, open the talon] for each clip. */
const HOOK = {
  idle: (u) => [2.5 * osc(u, 2), 3 * osc(u, 1), 5 * osc(u, 2, -0.15)], walk: (u) => [4 + 3 * osc(u, 2), -8 + 5 * osc(u, 1), 4 * osc(u, 2, 0.2)], windup: (u) => { const w = K(u, [[0, 0], [0.8, 1]]); return [34 * w, -20 * w, 34 * w]; },
  lunge: (u) => { const p = K(u, [[0, 1], [0.22, 0]]); const h = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return [34 * p - 12 * h, -20 * p + 52 * h, 34 * p - 26 * h]; }, hurt: (u) => { const k = win(u, 0, 1.3, 0.2); return [24 * k + 8 * shake(u, 4), -14 * k, 20 * k]; }, recoil: (u) => { const k = win(u, 0, 1, 0.34); return [-4 * k, 34 * k, -18 * k]; },
  faint: (u) => { const d = K(u, [[0.16, 0], [0.62, 1]]); return [18 * win(u, 0, 0.24, 0.08) - 34 * d, 6 * d, -10 * d]; }, celebrate: (u) => { const k = win(u, 0.1, 1, 0.16); return [(30 + 9 * osc(u, 3)) * k, 8 * k, (16 + 12 * osc(u, 3, 0.2)) * k]; }, enter: (u) => [K(u, [[0, -26], [0.24, -22], [0.64, 28], [1, 0]]), K(u, [[0, 16], [0.6, 0]]), K(u, [[0, -14], [0.64, 26], [1, 0]])], exit: (u) => [-6 * win(u, 0, 1.4, 0.3), 16 * win(u, 0, 1.4, 0.3), -8],
  idle_whet: (u) => { const o = win(u, 0.05, 0.95, 0.12); return [(4 + 5 * osc(u, 6)) * o, (40 + 9 * osc(u, 6, 0.25)) * o, (-10 + 9 * osc(u, 6)) * o]; }, idle_pompom: (u) => { const o = win(u, 0.04, 0.95, 0.1); return [14 * o, 6 * o, 10 * osc(u, 3) * o]; },
};
function layer(u, { up, back, n, down }, clip) {
  const c = clip === 'idle' ? 2 : n; const a = clip === 'idle_pompom' ? 0 : 3.4; const [w, f, t] = (HOOK[clip] ?? (() => [2 * osc(u, 1), 0, 0]))(u);
  return { ...pair('hook', [0, -w, -f]), ...pair('talon', [0, -t, -0.5 * f]), sprigL: { r: [-0.5 * back + a * osc(u, c, 0.05) - 24 * down, a * 0.8 * osc(u, c, 0.3) + 0.4 * up + 14 * down, 0] }, sprigR: { r: [-0.5 * back + a * osc(u, c, 0.25) - 24 * down, a * 0.8 * osc(u, c, 0.5) - 0.4 * up - 14 * down, 0] } };
}

const { joints, clips } = bug({
  J, LEG, E: EYES, parts, layer, step: 2.6, lift: 2.4, trot: 0.56, sink: 4.0, leap: 5, arch: 18, buzz: 20, joy: 'open', chin: -3,
  fidgets: ({ say }) => ({
    // fidget: the abdomen swings and its crystals ring against each other
    idle_pompom: { seconds: 2.6, pose: (t, u) => { const o = win(u, 0.04, 0.95, 0.1); const a = osc(u, 3) * o; const q = say(u, 'idle_pompom', { p: [0.5 * a, 0, -0.5 * o], r: [0, 2.4 * a, 0], h: [-2 * o, -6 * a, 0], eye: ['open', 0.55 * o], t: { amp: 0, side: 20 * a, curl: 10 * o }, a: { amp: 8, c: 3 }, w: { up: 5 * o, b: 3 * o, c: 6 } }); return merge(q, { sprigL: { r: [0, 15 * osc(u, 9, 0.1) * o + 4 * o, 0] }, sprigR: { r: [0, 15 * osc(u, 9, 0.2) * o - 4 * o, 0] } }); } },
    // fidget: it whets its hooks on each other, slowly, looking at you
    idle_whet: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.05, 0.95, 0.12); return say(u, 'idle_whet', { p: [0, 0.6 * o, -0.8 * o + 0.15 * osc(u, 6) * o], r: [-4 * o, 0, 0], h: [6 * o, 6 * osc(u, 1) * o, 0], eye: ['open', 0.35 * o], jaw: (0.35 + 0.25 * osc(u, 6)) * o, t: { amp: 2, curl: 8 * o }, a: { amp: 6, c: 3 }, w: { up: 4 * o, b: 2 } }); } },
  }),
});
export default rigDef({ joints, clips });
