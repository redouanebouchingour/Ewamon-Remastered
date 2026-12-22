// Lithokrysm's rig: the hunched stone warrior behind its two leaf shields. The model is a sculpt (sculpt/lithokrysm.mjs) with its own weights;
// the pivots come from it. Feet planted by IK, arms by direction (`striker`): a pose is [upper arm, forearm, where the shield's point goes,
// where its face looks]. It moves like something very heavy that has all day: slow, square, the shields first. The jaw is a stone bowl that drops
// open, the eyes shut to a line. It keeps the old rig's fidgets, the clash of the shields and the stomp.
import { AXIS, EYES, FACE, J } from '../sculpt/lithokrysm.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted, striker } from './lib/kit.mjs';
import { euler, sub, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
  ]),
];

const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot that tips is raised by as much as its claws or heel swing down. */
function stance(p, r, feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 6.2 : -3.0) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}

const REST = Object.fromEntries(SIDES.map((s) => [s, [unit(sub(J.elbow[s], J.shoulder[s])), unit(sub(J.wrist[s], J.elbow[s])), AXIS[s], FACE[s]]]));
const POSES = {
  cocked: [[0.95, 0.55, 0.05], [0.95, 0.2, 0.15], [0.75, 0.55, -0.4], [0.7, -0.75, 0.2]],
  bash: [[0.45, -0.95, 0.1], [-0.15, -1, 0.1], [-0.2, -0.45, -0.85], [0.1, -1, 0.35]],
  block: [[0.65, -0.8, 0.1], [-0.35, -0.95, 0.15], [0.3, -0.05, -0.95], [0.12, -1, 0.05]],
  clash: [[0.4, -0.95, 0.05], [-0.85, -0.7, 0.1], [0.06, -0.35, -0.9], [0.75, -0.7, 0.0]],
  wings: [[0.95, -0.1, 0.4], [0.9, -0.15, 0.55], [0.92, -0.05, 0.42], [-0.1, -1, 0.1]],
  wide: [[1, 0.0, 0.05], [0.95, -0.25, 0.05], [0.95, 0.05, -0.38], [0.2, -1, 0.1]],
  low: [[0.9, -0.35, -0.35], [0.75, -0.65, -0.15], [0.93, -0.35, -0.12], [0.15, -0.6, 0.9]],
  brace: [[0.85, -0.5, 0.0], [0.6, -0.8, 0.05], [0.8, -0.1, -0.58], [0.3, -1, 0.2]],
};
const mir = (l) => l.map(([x, y, z]) => [-x, y, z]);
const strike = striker(J, REST, { L: { guard: REST.L, ...POSES }, R: { guard: REST.R, ...Object.fromEntries(Object.entries(POSES).map(([k, v]) => [k, mir(v)])) } });
const both = (u, r, l = r, sway = [0, 0, 0]) => ({ ...strike('R', u, r, [-sway[0], sway[1], sway[2]]), ...strike('L', u, l, sway) });

/** The face: `shut` 0..1 narrows the eyes to a line, `o` drops the jaw (degrees). */
const face = (shut = 0, o = 0) => { const line = shut > 0.75; const e = line ? HIDE : [1, 1, 1 - 0.8 * shut]; const l = line ? 1 : HIDE; return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: l }, shutR: { s: l }, jaw: { r: [o, 0, 0] } }; };

