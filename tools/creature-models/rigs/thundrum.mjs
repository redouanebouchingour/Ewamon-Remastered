// Thundrum's rig: a hunched blue ape-oni on its knuckles, three taiko drums slung on its back. Biped template with
// the arms hanging to the ground: it knuckle-walks, the long arms swinging against the legs and the drums jouncing
// on its back. Its attack is a two-fisted ground pound from overhead; it celebrates and fidgets with a gorilla chest
// beat (the jaw roaring, the drums answering) and a look round. Numbers are scad/thundrum.scad's.
import { K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, mx, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { isAny, near, subFrame } from './lib/geo.mjs';

const SKIN = [0.29, 0.33, 0.63];
const SKIN_DK = [0.2, 0.21, 0.44];
const SKIN_LT = [0.42, 0.48, 0.78];
const HORN = [[0.98, 0.79, 0.25], [0.76, 0.53, 0.23]];
const CLOTH = [[0.96, 0.75, 0.26], [0.16, 0.15, 0.27]];
const ROPE = [0.81, 0.73, 0.61];
const DRUM = [[0.98, 0.8, 0.27], [0.95, 0.91, 0.76], [0.55, 0.33, 0.22]];

// ---- the scad's numbers
const H = [0, -6.6, 27.4];
const HS = 1.14;
const S = [9.6, 0.6, 24.2];
const E = [13.8, -1.2, 15];
const W = [15.4, -3, 8];
const F = [15.8, -3.6, 3.6];
const HP = [4.6, 2.8, 12.4];
const KN = [7.4, -2.2, 7.6];
const AN = [7.6, 0.6, 3.2];
const DRUMS = { drumL: [4.8, 7.4, 27.4], drumR: [-4.8, 7.4, 27.4], drumB: [0, 8.2, 20.8] };
const add = (a, b) => a.map((v, i) => v + b[i]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const headF = subFrame(H, [0, 0, 0], HS);

// ---- the face: dEye([2.2, -3.75, 0.55], 1.3, 14) inside the head's translate(H) scale(HS)
const eyeL = { side: 'L', at: [2.2, -3.75, 0.55], size: 1.3, yaw: 14, flat: 0.2, frame: headF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: SKIN });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: HP },
  { name: 'legR', parent: 'root', at: [-HP[0], HP[1], HP[2]] },
  { name: 'body', parent: 'root', at: [0, 1.8, 12.4] },
  { name: 'head', parent: 'body', at: [0, -3.4, 25] },
  { name: 'jaw', parent: 'head', at: headF.world([0, -1.2, -2.8]) },
  { name: 'earL', parent: 'head', at: headF.world([4.2, -0.6, 0.6]) },
  { name: 'earR', parent: 'head', at: headF.world([-4.2, -0.6, 0.6]) },
  ...Object.entries(DRUMS).map(([name, at]) => ({ name, parent: 'body', at: add(at, [0, -1.2, 0]) })),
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

// ---- assign: colour for the drums, the horns, the cloth and the rope; the nearest scad primitive for the skin
const inHead = (test) => inFrame(headF, test);
const parts = [
  ['body', any(blob([[[9, 6.4, 5.8], [0, 0.6, 22.6]], [[7.8, 5.8, 3.8], [0, 2.4, 25.8]], [[6.4, 5.4, 4.4], [0, 1.8, 15.6]]]),
    mx(ell([4.6, 4.2, 3.6], [6, 1.4, 27])), mx(ell([4.3, 2.4, 3.3], [4, -4.8, 22.6])), ell([4.4, 3, 4.6], [0, -2.9, 16.4]))],
  ['head', inHead(any(ell([4.8, 4.4, 4.6]), limb([0, 0.6, 2.6], [0, 0.2, 4.9], 2.8, 1.1), mx(ell([1.9, 1.1, 0.8], [2.2, -3.8, 2.15])),
    mx(ell([1.9, 1.5, 1.3], [1.7, -4.4, -1.6])), ell([2.6, 1.6, 1.05], [0, -4.6, -3.1])))],
  ['jaw', inHead(any(blob([[[3.3, 2.3, 1.5], [0, -2.4, -4]], [[2.6, 1.2, 0.9], [0, -4.4, -4.3]]]), ell([1.8, 1.1, 0.55], [0, -4.9, -3.6])))],
  ['ear*', inHead(limb([4.2, -0.6, 0.6], [7.3, 0.2, 3.4], 2.2, 0.3))],
  ['arm*', any(ell([4, 4, 4], S), limb(S, E, 3.6, 3))],
  ['fore*', any(ell([2.9, 2.9, 2.9], E), limb(E, W, 2.8, 2.6), ell([2.6, 2.4, 3.2], add(lerp(E, W, 0.45), [0.5, -0.3, 0])),
    limb(add(E, [1.4, 1, 0.4]), add(E, [2.4, 3, 0.1]), 1.1, 0.3), limb(add(E, [1.4, 1, -1.2]), add(E, [2.4, 3, -1.9]), 1.1, 0.3))],
  ['hand*', any(ell([3.2, 3.4, 3.2], F), ell([2.2, 1.6, 1.4], add(F, [-0.0, -2.8, -1.4])), ell([1, 1.3, 1.4], add(F, [-2.6, -1.6, 0.3])))],
  ['leg*', any(ell([3.6, 3.6, 3.6], HP), limb(HP, KN, 3.5, 2.8), ell([2.8, 2.8, 2.8], KN), limb(KN, AN, 2.7, 2.2),
    blob([[[2.7, 3.6, 1.5], [7.8, -1.8, 1.5]], [[2.2, 2.2, 1.8], add(AN, [0, 0.4, -0.6])]]), limb([6.3, -5, 0.85], [9.3, -5, 0.85], 0.9))],
];
const mouthBits = [[0.4, 0.08, 0.14], [0.82, 0.32, 0.38], [0.97, 0.96, 0.9]];

