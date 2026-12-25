// Beaconch's rig: a lighthouse that is alive, and in no hurry. The model is a sculpt (sculpt/beaconch.mjs) with its own skin weights; the clips are the line's (`snail`)
// at their heaviest: it leans before it moves and the tower comes after. Nothing about it is quick except the light. The lens turns all the time, a tenth of a turn
// to a facet, so every loop closes; brows and moustache do the acting. Its fidgets: a long look out to sea with the light turned up, and a nod that nearly turns into
// a nap before it remembers what it is for.
import { E, J } from '../sculpt/beaconch.mjs';
import { snail } from './lib/snail.mjs';

const FACET = 72;   // the lens looks the same after two of its ten sides per band of five
/** The lens: `n` of its steps in a clip (a loop closes on whole ones). */
const lens = (u, n = 1) => ({ lamp: { r: [0, 0, FACET * n * u] } });
const tower = (rx = 0, ry = 0) => ({ tower: { r: [rx, ry, 0] } });
/** Brows up by `up` (1 surprised, -1 a frown), moustache lifted by `puff`, swung by `sway`. */
const face = ({ up = 0, puff = 0, sway = 0, tilt = 0 } = {}) => ({
  browL: { p: [0, 0, 1.5 * up], r: [0, -9 * up + tilt, 0] }, browR: { p: [0, 0, 1.5 * up], r: [0, 9 * up + tilt, 0] },
  tacheL: { r: [-13 * puff + 1.5 * sway, -9 * puff, 3 * sway] }, tacheR: { r: [-13 * puff + 1.5 * sway, 9 * puff, 3 * sway] },
});

