// Glaciarm's rig: the knight with fists of ice. The model is a sculpt (sculpt/glaciarm.mjs) with its own weights; the pivots come from it.
// Feet planted by IK, arms by direction. It rests in the sprite's guard, one fist up beside the helm, the other across the waist, and boxes
// with both. They are as heavy as they look: every swing starts in the hips and the body follows the fist. The eyes burn, narrow and go out;
// cold curls round the fists on joints of its own; splinters of ice drift about it. It keeps the old rig's fidgets, the knock of the fists
// and the whirl of splinters.
import { J } from '../sculpt/glaciarm.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'eyes', parent: 'head', at: J.eyes },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `mist${s}`, parent: `hand${s}`, at: J.mist[s] }]),
  ...J.motes.map((at, i) => ({ name: `motes${i + 1}`, parent: 'root', at })),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its toe or heel swings down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 6.6 : -3.0) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, {
  high: [[0.85, 0.15, -0.55], [0.35, -0.65, 0.85]],          // up beside the helm
  cocked: [[0.7, 0.75, -0.25], [0.75, -0.2, 0.6]],
  punch: [[0.4, -1, 0.0], [-0.2, -1, 0.0]],
  smash: [[0.45, -0.95, -0.2], [-0.1, -0.95, -0.45]],
  over: [[0.75, -0.2, 0.75], [0.25, -0.3, 1]],
  block: [[0.75, -0.7, -0.25], [-0.45, -0.75, 0.7]],
  wide: [[1, 0.05, -0.1], [0.9, -0.45, 0.2]],
  open: [[0.85, -0.2, -0.65], [0.6, -0.95, 0.1]],
  knock: [[0.65, -0.75, -0.4], [-0.7, -0.76, 0.1]],
  low: [[0.75, -0.25, -0.75], [0.55, -0.75, -0.35]],
  sky: [[0.8, -0.2, 0.6], [0.3, -0.15, 1]],
  heart: [[0.7, -0.6, -0.55], [-0.4, -0.85, 0.45]],
});
/** The eyes: `open` 1 at rest, 0 out, over 1 a flare. */
const eyes = (open = 1) => ({ eyes: { s: [0.9 + 0.1 * Math.min(1.5, open), 1, Math.max(0.07, open)] } });
/** Cold round the fists (`k` its strength) and the splinters in the air (`turn` whirls them, `out` throws them wide). */
const cold = (u, { k = 1, cycles = 1, z = 0, out = 0, s = 1, turn = 0 } = {}) => ({
  mistL: { r: [8 * osc(u, cycles, 0.1), 8 * osc(u, cycles, 0.35), 10 * osc(u, cycles)], s: Math.max(1e-3, k * (1 + 0.07 * osc(u, cycles * 2))) }, mistR: { r: [8 * osc(u, cycles, 0.6), 8 * osc(u, cycles, 0.85), -10 * osc(u, cycles, 0.2)], s: Math.max(1e-3, k * (1 + 0.07 * osc(u, cycles * 2, 0.5))) },
  motes1: { p: [0.7 * osc(u, 1, 0.1) - out, 0, 1.0 * osc(u, 2, 0.15) + z], r: [0, 5 * osc(u, 1, 0.3) + turn, 0], s: Math.max(1e-3, s) }, motes2: { p: [0.7 * osc(u, 1, 0.6) + out, 0, 1.0 * osc(u, 2, 0.6) + z], r: [0, 5 * osc(u, 1, 0.8) + turn, 0], s: Math.max(1e-3, s) },
});

