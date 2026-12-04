// Dreadmaw's rig: Gnashfin grown into a hulking pirate shark. A heavy head turned 35 deg to its right as drawn, on
// hunched shoulders (it turns a little), a grinning jaw, thick fin-arms with ragged navy fringes, and a tail blade
// dragging a rusty chain and anchor. Numbers are scad/dreadmaw.scad's.
import { K, TAU, both, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, pick, plate, ppFrame, slab } from './lib/biped.mjs';
import { eyeKit, mirrorEye, blinks } from './lib/face.mjs';
import { near, rot, subFrame } from './lib/geo.mjs';

const CHAR = [0.17, 0.17, 0.21];
const CREAM = [0.97, 0.95, 0.87];
const INK = [0.07, 0.05, 0.08];
const RUST = [0.72, 0.36, 0.22];

// the head block: translate(H) rotate([0, 0, HR])
const H = [0, -3.8, 0];
const HR = -35;
const HEAD = subFrame(H, [0, 0, HR]);
const sheetX = (w) => 0.866 * w[0] + 0.5 * w[1];

// the grin's lip lines and teeth (front sheet), as the scad draws them
const lookup = (x, tab) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
};
const uz = (x) => lookup(x, [[-14, 20.5], [-13.4, 20.6], [-9, 20.5], [-6.8, 20.8], [-4.5, 21.2], [-2.9, 22], [-1.8, 23], [-0.9, 24.1]]);
const lz = (x) => lookup(x, [[-14.1, 19.6], [-13.8, 18.3], [-12.8, 17.5], [-11, 17.7], [-8.6, 18], [-6, 18.5], [-4.2, 19.2], [-2.9, 19.9], [-1.6, 21.2], [-0.9, 22.6], [-0.7, 23.9]]);
const UX = [-14, -12.4, -10.4, -8.4, -6.4, -4.6, -3.1, -2, -1];
const LX = [-13.3, -11.4, -9.4, -7.4, -5.5, -3.8, -2.5, -1.5];
const inTri = ([x, z], [a, b, c]) => {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, z], a, b); const d2 = s([x, z], b, c); const d3 = s([x, z], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const UPPER = UX.slice(0, -1).map((x, i) => [[x, uz(x)], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
const LOWER = LX.slice(0, -1).map((x, i) => [[x, lz(x)], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);
/** The front-sheet [x, z] of a head point, folded onto the near (+X) side of the head, where the scad draws the grin. */
function headSheet(c) {
  const l = HEAD.local(c);
  const w = HEAD.world([Math.abs(l[0]), l[1], l[2]]);
  return [sheetX(w), w[2], l];
}

const TAIL = [[3, 6, 9], [6.5, 8.5, 10.5]];
const tails = ['tail1', 'tail2'];

const eye = { side: 'L', at: [7, -6.1, 25], size: 1.85, yaw: 68, frame: HEAD };
const face = eyeKit({ eyes: [eye, mirrorEye(eye)], skin: CHAR });

const ARM_L = [[1, 19], [4, 19.5], [6.2, 18.5], [7.4, 16], [7.7, 12], [7.4, 7], [6.8, 5], [6.2, 6.2], [5.6, 5.4], [4.9, 7.2], [4.2, 5.8], [3.6, 6.5], [2.6, 4.8], [1.9, 6.6], [0.5, 5.8], [-0.2, 8], [-0.8, 10.5], [-1.2, 14], [-0.5, 16.8]];
const ARM_R = [[-10.5, 18], [-12.8, 16.8], [-14.3, 14.6], [-15.4, 12.6], [-16.2, 10], [-16.3, 6.5], [-15.6, 5], [-15, 6.2], [-14.3, 5.6], [-13.6, 7.4], [-13, 6.8], [-12.4, 8.5], [-11.8, 8], [-11.3, 10.5], [-10.5, 13]];
const SIDE_FIN = [[3, 20.5], [3, 25], [5.3, 25.8], [6.8, 25.2], [8.2, 24.6], [9.8, 24.2], [9, 23.4], [9.9, 22.6], [8.4, 22], [8.8, 21.2], [7.2, 21.6], [6.4, 20.4], [5.2, 21.2], [4.2, 20.2]];
const TAIL_FIN = [[6.5, 13.5], [9, 15.2], [11.3, 17.2], [13.4, 19.6], [15.2, 21.6], [16.1, 21.7], [16.1, 20.3], [15, 18.2], [13.8, 16.5], [12.3, 14.5], [12.9, 12.8], [12.3, 10.8], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.6, 7], [6.5, 8.5]];
const DORSAL = [[-7.6, 30.5], [-5.2, 36.4], [-3.6, 37.5], [0.6, 40.1], [0.4, 31.3], [1.8, 30.5], [0, 27.5], [-6, 27.5]].map(([x, z]) => [(x + 1.9) / 0.907, z]);
const ppAt = (sx, z, d) => { const q = rot([0, 0, 30], [sx, d, 0]); return [q[0], q[1], z]; };
const foot = (p, rz) => inFrame(subFrame(p, [0, 0, rz]), any(ell([3.4, 4.4, 1.7]), limb([0, -4, -0.5], [0, -5.4, -0.8], 0.8, 0.3)));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [4.5, -3, 6] },
  { name: 'legR', parent: 'root', at: [-6.5, -2.5, 6] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'head', parent: 'body', at: [0, -3, 20], rot: [0, 0, HR] },
  { name: 'jaw', parent: 'head', at: HEAD.world([0, 3, 21.5]), rot: [0, 0, HR] },
  { name: 'armL', parent: 'body', at: ppAt(3, 18.5, -6) },
  { name: 'armR', parent: 'body', at: ppAt(-11.5, 17, 2.5) },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  ...face.joints,
];

const headVol = blob([[[9.5, 7, 7], [0, 1.5, 25]], [[7.5, 7, 5.5], [0, -6, 24.5]], [[4, 3, 2.8], [0, -12, 24.5]], [[8.5, 8, 3.8], [0, -3, 19.5]]]);
const parts = [
  ['body', any(blob([[[10, 8.5, 7], [0, -2, 11.5]], [[9, 8, 6], [0, -1, 17]]]), plate(SIDE_FIN, 1.3, ppFrame(1)))],
  ['head', any(inFrame(HEAD, headVol), inFrame(HEAD, (l) => plate(DORSAL, 1.6)([l[1], -l[0], l[2]])), inFrame(HEAD, limb([6, 2.5, 27], [7.6, 6.8, 28.8], 1.6, 0.4)))],
  ['armL', slab(ARM_L, 3.8, 1.2, ppFrame(-6))],
  ['armR', slab(ARM_R, 3.4, 1.2, ppFrame(2.5))],
  ['legL', any(ell([4, 4, 3.8], [4.5, -3, 5]), foot([5.5, -4, 1.7], 0))],
  ['legR', any(ell([4, 4, 3.8], [-6.5, -2.5, 5]), foot([-7.4, -4, 1.7], -30))],
  ['tail1', limb(TAIL[0], TAIL[1], 5, 3.5)],
  ['tail2', slab(TAIL_FIN, 2.4, 1, ppFrame(4.1))],
];

function assign(c, rgb) {
  if (near(rgb, RUST, 0.06)) return 'tail2';
  const p = pick(c, parts);
  if (p !== 'head') return p;
  // the head: the lower teeth, the lower half of the mouth and the chin under the lower lip go with the jaw
  const [sx, z, l] = headSheet(c);
  if (sx < -15 || sx > 0.2 || l[1] > 4) return 'head';
  if (near(rgb, CREAM, 0.08)) return LOWER.some((t) => inTri([sx, z], t)) && !UPPER.some((t) => inTri([sx, z], t)) ? 'jaw' : 'head';
  if (near(rgb, INK, 0.05)) return z < (uz(sx) + lz(sx)) / 2 ? 'jaw' : 'head';
  return z < lz(sx) - 0.1 ? 'jaw' : 'head';
}

const base = bipedClips({
  face, tail: tails, hipH: 6, droop: 0.5, stride: 16, armSwing: 16, hopScale: 0.25, hopH: 3,
  cheer: { arm: [-12, -40, 0], fore: [0, 0, 0] },
  punch: { arm: [-62, 8, 0], fore: [0, 0, 0] },
  add: {
    lunge: (t, u) => ({ jaw: { r: [12 * K(u, [[0, 0], [0.25, 1], [0.4, 0], [1, 0]]), 0, 0] } }),
    celebrate: (t, u) => ({ jaw: { r: [5 * Math.abs(Math.sin(TAU * 2 * u)), 0, 0] } }),
    faint: (t, u) => ({ head: { r: [-16 * smooth((u - 0.18) / 0.55), 0, 0] } }),
    enter: (t, u) => ({ head: { r: [-12 * (1 - smooth((u - 0.2) / 0.35)), 0, 0] } }),
  },
});

const clips = {
  ...base,

  // fidget: a slow, menacing grin: the jaw drops, the head tilts to the camera side, then it snaps shut
  idle_grin: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.66, 0]]);
      const snap = win(u, 0.66, 0.78, 0.03);
      return {
        body: { r: [-2 * on, 0, 3 * on] },
        head: { r: [-5 * on + 3 * snap, -6 * on, 8 * on] },
        jaw: { r: [10 * on, 0, 0] },
        ...face.pose('open', 0.3 * on + blinks(u, [[0.85, 0.92]])),
        ...both('arm', { r: [-8 * on, 0, 0] }),
      };
    },
  },
  // fidget: it hauls the anchor round with a swing of the tail and lets it thump down, then rolls a shoulder
  idle_anchor: {
    seconds: 2.4,
    pose: (t, u) => {
      const sw = K(u, [[0, 0], [0.3, 1], [0.5, 1], [0.62, 0]]);
      const thump = win(u, 0.6, 0.7, 0.03);
      const roll = win(u, 0.7, 0.98, 0.08);
      return {
        body: { r: [0, -2 * sw, -6 * sw], p: [0, 0, -0.3 * thump] },
        head: { r: [0, 0, 8 * sw] },
        tail1: { r: [0, 0, -10 * sw] },
        tail2: { r: [6 * sw, 0, -14 * sw] },
        armL: { r: [-8 * roll, -10 * roll, 0] },
        ...face.pose('open', 0.6 * thump),
      };
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
