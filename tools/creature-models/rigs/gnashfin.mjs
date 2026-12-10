// Gnashfin's rig: a stubby shark pup on two feet. The huge head looks straight ahead (game stance) and sits on the
// shoulders, so it turns only a little; the lower lip and chin chomp, the pectoral fins are the arms (hanging a
// little out from the sides, swept back), the tail drags behind along +Y. Numbers are scad/gnashfin.scad's.
import { K, TAU, both, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, chain, ell, inFrame, limb, mx, pick, plate } from './lib/biped.mjs';
import { eyeKit, mirrorEye, blinks } from './lib/face.mjs';
import { near, subFrame } from './lib/geo.mjs';

const BLUE = [0.28, 0.56, 0.81];
const CREAM = [0.97, 0.92, 0.79];
const INK = [0.09, 0.11, 0.15];

// the head block: translate(H), facing -Y
const H = [0, -4, 0];
const HEAD = subFrame(H);

// the grin's lip lines and teeth (front view of the head, x = 0 in the middle), as the scad draws them
const lookup = (x, tab) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
};
const uz = (x) => lookup(Math.abs(x), [[0, 19.5], [3, 19.8], [5.5, 20.4], [7.5, 21.3], [9.4, 22.5]]);
const lz = (x) => lookup(Math.abs(x), [[0, 14.6], [3, 15], [5.5, 16.2], [7.5, 18], [9, 20.4], [9.4, 22.1]]);
const UX = [-9.4, -7.6, -5.6, -3.5, -1.2, 1.2, 3.5, 5.6, 7.6, 9.4];
const LX = [-8.6, -6.6, -4.6, -2.4, 0, 2.4, 4.6, 6.6, 8.6];
const inTri = ([x, z], [a, b, c]) => {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, z], a, b); const d2 = s([x, z], b, c); const d3 = s([x, z], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const UPPER = UX.slice(0, -1).map((x, i) => [[x, uz(x)], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
const LOWER = LX.slice(0, -1).map((x, i) => [[x, lz(x)], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);

export const TAIL = [[0, 5, 7], [0, 12.5, 8.2], [0, 20.5, 9.6]];
export const tails = ['tail1', 'tail2', 'tail3'];

export const eye = { side: 'L', at: [5.3, -10.1, 24.9], size: 2.7, yaw: 22, frame: HEAD };
export const faceFor = (skin) => eyeKit({ eyes: [eye, mirrorEye(eye)], skin });
const face = faceFor(BLUE);

const ARM = [[2.5, 15.6], [5.5, 16.1], [8.5, 14.6], [10.3, 12.5], [11.3, 10], [11.3, 7.4], [10.5, 6.4], [9.5, 7.4], [9.1, 8.6], [8.3, 9.2], [7.3, 8.4], [6, 8.1], [6.6, 10], [5.3, 11.6], [3, 13.2]];
const SIDE_FIN = [[3, 17], [3, 24], [6, 24.6], [8.6, 24.1], [11.1, 22.6], [13.1, 20.8], [12.6, 20], [10.6, 19.5], [9.9, 18.8], [9, 19.2], [6.5, 17]];
const TAIL_FIN = [[9, 14.2], [11.3, 16.8], [14, 18.8], [17.1, 19.9], [17.1, 18.8], [16, 16.4], [15.4, 15], [14.1, 15.4], [13.4, 14.4], [14.3, 13.5], [13.3, 12.7], [13.1, 11.2], [14.7, 7.5], [14.8, 5.6], [13.4, 6.2], [11.7, 7.9], [10.6, 9.4], [9, 11]];
const DORSAL = [[-4.4, 31.7], [-1.3, 36.1], [4, 39.4], [4.6, 39.6], [5.1, 39.4], [4.5, 36.5], [1.8, 33.9], [2.7, 33], [4.2, 33.7], [3.4, 32.6], [4.9, 32.1], [2.9, 31], [5.8, 29.2], [3, 27], [-3, 28]].map(([x, z]) => [(x + 4.2) / 0.907, z]);
// plate frames: armFrame() = translate(SHOULDER) rotate([0, -ARM_FLARE, ARM_SWEEP]) translate([-2.5, 0, -15.6])
const SHOULDER = [6.2, -1.5, 15];
const ARM_F = subFrame(SHOULDER, [0, -14, 10]);
const armLocal = (c) => { const l = ARM_F.local(c); return [l[0] + 2.5, l[1], l[2] + 15.6]; };
// sideFinFrame() = translate([5, 2.5, 20.5]) rotate([0, 0, 38]) scale([SIDE_S, 1, 1]) translate([-3, 0, -20.5])
const SIDE_S = 0.75;
const FIN_F = subFrame([5, 2.5, 20.5], [0, 0, 38]);
const finLocal = (c) => { const l = FIN_F.local(c); return [l[0] / SIDE_S + 3, l[1], l[2] + 20.5]; };
// the tail fin: translate([0, TAIL_Y, 0]) rotate([0, 0, 90]) scale([TAIL_S, 1, 1]) translate([-9, 0, 0])
const TAIL_Y = 20;
const TAIL_S = 1.6;
const TAILFIN_F = subFrame([0, TAIL_Y, 0], [0, 0, 90]);
const tailFinLocal = (c) => { const l = TAILFIN_F.local(c); return [l[0] / TAIL_S + 9, l[1], l[2]]; };
const DORSAL_F = subFrame(H, [0, 0, 90]);

export const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [5.8, -1.6, 7] },
  { name: 'legR', parent: 'root', at: [-5.8, -1.6, 7] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'head', parent: 'body', at: [0, -3, 17] },
  { name: 'jaw', parent: 'head', at: HEAD.world([0, 2, 20.5]) },
  { name: 'armL', parent: 'body', at: SHOULDER },
  { name: 'armR', parent: 'body', at: [-SHOULDER[0], SHOULDER[1], SHOULDER[2]] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[1] },
  { name: 'tail3', parent: 'tail2', at: TAIL[2] },
];

const headVol = blob([[[10, 10, 9.3], [0, 2, 23.5]], [[8.6, 7.5, 6.5], [0, -6, 21]], [[9, 7, 4.5], [0, -4, 17.5]], [[10.3, 6.5, 5], [0, -5, 24.5]]]);
export const parts = [
  ['body', any(blob([[[9.2, 8, 6.5], [0, -1, 10]], [[8, 7, 5], [0, 0, 14.5]]]), mx((c) => plate(SIDE_FIN, 1.8)(finLocal(c))))],
  ['head', any(inFrame(HEAD, headVol), plate(DORSAL, 2.0, DORSAL_F))],
  ['arm*', (c) => plate(ARM, 2.2)(armLocal(c))],
  ['leg*', any(ell([3.1, 3.1, 3.3], [5.8, -1.6, 6.8]), limb([6, -2.2, 5.5], [6.3, -2.8, 2.5], 2.3, 2.1), ell([2.6, 3.8, 1.8], [6.5, -3.6, 1.8]))],
  ...chain(tails, TAIL, [4.6, 3.7, 2.7]),
  ['tail3', (c) => plate(TAIL_FIN, 2.0)(tailFinLocal(c))],
];

export function assign(c, rgb) {
  const p = pick(c, parts);
  if (p !== 'head') return p;
  // the head: the lower teeth, the lower half of the mouth and the chin under the lower lip go with the jaw
  const l = HEAD.local(c);
  const [x, z] = [l[0], l[2]];
  if (Math.abs(x) > 10.4 || l[1] > 3 || z > 23.4) return 'head';
  if (near(rgb, CREAM, 0.08)) return LOWER.some((t) => inTri([x, z], t)) && !UPPER.some((t) => inTri([x, z], t)) ? 'jaw' : 'head';
  if (near(rgb, INK, 0.05)) return z < (uz(x) + lz(x)) / 2 ? 'jaw' : 'head';
  return z < lz(x) - 0.1 ? 'jaw' : 'head';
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
