// Kykaiser's rig: an upright armoured bird-dragon knight with no hands; its wings are two broad blades on short arms
// (wingL / wingR, the template's wing layer), a swept-back mane on the head and a big feather-plume tail. Numbers are
// scad/kykaiser.scad's (sprite-match remodel 2026-11-11, game stance 2026-12-09: the head looks straight ahead, the
// blades are mirrored, the tail trails back along +Y).
import { K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, mx, pick, plate, spike } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { subFrame, unrot } from './lib/geo.mjs';

const H = [0, -1.2, 28.5];
export const HEAD = subFrame(H);
const eyeL = { side: 'L', at: [1.5, -3.75, -0.5], size: 0.75, yaw: 22, frame: HEAD };
export const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: [0.08, 0.14, 0.3] });

// a scad tongue() as capsules: [u, z, w, th] points in a plane frame (u along x)
const tongueT = (pts, map = (p) => [p[0], 0, p[1]]) => any(...pts.slice(1).map((p, i) => limb(map(pts[i]), map(p), pts[i][2], p[2])));

// ---- head (all in the head frame)
const MANE = [
  [[0.8, 6.6, 2.8], [2.5, 8.6, 2.4], [8, 7.8, 2.1], [12.8, 5.6, 1.6], [16.4, 3.4, 0.95], [19.8, 3.1, 0.45]],
  [[1.2, 3.6, 2.4], [5, 4.6, 2.0], [10.5, 3.0, 1.6], [14.8, 1.1, 1.0], [18.3, 0.2, 0.4]],
  [[1, 1.0, 1.9], [6.5, 0.2, 1.6], [11, -0.8, 1.2], [14.2, -1.2, 0.8], [17.8, -1.2, 0.35]],
  [[3.5, -0.5, 1.5], [8.5, -2.0, 1.3], [12.8, -3.7, 0.9], [17, -4.9, 0.35]],
];
const MANE_SIDE = [[0, 3.5, 1.8], [5, 3.2, 1.6], [10, 1.6, 1.2], [14.5, -0.4, 0.7], [17, -1.0, 0.3]];
const sagittal = (x = 0) => (p) => [x, p[0], p[1]];   // rotate([0, 0, 90]): u runs along +Y
const PRONG_C = subFrame([0, -3.7, 0], [-8, 0, 0]);
const PRONG_S = subFrame([4.0, -2.4, -2.2], [0, 8, 30]);
const headT = inFrame(HEAD, any(
  blob([[[3.1, 3.3, 3.0], [0, 0.4, 0.4]], [[2.3, 2.4, 1.9], [0, -2.4, -1.0]]]), ell([2.7, 1.6, 1.15], [0, -2.6, -0.5]),
  blob([[[1.9, 1.8, 1.3], [0, -3.6, -1.6]], [[0.7, 1.0, 0.6], [0, -6.6, -2.4]]]),
  blob([[[1.6, 2.2, 0.8], [0, -3.8, -2.7]], [[2.2, 2.2, 1.5], [0, -1.4, -3.4]]]),
  mx(any(limb([0, -3.9, 0.3], [1.8, -3.5, 0.75], 0.42), limb([1.8, -3.5, 0.75], [4.0, -2.3, 0.6], 0.4),
    limb([0.9, -5.4, -2.3], [2.4, -3.6, -2.0], 0.4), limb([2.4, -3.6, -2.0], [4.0, -2.3, -1.7], 0.38),
    limb([2.6, -1.6, -2.2], [3.0, 4.6, 2.6], 1.0))),
  inFrame(PRONG_C, plate([[-0.6, -0.5], [0.6, -0.5], [1.6, 5.4], [0, 9.6], [-1.6, 5.4]], 0.9)),
  mx(inFrame(PRONG_S, plate([[-0.4, 0], [0.45, 0], [1.3, 5.3], [-0.1, 8.4], [-0.45, 6.4]], 0.75))),
  blob([[[2.9, 2.8, 2.4], [0, 1.0, 3.0]], [[2.3, 3.4, 2.3], [0, 3.6, 4.6]]]),
  ...MANE.map((t) => tongueT(t, sagittal())), mx(tongueT(MANE_SIDE, sagittal(1.9))),
));

// ---- blades: the art's far blade on both sides (+X numbers, mirrored by pick()), each on a short arm from the
// shoulder; scad bladeFrame(): translate(HILT) rotate([0, 0, 10]) mirror([1, 0, 0]) translate([8, 0, -17])
const HILT = [7.8, -1.6, 17.8];
const BF = subFrame(HILT, [0, 0, 10]);
const BLADE_F = { local: (c) => { const q = BF.local(c); return [-q[0] - 8, q[1], q[2] + 17]; } };
const FAR_BLADE = [[-12.1, 21.5], [-10.1, 20.0], [-8.8, 20.1], [-6.5, 18.3], [-8.4, 15.0], [-8.4, 13.0], [-11.7, 11.5],
  [-16.6, 9.0], [-19.6, 7.6], [-19.9, 8.3], [-18.5, 11.5], [-15.0, 15.4], [-12.6, 18.6]];
