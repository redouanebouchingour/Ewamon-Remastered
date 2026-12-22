// Coldplate's rig: the little golem of ice and bronze. The model is a sculpt (sculpt/coldplate.mjs), every block on one joint; the pivots come
// from it. Feet planted by IK, arms by direction. All plate and no neck, it moves in clanks: a waddle that rolls the barrel over each foot, a
// stop, a rattle. Its face is the light behind the visor, which narrows, blinks and flares; slivers of ice drift about it. It keeps the old
// rig's fidgets, the knock of its fists and the cold shudder that runs through its plates.
import { J } from '../sculpt/coldplate.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'eyes', parent: 'head', at: J.eyes },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]),
  ...J.motes.map((at, i) => ({ name: `motes${i + 1}`, parent: 'root', at })),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its toes or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 5.6 : -3.6) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

/** [upper arm, forearm] directions for the left arm; the right mirrors x. The domes are wide: the arms stay out from the barrel. */
const { arm, arms } = armPoser(J, {
  cocked: [[0.85, 0.75, -0.15], [0.75, -0.15, 0.6]],
  punch: [[0.5, -0.95, -0.05], [-0.3, -1, 0.0]],
  up: [[0.95, -0.25, 0.4], [0.5, -0.25, 1]],
  wide: [[1, -0.05, -0.1], [0.95, -0.4, 0.05]],
  open: [[0.85, -0.45, -0.5], [0.35, -0.95, -0.15]],
  block: [[0.6, -0.9, -0.05], [-0.45, -0.7, 0.75]],
  knock: [[0.35, -1, -0.35], [-0.9, -0.45, 0.1]],
  low: [[0.75, -0.15, -0.75], [0.55, -0.6, -0.55]],
  salute: [[0.6, -0.75, -0.35], [-0.6, -0.5, 0.75]],
});

/** The light behind the visor: `open` 1 at rest, 0 out, over 1 a flare; `tilt` cocks it. */
const eyes = (open = 1, tilt = 0) => ({ eyes: { s: [0.92 + 0.08 * Math.min(1.4, open), 1, Math.max(0.06, open)], r: [0, tilt, 0] } });
/** The slivers in the air: two swarms that swing to and fro, `z` lifts them, `out` throws them wide. */
const motes = (u, { cycles = 1, z = 0, out = 0, s = 1 } = {}) => ({
  motes1: { p: [0.8 * osc(u, cycles, 0.1) - out, 0, 1.0 * osc(u, cycles * 2, 0.15) + z], r: [0, 6 * osc(u, cycles, 0.3), 0], s: Math.max(1e-3, s * (1 + 0.05 * osc(u, cycles * 2))) },
  motes2: { p: [0.8 * osc(u, cycles, 0.6) + out, 0, 1.0 * osc(u, cycles * 2, 0.6) + z], r: [0, 6 * osc(u, cycles, 0.8), 0], s: Math.max(1e-3, s * (1 + 0.05 * osc(u, cycles * 2, 0.5))) },
});

