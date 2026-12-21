// Hyoryu's rig: an ice serpent dragon rearing up out of a figure-eight coil, the tail rising behind the coil into a
// crescent ice blade, crystal-feather wings off the shoulders, small clawed forearms held forward and a maned head.
// Numbers are scad/hyoryu.scad's (game stance 2026-12-09: built straight in the scad frame, the head facing -Y, the
// coil running front to back): the head is its translate(HC) rotate([22, 0, 0]) scale(1.2) block (H). Hyoryu Majin
// shares the body and passes its own colours (hyoryu_majin.mjs).
import { both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { withFly } from './lib/fly.mjs';
import { blobD, capD, chainHit, closest, isAny, subFrame } from './lib/geo.mjs';
import { serpentClips } from './lib/serpent.mjs';

// polish 2026-12-10: the loop leans out to +X and the tail sweeps out to -X into the blade beside the body
const SP = [[0, -3.4, 28.0], [0, -2.4, 25.0], [0, -2.6, 21.5], [0, -3.4, 18.0], [0, -3.0, 13.0], [0, -1.4, 8.5],
  [0.5, 1.0, 4.8], [1.4, 4.4, 2.8], [2.9, 8.6, 2.7], [4.9, 12.4, 4.3], [6.6, 14.8, 8.0], [6.9, 13.6, 11.6],
  [5.0, 10.0, 12.6], [1.8, 6.4, 11.3], [-1.9, 3.8, 8.4], [-4.6, 2.8, 4.6], [-6.2, 4.0, 1.8], [-7.6, 7.4, 1.6],
  [-8.8, 10.6, 1.6], [-10.6, 11.6, 2.0], [-12.6, 10.2, 3.4], [-13.8, 8.0, 5.4], [-14.2, 6.4, 7.8]];
const SR = [2.1, 2.4, 3.2, 3.7, 3.7, 3.5, 3.1, 2.75, 2.65, 2.45, 2.2, 1.9, 1.7, 1.65, 1.6, 1.7, 1.75, 1.6, 1.5, 1.4,
  1.25, 1.1, 1.0];
const AL = [[2.4, -4.6, 19.0], [3.6, -6.6, 15.4], [2.7, -8.8, 17.8], [2.5, -9.3, 18.7]];   // left arm (+X)
const AR = AL.map(([x, y, z]) => [-x, y, z]);
const HC = [0, -4.4, 29.8];
const H = subFrame(HC, [22, 0, 0], 1.2);
const HEAD = [[[1.9, 1.8, 1.75], [0, 0.4, 0.15]], [[1.55, 1.4, 1.35], [0, -1.6, -0.1]], [[1.15, 1.3, 0.95], [0, -3.6, -0.3]],
  [[0.85, 0.6, 0.72], [0, -5.1, -0.25]]];
const spine = ['spine1', 'spine2', 'neck'];
const tail = ['tail1', 'tail2'];

export const HYORYU = {
  body: [0.5, 0.83, 0.9],
  wing: [[0.6, 0.88, 0.98], [0.82, 0.97, 1], [0.7, 0.84, 1], [0.93, 1, 1], [0.3, 0.68, 0.8]],
  mane: [[0.99, 0.99, 0.99], [0.74, 0.88, 0.94]],
  head: [[0.3, 0.55, 0.74], [0.16, 0.28, 0.46], [0.66, 0.92, 0.97], [0.7, 0.95, 0.97], [0.88, 1, 0.96], [0.6, 0.95, 1], [0.95, 1, 1]],
};

// the chain link a body triangle sits on: neck and chest up front, the coil on the root, the tail tip behind
function linkJoint({ i }) {
  if (i === 0) return 'neck';
  if (i <= 2) return 'spine2';
  if (i <= 4) return 'spine1';
  if (i >= 21) return 'tail2';
  if (i >= 19) return 'tail1';
  return 'root';
}

export function hyoryuRig(col) {
  const eyeL = { side: 'L', at: [1.4, -1.9, 0.4], size: 0.72, yaw: 40, flat: 0.4, frame: H };
  const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: col.body });
  const wingRoot = (s) => [s * 2.2, 0.4, 20.3];

  const joints = [
    { name: 'root', at: [0, 6, 0] },
    { name: 'spine1', parent: 'root', at: SP[5] },
    { name: 'spine2', parent: 'spine1', at: SP[3] },
    { name: 'neck', parent: 'spine2', at: SP[1] },
    { name: 'head', parent: 'neck', at: [0, -3.4, 28.4] },
    { name: 'wingL', parent: 'spine2', at: wingRoot(1) },
    { name: 'wingR', parent: 'spine2', at: wingRoot(-1) },
    { name: 'armL', parent: 'spine2', at: AL[0] },
    { name: 'foreL', parent: 'armL', at: AL[1] },
    { name: 'armR', parent: 'spine2', at: AR[0] },
    { name: 'foreR', parent: 'armR', at: AR[1] },
    { name: 'tail1', parent: 'root', at: SP[19] },
    { name: 'tail2', parent: 'tail1', at: SP[21] },
    ...face.joints,
  ];

  function assign(c, rgb) {
    const [x, y, z] = c;
    const S = x >= 0 ? 'L' : 'R';
    // the crescent blade and its barb, the tail tip (the far wing's feathers and icicles reach out over it)
    if (x < -12.6 && y > 3.5 && y < 9.6 && z < 23 && !isAny(rgb, col.wing)) return 'tail2';
    const hit = chainHit(c, SP, SR);
    const headD = blobD(H.local(c), HEAD);
    // the feathers and the wing arm (the vein colour also paints the belly scutes)
    if (isAny(rgb, col.wing) && z > 14 && hit.d > 1.25 && headD > 1.3) return `wing${S}`;
    // the mane: its front over the back of the head turns with the head, the rest rides the neck
    if (isAny(rgb, col.mane)) return y < 0.2 && z > 28.5 ? 'head' : 'neck';
    // horns, the head fins, the eyes (the claws share the horn's navy, but sit low and forward)
    if (isAny(rgb, col.head) && z > 25) return 'head';
    // the open claws in front of the hands
    if (y < -8.6 && z < 23 && Math.abs(x) > 0.5) return `fore${S}`;
    const arm = (A) => [capD(c, A[0], A[1], 1.3, 1.15), Math.min(capD(c, A[1], A[2], 1.15, 0.95), capD(c, A[2], A[3], 0.95, 0.95) * 0.8)];
    const [aL, fL] = arm(AL);
    const [aR, fR] = arm(AR);
    return closest([['head', headD], ['armL', aL], ['foreL', fL], ['armR', aR], ['foreR', fR], [linkJoint(hit), hit.d]]);
  }

  // the crystal wings stir with the body (they reach up and out: ry < 0 tips the left one further out)
  const wings = (spread, beat = 0) => both('wing', { r: [-4 * spread, -10 * spread - beat, 0] });
  const base = serpentClips({
    face, spine, tail,
    add: {
      idle: (t, u) => wings(0, 3 * osc(u, 2)),
      walk: (t, u) => wings(0.2, 5 * osc(u, 2)),
      windup: (t, u) => wings(Math.min(1, u / 0.8)),
      lunge: (t, u) => wings(1 - u, -8 * win(u, 0.3, 0.6, 0.1)),
      hurt: (t, u) => wings(0.6 * win(u, 0, 1, 0.1), 6 * Math.sin(Math.PI * 10 * u) * (1 - u)),
      faint: (t, u) => wings(-0.6 * Math.min(1, u / 0.7)),
      celebrate: (t, u) => wings(0.8, 14 * osc(u, 3)),
      enter: (t, u) => wings(win(u, 0.4, 0.9, 0.12)),
    },
  });

  const clips = {
    ...base,

    // fidget: spreads the crystal wings wide, holds them up to the light, folds them back with a shiver
    idle_spread: {
      seconds: 2.6,
      pose: (t, u) => {
        const open = win(u, 0.12, 0.72, 0.14);
        const sh = Math.sin(Math.PI * 2 * 8 * u) * win(u, 0.72, 0.92, 0.03);
        return merge({
          spine2: { r: [-3 * open, 0, 0] },
          neck: { r: [-4 * open, 0, 0] },
          head: { r: [-6 * open, 0, 0] },
          ...face.pose(open > 0.6 ? 'happy' : 'open', blinks(u, [[0.94, 0.98]])),
        }, wings(1.6 * open, 6 * sh));
      },
    },
  };

  return rigDef({ joints, assign, extras: face.extras, clips });
}

// Ewa Utopia's free flight (2026-12-21): the crystal wings beat slow and wide in the air (lib/fly.mjs; a serpent has no
// body or legs to tuck, so the wings, the head and the tail carry it). Hyoryu Majin is a battle form: it never flies.
export default withFly(hyoryuRig(HYORYU), { up: 30, down: 26, beats: 2, seconds: 1.8, pitch: 6, tail: tail });