function assign(c, rgb) {
  const sd = c[0] >= 0 ? 'L' : 'R';
  const m = (p) => (sd === 'L' ? p : [-p[0], p[1], p[2]]);
  if (isAny(rgb, CLOTH, 0.02)) return 'body';
  if (isAny(rgb, HORN, 0.02)) return 'head';
  if (isAny(rgb, DRUM, 0.02)) return Object.entries(DRUMS).sort((a, b) => dist(c, a[1]) - dist(c, b[1]))[0][0];
  if (near(rgb, ROPE, 0.02)) {
    if (dist(c, m(W)) < 4.2) return `fore${sd}`;
    if (c[2] < 5.5 && c[1] < 4) return `leg${sd}`;
    return 'body';
  }
  if (isAny(rgb, mouthBits, 0.05)) {
    const l = headF.local(c);
    return l[2] < -3.3 ? 'jaw' : 'head';            // the tongue and the lower fangs ride the jaw
  }
  if (!isAny(rgb, [SKIN, SKIN_DK, SKIN_LT], 0.05)) return 'head';   // eyes, nostrils
  return pick(c, parts);
}

// ---- the clips
const Fc = (kind, blink = 0) => face.pose(kind, blink);
const jounce = (a, ph = 0) => ({
  drumL: { r: [a * osc(ph, 1), 0, 0] }, drumR: { r: [a * osc(ph, 1, 0.33), 0, 0] }, drumB: { r: [a * osc(ph, 1, 0.66), 0, 0] },
});
const drumHit = (k) => ({ drumL: { s: 1 + 0.08 * k }, drumR: { s: 1 + 0.08 * k }, drumB: { s: 1 + 0.08 * k } });

const base = bipedClips({
  face, hipH: 12.4, stride: 18, armSwing: 20, droop: 0.7, hopScale: 0.4, hopH: 2,
  add: {
    idle: (t, u) => merge(jounce(1.5, u * 2), { jaw: { r: [3 * win(u, 0.5, 0.62, 0.04), 0, 0] } }),
    // knuckle-walking: the shoulders roll over each planted fist, the drums jounce
    walk: (t, u) => merge(jounce(6, u * 2), { body: { r: [6, 0, 4 * osc(u, 1)] }, head: { r: [-5, 0, -3 * osc(u, 1)] } }),
    hurt: (t, u) => jounce(10 * K(u, [[0, 0], [0.2, 1], [1, 0.2]]), u * 3),
    faint: (t, u) => jounce(6 * (1 - smooth(u)), u * 2),
    enter: (t, u) => merge(jounce(6 * win(u, 0.4, 0.9, 0.1), u * 2), { jaw: { r: [16 * win(u, 0.45, 0.9, 0.1), 0, 0] } }),
  },
});

/** The chest beat: the arms come up forward and fold in, the fists pounding the chest by turns. */
const chestBeat = (on, l, r) => ({
  armL: { r: [-75 * on, 18 * on, 0] }, armR: { r: [-75 * on, -18 * on, 0] },
  foreL: { r: [-30 * on - 22 * l, 0, -55 * on] }, foreR: { r: [-30 * on - 22 * r, 0, 55 * on] },
  ...both('hand', { s: 1 + 0.06 * on }),
});

