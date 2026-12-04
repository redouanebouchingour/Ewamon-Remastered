// Gnashfin's rig: a stubby shark pup on two feet. The huge head is turned 35 deg to its right as drawn and sits
// straight on the shoulders, so it turns only a little; the lower lip and chin chomp, the pectoral fins are the arms
// (the near one hangs by the side, the far one sticks out), the tail drags behind. Numbers are scad/gnashfin.scad's.
import { K, TAU, both, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, pick, plate, ppFrame } from './lib/biped.mjs';
import { eyeKit, mirrorEye, blinks } from './lib/face.mjs';
import { near, rot, subFrame } from './lib/geo.mjs';

const NAVY = [0.16, 0.26, 0.44];
const BLUE = [0.28, 0.56, 0.81];
const CREAM = [0.97, 0.92, 0.79];
const INK = [0.09, 0.11, 0.15];

// the head block: translate(H) rotate([0, 0, HR])
const H = [-1, -6.7, 0];
const HR = -35;
const HEAD = subFrame(H, [0, 0, HR]);
const sheetX = (w) => 0.866 * w[0] + 0.5 * w[1];

// the grin's lip lines and teeth (front sheet), as the scad draws them
const lookup = (x, tab) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
};
const uz = (x) => lookup(x, [[-15.2, 21.5], [-12.9, 20.8], [-11.1, 19.9], [-9.5, 19.4], [-5.7, 19.4], [-3.2, 19.8], [-0.7, 20.5], [1.2, 21.3], [2.4, 22], [3.8, 22.4]]);
const lz = (x) => lookup(x, [[-15, 20], [-14.1, 18.6], [-12.9, 17.1], [-10.7, 15.5], [-8.2, 14.5], [-6.3, 14.2], [-4.5, 14.5], [-0.7, 15.6], [1.2, 17.1], [2.9, 19.6], [3.8, 22]]);
const UX = [-15, -13.3, -11.2, -8, -4.2, -1, 1.4, 2.9, 3.8];
const LX = [-14.3, -12.3, -9.7, -6.2, -2.7, 0.2, 2.2, 3.4];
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

export const TAIL = [[2, 5, 7], [5.5, 8, 9], [8, 9.5, 10.5]];
export const tails = ['tail1', 'tail2', 'tail3'];

export const eye = { side: 'L', at: [9.2, -0.9, 23.9], size: 2.6, yaw: 70, frame: HEAD };
export const faceFor = (skin) => eyeKit({ eyes: [eye, mirrorEye(eye)], skin });
const face = faceFor(BLUE);

const ARM_L = [[2.5, 15.6], [5.5, 16.1], [8.5, 14.6], [10.3, 12.5], [11.3, 10], [11.3, 7.4], [10.5, 6.4], [9.5, 7.4], [9.1, 8.6], [8.3, 9.2], [7.3, 8.4], [6, 8.1], [6.6, 10], [5.3, 11.6], [3, 13.2]];
const ARM_R = [[-8.4, 14.6], [-12.8, 15.4], [-15, 14.3], [-17.2, 11.9], [-17.2, 10], [-15.6, 7.9], [-14.7, 8.4], [-14.2, 9.6], [-12.3, 9.9], [-10.6, 11.6], [-8.6, 12]];
const SIDE_FIN = [[3, 17], [3, 24], [6, 24.6], [8.6, 24.1], [11.1, 22.6], [13.1, 20.8], [12.6, 20], [10.6, 19.5], [9.9, 18.8], [9, 19.2], [6.5, 17]];
const TAIL_FIN = [[9, 14.2], [11.3, 16.8], [14, 18.8], [17.1, 19.9], [17.1, 18.8], [16, 16.4], [15.4, 15], [14.1, 15.4], [13.4, 14.4], [14.3, 13.5], [13.3, 12.7], [13.1, 11.2], [14.7, 7.5], [14.8, 5.6], [13.4, 6.2], [11.7, 7.9], [10.6, 9.4], [9, 11]];
const DORSAL = [[-4.4, 31.7], [-1.3, 36.1], [4, 39.4], [4.6, 39.6], [5.1, 39.4], [4.5, 36.5], [1.8, 33.9], [2.7, 33], [4.2, 33.7], [3.4, 32.6], [4.9, 32.1], [2.9, 31], [5.8, 29.2], [3, 27], [-3, 28]].map(([x, z]) => [(x + 4.2) / 0.907, z]);
// shoulder pivots: the fins' top corners in the picture plane
const ppAt = (sx, z, d) => { const q = rot([0, 0, 30], [sx, d, 0]); return [q[0], q[1], z]; };

export const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [5.5, -2, 7] },
  { name: 'legR', parent: 'root', at: [-6.2, -2.6, 7.5] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'head', parent: 'body', at: [0, -3, 17], rot: [0, 0, HR] },
  { name: 'jaw', parent: 'head', at: HEAD.world([0, 4, 20.5]), rot: [0, 0, HR] },
  { name: 'armL', parent: 'body', at: ppAt(4, 15, -6.5) },
  { name: 'armR', parent: 'body', at: ppAt(-9, 13.3, 1.5) },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  { name: 'tail3', parent: 'tail2', at: TAIL[2] },
];