const clips = {
  // the guard: weight low, breath showing in the plates, the fists rising and sinking a little out of step
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.18, 0], [0.28, 13], [0.48, 13], [0.6, -14], [0.82, -14], [0.94, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0, -0.4 - 0.26 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]), body: { r: [0.8 * br, -0.7 * osc(u, 1), 0.8 * osc(u, 1, 0.1)] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, 1.0 * osc(u, 1, 0.1) + look * 0.1], s: [1 + 0.01 * br, 1 + 0.015 * br, 1] }, head: { r: [1.2 * osc(u, 2, 0.35), 0, look] },
        ...eyes(1 - 0.93 * blinks(u, [[0.24, 0.27], [0.72, 0.75]])), ...arm('L', 0, [[0, 'guard']], [0, 0, 0.055 * osc(u, 2, 0.15)]), ...arm('R', 0, [[0, 'guard']], [0, 0, 0.055 * osc(u, 2, 0.4)]), ...cold(u),
      };
    },
  },

  // a heavy march in the guard, the shoulders swinging the fists
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 4.6; const x = (s === 'L' ? -1 : 1) * 2.0; const y0 = -(s === 'L' ? -0.8 : 0.8);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.5 * smooth((q - 0.78) / 0.22)], r: [-9 * smooth(1 - q / 0.16) + 16 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.3 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.4, 25], [0.85, -8], [1, -9]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.7 * c, -0.3, -0.7 + 0.38 * osc(u, 2, -0.05)], [2, 1.6 * c, 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -1 * c, -3 * s] }, chest: { r: [2, 0, -6 * s] }, head: { r: [-3 + 1.2 * osc(u, 2, 0.1), 0, 6 * s] }, ...eyes(1),
        ...arm('L', 0, [[0, 'guard']], [0, -0.16 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', 0, [[0, 'guard']], [0, 0.2 * s, 0.05 * osc(u, 2, 0.2)]), ...cold(u),
      };
    },
  },

  // fidget: the helm turns over a raised fist; the eyes narrow
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([0.7 * on, -0.4 * on, -0.4 - 0.5 * on + 0.1 * osc(u, 2)]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 8 * on] }, head: { r: [2 * on, 4 * on, 22 * on] }, ...eyes(1 - 0.5 * win(u, 0.34, 0.72, 0.06)), ...arm('L', on, [[0, 'guard'], [1, 'open']]), ...arm('R', on, [[0, 'guard'], [1, 'high']]), ...cold(u) };
    },
  },

  // fidget: it knocks its fists together, once, twice, and splinters fly
  idle_knock: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.92, 0]]); const hit = win(u, 0.28, 0.35, 0.03) + win(u, 0.47, 0.54, 0.03); const ring = Math.sin(TAU * 12 * u) * win(u, 0.3, 0.7, 0.06);
      return { ...stance([0, 0, -0.4 - 0.7 * on]), body: { r: [2 * on, 0, 0] }, chest: { r: [3 * on + 1.5 * hit, 0, 0.6 * ring] }, head: { r: [4 * on - 2 * hit, 0, 0] }, ...eyes(1 + 0.4 * hit), ...arms(u, [[0, 'guard'], [0.17, 'open'], [0.29, 'knock'], [0.38, 'open'], [0.48, 'knock'], [0.62, 'knock'], [0.92, 'guard']]), ...cold(u, { out: 2 * hit, k: 1 + 0.25 * hit }) };
    },
  },

  // fidget: it lifts a fist and looks at it; the cold thickens and the splinters wheel
  idle_whirl: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]);
      return { ...stance([-0.3 * on, 0, -0.4 + 0.2 * on]), body: { r: [-1 * on, 0, -3 * on] }, chest: { r: [-3 * on, 0, -5 * on] }, head: { r: [-3 * on, 0, -15 * on] }, ...eyes(1 + 0.45 * on), ...arm('R', on, [[0, 'guard'], [1, 'over']], [0, 0.04 * osc(u, 2), 0]), ...arm('L', on, [[0, 'guard'], [1, 'low']]), handR: { s: 1 + 0.07 * on, r: [0, 10 * osc(u, 1) * on, 0] }, ...cold(u, { cycles: 2, k: 1 + 0.35 * on, turn: 26 * Math.sin(Math.PI * smooth((u - 0.1) / 0.8)), z: 1.5 * on, s: 1 + 0.25 * on }) };
    },
  },

  // battle: the right fist goes back, the left comes up before it
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.8 * w, 1.6 * w, -0.4 - 1.5 * w], [-2 * w, 0, -5 * w]), body: { r: [0, 0, -11 * w] }, chest: { r: [0, 0, -20 * w] }, head: { r: [2 * w, 0, 31 * w] }, ...eyes(1 + 0.3 * w), ...arm('R', u, [[0, 'guard'], [0.9, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.9, 'block']]), ...cold(u, { k: 1 + 0.2 * w, out: -1.5 * w }) };
    },
  },

  // battle: a straight right like a falling glacier; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.06, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 38 * hit - 31 * pre;
      return {
        ...stance([-0.8 * pre, 1.6 * pre - 3.4 * hit, -0.4 - 1.5 * pre - 1.4 * hit], [-2 * pre + 5 * hit, 0, 0], { R: { p: [0, -4.6 * step, 1.3 * air], r: [-9 * air, 0, 0] } }), body: { r: [4 * hit, 0, 0.35 * tw] }, chest: { r: [5 * hit, 0, 0.65 * tw] }, head: { r: [2 * pre - 7 * hit, 0, -0.85 * tw] }, ...eyes(1.3 + 0.2 * hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'punch'], [0.62, 'smash'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'open'], [0.62, 'open'], [1, 'guard']]), handR: { s: 1 + 0.16 * hit }, ...cold(u, { k: 1.2 + 0.2 * hit, out: 2.5 * hit }),
      };
    },
  },

  // battle: hit. The guard is broken open, the eyes gutter
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.9 * k, -0.4 - 1.3 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 4 * sh + 4 * k] }, head: { r: [-7 * k, 6 * sh, 5 * sh - 7 * k] }, ...eyes(1 - 0.8 * k), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...cold(u, { out: 3 * k, z: 1 * k, k: 1 - 0.4 * k }) };
    },
  },

  // battle: a smaller blow, taken on both fists
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.4 * k, -0.4 - 1.5 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [5 * k, 0, 4 * k] }, ...eyes(1 - 0.5 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...cold(u, { out: 1 * k }) };
    },
  },

  // battle: knocked out. It goes down on its knees between its fists, and the cold leaves them
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.7, 0.88, 0.06);
      return {
        ...stance([0.8 * sway, 1.2 * jolt + 1.2 * d, -0.4 - 5.4 * d - 0.3 * thud], [2 * d, 2 * sway, 0], { R: { p: [-0.6 * d, 1.8 * d, 0.2 * d], r: [9 * d, 0, -9 * d] }, L: { p: [0.6 * d, 0.6 * d, 0], r: [0, 0, 9 * d] } }),
        body: { r: [-5 * jolt + 7 * d, 0, 0] }, chest: { r: [-6 * jolt + 10 * d + 2 * thud, 0, 3 * sway] }, head: { r: [-7 * jolt + 12 * d + 4 * thud, 7 * d, 5 * sway] }, ...eyes(1 - 0.6 * jolt - 1.0 * smooth((u - 0.34) / 0.36)), ...arms(u, [[0, 'guard'], [0.16, 'wide'], [0.74, 'low']], [0.1 * d, 0, 0.22 * d]), ...cold(u, { k: 1 - d, s: 1 - smooth((u - 0.4) / 0.45) }),
      };
    },
  },

  // battle / evolution: both fists to the sky, splinters rising round it
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.36, 1], [0.86, 1], [1, 0]]);
      return { ...stance([0, 0, -0.4 - 1.5 * g + 0.35 * k]), body: { r: [3 * g - 3 * k, 0, 0] }, chest: { r: [5 * g - 7 * k, 0, 0] }, head: { r: [6 * g - 6 * k, 0, 3 * osc(u, 2) * k] }, ...eyes(1 + 0.5 * k), ...arms(u, [[0, 'guard'], [0.15, 'open'], [0.37, 'sky'], [0.84, 'sky'], [1, 'guard']]), ...cold(u, { cycles: 2, k: 1 + 0.35 * k, z: 3 * k, out: 1.5 * k, s: 1 + 0.35 * k }) };
    },
  },

  // sent out: it rises from one knee, both fists down, as the eyes light
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.52); const over = win(u, 0.52, 0.98, 0.18); const lit = smooth((u - 0.2) / 0.35);
      return { ...stance([0, 0.3 * c, -0.4 - 4.2 * c + 0.3 * over]), body: { r: [6 * c, 0, 0] }, chest: { r: [8 * c - 3 * over, 0, 0] }, head: { r: [9 * c - 4 * over, 0, 0] }, ...eyes(lit * (1 + 0.4 * over)), ...arms(u, [[0, 'low'], [0.28, 'low'], [0.62, 'open'], [1, 'guard']], [0, 0, 0.2 * c]), ...cold(u, { k: 0.4 + 0.6 * lit, s: 0.3 + 0.7 * lit, out: 2 * c }) };
    },
  },

  // recalled: fist on heart
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.4]), body: { r: [1 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, ...eyes(1 - 0.85 * k), ...arm('R', k, [[0, 'guard'], [1, 'heart']]), ...arm('L', k, [[0, 'guard'], [1, 'low']]), ...cold(u, { k: 1 - 0.3 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
