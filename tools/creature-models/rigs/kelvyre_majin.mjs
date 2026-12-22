// Kelvyre Majin's rig: Kelvyre's skeleton and clips (rigs/kelvyre.mjs), hunched and seething: it stands lower, its head pushed
// forward, never quite still, its fires licking harder. The gentle play with the flame becomes a fit of rage.
import { K, TAU, merge, osc, win } from './lib/anim.mjs';
import { CLIPS, arm, eyes, flicker, lash, make, stance } from './kelvyre.mjs';

const HOLDS = new Set(['faint', 'exit', 'enter']);
const seethe = (n, t, u) => {
  const c = CLIPS[n]; const beats = Math.max(1, Math.round((c?.seconds ?? 3) * 8)); const k = HOLDS.has(n) ? 0 : 1;
  const j = osc(u, beats); const l = osc(u, beats, 0.37);
  return { chest: { r: [5 * k, 0, 0.5 * j * k] }, head: { r: [-3 * k + 0.6 * l * k, 0.7 * j * k, 0] }, armL: { r: [0.8 * l * k, 0, 0] }, handL: { r: [2.2 * j * k, 0, 0] }, handR: { r: [1.6 * l * k, 0, 0] } };
};

// fidget: the ice arm seizes the fire arm; the two wrestle, it tears them apart and roars at nothing
const idle_flare = {
  seconds: 3,
  pose: (t, u) => {
    const a = K(u, [[0, 0], [0.18, 1], [0.5, 1], [0.6, 0]]); const b = K(u, [[0.5, 0], [0.62, 1], [0.82, 1], [0.97, 0]]); const q = Math.sin(TAU * 12 * u) * a; const r = Math.sin(TAU * 18 * u) * b;
    return merge(stance([0.2 * q, 0, -0.5 - 1.8 * a - 0.4 * b]), lash(u, { amp: 1.4 + b, cycles: 2, lift: 2 * b }), flicker(u, 8, { big: 1 - 0.3 * a + 0.8 * b, all: 1 + 0.35 * b, k: 1.4 }), {
      body: { r: [8 * a - 4 * b, 0, 2 * q] }, chest: { r: [12 * a - 12 * b, 0, 3 * q + r] }, head: { r: [6 * a - 9 * b, 5 * q, 3 * q + 2 * r] }, ...eyes(0.5 * a * win(u, 0.05, 0.6, 0.1)),
      ...arm('R', u, [[0, 'guard'], [0.18, 'study'], [0.48, 'study'], [0.62, 'wide'], [0.82, 'wide'], [0.98, 'guard']], [0.06 * q, 0, 0.06 * q]),
      ...arm('L', u, [[0, 'guard'], [0.18, 'shield'], [0.48, 'shield'], [0.62, 'wide'], [0.82, 'wide'], [0.98, 'guard']], [0.06 * q, 0, -0.05 * q]),
    });
  },
};
export default make({ clips: { idle_flare }, layer: seethe });
