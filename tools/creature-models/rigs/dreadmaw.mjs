// Dreadmaw's rig: Gnashfin grown into a hulking pirate shark. A heavy head looking straight ahead (game stance) on
// hunched shoulders (it turns a little), a grinning jaw, thick fin-arms with ragged navy fringes hanging at the sides,
// and a tail blade trailing behind with a rusty chain and anchor on its +X side. Numbers are scad/dreadmaw.scad's.
import { K, TAU, both, rigDef, smooth, win } from './lib/anim.mjs';
import { any, bipedClips, blob, ell, inFrame, limb, mx, pick, plate, slab, spike } from './lib/biped.mjs';
import { eyeKit, mirrorEye, blinks } from './lib/face.mjs';
import { near, subFrame } from './lib/geo.mjs';

const CHAR = [0.17, 0.17, 0.21];
const CREAM = [0.97, 0.95, 0.87];
const INK = [0.07, 0.05, 0.08];
const RUST = [0.72, 0.36, 0.22];

// the head block: translate(H), facing -Y
const H = [0, -3.8, 0];
const HEAD = subFrame(H);

// the grin's lip lines and teeth (front view of the head, x = 0 in the middle), as the scad draws them
const lookup = (x, tab) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
};
const uz = (x) => lookup(Math.abs(x), [[0, 20.6], [3, 20.7], [5, 21.3], [6.6, 22.3], [7.8, 23.6], [8.4, 24.3]]);
const lz = (x) => lookup(Math.abs(x), [[0, 17.8], [2.5, 18.1], [5, 19], [6.8, 20.1], [7.8, 21.4], [8.3, 23], [8.4, 24.1]]);
const UX = [-8.2, -6.8, -5.2, -3.5, -1.2, 1.2, 3.5, 5.2, 6.8, 8.2];
const LX = [-7.6, -6, -4.4, -2.4, 0, 2.4, 4.4, 6, 7.6];
const inTri = ([x, z], [a, b, c]) => {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, z], a, b); const d2 = s([x, z], b, c); const d3 = s([x, z], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const UPPER = UX.slice(0, -1).map((x, i) => [[x, uz(x)], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
const LOWER = LX.slice(0, -1).map((x, i) => [[x, lz(x)], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);

const TAIL = [[0, 6, 9], [0, 12.5, 10.2], [0, 18.5, 11.2]];
const TAIL_R = [5, 3.9, 3];
const tails = ['tail1', 'tail2'];

const eye = { side: 'L', at: [5.6, -9.6, 25.9], size: 2.6, yaw: 26, frame: HEAD };
const face = eyeKit({ eyes: [eye, mirrorEye(eye)], skin: CHAR });

// the round fin-arm (+X side): an ellipsoid hull, and the tatters off its bottom ([angle, length])
const ARM_E = [[[3.3, 3.4, 3.3], [10.4, -1.6, 17.2]], [[3.9, 3.6, 3.4], [11.4, -2, 10]], [[3.4, 3.2, 2.2], [11.6, -2.2, 6.8]]];
const TATTERS = [[-160, 2.4], [-100, 3.2], [-40, 2.6], [20, 3.4], [80, 2.4], [140, 3]];
const DEG = Math.PI / 180;
const tatter = ([a, len]) => {
  const [r, c] = [ARM_E[2][0], ARM_E[2][1]];
  return spike([c[0] + r[0] * 0.72 * Math.cos(a * DEG), c[1] + r[1] * 0.72 * Math.sin(a * DEG), c[2] - 1.2], [0.5 * Math.cos(a * DEG), 0.5 * Math.sin(a * DEG), -len], 1.0);
};
const SIDE_FIN = [[3, 20.5], [3, 25], [5.3, 25.8], [6.8, 25.2], [8.2, 24.6], [9.8, 24.2], [9, 23.4], [9.9, 22.6], [8.4, 22], [8.8, 21.2], [7.2, 21.6], [6.4, 20.4], [5.2, 21.2], [4.2, 20.2]];
const TAIL_FIN = [[6.5, 13.5], [9, 15.2], [11.3, 17.2], [13.4, 19.6], [15.2, 21.6], [16.1, 21.7], [16.1, 20.3], [15, 18.2], [13.8, 16.5], [12.3, 14.5], [12.9, 12.8], [12.3, 10.8], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.6, 7], [6.5, 8.5]];
const DORSAL = [[-7.6, 30.5], [-5.2, 36.4], [-3.6, 37.5], [0.6, 40.1], [0.4, 31.3], [1.8, 30.5], [0, 27.5], [-6, 27.5]].map(([x, z]) => [(x + 1.9) / 0.907, z]);
// plate frames as the scad nests them
const FIN_F = subFrame([6, 3, 22], [0, 0, 40]);
const finLocal = (c) => { const l = FIN_F.local(c); return [l[0] + 3, l[1], l[2] + 22]; };
const TAILFIN_F = subFrame([0, 12, 0], [0, 0, 90]);
const DORSAL_F = subFrame(H, [0, 0, 90]);
const foot = (p) => inFrame(subFrame(p), any(ell([3.4, 4.4, 1.7]), limb([0, -4, -0.5], [0, -5.4, -0.8], 0.8, 0.3)));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [5.5, -2.7, 6] },
  { name: 'legR', parent: 'root', at: [-5.5, -2.7, 6] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'head', parent: 'body', at: [0, -3, 20] },
  { name: 'jaw', parent: 'head', at: HEAD.world([0, 2, 21.5]) },
  { name: 'armL', parent: 'body', at: ARM_E[0][1] },
  { name: 'armR', parent: 'body', at: [-ARM_E[0][1][0], ARM_E[0][1][1], ARM_E[0][1][2]] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  ...face.joints,
];

const headVol = blob([[[9.5, 7, 7], [0, 1.5, 25]], [[7.5, 7, 5.5], [0, -6, 24.5]], [[4, 3, 2.8], [0, -12, 24.5]], [[8.5, 8, 3.8], [0, -3, 19.5]], [[9.6, 6.5, 4.5], [0, -5, 25.3]]]);
const parts = [
  ['body', any(blob([[[10, 8.5, 7], [0, -2, 11.5]], [[9, 8, 6], [0, -1, 17]]]), mx((c) => plate(SIDE_FIN, 1.3)(finLocal(c))))],
  ['head', any(inFrame(HEAD, headVol), plate(DORSAL, 1.6, DORSAL_F), mx(inFrame(HEAD, limb([6, 2.5, 27], [7.6, 6.8, 28.8], 1.6, 0.4))))],
  ['arm*', any(blob(ARM_E), ...TATTERS.map(tatter))],
  ['leg*', any(ell([4, 4, 3.8], [5.5, -2.7, 5]), foot([6, -4, 1.7]))],
  ['tail1', any(limb(TAIL[0], TAIL[1], TAIL_R[0], TAIL_R[1]), limb(TAIL[1], TAIL[2], TAIL_R[1], TAIL_R[2]))],
  ['tail2', slab(TAIL_FIN, 2.4, 1, TAILFIN_F)],
];

function assign(c, rgb) {
  if (near(rgb, RUST, 0.06)) return 'tail2';
  const p = pick(c, parts);
  if (p !== 'head') return p;
  // the head: the lower teeth, the lower half of the mouth and the chin under the lower lip go with the jaw
  const l = HEAD.local(c);
  const [x, z] = [l[0], l[2]];
  if (Math.abs(x) > 9.6 || l[1] > 3 || z > 24.6) return 'head';
  if (near(rgb, CREAM, 0.08)) return LOWER.some((t) => inTri([x, z], t)) && !UPPER.some((t) => inTri([x, z], t)) ? 'jaw' : 'head';
  if (near(rgb, INK, 0.05)) return z < (uz(x) + lz(x)) / 2 ? 'jaw' : 'head';
  return z < lz(x) - 0.1 ? 'jaw' : 'head';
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
