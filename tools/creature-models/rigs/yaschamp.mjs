// Yaschamp's rig: a hulking jackal boxer, fists on its hips, a white headband whose tails stream behind. Numbers are
// scad/yaschamp.scad's; the head is jackal_head() inside translate(HP) rotate(HR) scale(HS). Yasprime reuses all of
// it through yas(): its body() numbers are the same, its head sits in its own frame (HP / HR / HS) and its accessories
// (cape, belt, boots, bands) come in as extra parts.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { bipedClips, blob, ell, limb, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { closest, fold, isAny, rot, subFrame } from './lib/geo.mjs';

export const FUR = [0.4, 0.28, 0.16];
const GLOVE = [0.85, 0.15, 0.15];
const GLOVE_DK = [0.6, 0.03, 0.03];
const BAND = [0.9, 0.9, 0.89];
const BAND_DK = [0.62, 0.62, 0.6];
const NL = [[0.75, 0.1, 0.12], [0.1, 0.2, 0.6]];

const mx = (test) => (c) => test(fold(c));            // a mirror_x() part of the body, either side

/**
 * The line's shared rig. `head`: { HP, HR, HS, L (nose reach), EAR, earH, earR, eyeSize, skin }, the numbers of
 * that form's scad. Returns the joints, the face, the head frame H and `parts` ([name, test(c)] on the raw world
 * centroid; a name ending in '*' is sided by x); `pick(c, list)` takes the nearest, so a form appends its own parts.
 */
