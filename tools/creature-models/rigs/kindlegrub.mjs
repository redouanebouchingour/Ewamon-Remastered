// Kindlegrub's rig: a soot grub lying low on four pairs of stubby bone nubs (the insect template's gait, legs hanging
// straight down), its big horned head turned towards the camera, the three segments behind the torso as a tail chain
// swinging out to +X, and the magma rock on its back carrying a flickering flame. Numbers are scad/kindlegrub.scad's
// (the sprite-match model, 2026-12).
import { TAU, hash, merge, rigDef, win } from './lib/anim.mjs';
import { pick } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { capD, ellD, isAny, near, rot, subFrame, unrot } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

// [centre, radii [across, along, up], yaw]: scad SEG
const SEG = [
  [[-0.6, -4.2, 9.0], [7.4, 5.2, 7.4], 35],
  [[4.85, 0.6, 8.8], [6.8, 3.4, 7.0], 46],
  [[7.78, 3.53, 8.6], [6.2, 3.2, 6.4], 45],
  [[10.34, 6.09, 8.4], [5.4, 3.0, 5.6], 45],
];
const SEG_OWNER = ['body', 'tail1', 'tail2', 'tail3'];
const tail = ['tail1', 'tail2', 'tail3'];
const segLocal = (i, c) => unrot([0, 0, -SEG[i][2]], [c[0] - SEG[i][0][0], c[1] - SEG[i][0][1], c[2] - SEG[i][0][2]]);
const segWorld = (i, p) => { const q = rot([0, 0, -SEG[i][2]], p); return [q[0] + SEG[i][0][0], q[1] + SEG[i][0][1], q[2] + SEG[i][0][2]]; };
const segD = (i, c) => ellD(segLocal(i, c), SEG[i][1]);

// the creases between neighbours (scad crease()): the tail joints pivot there
const cross = (ry, rz, t) => rz * Math.sqrt(Math.max(0.02, 1 - (t / ry) ** 2));
function crease(i) {
  const a = SEG[i]; const b = SEG[i + 1];
  const d = Math.hypot(b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]);
  let lo = 0; let hi = d;
  for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (cross(a[1][1], a[1][2], m) > cross(b[1][1], b[1][2], d - m)) lo = m; else hi = m; }
  const t = (lo + hi) / 2;
  return a[0].map((v, k) => v + ((b[0][k] - v) * t) / d);
}
const CREASE = [0, 1, 2].map(crease);

// legs: scad LEGS [segment, along offset, side], the nub's root sphere and foot
const LEGS = [[0, -2.6], [1, 0], [2, 0], [3, 0.4]];
const legPts = (i, S) => {
  const [g, ly] = LEGS[i]; const s = SEG[g]; const k = S === 'L' ? 1 : -1;
  return [segWorld(g, [k * s[1][0] * 0.5, ly, -s[1][2] * 0.8]), segWorld(g, [k * (s[1][0] * 0.5 + 0.5), ly - 0.3, 1.15 - s[0][2]])];
};
const legNames = LEGS.flatMap((_, i) => ['L', 'R'].map((S) => [`leg${i + 1}${S}`, i, S]));

// the head: translate(HEAD) rotate([0, 0, HEAD_YAW]) { hull(head, lower face); eyes; horns; mandibles; mouth }
const HF = subFrame([-1.3, -12.3, 18.2], [0, 0, 17]);
const EYE = [4.75, -5.4, -0.8];
const headD = (c) => {
  const l = HF.local(c);
  const lx = Math.abs(l[0]);
  return Math.min(
    ellD(l, [7.6, 7.0, 7.6]), ellD(l, [5.5, 4.7, 4.1], [0, -3.1, -3.9]),
    capD([lx, l[1], l[2]], [3.0, -4.5, 3.8], [3.7, 1.5, 9.0], 1.7, 0.2),
    capD([lx, l[1], l[2]], [2.5, -7.0, -5.0], [2.1, -7.7, -7.4], 1.0, 0.65),
    ellD([lx, l[1], l[2]], [2.4, 1.2, 3.6], EYE),
  );
};