const wingT = any(limb([6.0, -0.6, 21.2], HILT, 1.6, 1.4), plate(FAR_BLADE, 1.15, BLADE_F));

// ---- the tail plume: translate([0, 4.6, 0]) rotate([0, 0, 90]) (u runs back along +Y); its tongues spread over
// three joints by u
const TAIL = subFrame([0, 4.6, 0], [0, 0, 90]);
const TAIL_FRONDS = [
  [[-3, 12, 4.5], [3, 14, 5.5], [9, 15.5, 5.0], [14, 17.6, 3.2], [17.3, 20.0, 1.8], [19.9, 21.9, 0.5]],
  [[1, 15.5, 2.2], [4.5, 18.6, 1.4], [6.4, 21.4, 0.3]],
  [[5, 17.5, 2.2], [9.7, 21.4, 1.4], [12.3, 25.1, 0.35]],
  [[11.5, 18.5, 2.0], [14.2, 22.0, 1.2], [16, 24.3, 0.3]],
  [[8, 11, 3.0], [12.5, 8, 2.2], [15, 5.5, 1.3], [16.9, 3, 0.3]],
  [[4, 10, 2.6], [8, 7, 1.6], [10.7, 3.5, 0.3]],
  [[0, 10, 2.5], [-0.5, 7, 1.5], [-1.2, 4.5, 0.3]],
];
export const tails = ['tail1', 'tail2', 'tail3'];
const tailOf = (u) => (u < 5.5 ? 'tail1' : u < 12.5 ? 'tail2' : 'tail3');
const tailParts = TAIL_FRONDS.flatMap((pts) => pts.slice(1).map((p, i) => [tailOf((p[0] + pts[i][0]) / 2),
  inFrame(TAIL, limb([pts[i][0], 0, pts[i][1]], [p[0], 0, p[1]], pts[i][2], p[2]))]));
const TW = (u, z) => TAIL.world([u, 0, z]);
// the two side plumes of the fan: translate([0, 4.6, 12]) rotate([0, 0, -38]) rotate([0, 22, 0]) translate([0, 0, -12])
// rotate([0, 0, 90]), mirrored; their fronds go to the same tail joints by u (kykaiser only, the Tenjin has none)
const sideFrame = (k) => ({
  local: (c) => {
    const q = unrot([0, 22, -38], [c[0] * k, c[1] - 4.6, c[2] - 12]);
    return unrot([0, 0, 90], [q[0], q[1], q[2] + 12]);
  },
});
const SIDE_FRONDS = [
  [[-1, 12.5, 3.4], [4, 14.2, 4.2], [9.5, 15.2, 3.6], [14, 16.6, 2.3], [17, 18.4, 1.1], [18.8, 19.6, 0.35]],
  [[3, 16.5, 1.9], [7, 19.6, 1.1], [9.2, 22.3, 0.3]],
  [[9.5, 17.2, 1.7], [12.6, 20.2, 1.0], [14.4, 22.4, 0.3]],
];
const sideTailParts = [1, -1].flatMap((k) => SIDE_FRONDS.flatMap((pts) => pts.slice(1).map((p, i) => [tailOf((p[0] + pts[i][0]) / 2),
  inFrame(sideFrame(k), limb([pts[i][0], 0, pts[i][1]], [p[0], 0, p[1]], pts[i][2], p[2]))])));

export const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [4.3, -2.2, 12.4] },
  { name: 'legR', parent: 'root', at: [-4.3, -2.2, 12.4] },
  { name: 'body', parent: 'root', at: [0, -0.4, 11] },
  { name: 'head', parent: 'body', at: [0, -1.1, 25.6] },
  { name: 'wingL', parent: 'body', at: [6.0, -0.6, 21.2] },
  { name: 'wingR', parent: 'body', at: [-6.0, -0.6, 21.2] },
  { name: 'tail1', parent: 'body', at: TW(0, 12.5) },
  { name: 'tail2', parent: 'tail1', at: TW(6, 15) },
  { name: 'tail3', parent: 'tail2', at: TW(12.5, 17) },
  ...face.joints,
];

