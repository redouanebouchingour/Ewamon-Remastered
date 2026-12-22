// Kelvyre Tenjin's rig: Kelvyre's skeleton and clips (rigs/kelvyre.mjs), upright and calm, plus the halo behind its head on a
// joint of its own: it floats, a breath behind every movement, and swells when the creature does.
import { HALO } from '../sculpt/kelvyre_tenjin.mjs';
import { K, osc, smooth, win } from './lib/anim.mjs';
import { CLIPS, make } from './kelvyre.mjs';

const serene = (n, t, u) => {
  const s = CLIPS[n].seconds; const slow = Math.max(1, Math.round(s / 2)); const loop = s > 0.65 && n !== 'faint';
  const glow = { celebrate: 0.16 * win(u, 0.2, 0.95, 0.12), idle_flare: 0.1 * win(u, 0.25, 0.85, 0.2), lunge: 0.12 * win(u, 0.1, 0.8, 0.2) }[n] ?? 0;
  const size = { enter: 0.55 + 0.45 * smooth((u - 0.1) / 0.6), exit: 1 - smooth(u / 0.9) * 0.97, faint: 1 - 0.45 * smooth(u / 0.7) }[n] ?? 1;
  const drop = n === 'faint' ? K(u, [[0.2, 0], [0.8, 1]]) : 0; const jolt = n === 'hurt' ? 14 * win(u, 0, 1, 0.2) : n === 'recoil' ? 7 * win(u, 0, 1, 0.3) : 0;
  // it stays upright however low the head goes
  const bow = n === 'faint' ? -52 * drop : n === 'enter' ? -36 * (1 - smooth((u - 0.22) / 0.5)) : n === 'exit' ? -24 * win(u, 0, 1.2, 0.38) : 0;
  return {
    halo: { p: [0, 0.3 * drop, (loop ? 0.32 * osc(u, slow, 0.2) : 0) - 0.6 * drop], r: [(loop ? 2.2 * osc(u, slow, 0.45) : 0) + jolt + bow, (loop ? 3 * osc(u, 1, 0.1) : 0) + jolt * 0.6 + 16 * drop, 0], s: Math.max(1e-3, size * (1 + glow)) },
    chest: { r: [-1.5, 0, 0] }, head: { r: [1, 0, 0] },
  };
};
export default make({ extra: [{ name: 'halo', parent: 'head', at: HALO }], layer: serene });