// the rock (ROCK + lumps) and the flame (pp(-1.02) pillows of the sheet outline over the crater)
const ROCK = [6.2, 2.4, 20.8];
const rockD = (c) => ellD(c, [7.6, 7.9, 7.0], [ROCK[0], ROCK[1], ROCK[2] + 0.6]);
const EMBERS = [[0.8, 31], [10.1, 29.7], [8.1, 38.6]].map(([sx, z]) => [(sx - 1) / 0.866, 2, z]);

const BONE = [0.84, 0.74, 0.60];
const ROCKC = [0.37, 0.31, 0.27];
const FLAME = [[0.93, 0.28, 0.23], [0.97, 0.46, 0.07], [0.99, 0.77, 0.05]];
const CREAM = [1, 0.93, 0.75];
const LAVA = [[0.97, 0.46, 0.07], [0.99, 0.77, 0.05]];
const SKIN = [0.31, 0.24, 0.20];

const face = eyeKit({
  eyes: [{ side: 'L', at: EYE, size: 2.6, yaw: 39, flat: 0.45, squash: 0.5, frame: HF }].flatMap((e) => [e, mirrorEye(e)]),
  parent: 'head', skin: SKIN, lid: [1.0, 1, 1.05],
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...legNames.map(([name, i, S]) => ({ name, parent: 'root', at: legPts(i, S)[0] })),
  { name: 'body', parent: 'root', at: [0, -2, 4] },
  { name: 'head', parent: 'body', at: [-1.0, -8.2, 13.2] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: CREASE[i] })),
  { name: 'flame', parent: 'body', at: [4.84, 1.62, 26.2] },
  ...face.joints,
];

function assign(c, rgb) {
  const nearEmber = EMBERS.some((e) => Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]) < 2.4);
  if (isAny(rgb, FLAME, 0.03) && nearEmber) return 'body';
  if (isAny(rgb, FLAME, 0.03) && c[2] > 26.4 && rockD(c) > 0.9) return 'flame';
  if (near(rgb, CREAM, 0.03)) return 'head';
  if (near(rgb, ROCKC, 0.02) || (isAny(rgb, LAVA, 0.03) && rockD(c) < 1.05 && c[2] > 15)) return 'body';
  if (near(rgb, BONE, 0.03) && c[2] < 4.5 && headD(c) > 1.2) {
    return pick(c, legNames.map(([name, i, S]) => { const [a, b] = legPts(i, S); return [name, () => capD(c, a, b, 1.5, 1.15)]; }));
  }
  if (headD(c) < Math.min(...SEG.map((_, i) => segD(i, c))) * 0.98) return 'head';
  const ds = SEG.map((_, i) => segD(i, c));
  return SEG_OWNER[ds.indexOf(Math.min(...ds))];
}

// the flame flickers in every clip (whole beats per clip, so loops close)
const flick = (t, u, seconds) => {
  const n = Math.max(1, Math.round(seconds * 8));
  const k = Math.floor(u * n) % n;
  const a = hash(k + 1); const b = hash(k + 31);
  return { flame: { s: [0.9 + 0.2 * a, 0.9 + 0.2 * a, 0.85 + 0.3 * b], r: [0, (a - 0.5) * 10, 0] } };
};
const base0 = insectClips({ face, tail, legs: 4, stride: 12, lift: 8, buzz: 0, hang: true });
const base = Object.fromEntries(Object.entries(base0).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), flick(t, u, c.seconds)) }]));

const clips = {
  ...base,
  // fidget: the flame flares up big, the grub puffs proudly, then it dies back with a little cough
  idle_flare: {
    seconds: 2,
    pose: (t, u) => {
      const up = win(u, 0.1, 0.6, 0.12);
      const cough = Math.sin(TAU * 6 * u) * win(u, 0.65, 0.85, 0.03);
      return merge(base.idle.pose(t, u), {
        flame: { s: [1 + 0.5 * up, 1 + 0.5 * up, 1 + 0.8 * up] },
        body: { r: [-3 * up + 2 * cough, 0, 0] },
        head: { r: [-8 * up + 6 * cough, 0, 0] },
        ...face.pose(cough > 0.2 ? 'squeeze' : 'open'),
      });
    },
  },
};

export default rigDef({ joints, assign, clips, extras: face.extras });
