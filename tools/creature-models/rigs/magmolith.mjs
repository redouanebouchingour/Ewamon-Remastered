// Magmolith's rig: the walking lava field. The model is a sculpt (sculpt/magmolith.mjs) with its own weights; the pivots come from it.
// Embrock's plan on a grown body: four feet planted by IK (`fourPaws`), a trunk in two halves, a neck, eight links of tail with lava dripping off
// the hook (the drop falls and grows again in every idle loop). Everything Embrock does with a bounce this one does with its weight: it
// sways, it leans, it stamps. The eyes narrow and shut to a line, the jaw opens on teeth of rock. It keeps the old rig's fidget, two lazy snaps.
import { EYES, J, LEG, PIVOT, TAIL_JOINTS } from '../sculpt/magmolith.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const PAWS = Object.keys(LEG);
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...PAWS.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: PIVOT }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'drip', parent: tails[TAIL_JOINTS - 1], at: J.drip }, { name: 'drop', parent: tails[TAIL_JOINTS - 1], at: J.drop },
];

const stand = fourPaws(LEG, PIVOT);
/** A foot that tips is raised by as much as its claws or heel swing down. */
function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const clear = (n, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 8.4 : -3.6) * Math.sin(a) - LEG[n].ankle[2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([n, f]) => [n, clear(n, f)])));
}

/** The face: `shut` 0..1 narrows the eyes to a line, `o` opens the jaw (degrees). */
const face = (shut = 0, o = 0) => { const line = shut > 0.75; const e = line ? HIDE : [1, 1, 1 - 0.8 * shut]; const l = line ? 1 : HIDE; return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: l }, shutR: { s: l }, jaw: { r: [o, 0, 0] } }; };
/** The tail: `amp` its swing, `lift` raises its root, `side` swings it round; the drips stretch, `fall` 0..1 lets the drop go. */
const tail = (u, { amp = 3, cycles = 1, lift = 0, side = 0, curl = 0, fall = 0 } = {}) => merge(
  wave(tails, u, { cycles, amp: [0, 0, amp], lag: 0.09, grow: 0.08 }), { tail1: { r: [lift, 0, side] }, tail2: { r: [lift * 0.5, 0, side * 0.6] }, tail6: { r: [0, curl, 0] }, tail7: { r: [0, curl, 0] } },
  { drip: { s: [1, 1, 1 + 0.16 * osc(u, cycles * 2, 0.1)] }, drop: { p: [0, 0, fall > 0.93 ? 6 : 6 * (1 - smooth(fall / 0.3)) * (fall > 0 ? 1 : 0) - 26 * Math.max(0, fall - 0.35) ** 2], s: fall > 0 ? Math.max(HIDE, Math.min(1, fall / 0.3) * (1 - smooth((fall - 0.74) / 0.16))) : 1 } },
);

