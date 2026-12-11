// Sumistoat's rig: an upright ink-weasel on its hind legs (the biped template, the short arms held up in front as
// its guard), a paper sash with the seal and a scroll riding on the body, and a long S tail back along the ground and
// up to a brush tip with two ink drops (five links, the drops on the tip). Numbers are scad/sumistoat.scad's (new
// model, 2026-12-10).
import { K, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { bipedClips } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, capD, chainHit, closest, ellD, fold, isAny, near, petalD, side } from './lib/geo.mjs';

const FUR = [0.26, 0.27, 0.41];
const CREAM = [0.93, 0.88, 0.77];
const PAPER = [0.77, 0.69, 0.59];
const SCROLL_END = [0.43, 0.34, 0.31];
const EAR_IN = [0.61, 0.49, 0.44];
const BRUSH = [0.15, 0.12, 0.17];
const INK = [0.15, 0.09, 0.23];

const HEAD = [[[6, 5.8, 5], [0, -3, 34.4]], [[2.9, 3.8, 2.3], [0, -8.2, 32.3]], [[5.4, 4.2, 3.2], [0, -4.6, 31.7]]];
const TORSO = [[[6, 4.8, 6], [0, -1, 22]], [[6.8, 5.8, 6], [0, 0.5, 13]], [[7.5, 6.5, 5], [0, 1.5, 8]]];
const ARM = [[4.6, -2.4, 24], [5, -5.4, 19.6], [3.5, -7.3, 17.4]];
const PAW = [[1.5, 1.6, 1.4], [3.2, -7.8, 16.8]];
const HAUNCH = [[4.5, 5.6, 5.6], [5.4, 1.4, 8.2]];
const EAR = [4.6, -1.6, 38.6];
// the tail: the fur S, the cream band and the brush, as one point list
const TAIL = [[0, 5, 6], [0, 11, 4], [0, 18, 5.5], [0, 22, 10], [0, 21.5, 16], [0, 18, 21], [0, 15.5, 26], [0, 16, 30.5],
  [0, 17.8, 33], [0, 20.5, 34.4], [0, 23.5, 34.8], [0, 26.5, 33], [0, 28, 30.4]];
const TAIL_R = [2.6, 2.4, 2.3, 2.3, 2.2, 2.1, 2.1, 2.2, 2.4, 2.3, 2, 1.2, 0.3];
// tail link index -> joint: the ground run, the rise, the upper S, the cream band, the brush
const LINK = ['tail1', 'tail1', 'tail2', 'tail2', 'tail3', 'tail3', 'tail4', 'tail4', 'tail4', 'tail5', 'tail5', 'tail5'];
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

const eyeL = { side: 'L', at: [3, -7.4, 34.7], size: 1.85, yaw: 30, flat: 0.5 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: FUR });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [5.4, 1.4, 8.2] },
  { name: 'legR', parent: 'root', at: [-5.4, 1.4, 8.2] },
  { name: 'body', parent: 'root', at: [0, 1, 8] },
  { name: 'head', parent: 'body', at: [0, -1.8, 29.5] },
  { name: 'earL', parent: 'head', at: [4.4, -1.4, 37.2] },
  { name: 'earR', parent: 'head', at: [-4.4, -1.4, 37.2] },
  { name: 'armL', parent: 'body', at: ARM[0] },
  { name: 'foreL', parent: 'armL', at: ARM[1] },
  { name: 'handL', parent: 'foreL', at: ARM[2] },
  { name: 'armR', parent: 'body', at: [-ARM[0][0], ARM[0][1], ARM[0][2]] },
  { name: 'foreR', parent: 'armR', at: [-ARM[1][0], ARM[1][1], ARM[1][2]] },
  { name: 'handR', parent: 'foreR', at: [-ARM[2][0], ARM[2][1], ARM[2][2]] },
  { name: 'tail1', parent: 'body', at: TAIL[0] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  { name: 'tail3', parent: 'tail2', at: TAIL[4] },
  { name: 'tail4', parent: 'tail3', at: TAIL[6] },
  { name: 'tail5', parent: 'tail4', at: TAIL[9] },
  ...face.joints,
];

