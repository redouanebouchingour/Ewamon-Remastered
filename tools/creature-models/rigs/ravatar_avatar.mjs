// Ravatar (avatar relic)'s rig: Ravatar's skeleton and clips (rigs/ravatar.mjs) with all four elements on top: the fire on its
// left fist (flameL, always burning upwards), the great wave on its right (wave1, its crest wave2), the ring of wind behind it, seven
// boulders in the air (rock1..7), the star cloud on its crown (the topknot's hair1 / hair2) and the galaxy tail.
import { J as BJ } from '../sculpt/ravatar.mjs';
import { CLOUD, J, ROCKS, WAVE } from '../sculpt/ravatar_avatar.mjs';
import { K, osc, smooth, win } from './lib/anim.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';
import { arms, grip, loose, makeRig, stance, tailPivotJoints } from './ravatar.mjs';

const joints = [
  ...tailPivotJoints(J.tail),
  { name: 'hair1', parent: 'head', at: CLOUD[0] }, { name: 'hair2', parent: 'hair1', at: CLOUD[3] },
  { name: 'flameL', parent: 'handL', at: BJ.wrist.L },
  { name: 'wave1', parent: 'root', at: WAVE[1] }, { name: 'wave2', parent: 'wave1', at: WAVE[5] },
  { name: 'ring', parent: 'root', at: [0.5, 8.0, 18.5] },
  ...ROCKS.map((q, i) => ({ name: `rock${i + 1}`, parent: 'root', at: q.at })),
];
/**
 * The elements: `n` beats a clip; `lift` throws the rocks up, `surge` raises the wave and rolls its crest, `fire` / `wind` their sizes,
 * `away` moves the wave aside for an arm flung out.
 */
function elements(u, n = 1, { lift = 0, surge = 0, fire = 1, wind = 1, away = 0, spin = 0, all = 1 } = {}) {
  const S = (k) => Math.max(1e-3, k * all); const f = (p, k = 1) => 1 + k * (0.08 * osc(u, n * 3, p) + 0.05 * osc(u, n * 6, p * 1.7 + 0.2));
  return {
    flameL: { s: [S(fire * f(0.1, 0.6)), S(fire * f(0.4, 0.6)), S(fire * f(0))], r: [5 * osc(u, n * 3, 0.2), 5 * osc(u, n * 3, 0.5), 0] },
    wave1: { r: [0, 1.8 * osc(u, n) + 4 * surge, 2.5 * osc(u, n, 0.3)], p: [-4.5 * away, 2.0 * away, 0], s: S(1 + 0.012 * osc(u, n * 2) + 0.08 * surge) },
    wave2: { r: [0, 5 * osc(u, n, -0.15) + 12 * surge, 0] },
    ring: { r: [2 * osc(u, n, 0.2), 9 * osc(u, n) + 14 * spin, 0], s: S(wind * (1 + 0.012 * osc(u, n * 2, 0.4))) },
    ...Object.fromEntries(ROCKS.map((q, i) => [`rock${i + 1}`, { p: [0, 0, 0.55 * osc(u, n, i * 0.29) + lift * (0.6 + 0.13 * ((i * 5) % 7))], r: [7 * osc(u, n, i * 0.2), 8 * osc(u, n, 0.4 + i * 0.13), 40 * spin * (i % 2 ? 1 : -1)], ...(all === 1 ? {} : { s: S(1) }) }])),
  };
}
const layer = (name, t, u) => {
  if (name === 'windup') { const w = smooth(u / 0.85); return elements(u, 0, { lift: 1.6 * w, surge: 0.6 * w, fire: 1 + 0.25 * w }); }
  if (name === 'lunge') { const h = win(u, 0.2, 0.95, 0.2); return elements(u, 0, { lift: 1.6 * (1 - u) + 2.5 * h, surge: 0.6 * (1 - smooth(u / 0.3)) - 1.1 * h, fire: 1.25 - 0.3 * h - 0.25 * u, wind: 1 + 0.08 * h, spin: h }); }
  if (name === 'hurt' || name === 'recoil') { const h = win(u, 0, 1.3, 0.25); return elements(u, 0, { lift: -0.8 * h, surge: -0.7 * h, fire: 1 - 0.35 * h, away: 0.6 * h, wind: 1 + 0.05 * h }); }
  if (name === 'faint') {
    const d = smooth((u - 0.1) / 0.6); const e = elements(u, 1, { fire: 1 - d, wind: 1 - d, surge: -0.5 * d });
    e.wave1.s = Math.max(1e-3, e.wave1.s * (1 - d)); ROCKS.forEach((q, i) => { e[`rock${i + 1}`].p = [0, 0, -d * Math.max(0, q.at[2] - q.r[2] * 0.8)]; });
    return e;
  }
  if (name === 'enter') return elements(u, 0, { all: K(u, [[0, 0], [0.5, 1.08], [1, 1]]), lift: 3 * win(u, 0.1, 1, 0.3), spin: 1 - smooth(u) });
  if (name === 'exit') return elements(u, 0);
  if (name === 'celebrate' || name === 'idle_roar') { const k = win(u, 0.22, 0.95, 0.14); return elements(u, name === 'celebrate' ? 1 : 2, { lift: 3 * k, surge: 0.5 * k, fire: 1 + 0.3 * k, wind: 1 + 0.07 * k, away: k, spin: 0.6 * k }); }
  if (name === 'idle_harmony') { const k = win(u, 0.14, 0.9, 0.16); return elements(u, 2, { lift: 4 * k, surge: 0.8 * k, fire: 1 + 0.15 * k, wind: 1 + 0.05 * k, away: 0.7 * k, spin: k }); }
  return elements(u, name === 'idle' ? 1 : 1, { away: name === 'walk' ? 0.25 : 0 });
};

export default makeRig({
  tail: false, drop: ['hair1', 'hair2'], joints, layer, skip: ['idle_swish'], upright: ['flameL'],
  more: {
    // fidget: it gathers the four elements. The eyes close, the palms open and rise, and everything round it lifts with them
    idle_harmony: {
      seconds: 4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.16, 1], [0.84, 1], [0.98, 0]]); const up = K(u, [[0.18, 0], [0.5, 1], [0.8, 0]]);
        return {
          ...stance([0, 0, -0.55 - 0.9 * on + 1.1 * up]),
          body: { r: [2 * on - 4 * up, 0, 0] }, chest: { r: [2 * on - 7 * up, 0, 0], s: [1 + 0.025 * up, 1 + 0.04 * up, 1] }, head: { r: [6 * on - 14 * up, 0, 0] }, jaw: { r: [1.5, 0, 0] },
          ...eyes(0.08 + 0.92 * on * (1 - 0.6 * win(u, 0.44, 0.6, 0.05))),
          ...arms(u, [[0, 'guard'], [0.18, 'open'], [0.5, 'wide'], [0.8, 'open'], [0.98, 'guard']]), ...grip(-0.15 * on),
          ...loose(u, { cycles: 2, back: -4 * up, tail: 4 }),
        };
      },
    },
  },
});