export default snail({
  J, E, w: 1, idle: 6, walk: 1.5, lids: { close: 58 }, hideBy: [0.2, 5.4, -3.4], hideS: 0.85, hold: 0, swing: 0, lampOn: 'tower',
  extra: [{ name: 'tower', parent: 'shell', at: J.tower }, ...['L', 'R'].flatMap((s) => [{ name: `brow${s}`, parent: 'head', at: J.brow[s] }, { name: `tache${s}`, parent: 'head', at: J.tache[s] }])],
  add: {
    idle: (t, u, { osc }) => ({ ...lens(u, 3), ...tower(0.35 * osc(u, 1, -0.2), 0.4 * osc(u, 1, 0.1)), ...face({ sway: osc(u, 2, 0.2), up: 0.12 * osc(u, 1, 0.4) }) }),
    walk: (t, u, { osc }) => ({ ...lens(u, 1), ...tower(-1.6 * osc(u, 1, -0.32), -1.2 * osc(u, 1, -0.18)), ...face({ sway: 2.4 * osc(u, 1, -0.25), puff: 0.12 + 0.12 * osc(u, 1) }) }),
    idle_look: (t, u, { win }) => ({ ...lens(u, 2), ...face({ up: 0.7 * win(u, 0.1, 0.9, 0.1) }) }),
    windup: (t, u, { K }) => { const k = K(u, [[0, 0], [0.9, 1]]); return { ...lens(u, 0.5), ...tower(-2.6 * k), ...face({ up: -0.9 * k, puff: -0.3 * k }), shell: { p: [0, 1.2 * k, 0.4 * k] } }; },
    // it does not jump: it leans in with everything it weighs, and the light goes off like a gun
    lunge: (t, u, { K }) => { const k = K(u, [[0, -0.5], [0.4, 1], [0.7, 0.7], [1, 0]]); return { ...lens(u, 1), ...tower(4.5 * k), ...face({ up: -0.8 + 0.8 * u, puff: 1.1 * Math.max(0, k) }), root: { p: [0, -2.6 * Math.max(0, k), 0] } }; },
    hurt: (t, u, { K, shake }) => { const k = K(u, [[0, 0], [0.25, 1], [1, 0]]); return { ...lens(u, 0.5), ...tower(-1.8 * k, 1.8 * shake(u, 3)), ...face({ up: -k, puff: 0.7 * k, sway: 3 * shake(u, 3) }) }; },
    recoil: (t, u, { K, shake }) => ({ ...lens(u, 0.5), ...tower(-1.2 * K(u, [[0, 0], [0.45, 1], [1, 0]]), 1.1 * shake(u, 3)), ...face({ up: -0.8 * K(u, [[0, 0], [0.4, 1], [1, 0]]) }) }),
    faint: (t, u, { K }) => { const k = K(u, [[0.15, 0], [0.7, 1]]); const lit = K(u, [[0, 1], [0.12, 1.03], [0.32, 0.6]]); return { lamp: { r: [0, 0, FACET * K(u, [[0, 0], [0.55, 1]])], s: u > 0.31 ? 1e-4 : lit }, neck: { r: [-13 * k, 0, 0], p: [0, 0, 1.6 * k] }, head: { r: [5 * k, 0, 0] }, ...tower(0, K(u, [[0.34, 0], [0.8, 2.6], [0.9, 1.9], [1, 2.1]])), ...face({ up: -0.5 * k, puff: 1.5 * k }) }; },
    celebrate: (t, u, { osc, win }) => ({ ...lens(u, 3), ...tower(0, 1.8 * osc(u, 1, -0.14)), ...face({ up: 1.1 * win(u, 0, 1, 0.16), puff: (0.7 + 0.3 * osc(u, 2)) * win(u, 0, 1, 0.14) }) }),
    enter: (t, u, { K, shake }) => ({ ...lens(u, 1), ...tower(2.2 * shake(u, 2) * u), ...face({ up: K(u, [[0.5, 0], [0.72, 1], [1, 0]]) }) }),
    exit: (t, u) => lens(u, 0.5),
  },
  more: ({ K, eyes, flame, gaze, merge, mouth, neck, osc, shell, sole, stalks, win }) => ({
    // looks out to sea: brows up, lids up, the light turned high, slowly from one end of the horizon to the other
    idle_sea: { seconds: 6, pose: (t, u) => {
      const h = win(u, 0.03, 0.97, 0.1); const a = K(u, [[0.06, 0], [0.22, 1], [0.36, 1], [0.7, -1], [0.84, -1], [0.96, 0]]);
      return merge(neck({ up: 0.09 * h, fwd: -3 * h, turn: 24 * a }), stalks({ back: -3 * h, turn: 7 * a }), gaze(0, [-2 * h, 6 * a]), shell([-0.6 * h, 0.8 * a, 1.5 * a], [0, 0]), lens(u, 5), tower(0, 0.5 * a), face({ up: 0.95 * h, sway: osc(u, 3) }), { lidL: { r: [-15 * h, 0, 0] }, lidR: { r: [-15 * h, 0, 0] } }, sole(u, 0.12, 2, 2), flame(u, 1 + 0.5 * h, 12), eyes('open', Math.max(win(u, 0.4, 0.43, 0.012), win(u, 0.56, 0.59, 0.012))), mouth(0));
    } },
    // the nod: the lids sink, the head sinks, the light sinks with them, and up it all comes with a start
    idle_nod: { seconds: 6, pose: (t, u) => {
      const k = K(u, [[0.05, 0], [0.24, 0.45], [0.3, 0.35], [0.6, 1], [0.665, 1], [0.7, -0.35], [0.8, -0.2], [0.95, 0]]); const d = Math.max(0, k); const s = Math.max(0, -k) / 0.35; const br = osc(u, 5) * win(u, 0.3, 0.66, 0.06);
      return merge(neck({ up: -0.06 * d + 0.07 * s, fwd: 13 * d - 5 * s, side: 3 * d, level: 0.35 }), stalks({ back: -9 * d + 5 * s, out: 3 * d }), gaze(0, [6 * d, 0]), shell([1.2 * d, 0.5 * br, 0], [0, 0], [0, 0, 0.35 * br]), lens(u, 3), tower(1.2 * d - 1.5 * s, 0), face({ up: -0.35 * d + 1.2 * s, puff: 0.16 * (br + 1) * win(u, 0.3, 0.66, 0.06) + 0.5 * s, sway: br }), sole(u, 0, 1, 2), flame(u, 1 - 0.55 * d + 0.7 * s, 12), eyes('open', Math.min(1, K(u, [[0.05, 0], [0.24, 0.5], [0.32, 0.4], [0.56, 0.97], [0.67, 0.97], [0.695, 0], [1, 0]]))), { lidL: { r: [-13 * s, 0, 0] }, lidR: { r: [-13 * s, 0, 0] } }, mouth(0.5 * win(u, 0.69, 0.78, 0.02)));
    } },
  }),
});
