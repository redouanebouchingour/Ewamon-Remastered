// Raikoni's rig: a huge thunder oni ringed with eight taiko drums. Biped template, heavy (no hops, a bounce in the
// knees). The drum ring is its own joint behind the shoulders and each drum rides it on its own joint, so the ring
// turns like a wheel and the drums swell one after another as if beaten. Its attack is a pointing punch, the ring
// spinning up through the windup and every drum booming on the hit; it celebrates with a double flex while the ring
// whirls, and fidgets with a drum roll round the ring (looking up at it) and a slow flex. raikoniRig() is shared
// with the Majin form (rigs/raikoni_majin.mjs), which passes its own colours. Numbers are scad/raikoni.scad's.
import { K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, mx, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';

// ---- the scad's numbers
const H = [0, -5.6, 24.2];
const HS = 1.12;
const S = [10.4, 1, 22.8];
const E = [15.4, 2, 16.8];
const F = [15.8, -3.6, 14.2];
const HP = [5.6, 2, 11.6];
const KN = [9.6, -1.6, 7.4];
const AN = [7.6, 0.6, 3];
const RC = [0, 7.2, 26.2];
const RR = 11.4;
const ringAt = (k) => [RC[0] + RR * Math.cos(((90 + 45 * k) * Math.PI) / 180), RC[1], RC[2] + RR * Math.sin(((90 + 45 * k) * Math.PI) / 180)];
const DRUMS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [`drum${k + 1}`, ringAt(k)]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const headF = subFrame(H, [0, 0, 0], HS);
const W = lerp(E, F, 0.78);

const BASE = {
  skins: [[0.29, 0.32, 0.62], [0.21, 0.22, 0.44], [0.42, 0.48, 0.78]],
  horn: [[0.99, 0.81, 0.26], [0.76, 0.56, 0.24]],
  drum: [[0.99, 0.81, 0.26], [0.95, 0.9, 0.76], [0.53, 0.38, 0.26], [0.26, 0.19, 0.2]],
};
const MANE = [[0.95, 0.92, 0.8], [0.78, 0.72, 0.62]];
const ROPE = [0.82, 0.74, 0.6];
const CLOTH = [[0.95, 0.74, 0.27], [0.16, 0.15, 0.27], [0.97, 0.95, 0.86]];
const CRACK = [0.86, 0.17, 0.26];

export function raikoniRig(col = BASE) {
  const eyeL = { side: 'L', at: [1.6, -3.15, 0.45], size: 0.92, yaw: 14, flat: 0.2, frame: headF };
  const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: col.skins[0] });

  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'legL', parent: 'root', at: HP },
    { name: 'legR', parent: 'root', at: [-HP[0], HP[1], HP[2]] },
    { name: 'body', parent: 'root', at: [0, 1.2, 11.6] },
    { name: 'head', parent: 'body', at: [0, -3, 21.6] },
    { name: 'jaw', parent: 'head', at: headF.world([0, -0.6, -1.4]) },
    { name: 'ring', parent: 'body', at: RC },
    ...DRUMS.map(([name, at]) => ({ name, parent: 'ring', at })),
    ...['L', 'R'].flatMap((sd) => {
      const m = (p) => (sd === 'L' ? p : [-p[0], p[1], p[2]]);
      return [
        { name: `arm${sd}`, parent: 'body', at: m(S) },
        { name: `fore${sd}`, parent: `arm${sd}`, at: m(E) },
        { name: `hand${sd}`, parent: `fore${sd}`, at: m(W) },
      ];
    }),
    ...face.joints,
  ];

  // ---- assign
  const inHead = (test) => inFrame(headF, test);
  const parts = [
    ['body', any(blob([[[9.2, 6.4, 6.2], [0, 0.6, 21.4]], [[8.2, 5.6, 4], [0, 2.2, 24.6]], [[7.2, 5.6, 4], [0, 1.2, 14.4]]]),
      mx(ell([4.4, 4, 3.2], [5.8, 2, 25.4])), mx(ell([4.7, 2.6, 3.6], [4.3, -4.7, 21.6])), ell([3.6, 2.6, 2], [0, -4.2, 15.6]),
      mx(ell([1.5, 1, 0.95], [1.5, -5.1, 16])), mx(ell([1.5, 1, 0.95], [1.5, -5.1, 17.9])))],
    ['head', inHead(any(ell([3.7, 3.5, 3.5], [0, 0.2, 0.2]), mx(ell([1.7, 1.1, 0.75], [1.6, -2.9, 1.5])), ell([2.7, 1.7, 1.5], [0, -2.6, -0.7]),
      ell([1.35, 0.8, 0.65], [0, -4.1, -0.3]), mx(limb([3.3, -0.6, 0.2], [5.4, 0, 1.6], 1.2, 0.2))))],
    ['jaw', inHead(ell([3.4, 2.6, 2.1], [0, -1.4, -2.3]))],
    ['arm*', any(ell([4.4, 4.4, 4.4], S), limb(S, E, 4.2, 3.6), ell([3, 2.8, 3.8], add(lerp(S, E, 0.5), [0.3, -2.4, 0])))],
    ['fore*', any(ell([3.6, 3.6, 3.6], E), limb(E, F, 3.6, 3), ell([3.4, 3.2, 3.6], add(lerp(E, F, 0.35), [0.6, -0.4, 0.2])))],
    ['hand*', any(ell([3.4, 3.6, 3.4], add(F, [0, -0.8, -0.6])), ell([2.6, 1.2, 1.2], add(F, [0, -4, 0])), ell([1.1, 1.6, 1.1], add(F, [-2.6, -2.6, 1.1])))],
    ['leg*', any(ell([4.6, 4.4, 4.4], HP), limb(HP, KN, 4.4, 3.6), ell([3.6, 3.6, 3.6], KN), limb(KN, AN, 3.4, 2.6),
      ell([2.8, 2.6, 3.2], add(lerp(KN, AN, 0.35), [0.3, 1, 0])), blob([[[3, 4, 1.6], [7.4, -2, 1.6]], [[2.6, 2.6, 2], add(AN, [0, 0.4, -0.4])]]),
      limb([5.7, -5.6, 0.95], [9.1, -5.6, 0.95], 1))],
  ];
  const nearestDrum = (c) => DRUMS.reduce((b, d) => (dist(c, d[1]) < dist(c, b[1]) ? d : b))[0];
  const onDrum = (c) => DRUMS.some(([, d]) => dist(c, d) < 3.9);
  // a mark on a drum's face (the mitsudomoe, the Majin's cracked star): inside a face, not on the body behind it
  const onFace = (c) => DRUMS.some(([, d]) => Math.hypot(c[0] - d[0], c[2] - d[2]) < 2.6 && Math.abs(c[1] - d[1]) < 1.8);
  const onRing = (c) => Math.abs(Math.hypot(c[0] - RC[0], c[2] - RC[2]) - RR) < 1 && Math.abs(c[1] - RC[1]) < 1;
  const headish = (c) => {
    const l = headF.local(c);
    return l[2] < -2.6 ? 'jaw' : 'head';
  };

  function assign(c, rgb) {
    const sd = c[0] >= 0 ? 'L' : 'R';
    const m = (p) => (sd === 'L' ? p : [-p[0], p[1], p[2]]);
    // the horns share the drum faces' gold: only what lies on a drum is a drum
    if ((onDrum(c) && isAny(rgb, col.drum, 0.02)) || (onFace(c) && (near(rgb, CRACK, 0.03) || near(rgb, [0.11, 0.11, 0.19], 0.03)))) return nearestDrum(c);
    if (isAny(rgb, [ROPE, MANE[1]], 0.02) && onRing(c)) return 'ring';
    if (isAny(rgb, CLOTH, 0.02)) return 'body';
    if (isAny(rgb, [ROPE, MANE[1]], 0.02) && dist(c, H) > 8) {
      if (Math.hypot(c[0] - m(W)[0], c[1] - m(W)[1], c[2] - m(W)[2]) < 5.4) return `fore${sd}`;
      return 'body';                                                    // the belt
    }
    if (near(rgb, CRACK, 0.03)) {
      const l = headF.local(c);
      if (l[2] > 1.6 && Math.abs(l[0]) < 5 && l[1] < 1) return 'head';      // the brow sigil and the horns' seams
    }
    if (isAny(rgb, col.horn, 0.02) || isAny(rgb, MANE, 0.02)) return headish(c) === 'jaw' && c[1] < H[1] - 1 ? 'jaw' : 'head';
    if (!isAny(rgb, col.skins, 0.02) && !near(rgb, CRACK, 0.03)) return dist(c, H) < 8 ? headish(c) : pick(c, parts);
    const j = pick(c, parts);
    if (j === 'jaw' && headF.local(c)[2] > -2.2) return 'head';
    return j;
  }

  // ---- the clips
  const Fc = (kind, blink = 0) => face.pose(kind, blink);
  /** A wave of beats round the ring: drum k swells when the wave passes it. */
  const roll = (u, n, amp) => Object.fromEntries(DRUMS.map(([name], k) => {
    const ph = (((u * n - k / 8) % 1) + 1) % 1;
    return [name, { s: 1 + amp * Math.max(0, 1 - ph * 5) }];
  }));
  const boom = (k) => Object.fromEntries(DRUMS.map(([name]) => [name, { s: 1 + 0.18 * k }]));
  const spin = (deg) => ({ ring: { r: [0, deg, 0] } });

  const base = bipedClips({
    face, hipH: 11.6, stride: 16, armSwing: 14, hopScale: 0, droop: 0.6,
    punch: { arm: [-80, 0, 20], fore: [-10, 0, 0] },
    cheer: { arm: [-8, -95, 0], fore: [-70, 10, 0] },
    add: {
      idle: (t, u) => merge(spin(4 * osc(u, 1)), roll(u, 1, 0.06), { jaw: { r: [2 * win(u, 0.6, 0.7, 0.04), 0, 0] } }),
      walk: (t, u) => merge(spin(5 * osc(u, 1)), { ring: { p: [0, 0, 0.3 * Math.abs(osc(u, 2))] }, body: { r: [3, 0, 4 * osc(u, 1)] } }),
      hurt: (t, u) => merge(spin(-12 * K(u, [[0, 0], [0.2, 1], [1, 0.3]])), { jaw: { r: [10 * K(u, [[0, 0], [0.2, 1], [1, 0]]), 0, 0] } }),
      faint: (t, u) => merge(spin(-30 * smooth(u)), { ring: { p: [0, 0, -1.6 * smooth((u - 0.3) / 0.6)] } }),
      enter: (t, u) => merge(spin(-90 * (1 - smooth(u / 0.7))), boom(win(u, 0.55, 0.85, 0.08)), { jaw: { r: [12 * win(u, 0.5, 0.9, 0.1), 0, 0] } }),
      exit: (t, u) => merge(spin(40 * smooth(u)), roll(u, 2, 0.1)),
      windup: (t, u) => merge(spin(-60 * smooth(u / 0.9)), roll(u, 2, 0.12), { jaw: { r: [8 * smooth(u), 0, 0] } }),
      lunge: (t, u) => {
        const hit = win(u, 0.36, 0.6, 0.04);
        return merge(spin(-60 + 60 * smooth(u)), boom(hit), { jaw: { r: [14 * hit, 0, 0] } });
      },
      recoil: (t, u) => spin(-8 * K(u, [[0, 0], [0.4, 1], [1, 0]])),
    },
  });

  const clips = {
    ...base,

    // victory: a double-biceps flex and a roar while the ring whirls and every drum booms in turn
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => {
        const up = win(u, 0, 1, 0.18);
        const pump = Math.abs(Math.sin(TAU * u));
        return {
          root: { p: [0, 0, -0.3 * pump * up] },
          body: { r: [-6 * up, 0, 0], p: [0, 0, 0.25 * pump * up] },
          head: { r: [-12 * up, 0, 0] },
          jaw: { r: [16 * up, 0, 0] },
          ...Fc('squeeze'),
          ...both('arm', { r: [-8 * up, -95 * up + 8 * pump * up, 0] }),
          ...both('fore', { r: [-70 * up - 12 * pump * up, 10 * up, 0] }),
          ...both('hand', { s: 1 + 0.1 * pump * up }),
          ...merge(spin(180 * u), roll(u, 2, 0.2)),
        };
      },
    },

    // fidget: a drum roll runs round the ring; it looks up at it, then nods, satisfied
    idle_drumroll: {
      seconds: 2.4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.15, 1], [0.75, 1], [0.9, 0]]);
        const nod = win(u, 0.78, 0.9, 0.03);
        return {
          body: { r: [-4 * on, 0, 0] },
          head: { r: [-16 * on + 10 * nod, 0, 6 * on] },
          ...Fc('open', blinks(u, [[0.82, 0.86]])),
          ...merge(spin(45 * smooth((u - 0.1) / 0.7)), roll(u, 4, 0.22 * on)),
          ...both('fore', { r: [-6 * on, 0, 0] }),
        };
      },
    },

    // fidget: it raises its near fist and points at the sky, the drums booming once
    idle_point: {
      seconds: 2.4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.22, 1], [0.7, 1], [0.88, 0]]);
        const flash = win(u, 0.4, 0.5, 0.03);
        return {
          body: { r: [-4 * on, 0, -4 * on] },
          head: { r: [-14 * on, 0, 8 * on] },
          jaw: { r: [6 * flash, 0, 0] },
          ...Fc('open', 0.3 * on),
          armL: { r: [-150 * on, -10 * on, 0] },
          foreL: { r: [-10 * on, 0, 0] },
          handL: { s: 1 + 0.08 * on },
          ...merge(spin(10 * on), boom(flash)),
        };
      },
    },
  };

  return rigDef({ joints, assign, extras: face.extras, clips });
}

export default raikoniRig();