const clips = {
  // it stands its ground, chest heaving slowly, the head swinging like a gate; lava drips off its tail
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.28, 13], [0.48, 13], [0.61, -12], [0.81, -12], [0.94, 0]]);
      return {
        ...stance([0.4 * osc(u, 1), 0, -0.3 - 0.25 * osc(u, 2, 0.25)], [0.4 * br, 0.7 * osc(u, 1), 0]), body: { s: [1 + 0.012 * br, 1, 1 + 0.014 * br] }, chest: { r: [-0.8 * osc(u, 2, 0.1), 0, look * 0.08], s: [1 + 0.012 * br, 1, 1 + 0.014 * br] }, neck: { r: [1.0 * osc(u, 2, 0.3), 0, look * 0.45] }, head: { r: [1.2 * osc(u, 2, 0.4), look * 0.12, look * 0.55] },
        ...face(blinks(u, [[0.33, 0.37], [0.86, 0.9]]), 0.8 + 0.8 * osc(u, 2, 0.5)), ...tail(u, { amp: 2.6, fall: Math.max(0.001, u) }),
      };
    },
  },

  // a long, rolling prowl, the shoulders working, the whole spine bending
  walk: {
    seconds: 0.86,
    pose: (t, u) => {
      const foot = (n) => {
        const ph = { FL: 0, BR: 0.06, FR: 0.5, BL: 0.56 }[n]; const v = (((u + ph) % 1) + 1) % 1; const down = 0.6; const A = 4.2; const x = (n[1] === 'L' ? -1 : 1) * 0.9;
        if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.5 * smooth((q - 0.76) / 0.24)], r: [-7 * smooth(1 - q / 0.16) + 13 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 2.5 * Math.sin(Math.PI * q)], r: [K(q, [[0, 13], [0.35, 20], [0.8, -6], [1, -7]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.7 * c, 0, -0.45 + 0.3 * osc(u, 2, -0.05)], [0, 2.2 * c, 3.5 * s], Object.fromEntries(PAWS.map((n) => [n, foot(n)]))), chest: { r: [0, -1 * c, -6 * s] }, neck: { r: [2 + 1.2 * osc(u, 2, 0.1), 0, -1 * s] }, head: { r: [-2 + 1.0 * osc(u, 2, 0.2), -1 * c, 5 * s] },
        ...face(0.1, 2), ...tail(u, { amp: 4.6, lift: 2 }),
      };
    },
  },

  // fidget: it turns its head to you, slowly, and narrows its eyes
  idle_look: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]);
      return { ...stance([0.7 * on, -0.4 * on, -0.3 - 0.5 * on + 0.1 * osc(u, 2)], [0, 0, 2 * on]), chest: { r: [0, 0, 5 * on] }, neck: { r: [3 * on, 0, 11 * on] }, head: { r: [-1 * on, 5 * on, 14 * on] }, ...face(0.45 * win(u, 0.36, 0.74, 0.06) + blinks(u, [[0.86, 0.9]]), 2 + 5 * win(u, 0.46, 0.7, 0.08)), ...tail(u, { amp: 4, cycles: 2 }) };
    },
  },

  // fidget: two lazy snaps, then a puff of the chest that sets the molten hook dripping
  idle_snap: {
    seconds: 2.8,
    pose: (t, u) => {
      const at = (c) => K(u, [[c - 0.09, 0], [c, 1], [c + 0.05, 0]]); const reach = (c) => win(u, c - 0.12, c + 0.14, 0.09); const s = at(0.2) + at(0.45); const r1 = reach(0.2); const r2 = reach(0.45); const puff = win(u, 0.64, 0.93, 0.08);
      return {
        ...stance([0.5 * r1 - 0.5 * r2, -0.8 * (r1 + r2), -0.3 - 0.2 * (r1 + r2) + 0.3 * puff], [-1.5 * (r1 + r2) - 2 * puff, 0, 0]), chest: { r: [-2 * puff, 0, 0], s: [1 + 0.04 * puff, 1, 1 + 0.04 * puff] }, neck: { r: [-3 * (r1 + r2) - 2 * puff, 0, 7 * r1 - 8 * r2] }, head: { r: [-5 * (r1 + r2) - 3 * puff, 0, 7 * r1 - 8 * r2] },
        ...face(0.3 * s + 0.9 * puff, 28 * s + 4 * puff), ...tail(u, { amp: 2.6 + 2.6 * puff, cycles: 3, lift: 4 * puff }),
      };
    },
  },

  // fidget: it rears its shoulders and roars at nobody in particular
  idle_roar: {
    seconds: 2.6,
    pose: (t, u) => {
      const pre = win(u, 0.03, 0.26, 0.1); const on = K(u, [[0.2, 0], [0.32, 1], [0.7, 1], [0.9, 0]]); const tr = Math.sin(TAU * 13 * u) * win(u, 0.3, 0.72, 0.06);
      return { ...stance([0.1 * tr, 1.0 * pre - 0.6 * on, -0.3 - 1.6 * pre - 0.2 * on], [2 * pre - 5 * on, 0, 0]), chest: { r: [2 * pre - 3 * on, 0, 0.5 * tr], s: [1 + 0.03 * on, 1, 1 + 0.03 * on] }, neck: { r: [6 * pre - 6 * on, 0, 0] }, head: { r: [3 * pre - 7 * on, 0, 1.0 * tr] }, ...face(0.5 * pre + 0.45 * on, 32 * on + 1.5 * tr), ...tail(u, { amp: 3 + 2 * on, cycles: 2, lift: 5 * on }) };
    },
  },

  // battle: it sinks on its haunches, head low, tail up
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0, 2.0 * w, -0.3 - 1.9 * w], [-2 * w, 0, 0]), chest: { r: [3 * w, 0, 0] }, neck: { r: [5 * w, 0, 0] }, head: { r: [-3 * w, 0, 0] }, ...face(0.35 * w, 6 * w), ...tail(u, { amp: 1.5, lift: 11 * w, curl: 5 * w }) };
    },
  },

  // battle: the whole lava field comes at you, jaws first; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.28, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.68, 0.98, 0.14);
      const f = { p: [0, -4.2 * step, 2.0 * air], r: [-10 * air, 0, 0] }; const b = { p: [0, -1.8 * step, 0.5 * air], r: [7 * air, 0, 0] };
      return { ...stance([0, 2.0 * pre - 4.0 * hit, -0.3 - 1.9 * pre], [-2 * pre - 2 * hit, 0, 0], { FL: f, FR: f, BL: b, BR: b }), chest: { r: [3 * pre + 1 * hit, 0, 0] }, neck: { r: [5 * pre + 2 * hit, 0, 0] }, head: { r: [-3 * pre - 8 * hit, 0, 0] }, ...face(0.3, 6 * pre + 32 * hit), ...tail(u, { amp: 1.5, lift: 11 * pre + 5 * hit, curl: 5 * pre }) };
    },
  },

  // battle: hit. The head is thrown up, the jaw drops
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.6 * sh, 1.7 * k, -0.3 - 0.9 * k], [-2.5 * k, 2 * sh, 2 * sh]), chest: { r: [-2 * k, 0, 3 * sh] }, neck: { r: [-4 * k, 0, 4 * sh] }, head: { r: [-5 * k, 5 * sh, 5 * sh + 5 * k] }, ...face(u > 0.06 ? 0.95 : 0, 24 * k), ...tail(u, { amp: 4, cycles: 2, lift: 7 * k }) };
    },
  },

  // battle: a smaller blow; it takes it on its brow and does not give way
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 1.0 * k, -0.3 - 1.3 * k], [1 * k, 0, 0]), chest: { r: [2 * k, 0, 0] }, neck: { r: [5 * k, 0, 0] }, head: { r: [3 * k, 0, 4 * k] }, ...face(0.65 * k, 3 * k), ...tail(u, { amp: 2, lift: 5 * k }) };
    },
  },

  // battle: knocked out. It staggers, the legs slide from under it and the mountain lies down
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.52); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const bump = win(u, 0.64, 0.82, 0.06);
      const spread = (n) => ({ p: [(n[1] === 'L' ? 2.6 : -2.6) * d, (n[0] === 'F' ? -2.2 : 1.0) * d, 0], r: [0, 0, (n[1] === 'L' ? 16 : -16) * d] });
      return { ...stance([0.9 * sway, 1.1 * jolt, -0.3 - 5.6 * d + 0.3 * bump], [-2 * jolt, 3 * sway, 0], Object.fromEntries(PAWS.map((n) => [n, spread(n)]))), chest: { r: [-2 * jolt + 2 * d, 0, 0] }, neck: { r: [-4 * jolt + 8 * d - 2 * bump, 0, 2 * sway] }, head: { r: [-4 * jolt - 2 * d, 7 * d, 4 * sway + 6 * d] }, ...face(u > 0.05 ? 0.95 : 0, 20 * jolt + 5 * d), ...merge(tail(u, { amp: 2.4 * (1 - d), lift: 17 * d }), { tail3: { r: [-7 * d, 0, -6 * d] }, tail4: { r: [-8 * d, 7 * d, 0] } }) };
    },
  },

  // battle / evolution: it rears up on its hind legs and roars at the sky
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.12) / 0.74)))) ** 0.8; const k = K(u, [[0.1, 0], [0.3, 1], [0.84, 1], [1, 0]]);
      const f = (n) => (n[0] === 'F' ? { p: [n[1] === 'L' ? 0.8 * h : -0.8 * h, -1.6 * h, 8.0 * h], r: [24 * h, 0, 0] } : { p: [0, 0, 0] });
      return { ...stance([0, 1.0 * h, -0.3 - 1.0 * g + 1.6 * h], [1.5 * g - 17 * h, 0, 0], Object.fromEntries(PAWS.map((n) => [n, f(n)]))), chest: { r: [-3 * k, 0, 0] }, neck: { r: [2 * k, 0, 3 * osc(u, 2) * k] }, head: { r: [2 * k, 4 * osc(u, 2) * k, 0] }, ...face(0.4 * k, 32 * k), ...tail(u, { amp: 5, cycles: 2, lift: 13 * h }) };
    },
  },

  // sent out: it lands on all fours and the ground knows it
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.42); const over = win(u, 0.5, 0.98, 0.16);
      return { ...stance([0, 0, -0.3 - 3.2 * c + 0.4 * over], [-2 * over, 0, 0]), chest: { r: [1 * c - 1 * over, 0, 0] }, neck: { r: [4 * c - 3 * over, 0, 0] }, head: { r: [1 * c - 4 * over, 0, 0] }, ...face(u < 0.25 ? 0.95 : 0, 20 * over), ...tail(u, { amp: 3, cycles: 2, lift: 10 * c }) };
    },
  },

  // recalled: it lowers its head and closes its eyes; only the lava glows
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.4 * k, -0.3 - 1.2 * k]), chest: { r: [2 * k, 0, 0] }, neck: { r: [5 * k, 0, 0] }, head: { r: [2 * k, 0, 3 * k] }, ...face(0.95 * k, 0), ...tail(u, { amp: 2, lift: 4 * k, side: -8 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