const headVol = blob([[[10, 10, 9.3], [0, 2, 23.5]], [[8, 7.5, 6.5], [0, -6, 21]], [[8.5, 7, 4.5], [0, -4, 17.5]]]);
export const parts = [
  ['body', any(blob([[[9.2, 8, 6.5], [0, -1, 10]], [[8, 7, 5], [0, 0, 14.5]]]), plate(SIDE_FIN, 1.3, ppFrame(1)))],
  ['head', any(inFrame(HEAD, headVol), inFrame(HEAD, (l) => plate(DORSAL, 1.5)([l[1], -l[0], l[2]])))],
  ['armL', plate(ARM_L, 1.8, ppFrame(-6.5))],
  ['armR', plate(ARM_R, 1.6, ppFrame(1.5))],
  ['legL', any(ell([3, 3, 3.2], [5.5, -2, 6.5]), limb([5.6, -2.5, 5.5], [6.2, -3.2, 2.5], 2.3, 2.1), ell([2.6, 3.7, 1.8], [6.4, -3.8, 1.8]))],
  ['legR', any(ell([3.2, 3.2, 3.4], [-6.2, -2.6, 7]), ell([2.6, 2.6, 2.2], [-6.5, -3.4, 4]), ell([2.7, 3.9, 1.8], [-7, -4.2, 1.8]))],
  ...chain(tails, TAIL, [4.2, 3.2, 2.2]),
  ['tail3', plate(TAIL_FIN, 1.6, ppFrame(4.2))],
];

export function assign(c, rgb) {
  const p = pick(c, parts);
  if (p !== 'head') return p;
  // the head: the lower teeth, the lower half of the mouth and the chin under the lower lip go with the jaw
  const [sx, z, l] = headSheet(c);
  if (sx < -16 || sx > 4.4 || l[1] > 5) return 'head';
  if (near(rgb, CREAM, 0.08)) return LOWER.some((t) => inTri([sx, z], t)) && !UPPER.some((t) => inTri([sx, z], t)) ? 'jaw' : 'head';
  if (near(rgb, INK, 0.05)) return z < (uz(sx) + lz(sx)) / 2 ? 'jaw' : 'head';
  return z < lz(sx) - 0.1 ? 'jaw' : 'head';
}

export const base = (o = {}) => bipedClips({
  face, tail: tails, hipH: 7, stride: 20, armSwing: 18, hopScale: 0.7, hopH: 3, droop: 0.5,
  cheer: { arm: [0, -22, 0], fore: [0, 0, 0] },
  punch: { arm: [-50, -30, 0], fore: [0, 0, 0] },
  ...o,
  add: {
    lunge: (t, u) => ({ jaw: { r: [14 * K(u, [[0, 0], [0.25, 1], [0.4, 0], [0.6, 0.6], [0.8, 0]]), 0, 0] } }),
    celebrate: (t, u) => ({ jaw: { r: [6 * Math.abs(Math.sin(TAU * 2 * u)), 0, 0] } }),
    walk: (t, u) => ({ head: { r: [0, 0, -2 * osc(u, 1)] } }),
    // the big head droops less than the template's, it would plant the snout in the ground
    faint: (t, u) => ({ head: { r: [-16 * smooth((u - 0.18) / 0.55), 0, 0] } }),
    enter: (t, u) => ({ head: { r: [-12 * (1 - smooth((u - 0.2) / 0.35)), 0, 0] } }),
    ...(o.add ?? {}),
  },
});

export const fidgets = (F = face) => ({
  // fidget: chomp-chomp at the air, a grin, a blink
  idle_chomp: {
    seconds: 1.8,
    pose: (t, u) => {
      const ch = Math.max(0, Math.sin(TAU * 2 * Math.min(1, u / 0.5))) * (u < 0.5 ? 1 : 0);
      const on = win(u, 0.02, 0.6, 0.08);
      return {
        body: { r: [-3 * on, 0, 0] },
        head: { r: [-6 * on, 0, 4 * osc(u, 2)] },
        jaw: { r: [16 * ch, 0, 0] },
        ...F.pose('open', blinks(u, [[0.7, 0.78]])),
        ...both('arm', { r: [0, -12 * on, 0] }),
      };
    },
  },
  // fidget: a big tail swish side to side, the fins flapping for balance
  idle_swish: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0, 1, 0.12);
      const s = osc(u, 2) * on;
      return {
        body: { r: [0, 2 * s, -4 * s] },
        head: { r: [0, 0, 3 * s] },
        ...Object.fromEntries(tails.map((n, i) => [n, { r: [0, 0, -14 * s * (1 + 0.3 * i)] }])),
        ...both('arm', { r: [0, -10 * on + 8 * osc(u, 4), 0] }),
        ...F.pose('open', 0),
      };
    },
  },
});

export default rigDef({ joints: [...joints, ...face.joints], assign, extras: face.extras, clips: { ...base(), ...fidgets() } });