export function yas(head) {
  const { HP, HR, HS, L, EAR, earH, earR, eyeSize, skin = FUR } = head;
  const H = subFrame(HP, HR, HS);
  const hl = (test) => (c) => test(H.local(c));               // an unsided part inside the head
  const hf = (test) => (c) => test(fold(H.local(c)));         // a mirror_x() part inside the head
  const eyeL = { side: 'L', at: [2.15, -3.25, 0.9], size: eyeSize, yaw: 15, frame: H };
  const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin });
  const earTip = (() => { const d = rot(EAR, [0, 0, earH]); return [2.3 + d[0], 1 + d[1], 2.4 + d[2]]; })();
  const earTest = (local) => limb([2.3, 1, 2.4], earTip, earR, 0.25)(fold(local));
  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'legL', parent: 'root', at: [5.5, 0.5, 12.5] },
    { name: 'legR', parent: 'root', at: [-5.5, 0.5, 12.5] },
    { name: 'body', parent: 'root', at: [0, 0.5, 13] },
    { name: 'head', parent: 'body', at: [HP[0] * 0.5, -1, 29.8] },
    { name: 'earL', parent: 'head', at: H.world([2.3, 1, 2.4]) },
    { name: 'earR', parent: 'head', at: H.world([-2.3, 1, 2.4]) },
    { name: 'band', parent: 'head', at: H.world([0, 3.9, 1.7]) },
    { name: 'armL', parent: 'body', at: [11.5, 0.3, 26] },
    { name: 'armR', parent: 'body', at: [-11.5, 0.3, 26] },
    { name: 'foreL', parent: 'armL', at: [16, 1, 20] },
    { name: 'foreR', parent: 'armR', at: [-16, 1, 20] },
    { name: 'handL', parent: 'foreL', at: [12, -0.5, 17.6] },
    { name: 'handR', parent: 'foreR', at: [-12, -0.5, 17.6] },
    ...face.joints,
  ];
  const headParts = [
    hl(blob([[[3.5, 3.7, 3.1], [0, 0.6, 0.5]], [[2.8, 2.6, 2.4], [0, -2.2, 0.1]]])),
    hf(ell([1.8, 2.2, 1.7], [1.9, -1.6, -1.1])),
    hl(blob([[[2.3, 2.4, 1.7], [0, -3.4, -0.4]], [[1.45, 1.7, 1.2], [0, 1.6 - L, -0.85]]])),
    hl(blob([[[2.1, 2.4, 1.2], [0, -3.4, -2.1]], [[1.25, 1.9, 0.85], [0, 2.5 - L, -1.95]]])),
    hl(ell([0.95, 0.8, 0.72], [0, 0.1 - L, -0.75])),
    hf(spike([0.75, 2.5 - L, -1.6], [0, -0.1, -0.9], 0.28)),
    hf(ell([1.25, 0.45, 1.1], [2.15, -2.95, 0.9])),
    hf(ell([eyeSize, 0.5 * eyeSize, 1.15 * eyeSize], [2.15, -3.25, 0.9])),
    hf(limb([0.8, -3.75, 1.85], [3.3, -2, 2.55], 0.5)),
    hl(ell([3.75, 3.95, 3.35], [0, 0.6, 0.5])),
  ];
  const parts = [
    ['body', (c) => Math.min(
      blob([[[10.5, 6.8, 6.2], [0, 0.5, 24.5]], [[7.6, 5.4, 4.5], [0, 0.5, 18.5]]])(c),
      mx(limb([3.5, 1.2, 29.2], [10.5, 0.8, 27.2], 2.9, 3.2))(c),
      blob([[[4, 3.6, 2.4], [-0.8, -0.8, 29.5]], [[5, 4.2, 2], [0, 0.3, 28.5]]])(c),
      mx(ell([4.6, 2.2, 3.4], [4.2, -5.2, 24.4]))(c),
      mx(ell([1.5, 0.8, 0.95], [1.55, -4.75, 18.2]))(c) + 0.3,
      mx(ell([3.4, 1.6, 3.2], [4.2, 5.6, 26.2]))(c),
      mx(ell([3, 1.8, 4.2], [6.6, 4.4, 20.8]))(c),
      blob([[[8.8, 6, 3.6], [0, 0.5, 13]], [[8, 5.6, 2.2], [0, 0.5, 15.5]]])(c),
    )],
    ['head', (c) => Math.min(...headParts.map((t) => t(c)))],
    ['ear*', (c) => earTest(H.local(c))],
    ['arm*', (c) => Math.min(mx(limb([11.5, 0.3, 26], [16, 1, 20], 3.6, 3))(c), mx(ell([3, 3, 3.3], [14.2, -0.6, 23.2]))(c),
      mx(ell([4, 4.2, 4], [11.6, 0.3, 25.6]))(c))],
    ['fore*', (c) => Math.min(mx(limb([16, 1, 20], [12, -0.5, 17.6], 3, 2.3))(c), mx(ell([2.6, 2.4, 2.3], [15, 0.2, 19.3]))(c))],
    ['hand*', (c) => Math.min(mx(ell([2.7, 2.8, 2.6], [10.8, -1.4, 16.6]))(c), mx(ell([1.2, 1.1, 1.4], [9.6, -3.6, 17.3]))(c))],
    ['leg*', (c) => Math.min(mx(limb([5.5, 0.5, 12.5], [10, 0, 8.7], 4, 3.9))(c),
      mx(limb([10, 0.5, 8.7], [10.8, 0.5, 5], 3.5, 2.8))(c), mx(limb([10.8, 0.5, 5], [10.4, 0.5, 2.4], 2.8, 2.3))(c),
      mx(blob([[[2.9, 4, 1.6], [10.6, -1.5, 1.5]], [[2.5, 2.2, 1.8], [10.4, 1.4, 1.8]]]))(c))],
  ];
  // the joint whose primitive is nearest; '*' names take the side of the centroid (the head's ears its local side)
  const pick = (c, list) => {
    const S = c[0] >= 0 ? 'L' : 'R';
    const n = closest(list.map(([name, t]) => [name, t(c)]));
    if (n === 'ear*') return `ear${H.local(c)[0] >= 0 ? 'L' : 'R'}`;
    return n?.endsWith('*') ? n.slice(0, -1) + S : n;
  };
  const inHead = (c) => Math.min(...headParts.map((t) => t(c)));
  return { joints, parts, face, H, pick, inHead, earTest };
}