const clips = {
  // it stands behind its shields and breathes like a hill; the head turns slowly, grinding
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.28, 12], [0.48, 12], [0.6, -11], [0.82, -11], [0.94, 0]]);
      return {
        ...stance([0.4 * osc(u, 1), 0, -0.3 - 0.2 * osc(u, 2, 0.25)], [0, 0.7 * osc(u, 1), 0]), body: { r: [0.8 * br, -0.8 * osc(u, 1), 0] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.012 * br, 1 + 0.016 * br, 1] }, head: { r: [1.2 * osc(u, 2, 0.35), look * 0.15, look] },
        ...face(blinks(u, [[0.33, 0.37], [0.86, 0.9]]), 0.8 + 0.8 * osc(u, 2, 0.5)), ...both(0, [[0, 'guard']], [[0, 'guard']], [0.05 * osc(u, 2, 0.15), 0, 0.05 * osc(u, 2, 0.15)]),
      };
    },
  },

  // a grinding march, each stump of a boot set down flat, the shields swaying
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.58; const A = 3.4; const x = (s === 'L' ? -1 : 1) * 1.7; const y0 = -(s === 'L' ? -0.6 : 0.6);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.3 * smooth((q - 0.78) / 0.22)], r: [-6 * smooth(1 - q / 0.16) + 12 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.3 * (1 - q) + 2.1 * Math.sin(Math.PI * q)], r: [K(q, [[0, 12], [0.35, 17], [0.8, -5], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.7 * c, -0.2, -0.45 + 0.35 * osc(u, 2, -0.05)], [1.5, 2.4 * c, 3 * s], { L: foot('L'), R: foot('R') }), body: { r: [2, -1.5 * c, -3 * s] }, chest: { r: [2, 0, -5 * s] }, head: { r: [-3 + 1.2 * osc(u, 2, 0.1), -1 * c, 5 * s] }, ...face(0, 1.5),
        ...strike('L', 0, [[0, 'guard']], [0.14, -0.28 * s, 0.06 * osc(u, 2, 0.1)]), ...strike('R', 0, [[0, 'guard']], [-0.14, 0.28 * s, 0.06 * osc(u, 2, 0.1)]),
      };
    },
  },

  // fidget: it lowers one shield to see over it, eyes narrowed
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.7 * on, -0.4 * on, -0.3 - 0.3 * on + 0.1 * osc(u, 2)]), body: { r: [2 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 7 * on] }, head: { r: [2 * on, 7 * on, 20 * on] }, ...face(0.4 * win(u, 0.36, 0.74, 0.06) + blinks(u, [[0.86, 0.9]]), 1),
        ...strike('L', on, [[0, 'guard'], [1, 'wide']], [0, 0, -0.1 * on]), ...strike('R', on, [[0, 'guard'], [1, 'brace']]),
      };
    },
  },

  // fidget: it claps its shields together before it; the crystals ring and the ringing runs up into its crown
  idle_clash: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.7, 1], [0.92, 0]]); const hit = win(u, 0.3, 0.36, 0.03) + win(u, 0.44, 0.5, 0.03); const ring = Math.sin(TAU * 14 * u) * win(u, 0.32, 0.72, 0.05);
      return {
        ...stance([0, 0, -0.3 - 0.4 * on]), body: { r: [3 * on, 0, 0] }, chest: { r: [3 * on, 0, 0.5 * ring] }, head: { r: [-4 * on + 0.8 * ring, 0, 1.0 * ring] }, ...face(0.5 * hit, 8 * win(u, 0.5, 0.7, 0.06)),
        ...both(u, [[0, 'guard'], [0.14, 'wide'], [0.31, 'clash'], [0.38, 'brace'], [0.45, 'clash'], [0.66, 'clash'], [0.92, 'guard']], undefined, [0.012 * ring, 0, 0]),
      };
    },
  },

  // fidget: a slow, heavy stomp, and it shakes the dust off its shields
  idle_stomp: {
    seconds: 2.4,
    pose: (t, u) => {
      const lift = K(u, [[0.06, 0], [0.26, 1], [0.34, 1], [0.4, 0]]); const thud = win(u, 0.4, 0.56, 0.03); const sh = Math.sin(TAU * 9 * u) * win(u, 0.5, 0.8, 0.06);
      return {
        ...stance([-1.0 * lift, 0, -0.3 - 0.7 * thud], [0, -4 * lift, 0], { L: { p: [0.4 * lift, -0.8 * lift, 3.6 * lift], r: [-14 * lift, 0, 0] } }), body: { r: [2 * thud, -2 * lift, 2 * sh] }, chest: { r: [2 * thud, 2 * lift, 3 * sh] }, head: { r: [-3 * lift + 3 * thud, 3 * lift, -4 * sh] }, ...face(0.9 * thud, 3 * Math.abs(sh)),
        ...both(u, [[0, 'guard'], [0.26, 'wide'], [0.36, 'wide'], [0.44, 'brace'], [0.6, 'wide'], [0.94, 'guard']], undefined, [0, 0.06 * sh, 0.05 * sh]),
      };
    },
  },

  // battle: one shield drawn back behind it, the other held before
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([-0.5 * w, 1.2 * w, -0.3 - 0.9 * w], [-2 * w, 0, -5 * w]), body: { r: [0, 0, -9 * w] }, chest: { r: [1 * w, 0, -17 * w] }, head: { r: [1 * w, 0, 27 * w] }, ...face(0.3 * w, 2 * w), ...both(u, [[0, 'guard'], [0.9, 'cocked']], [[0, 'guard'], [0.9, 'block']]) };
    },
  },

  // battle: the bash. Shield, shoulder and all of the hill behind it; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.06, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.68, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.7, 0.98, 0.14); const tw = 34 * hit - 27 * pre;
      return {
        ...stance([-0.5 * pre, 1.2 * pre - 2.8 * hit, -0.3 - 0.9 * pre - 0.7 * hit], [-2 * pre + 5 * hit, 0, 0], { R: { p: [0, -3.4 * step, 1.2 * air], r: [-8 * air, 0, 0] } }), body: { r: [4 * hit, 0, 0.35 * tw] }, chest: { r: [1 * pre + 3 * hit, 0, 0.65 * tw] }, head: { r: [1 * pre - 6 * hit, 0, -0.85 * tw] }, ...face(0.25, 20 * hit),
        ...both(u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'bash'], [0.64, 'bash'], [1, 'guard']], [[0, 'block'], [0.36, 'wide'], [0.64, 'wide'], [1, 'guard']]),
      };
    },
  },

  // battle: hit. The shields are knocked wide, the jaw drops
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.5 * k, -0.3 - 0.8 * k], [-4 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh] }, head: { r: [-3 * k, 6 * sh, 5 * sh + 5 * k] }, ...face(u > 0.06 ? 0.9 : 0, 20 * k), ...both(k, [[0, 'guard'], [1, 'wide']]) };
    },
  },

  // battle: a smaller blow, dead on the crossed shields
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.2 * k, -0.3 - 0.7 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [2 * k, 0, 0] }, head: { r: [1 * k, 0, 4 * k] }, ...face(0.65 * k, 3 * k), ...both(k, [[0, 'guard'], [1, 'block']], undefined, [0, 0, 0.12 * k]) };
    },
  },

  // battle: knocked out. It totters, its knees give and it settles between its shields like a rockfall
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.54); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.66, 0.84, 0.06);
      return {
        ...stance([0.8 * sway, 1.2 * jolt + 0.8 * d, -0.3 - 4.6 * d - 0.3 * thud], [-4 * jolt, 3 * sway, 0], { L: { p: [1.2 * d, -0.6 * d, 0], r: [0, 0, 12 * d] }, R: { p: [-1.2 * d, -0.2 * d, 0], r: [0, 0, -12 * d] } }),
        body: { r: [-5 * jolt + 6 * d, 0, 0] }, chest: { r: [-5 * jolt + 7 * d + 2 * thud, 0, 3 * sway] }, head: { r: [-3 * jolt + 1 * d + 4 * thud, 9 * d, 5 * sway] }, ...face(u > 0.05 ? 0.95 : 0, 16 * jolt + 7 * d), ...both(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'low']]),
      };
    },
  },

  // battle / evolution: the shields go up like wings
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.12) + win(u, 0.84, 1, 0.08); const k = K(u, [[0.14, 0], [0.34, 1], [0.84, 1], [1, 0]]);
      return { ...stance([0, 0, -0.3 - 0.9 * g + 0.25 * k], [0, 2 * osc(u, 1) * k, 0]), body: { r: [3 * g - 3 * k, 0, 0] }, chest: { r: [3 * g - 5 * k, 0, 0] }, head: { r: [1 * g - 3 * k, 0, 3 * osc(u, 2) * k] }, ...face(0.35 * k, 19 * k), ...both(u, [[0, 'guard'], [0.14, 'brace'], [0.36, 'wings'], [0.82, 'wings'], [1, 'guard']], undefined, [0, 0, 0.08 * osc(u, 3) * k]) };
    },
  },

  // sent out: crouched behind both shields, they swing open and there it stands
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.45); const over = win(u, 0.52, 0.98, 0.16);
      return { ...stance([0, 0, -0.3 - 1.8 * c + 0.2 * over]), body: { r: [4 * c, 0, 0] }, chest: { r: [4 * c - 3 * over, 0, 0] }, head: { r: [-2 * c - 2 * over, 0, 0] }, ...face(u < 0.25 ? 0.9 : 0, 13 * over), ...both(u, [[0, 'block'], [0.26, 'block'], [0.64, 'wide'], [1, 'guard']], undefined, [0, 0, 0.35 * c]) };
    },
  },

  // recalled: it closes the shields before it
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.2 * k, -0.3 - 0.3 * k]), body: { r: [2 * k, 0, 0] }, chest: { r: [2 * k, 0, 0] }, head: { r: [3 * k, 0, 0] }, ...face(0.9 * k, 0), ...both(k, [[0, 'guard'], [1, 'block']], undefined, [0, 0, 0.1 * k]) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
