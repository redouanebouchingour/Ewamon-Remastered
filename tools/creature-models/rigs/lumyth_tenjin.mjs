// Lumyth Tenjin's rig: Lumyth's skeleton and clips (lumyth.mjs `makeRig`) on the dawn form's sculpt, which shares every
// pivot. She is calmer and grander: her ring of light turns the other way and tips as she moves, and she has a blessing of her own.
import { blessed, makeRig, signature } from './lumyth.mjs';

export default blessed(makeRig({
  clips: ({ K, arms, eyes, wings, flow, orb, osc, smooth, win, ...x }) => ({
    signature: signature({ ...x, K, arms, eyes, wings, flow, orb, osc, smooth, win }),   // the film's own, as Lumyth plays it
    // fidget: a blessing. She gathers light at her heart and lets it rise from her open palms while the wings spread wide
    idle_blessing: {
      seconds: 3.6,
      pose: (t, u) => {
        const g = win(u, 0.02, 0.36, 0.14); const k = K(u, [[0.28, 0], [0.48, 1], [0.76, 1], [0.95, 0]]);
        const rise = K(u, [[0.12, 0], [0.32, 0.75], [0.52, 1], [0.76, 1], [0.92, 0]]); const z = K(u, [[0.3, 0], [0.62, 1], [0.78, 1], [0.92, 0]]);
        return {
          body: { p: [0, 0, 0.5 + 1.3 * k + 0.2 * osc(u, 2)], r: [3 * g - 3 * k, 0, 0] }, chest: { r: [5 * g - 5 * k, 0, 0] }, head: { r: [12 * g - 8 * k, 0, 0] },
          ...eyes(u > 0.08 && u < 0.4 ? 1 : 0), ...arms(u, [[0, 'guard'], [0.2, 'heart'], [0.32, 'heart'], [0.52, 'high'], [0.76, 'high'], [0.96, 'guard']], [0, 0, 0.05 * osc(u, 3) * k]),
          ...orb(rise, [0, -3.9 - 0.5 * z, 0.6 + 1.2 * z], 360 * smooth(u)),
          ...wings(u, 6, 2, { up: 15 * k, back: -12 * g + 6 * k }), ...flow(u, { g: 1.1, spin: 1, flare: 12 * k, cape: 5 * k }),
          halo: { r: [0, 0, -180 * smooth(u)], p: [0, 0, 1.0 * k] },
        };
      },
    },
  }),
  drop: ['idle_stargaze'],
  add: (n, t, u, { osc }) => (n === 'idle' || n === 'walk' ? { halo: { r: [2.5 * osc(u, 1), 2.5 * osc(u, 1, 0.25), 0] } } : null),
}));