// Yaschamp's own colour rules
const Y = yas({ HP: [-2.2, -2.6, 32.4], HR: [13, 0, 5], HS: 1.55, L: 8.8, EAR: [-24, 16, 0], earH: 4.4, earR: 1.15, eyeSize: 1.1 });
function assignChamp(c, rgb) {
  const S = c[0] >= 0 ? 'L' : 'R';
  if (isAny(rgb, [GLOVE, GLOVE_DK])) return `hand${S}`;
  if (isAny(rgb, NL)) return 'legL';
  if (isAny(rgb, [BAND, BAND_DK])) {
    if (c[2] > 30) return Y.inHead(c) < 1.2 ? 'head' : 'band';
    return c[2] > 8 ? 'legL' : `leg${S}`;
  }
  return Y.pick(c, Y.parts);
}

// the headband tails stream behind, faster when it moves
export const flutter = (u, cycles, amp = 1) => ({ band: { r: [6 * amp * osc(u, cycles), 0, 9 * amp * osc(u, cycles, 0.25)] } });

export function clipsFor({ face, cape = [], add = {} }) {
  const own = {
    idle: (t, u) => flutter(u, 4, 0.5),
    walk: (t, u) => flutter(u, 2, 1.3),
    lunge: (t, u) => flutter(u, 1, 1.5),
    hurt: (t, u) => flutter(u, 2, 1.6),
    celebrate: (t, u) => ({ ...flutter(u, 2, 1.5), ...both('hand', { s: 1 + 0.1 * Math.abs(Math.sin(TAU * u)) }) }),
  };
  const base = bipedClips({
    face, hipH: 12, stride: 16, armSwing: 8, hopScale: 0.35, droop: 0.7, cape,
    // the right fist leaves the hip and drives forward: the forearm straightens, the arm swings up and in
    punch: { arm: [-78, 0, 18], fore: [0, 85, 0] },
    cheer: { arm: [-10, -100, 0], fore: [0, -70, 0] },
    add: Object.fromEntries([...new Set([...Object.keys(own), ...Object.keys(add)])].map((k) => [k, (t, u) => merge(own[k]?.(t, u), add[k]?.(t, u))])),
  });
  return {
    ...base,

    // fidget: a double-biceps flex, chin up and a smug squint, then back to the hips
    idle_flex: {
      seconds: 2.6,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.88, 0]]);
        const pump = Math.sin(TAU * 3 * u) * win(u, 0.25, 0.65, 0.05);
        return merge({
          body: { r: [-4 * on, 0, 0], s: [1 + 0.03 * on, 1, 1] },
          head: { r: [-10 * on, 0, 8 * on] },
          ...face.pose('open', 0.4 * on + blinks(u, [[0.9, 0.95]])),
          ...both('arm', { r: [-10 * on, -55 * on - 4 * pump, 0] }),
          ...both('fore', { r: [-95 * on, -40 * on, 0] }),
          ...both('hand', { s: 1 + 0.06 * on * Math.abs(pump) }),
        }, flutter(u, 3, 0.8));
      },
    },

    // fidget: boxer's footwork, bouncing on its toes with a quick shoulder roll
    idle_bounce: {
      seconds: 1.8,
      pose: (t, u) => {
        const on = win(u, 0.05, 0.92, 0.1);
        const b = Math.abs(Math.sin(TAU * 3 * u));
        return merge({
          root: { p: [0, 0, 0.8 * b * on] },
          body: { r: [3 * on, 0, 4 * Math.sin(TAU * 1.5 * u) * on] },
          head: { r: [2 * on, 0, -3 * Math.sin(TAU * 1.5 * u) * on] },
          ...face.pose('open'),
          ...both('arm', { r: [3 * b * on, -6 * on, 0] }),
          ...both('leg', { r: [-3 * b * on, 0, 0] }),
        }, flutter(u, 3, 1.1));
      },
    },
  };
}

export default rigDef({ joints: Y.joints, assign: assignChamp, extras: Y.face.extras, clips: clipsFor({ face: Y.face }) });