function assign(c, rgb) {
  const f = fold(c);
  const S = side(c);
  if (isAny(rgb, [BRUSH, INK], 0.03) && c[1] > 18) return 'tail5';
  if (near(rgb, INK, 0.03)) return f[2] > 10 ? `hand${S}` : `leg${S}`;   // the claws
  if (isAny(rgb, [PAPER, SCROLL_END], 0.03)) return 'body';               // the sash, the knot and the scroll
  if (near(rgb, EAR_IN, 0.03)) return `ear${S}`;
  if (near(rgb, CREAM, 0.03) && c[1] > 10) return chainHit(c, TAIL, TAIL_R).i >= 9 ? 'tail5' : 'tail4';
  if (near(rgb, CREAM, 0.03) && c[2] > 36.6 && f[0] > 3.2) return `ear${S}`;
  if (!isAny(rgb, [FUR, CREAM], 0.03)) return c[2] > 29 ? 'head' : 'body';   // eyes, nose, mouth; the seal
  const t = chainHit(c, TAIL, TAIL_R);
  const j = closest([
    [`ear${S}`, f[2] > 36 ? petalD(f, [2.3, 1, 2.5], EAR, [-6, 24, 10]) * 0.98 : 9],
    ['head', blobD(c, HEAD)],
    ['body', Math.min(blobD(c, TORSO), capD(c, [0, -2.2, 30], [0, -1, 24], 4.2, 4.8))],
    [`arm${S}`, capD(f, ARM[0], ARM[1], 1.9, 1.5)],
    [`fore${S}`, capD(f, ARM[1], ARM[2], 1.5, 1.3)],
    [`hand${S}`, ellD(f, ...PAW)],
    [`leg${S}`, Math.min(ellD(f, ...HAUNCH), capD(f, [5, 2.5, 5], [4.8, 2.6, 2], 2.2, 1.6),
      blobD(f, [[[1.7, 1.8, 1.3], [4.7, 2.4, 1.3]], [[1.6, 1.5, 1.1], [4.8, -4.6, 1.1]]]))],
    [LINK[t.i], t.d],
  ]);
  return j === 'body' && c[2] > 29.6 ? 'head' : j;
}

const clips = {
  ...bipedClips({
    face, tail, hipH: 8.2, stride: 20, guard: true, armSwing: 8,
    punch: { arm: [-40, 0, 0], fore: [-20, 0, 0] },
    cheer: { arm: [-120, 30, 0], fore: [40, 0, 0] },
  }),

  // fidget: it flicks the brush tail up over its head and writes a quick stroke in the air, eyes narrowed in focus
  idle_write: {
    seconds: 2.6,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.95, 0]]);
      const stroke = win(u, 0.22, 0.74, 0.05);
      const s = osc(u, 3) * stroke;
      return merge({
        body: { r: [-3 * up, 0, 4 * s] },
        head: { r: [-10 * up, 0, -6 * s] },
        tail2: { r: [10 * up, 0, 0] },
        tail3: { r: [16 * up, 0, 10 * s] },
        tail4: { r: [24 * up, 0, 18 * s] },
        tail5: { r: [20 * up, 0, 22 * osc(u, 3, 0.1) * stroke] },
        ...both('arm', { r: [-6 * up, 0, 0] }),
        ...face.pose('open', 0.35 * up + blinks(u, [[0.86, 0.9]])),
      });
    },
  },

  // fidget: it pats the scroll at its hip and looks down at the seal on its chest, pleased ^ ^
  idle_scroll: {
    seconds: 2.2,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
      const pat = Math.max(0, osc(u, 4)) * win(u, 0.15, 0.7, 0.05);
      const proud = win(u, 0.5, 0.85, 0.05);
      return merge({
        head: { r: [18 * look, 0, 8 * look] },
        armL: { r: [12 * look + 10 * pat, 10 * look, 0] },
        foreL: { r: [-10 * pat, 0, 0] },
        ...both('ear', { r: [-8 * proud, 0, 0] }),
        ...face.pose(proud > 0.4 ? 'happy' : 'open'),
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
