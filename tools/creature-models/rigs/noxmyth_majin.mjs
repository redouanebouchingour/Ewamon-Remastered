// Noxmyth Majin's rig: Noxmyth's skeleton and clips (noxmyth.mjs `makeNox`) on the raging form, which shares every pivot. She
// cannot hold still: a tremor runs through her, the wings twitch, and now and then the power in her tears loose.
import { TAU, hash } from './lib/anim.mjs';
import { makeNox } from './noxmyth.mjs';

const J = (u, n, k) => (hash(Math.floor(u * n) * 7.3 + k) - 0.5) * 2;

export default makeNox({
  clips: (x, arms2) => ({
    // fidget: the power tears loose. She doubles over it, then throws all four arms wide and lets it burn
    idle_rupture: {
      seconds: 3,
      pose: (t, u) => {
        const { K, osc } = x;
        const g = K(u, [[0, 0], [0.16, 1], [0.38, 1], [0.48, 0]]); const k = K(u, [[0.4, 0], [0.5, 1], [0.76, 1], [0.95, 0]]); const tr = Math.sin(TAU * 27 * u) * (0.7 * g + k);
        return {
          body: { p: [0, 0, 0.5 - 0.4 * g + 1.6 * k], r: [6 * g - 7 * k, 0, 0.7 * tr] }, chest: { r: [11 * g - 9 * k, 0, 0.9 * tr] }, head: { r: [13 * g - 11 * k, 0, 1.3 * tr] },
          ...x.eyes(0.8 * g),
          ...x.arms(u, [[0, 'guard'], [0.16, 'heart'], [0.4, 'heart'], [0.5, 'high'], [0.76, 'high'], [0.95, 'guard']], [0, 0, 0.03 * tr]),
          ...arms2(u, [[0, 'guard'], [0.16, 'cross'], [0.4, 'cross'], [0.52, 'wide'], [0.76, 'wide'], [0.95, 'guard']], [0, 0, 0.03 * tr]),
          ...x.wings(u, 4 + 5 * k, 6, { up: 17 * k - 4 * g, back: -22 * g + 6 * k }), ...x.flow(u, { g: 1 + 0.8 * k, cycles: 3, spin: 2, flare: 16 * k - 6 * g, cape: 8 * k, back: 2 * osc(u, 1) }),
        };
      },
    },
  }),
  drop: ['idle_scorn'],
  add: (n, t, u) => (n === 'idle' || n === 'idle_look' ? {
    chest: { r: [0, 0, 0.5 * J(u, 60, 1) * Math.max(0, Math.sin(TAU * 2 * u))] }, head: { r: [0, 1.1 * J(u, 60, 2) * Math.max(0, Math.sin(TAU * 2 * u)), 0] },
    wing2L: { r: [0, 0, 3 * Math.max(0, Math.sin(TAU * 8 * u)) * Math.max(0, Math.sin(TAU * u))] }, wing2R: { r: [0, 0, -3 * Math.max(0, Math.sin(TAU * 8 * u)) * Math.max(0, Math.sin(TAU * u + 2))] },
  } : null),
});
