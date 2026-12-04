// Darkone's rig: a floating shadow wraith in a dark hood, a small pointed face in a white red-stitched ruff, one red
// eye under a broad blue flame plume (a three-link wisp off the head), soft wisps on its shoulder pads, bent arms with
// big clawed hands cupping flame orbs, a ragged skirt over a pale fire mist (the hanging tail). Numbers are scad/darkone.scad's (the
// sprite-match model, 2026-12).
import { K, both, merge, osc, rigDef } from './lib/anim.mjs';
import { eyeKit } from './lib/face.mjs';
import { floaterClips } from './lib/floater.mjs';
import { blobD, capD, chainHit, closest, ellD, fold, isAny, side } from './lib/geo.mjs';

const DARK = [0.16, 0.17, 0.22];
const FLAMES = [[0.02, 0.44, 0.83], [0.12, 0.78, 0.91], [0.48, 0.94, 0.98], [0.07, 0.65, 0.86]];
const WISPS = [[0.30, 0.56, 0.85], [0.49, 0.71, 0.93], [0.33, 0.53, 0.78], [0.71, 0.82, 0.97], [0.07, 0.53, 0.78]];

// the plume: tongue(PLUME), sections [sheet x, z, depth y, half width] placed with fromSheet (the scad's S())
const fromSheet = (sx, z, y) => [(sx - 0.5 * y) / 0.866, y, z];
const PLUME_S = [[-4.9, 20.0, -3.4, 1.3], [-4.3, 22.0, -3.6, 2.5], [-3.0, 24.6, -3.6, 3.8], [-2.2, 27.4, -3.0, 4.0],
  [-1.0, 30.2, -2.0, 3.1], [0.6, 32.4, -1.0, 2.8], [0.2, 34.6, 0.0, 2.8], [1.2, 36.6, 1.0, 2.3], [2.5, 38.4, 2.0, 1.4],
  [3.9, 39.6, 2.6, 0.3]];
const PLUME = PLUME_S.map(([x, z, y]) => fromSheet(x, z, y));
const PR = PLUME_S.map((p) => Math.max(1.2, p[3] * 1.1));
const plumeJoint = ['head', 'head', 'head', 'wisp1', 'wisp1', 'wisp2', 'wisp2', 'wisp3', 'wisp3'];
const wisp = ['wisp1', 'wisp2', 'wisp3'];

const EYE = [1.5, -5.5, 22.9];
const face = eyeKit({ eyes: [{ side: 'L', at: EYE, size: 0.78, yaw: 14 }], parent: 'head', skin: DARK });

// arms (mirror_x): shoulder, elbow, wrist, palm, the flame orb
const SH = [6.0, 0.4, 17.6];
const EL = [12.4, -0.2, 16.6];
const WR = [17.0, -0.6, 14.0];
const PALM = [18.8, -0.6, 12.8];
const ORB = [19.2, -0.9, 9.7];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0.5, 11] },
  { name: 'head', parent: 'body', at: [0, -2.4, 21] },
  { name: 'wisp1', parent: 'head', at: PLUME[3] },
  { name: 'wisp2', parent: 'wisp1', at: PLUME[5] },
  { name: 'wisp3', parent: 'wisp2', at: PLUME[7] },
  { name: 'armL', parent: 'body', at: SH },
  { name: 'handL', parent: 'armL', at: WR },
  { name: 'armR', parent: 'body', at: [-SH[0], SH[1], SH[2]] },
  { name: 'handR', parent: 'armR', at: [-WR[0], WR[1], WR[2]] },
  { name: 'tail1', parent: 'body', at: [0, 0.4, 9] },
  ...face.joints,
];

const SKIRT = [[[6.6, 5.2, 1.3], [0, -0.4, 13.4]], [[8.6, 6.8, 0.9], [0, -0.4, 9.2]]];
// the hood: a solid ellipsoid in the scad with the ruff's oval opening cut out of its front
const hoodD = (c) => (c[1] < -2.5 && (c[0] / 5.3) ** 2 + ((c[2] - 21.4) / 6.5) ** 2 < 1 ? 9 : ellD(c, [7.0, 6.4, 7.9], [-0.4, -1.0, 20.6]));
const hand = (f) => Math.min(ellD(f, [2.6, 2.2, 2.0], PALM), ellD(f, [3.4, 3.4, 3.8], [ORB[0], ORB[1], ORB[2] + 1.2]));
const arm = (f) => Math.min(capD(f, SH, EL, 2.3, 1.85), capD(f, EL, WR, 1.85, 1.65));

function assign(c, rgb) {
  const S = side(c);
  const f = fold(c);
  if (c[2] < 10.5 && f[0] < 12) {
    if (isAny(rgb, WISPS, 0.05) || isAny(rgb, FLAMES, 0.05)) return 'tail1';   // the mist under the skirt
  }
  if (f[0] > 15 && c[2] < 16) {
    if (isAny(rgb, FLAMES, 0.05)) return `hand${S}`;                           // the flame orbs
  }
  if (isAny(rgb, FLAMES, 0.05)) {
    const p = chainHit(c, PLUME, PR);
    if (p.d < 1.6) return plumeJoint[p.i];
  }
  if (isAny(rgb, WISPS, 0.05) && c[2] > 18) return 'body';                    // the shoulder wisps
  if (ellD(c, [1.4, 1.4, 1.6], EYE) < 1) return 'head';                         // the eye
  return closest([
    ['body', Math.min(blobD(c, SKIRT), ellD(c, [4.8, 4.0, 4.6], [0, 0.6, 15.4]), ellD(c, [5.9, 2.4, 7.1], [0, -3.2, 21.4]),
      hoodD(c),
      ellD(f, [3.7, 3.3, 3.3], [9.4, -0.4, 21.8]), ellD(f, [2.2, 2.6, 2.6], [6.4, 0.4, 21.0]),
      c[2] < 15.5 && c[2] > 4 && f[0] < 10.5 ? 1 : 9)],
    ['head', Math.min(ellD(c, [2.7, 2.0, 2.4], [0, -4.2, 23.0]), ellD(c, [3.4, 3.2, 3.0], [0, -0.6, 25.4]) + 0.05,
      capD(c, [0, -4.2, 21], [0, -5.4, 19.2], 1.6, 0.45))],
    [`arm${S}`, arm(f)],
    [`hand${S}`, hand(f)],
  ]);
}

const base = floaterClips({ face, tail: ['tail1'], wisp, bob: 0.8 });

const clips = {
  ...base,
  // fidget: the claw flames flare as it raises both hands, the plume roaring up, the red eye narrowing
  idle_flare: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.88, 0]]);
      return merge({
        body: { p: [0, 0, 0.6 * on], r: [-4 * on, 0, 0] },
        head: { r: [-6 * on, 0, 0] },
        ...face.pose('open', 0.45 * on),
        ...both('arm', { r: [-35 * on, -20 * on, 0] }),
        ...both('hand', { s: 1 + 0.12 * on * (osc(u, 6) * 0.5 + 0.5) }),
        wisp1: { r: [-8 * on, 0, 5 * osc(u, 4) * on], s: [1, 1, 1 + 0.12 * on] },
        wisp2: { r: [-6 * on, 0, 8 * osc(u, 4, 0.2) * on] },
        wisp3: { r: [-4 * on, 0, 10 * osc(u, 4, 0.4) * on] },
        tail1: { s: [1, 1, 1 + 0.2 * on] },
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