const clips = {
  ...base,

  // battle: it rears up onto its legs, both fists high overhead, the jaw wide
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        root: { r: [-6 * w, 0, 0] },
        body: { r: [-22 * w, 0, 0], p: [0, 0, 0.6 * w] },
        head: { r: [12 * w, 0, 0] },
        jaw: { r: [14 * w, 0, 0] },
        ...Fc('open', 0.35 * w),
        ...both('arm', { r: [-150 * w, -10 * w, 0] }),
        ...both('fore', { r: [-30 * w, 0, 0] }),
        ...jounce(4 * w, u),
      };
    },
  },

  // battle: the ground pound, both fists slammed down in front at u = 0.4, the drums jumping
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const up = K(u, [[0, 1], [0.12, 1.05], [0.4, 0], [1, 0]]);
      const hit = K(u, [[0.12, 0], [0.4, 1], [0.65, 1], [1, 0]]);
      const jolt = win(u, 0.38, 0.52, 0.03);
      return {
        root: { r: [-6 * up + 6 * hit, 0, 0] },
        body: { r: [-22 * up + 16 * hit, 0, 0], p: [0, 0, 0.6 * up - 0.4 * hit] },
        head: { r: [12 * up - 10 * hit, 0, 0] },
        jaw: { r: [14 * up + 8 * hit, 0, 0] },
        ...Fc('open', 0.35),
        ...both('arm', { r: [-150 * up - 40 * hit, -10 * up, 0] }),
        ...both('fore', { r: [-30 * up - 10 * hit, 0, 0] }),
        ...both('hand', { s: 1 + 0.1 * hit }),
        ...merge(jounce(4 * up, u), drumHit(jolt), { drumL: { r: [-14 * jolt, 0, 0] }, drumR: { r: [-14 * jolt, 0, 0] }, drumB: { r: [-14 * jolt, 0, 0] } }),
      };
    },
  },

  // battle: victory, a chest beat and a roar, bouncing on its knuckles' worth of legs
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const on = win(u, 0, 1, 0.15);
      const beat = Math.sin(TAU * 4 * u);
      const hp = Math.abs(Math.sin(TAU * u));
      return {
        root: { p: [0, 0, 0.8 * hp] },
        body: { r: [-14 * on, 0, 0] },
        head: { r: [-14 * on, 0, 0] },
        jaw: { r: [16 * on, 0, 0] },
        ...Fc('squeeze'),
        ...chestBeat(on, Math.max(0, beat) * on, Math.max(0, -beat) * on),
        ...drumHit(Math.abs(beat) * on),
        ...jounce(5 * on, u * 2),
      };
    },
  },

  // fidget: it rears up and beats its chest, roaring, then drops back onto its knuckles
  idle_chestbeat: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.72, 1], [0.9, 0]]);
      const beat = Math.sin(TAU * 10 * u) * win(u, 0.2, 0.7, 0.04);
      return {
        root: { r: [-5 * on, 0, 0] },
        body: { r: [-18 * on, 0, 0], p: [0, 0, 0.5 * on] },
        head: { r: [-10 * on, 0, 0] },
        jaw: { r: [18 * on, 0, 0] },
        ...Fc(on > 0.5 ? 'squeeze' : 'open', blinks(u, [[0.93, 0.97]])),
        ...chestBeat(on, Math.max(0, beat), Math.max(0, -beat)),
        ...drumHit(Math.abs(beat) * 0.7),
        ...jounce(3 * on, u * 4),
        ...both('ear', { r: [-12 * on, 0, 0] }),
      };
    },
  },

  // fidget: it sits back and scratches its head with the near hand, the far fist still on the ground
  idle_scratch: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]);
      const sc = Math.sin(TAU * 8 * u) * win(u, 0.25, 0.75, 0.04);
      return {
        body: { r: [-6 * on, 0, -5 * on] },
        head: { r: [4 * on, 8 * on, -10 * on] },
        ...Fc('open', 0.25 * on + blinks(u, [[0.5, 0.54]])),
        armL: { r: [-120 * on, 22 * on + 3 * sc, 0] },
        foreL: { r: [-70 * on - 8 * sc, 0, -30 * on] },
        ...both('ear', { r: [0, 0, 0] }, { r: [0, 0, 0] }),
        earL: { r: [-10 * on - 6 * sc, 0, 0] },
        ...jounce(1.5, u * 2),
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
