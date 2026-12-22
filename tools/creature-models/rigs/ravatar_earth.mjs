// Ravatar (earth relic)'s rig: Ravatar's skeleton and clips (rigs/ravatar.mjs) in stone. The gauntlets ride the forearms and
// the hands; six loose stones (stone1..6, off the root) hover round its feet and jump when it strikes, and the green energy
// on the ground (surgeL / surgeR) swells with them.
import { J as BJ } from '../sculpt/ravatar.mjs';
import { STONES } from '../sculpt/ravatar_earth.mjs';
import { K, osc, smooth, win } from './lib/anim.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';
import { arms, loose, makeRig, stance } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const joints = [
  ...STONES.map((q, i) => ({ name: `stone${i + 1}`, parent: 'root', at: q.at })),
  ...SIDES.map((s) => ({ name: `surge${s}`, parent: 'root', at: [BJ.ankle[s][0], BJ.ankle[s][1] - 1, 0.35] })),
];
/** The stones hover on their own phases; `lift` throws them up, `spin` turns them, `n` bobs a loop. */
const rocks = (u, { n = 1, lift = 0, spin = 0, bob = 0.7, s = 1 } = {}) => Object.fromEntries(STONES.map((q, i) => [`stone${i + 1}`, {
  p: [0, 0, Math.max(0, bob * (0.5 + 0.5 * osc(u, n, i * 0.29)) + lift * (0.7 + 0.12 * ((i * 5) % 6)))],
  r: [8 * osc(u, n, i * 0.21) + spin * (i % 2 ? 1 : -1), 8 * osc(u, n, 0.3 + i * 0.17), spin * 0.6], ...(s === 1 ? {} : { s: Math.max(1e-3, s) }),
}]));
const surge = (u, s = 1, n = 1) => ({ surgeL: { r: [0, 0, 10 * osc(u, n)], s: Math.max(1e-3, s * (1 + 0.04 * osc(u, n * 2))) }, surgeR: { r: [0, 0, -10 * osc(u, n, 0.3)], s: Math.max(1e-3, s * (1 + 0.04 * osc(u, n * 2, 0.4))) } });
const layer = (name, t, u) => {
  if (name === 'windup') { const w = smooth(u / 0.85); return { ...rocks(u, { n: 0, lift: 2.2 * w, bob: 0.35 }), ...surge(0, 1 + 0.15 * w) }; }
  if (name === 'lunge') { const h = K(u, [[0, 0], [0.36, 0], [0.5, 1], [1, 0.1]]); return { ...rocks(u, { n: 0, lift: 2.2 * (1 - smooth(u / 0.34)) + 5 * h, spin: 60 * h, bob: 0.35 }), ...surge(0, 1 + 0.35 * h) }; }
  if (name === 'hurt' || name === 'recoil') { const h = win(u, 0, 1.2, 0.25); return { ...rocks(u, { n: 0, lift: 1.6 * h, spin: 25 * h, bob: 0.35 }), ...surge(0, 1 - 0.3 * h) }; }
  if (name === 'faint') { const d = smooth((u - 0.1) / 0.5); return { ...Object.fromEntries(STONES.map((q, i) => [`stone${i + 1}`, { p: [0, 0, -d * Math.max(0, q.at[2] - q.r[2] * 0.85)], r: [12 * d, -9 * d, 0] }])), ...surge(0, 1 - d) }; }
  if (name === 'enter') { const c = win(u, 0.05, 0.95, 0.3); return { ...rocks(u, { n: 0, lift: 6 * c, spin: 70 * c, bob: 0.35 }), ...surge(0, smooth(u / 0.3) * (1 + 0.2 * c)) }; }
  if (name === 'exit') return { ...rocks(u, { n: 0, bob: 0.35 }), ...surge(0) };
  if (name === 'celebrate') { const k = win(u, 0.2, 0.98, 0.18); return { ...rocks(u, { n: 0, lift: 6 * k, spin: 60 * k, bob: 0.35 }), ...surge(u, 1 + 0.3 * k) }; }
  if (name === 'idle_roar') { const k = win(u, 0.2, 0.85, 0.12); return { ...rocks(u, { lift: 4 * k, spin: 40 * k }), ...surge(u, 1 + 0.25 * k, 2) }; }
  if (name === 'idle_stomp') { const h = win(u, 0.42, 0.95, 0.16); return { ...rocks(u, { lift: 5.5 * h, spin: 90 * h }), ...surge(u, 1 + 0.4 * h) }; }
  return { ...rocks(u, { n: name === 'walk' ? 1 : 1 }), ...surge(u) };
};

export default makeRig({
  joints, layer, skip: ['idle_swish'], drop: ['fingL', 'fingR'],
  more: {
    // fidget: it brings both fists down on the ground; the stones jump and drop back
    idle_stomp: {
      seconds: 2.4,
      pose: (t, u) => {
        const up = K(u, [[0, 0], [0.24, 1], [0.34, 1], [0.42, 0]]); const hit = K(u, [[0.34, 0], [0.42, 1], [0.66, 1], [0.92, 0]]);
        return {
          ...stance([0, 0.6 * up - 0.8 * hit, -0.55 + 0.3 * up - 4.0 * hit]),
          body: { r: [-6 * up + 17 * hit, 0, 0] }, chest: { r: [-10 * up + 17 * hit, 0, 0] }, head: { r: [-4 * up - 14 * hit, 0, 0] }, jaw: { r: [6 * up + 20 * win(u, 0.38, 0.62, 0.05), 0, 0] },
          ...eyes(0.08 + 0.4 * hit),
          ...arms(u, [[0, 'guard'], [0.24, 'high'], [0.33, 'high'], [0.43, 'low'], [0.66, 'low'], [0.94, 'guard']]),
          ...loose(u, { cycles: 2, back: 7 * hit - 4 * up, tail: 4 }),
        };
      },
    },
  },
});
