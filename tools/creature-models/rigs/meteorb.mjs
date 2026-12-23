// Meteorb's rig: a pebble with a planet's gravity. The model is a sculpt (sculpt/meteorb.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) on a body that is all head. It weighs something: slow turns, hard stops. Eight pebbles
// hang round it on joints of their own; the ring they make sways to and fro, so that none passes before the eyes, and they are flung out and fall back.
// Fidgets, as before: it rolls right over (idle_tumble) and heats up (idle_flare).
import { EYES, J } from '../sculpt/meteorb.mjs';
import { K, TAU, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { spirit } from './darkone.mjs';

const parts = [{ name: 'ring', parent: 'root', at: J.body }, ...J.pebble.map((at, i) => ({ name: `pebble${i + 1}`, parent: 'ring', at }))];
const dir = J.pebble.map((p) => { const d = p.map((v, i) => v - J.body[i]); const l = Math.hypot(...d); return d.map((v) => v / l); });
function layer(u, fx, clip) {
  const { back, out, up, n, sink } = fx; const calm = clip.startsWith('idle') || clip === 'walk'; const near = clip === 'enter' ? sink : 0; const drop = clip === 'enter' ? 0 : sink;
  const far = 0.35 * out + 0.12 * up - 7 * near - (clip === 'windup' ? 2.4 * smooth(u / 0.85) : 0) + (clip === 'lunge' ? 3.4 * K(u, [[0.1, 0], [0.4, 1], [0.7, 1], [1, 0]]) - 2.4 * K(u, [[0, 1], [0.3, 0]]) : 0); const turn = calm ? 12 * osc(u, 1) : clip === 'celebrate' ? 20 * osc(u, 1) : clip === 'lunge' ? 24 * K(u, [[0.1, 0], [0.42, 1], [1, 0]]) : 0;
  return {
    ring: { r: [3 * osc(u, 1, 0.2) + Math.max(0, back) * 0.3, 3 * osc(u, 1, 0.45), turn], p: [0, Math.max(0, back) * 0.12, 0.6] },
    ...Object.fromEntries(dir.map((d, i) => { const o = far + 0.5 * osc(u, n, i * 0.31); const z = J.pebble[i][2]; const dz = z < 10 ? 0.15 * d[2] : d[2]; return [`pebble${i + 1}`, { p: [d[0] * o, d[1] * o, dz * o - drop * Math.max(0, z - 5) * 0.8], r: [10 * osc(u, 1, i * 0.23) + drop * 60 * Math.sin(i * 2), 12 * osc(u, 1, i * 0.41), 8 * osc(u, 1, i * 0.13)], ...(near ? { s: 1 - 0.6 * near } : {}) }]; })),
  };
}

const { joints, clips } = spirit({
  J, E: EYES, parts, layer, bob: 1.1, pep: 0.8, lean: 11, dip: 2.6, nod: 0.15, bow: 0.35,
  fidgets: ({ say, hover }) => ({
    // fidget: it rolls right over forwards like the rock it is, and settles with a wobble
    idle_tumble: { seconds: 2.4, pose: (t, u) => { const roll = 360 * smooth((u - 0.1) / 0.5); const wob = Math.sin(TAU * 3 * (u - 0.6)) * win(u, 0.6, 0.94, 0.06) * (1 - u) * 2.2; const o = win(u, 0.06, 0.66, 0.12); return say(u, 'idle_tumble', { p: [0, 0, hover(u, 1) + 1.6 * o], r: [roll + 7 * wob, 3 * wob, 0], eye: [o > 0.7 ? 'shut' : 'open', 0, win(u, 0.7, 0.9, 0.06)], fx: { out: 3 * o } }); } },
    // fidget: it heats up: a shudder, a glare, the pebbles strain outwards
    idle_flare: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.08, 0.86, 0.14); const sh = Math.sin(TAU * 14 * u) * win(u, 0.2, 0.72, 0.1); return say(u, 'idle_flare', { p: [0.12 * sh, 0, hover(u, 1) + 0.6 * o], r: [4 * o, 1.2 * sh, 0], s: 1 + 0.025 * o, eye: ['open', 0.5 * o, 0], fx: { out: 11 * o, n: 3 } }); } },
  }),
});

export default rigDef({ joints, clips });