// one leg (+X numbers; mirrored for legR by pick())
const TOES = [-28, 0, 28].map((a) => { const d = [Math.sin(((30 + a) * Math.PI) / 180), -Math.cos(((30 + a) * Math.PI) / 180), 0]; return d; });
const legT = any(ell([3.4, 3.6, 4.2], [4.3, -2.2, 12.4]), limb([4.5, -2.6, 11.0], [5.0, -3.6, 9.0], 2.3, 2.0),
  spike([5.0, -3.9, 9.6], [1.4, -1.3, 2.4], 0.9), limb([5.0, -3.6, 9.0], [6.0, -1.6, 6.4], 2.0, 1.65), limb([6.0, -1.6, 6.4], [6.5, 0.2, 4.2], 1.65, 1.45),
  ell([1.7, 1.7, 1.6], [6.5, 0.2, 4.2]), limb([6.5, 0.2, 4.2], [6.9, -1.3, 1.4], 1.55, 1.35), spike([6.5, 1.2, 3.8], [0.3, 1.6, -1.6], 0.5),
  ...TOES.map((d) => limb([6.9, -1.3, 1.1], [6.9 + d[0] * 4.1, -1.3 + d[1] * 4.1, 0.6], 0.95, 0.6)));

export const parts = [
  ['body', any(blob([[[4.3, 3.9, 4.2], [0, -0.4, 12.6]], [[5.0, 4.3, 4.6], [0, -0.3, 19.2]]]), ell([3.3, 3.1, 2.4], [0, -0.6, 23.5]),
    limb([0, -0.6, 22.5], [0, -1.4, 26.5], 2.5, 2.3), mx(ell([3.75, 3.65, 3.05], [5.2, -0.2, 22.6])), ell([4.6, 1.6, 3.0], [0, 3.4, 21.6]),
    limb([0, -5.0, 18.9], [0, -4.95, 22.4], 0.6), limb([-2.6, -5, 20.6], [2.6, -5, 20.6], 0.9))],
  ['head', headT],
  ['wing*', wingT],
  ['leg*', legT],
  ...tailParts,
];

export const assign = (list) => (c) => pick(c, list);

const addAll = (...maps) => Object.fromEntries([...new Set(maps.flatMap((m) => Object.keys(m)))]
  .map((k) => [k, (t, u) => merge(...maps.map((m) => m[k]?.(t, u)))]));

// the right blade sweeps forward and up on the hit (it has no arm to punch with)
const slash = {
  windup: (t, u) => ({ wingR: { r: [25 * smooth(u / 0.8), 0, 10 * smooth(u / 0.8)] } }),
  lunge: (t, u) => {
    const back = K(u, [[0, 1], [0.12, 1], [0.22, 0]]);
    const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]);
    return { wingR: { r: [25 * back - 70 * hit, 20 * hit, 10 * back - 30 * hit] } };
  },
};

export const clipsFor = (extra = {}) => {
  const base = bipedClips({
    face, tail: tails, hipH: 12.4, stride: 16, hopScale: 0.5, droop: 0.6,
    wing: { open: [0, -32, 0], flap: 10 },
    add: addAll(slash, {
      // a heavy knight's stride: the whole body rocks side to side over the steps
      walk: (t, u) => ({ body: { r: [0, 5 * osc(u, 1), 0] } }),
    }, extra),
  });
  return {
    ...base,

    // fidget: an imperial survey, chin up, a slow look across its court, the blades tucked and the tail swishing once
    idle_survey: {
      seconds: 3,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
        const pan = K(u, [[0, 0], [0.2, -1], [0.45, -1], [0.7, 1], [0.85, 1], [1, 0]]);
        return {
          body: { r: [-5 * on, 0, 6 * pan], s: [1, 1, 1 + 0.03 * on] },
          head: { r: [-10 * on, 0, 18 * pan] },
          ...face.pose('open', 0.35 * on + blinks(u, [[0.55, 0.6]])),
          ...both('wing', { r: [0, 6 * on, 0] }),
          ...Object.fromEntries(tails.map((n, i) => [n, { r: [0, 0, 8 * (1 + 0.4 * i) * Math.sin(TAU * u) * on] }])),
        };
      },
    },

    // fidget: it spreads both blades wide and gives them a sharp double flap, settling its feathers
    idle_flare: {
      seconds: 1.8,
      pose: (t, u) => {
        const open = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.9, 0]]);
        const flap = Math.sin(TAU * 4 * u) * win(u, 0.25, 0.65, 0.05);
        return {
          body: { r: [-4 * open, 0, 0] },
          head: { r: [-6 * open + 3 * flap, 0, 0] },
          ...face.pose(u > 0.3 && u < 0.6 ? 'shut' : 'open'),
          ...both('wing', { r: [0, -45 * open + 10 * flap, 0] }),
          ...Object.fromEntries(tails.map((n, i) => [n, { r: [-6 * open * (1 + 0.3 * i), 0, 0] }])),
        };
      },
    },
  };
};

export default rigDef({ joints, assign: assign([...parts, ...sideTailParts]), extras: face.extras, clips: clipsFor() });