const clips = {
  // it stands guard over nothing at all, very seriously; the barrel swells, the helm swings round and back
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.23, 17], [0.46, 17], [0.56, -15], [0.8, -15], [0.9, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0, -0.3 - 0.2 * osc(u, 2, 0.25)], [0, 0.9 * osc(u, 1), 0]), body: { r: [0.6 * br, -0.8 * osc(u, 1), 0] }, chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.1], s: [1 + 0.012 * br, 1 + 0.016 * br, 1 + 0.006 * br] }, head: { r: [1.2 * osc(u, 2, 0.4), look * 0.12, look] },
        ...eyes(1 - 0.94 * blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.9, 0.93]])), ...arms(0, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.15)]), ...motes(u),
      };
    },
  },

  // clank, clank: a heavy waddle, the barrel rolling over the foot it stands on
  walk: {
    seconds: 0.7,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.57; const A = 2.9; const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = -(s === 'L' ? -0.4 : 0.4);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.3 * smooth((q - 0.78) / 0.22)], r: [-6 * smooth(1 - q / 0.16) + 11 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.3 * (1 - q) + 2.0 * Math.sin(Math.PI * q)], r: [K(q, [[0, 11], [0.35, 16], [0.8, -5], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.9 * c, -0.2, -0.45 + 0.35 * osc(u, 2, -0.05)], [1, 3.4 * c, 4 * s], { L: foot('L'), R: foot('R') }), body: { r: [1, -1 * c, -4 * s] }, chest: { r: [1, 0, -6 * s] }, head: { r: [-1 + 1.4 * osc(u, 2, 0.1), -2.2 * c, 6 * s] }, ...eyes(1),
        ...arm('L', u, [[0, 'guard']], [0.06, -0.5 * s, 0.05]), ...arm('R', u, [[0, 'guard']], [-0.06, 0.5 * s, 0.05]), ...motes(u),
      };
    },
  },

  // fidget: a sound. It leans out from the ankles, helm cocked, light narrowed
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([0.8 * on, -0.3 * on, -0.3 - 0.4 * on + 0.1 * osc(u, 2)], [0, 2 * on, 0]), body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 1 * on, 7 * on] }, head: { r: [1 * on, 10 * on, 20 * on] }, ...eyes(1 - 0.5 * win(u, 0.36, 0.72, 0.06) - 0.4 * blinks(u, [[0.2, 0.24], [0.86, 0.9]])), ...arms(0.5 * on, [[0, 'guard'], [1, 'open']]), ...motes(u) };
    },
  },

  // fidget: it knocks its fists together twice, a ring of cold off each clack
  idle_knock: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.92, 0]]); const hit = win(u, 0.28, 0.35, 0.03) + win(u, 0.47, 0.54, 0.03); const ring = Math.sin(TAU * 12 * u) * (win(u, 0.3, 0.44, 0.04) + win(u, 0.49, 0.66, 0.05));
      return { ...stance([0, 0, -0.3 - 0.4 * on]), body: { r: [1 * on, 0, 0] }, chest: { r: [2 * on, 0, 0.8 * ring] }, head: { r: [2 * on + 3 * hit, 1.6 * ring, 0] }, ...eyes(1 + 0.35 * hit), ...arms(u, [[0, 'guard'], [0.17, 'open'], [0.29, 'knock'], [0.38, 'open'], [0.48, 'knock'], [0.62, 'knock'], [0.92, 'guard']]), ...motes(u, { out: 1.6 * hit }) };
    },
  },

  // fidget: a cold shudder runs up through its plates, the helm rattles, and it settles with a huff
  idle_shiver: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.08, 0.6, 0.08); const sh = (d) => Math.sin(TAU * 13 * (u - d)) * win(u, 0.08 + d, 0.56 + d, 0.06); const huff = K(u, [[0.6, 0], [0.7, 1], [0.95, 0]]);
      return { ...stance([0.25 * sh(0), 0, -0.3 - 0.6 * on - 0.4 * huff]), body: { r: [0, 0.8 * sh(0), 1.6 * sh(0)] }, chest: { r: [2 * on + 3 * huff, 1.0 * sh(0.03), 1.8 * sh(0.03)] }, head: { r: [3 * on + 5 * huff, 3 * sh(0.07), 4 * sh(0.07)] }, ...eyes(1 - 0.75 * on), ...arms(on, [[0, 'guard'], [1, 'knock']], [0.03 * sh(0.05), 0, -0.1]), ...motes(u, { out: -1.5 * on + 2 * huff, z: 0.8 * huff }) };
    },
  },

  // battle: one fist wound right back behind its dome
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.6 * w, 1.0 * w, -0.3 - 0.9 * w], [-2 * w, 0, -5 * w]), body: { r: [0, 0, -9 * w] }, chest: { r: [0, 0, -18 * w] }, head: { r: [1 * w, 0, 28 * w] }, ...eyes(1 - 0.35 * w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'block']]), handR: { s: 1 + 0.08 * w }, ...motes(u, { out: -1.2 * w }) };
    },
  },

  // battle: the whole barrel turns behind the punch; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 36 * hit - 28 * pre;
      return {
        ...stance([-0.6 * pre, 1.0 * pre - 2.4 * hit, -0.3 - 0.9 * pre - 0.6 * hit], [-2 * pre + 4 * hit, 0, 0], { R: { p: [0, -3.0 * step, 1.1 * air], r: [-8 * air, 0, 0] } }), body: { r: [3 * hit, 0, 0.35 * tw] }, chest: { r: [3 * hit, 0, 0.65 * tw] }, head: { r: [1 * pre - 4 * hit, 0, -0.85 * tw] }, ...eyes(1 + 0.35 * hit),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'punch'], [0.62, 'punch'], [1, 'guard']]), ...arm('L', u, [[0, 'block'], [0.36, 'wide'], [0.62, 'wide'], [1, 'guard']]), handR: { s: 1 + 0.08 * pre + 0.2 * hit }, ...motes(u, { out: 2 * hit }),
      };
    },
  },

  // battle: hit. It rings like a kettle, the light jumping behind the visor
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.4 * k, -0.3 - 0.7 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 3 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh] }, head: { r: [-4 * k, 7 * sh, 6 * sh + 5 * k] }, ...eyes(1 - 0.82 * k, 6 * sh), ...arms(k, [[0, 'guard'], [1, 'wide']]), ...motes(u, { out: 3 * k, z: 1 * k }) };
    },
  },

  // battle: a smaller blow, both forearms up before the visor
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.3 - 0.8 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [3 * k, 0, 0] }, head: { r: [4 * k, 0, 4 * k] }, ...eyes(1 - 0.6 * k), ...arms(k, [[0, 'guard'], [1, 'block']]), ...motes(u, { out: 1 * k }) };
    },
  },

  // battle: knocked out. It totters, sits down with a crash, and the light goes out
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.2) / 0.46); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.62, 0.8, 0.06);
      return {
        ...stance([0.9 * sway, 1.0 * jolt + 2.2 * d, -0.3 - 5.6 * d - 0.3 * thud], [-5 * jolt - 3 * d, 3 * sway, 0], { L: { p: [1.4 * d, -2.6 * d, 0.7 * d], r: [-30 * d, 0, 9 * d] }, R: { p: [-1.4 * d, -2.8 * d, 0.7 * d], r: [-30 * d, 0, -9 * d] } }),
        body: { r: [-4 * jolt + 6 * d, 0, 0] }, chest: { r: [-4 * jolt + 8 * d + 2 * thud, 0, 3 * sway] }, head: { r: [-4 * jolt + 5 * d + 5 * thud, 10 * d, 5 * sway + 6 * d] }, ...eyes(1 - 0.6 * jolt - 1.0 * smooth((u - 0.34) / 0.36)), ...arms(u, [[0, 'guard'], [0.14, 'wide'], [0.66, 'low']], [0, 0, 0.1]), ...motes(u, { s: 1 - smooth((u - 0.4) / 0.45) }),
      };
    },
  },

  // battle / evolution: a hop in full armour, both fists up
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]);
      const f = (s) => ({ p: [s === 'L' ? 0.4 * h : -0.4 * h, -0.5 * h, 2.8 * h], r: [16 * h, 0, 0] });
      return { ...stance([0, 0, -0.3 - 0.9 * g + 3.2 * h], [0, 3 * osc(u, 1), 0], { L: f('L'), R: f('R') }), body: { r: [2 * g - 2 * k, 0, 0] }, chest: { r: [3 * g - 4 * k, 0, 0] }, head: { r: [2 * g - 2 * k, 6 * osc(u, 2) * k, 0] }, ...eyes(1 + 0.4 * k), ...arms(u, [[0, 'guard'], [0.14, 'open'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...motes(u, { z: 3 * k, out: 1.5 * k, s: 1 + 0.3 * k }) };
    },
  },

  // sent out: it drops like a safe, and the light comes on
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return { ...stance([0, 0, -0.3 - 3.0 * c + 0.3 * over]), body: { r: [4 * c, 0, 0] }, chest: { r: [5 * c - 3 * over, 0, 0] }, head: { r: [4 * c - 3 * over, 0, 0] }, ...eyes(smooth((u - 0.24) / 0.2) * (1 + 0.4 * over)), ...arms(u, [[0, 'open'], [0.3, 'open'], [0.64, 'wide'], [1, 'guard']]), ...motes(u, { z: 2 * over, out: 3 * c - 1, s: 0.4 + 0.6 * (1 - c) }) };
    },
  },

  // recalled: a stiff salute, fist on breast, and the light dims
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.1 * k, -0.3]), body: { r: [1 * k, 0, 0] }, chest: { r: [2 * k, 0, 0] }, head: { r: [6 * k, 0, 0] }, ...eyes(1 - 0.9 * k), ...arm('R', k, [[0, 'guard'], [1, 'salute']]), ...arm('L', k, [[0, 'guard'], [1, 'guard']]), ...motes(u) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
