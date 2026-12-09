// Serpyre's rig: a sea serpent rearing up out of its coil, a frost ruff, a snouted head in profile with a separate lower
// jaw, small clawed arms and a finned tail tip. Numbers are scad/serpyre.scad's; the head is the scad's
// translate(HEAD_P) rotate([0, 0, HEAD_RZ]) block (H), its jaw a hinged sub-block inside it.
import { rigDef } from './lib/anim.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, chainHit, closest, ellD, isAny, near, plateD, subFrame } from './lib/geo.mjs';
import { serpentClips } from './lib/serpent.mjs';

const GREENS = [[0.17, 0.47, 0.39], [0.09, 0.33, 0.33], [0.3, 0.6, 0.47]];
const BELLY = [0.8, 0.85, 0.6];
const BELLY_DK = [0.61, 0.67, 0.48];
const HEAD_ONLY = [[0.23, 0.4, 0.66], [0.16, 0.25, 0.44], [0.34, 0.56, 0.86], [1.0, 0.7, 0.28], [1.0, 0.84, 0.45], [0.6, 0.4, 0.16],
  [0.9, 0.16, 0.12]];   // mane (3 blues), horn (3 oranges), red eyes
const RUFF = [[0.88, 0.95, 0.97], [0.62, 0.77, 0.86]];
const CLAW = [0.8, 0.88, 0.94];
const INK = [0.03, 0.08, 0.09];

const HEAD_P = [-2.54, -2, 29.5];
const H = subFrame(HEAD_P, [0, 0, -55], 1);
// the jaw block: translate([0, 0.5, -2.2]) rotate([-9, 0, 0]) translate([0, -0.5, 2.2]) inside H
const J = subFrame([0, 0.5, -2.2], [-9, 0, 0], 1);
const jawLocal = (h) => { const q = J.local(h); return [q[0], q[1] + 0.5, q[2] - 2.2]; };
const SKULL = [[[2.9, 3.4, 3.5], [0, -0.4, 0.6]], [[0.95, 0.95, 0.95], [1.3, -4.8, 1.2]], [[0.95, 0.95, 0.95], [-1.3, -4.8, 1.2]],
  [[0.95, 0.95, 0.95], [1.35, -4.8, -1.3]], [[0.95, 0.95, 0.95], [-1.35, -4.8, -1.3]],
  [[0.9, 0.9, 0.9], [1.05, -9.4, 0.65]], [[0.9, 0.9, 0.9], [-1.05, -9.4, 0.65]],
  [[0.9, 0.9, 0.9], [1.1, -9.4, -1.15]], [[0.9, 0.9, 0.9], [-1.1, -9.4, -1.15]],
  [[2.2, 4.2, 1.95], [0, -6.4, -0.2]]];   // the last one stands in for the hull between the snout corners
const JAW = [[[1.9, 2.2, 1.2], [0, -1.8, -3.0]], [[1.3, 1.3, 0.7], [0, -6.8, -3.0]]];

const COIL = [];
for (let a = -100; a <= 230; a += 30) COIL.push([7.5 * Math.cos((a * Math.PI) / 180) + 1.5, 6 * Math.sin((a * Math.PI) / 180) + 2.5, 3.8 + 0.01 * (a + 100)]);
const COIL_R = COIL.map((_, i) => 3.8 - i * 0.1);
const TAIL = [[9, 2.5, 6], [10.2, 4, 9], [8.9, 4, 12.5], [9.9, 4, 16], [11.4, 4, 19.5]];
const TAIL_R = [3, 1.9, 1.3, 1.15, 0.9];
const FIN = [[12.9, 27.4], [14.5, 24.6], [13.8, 23.5], [14.5, 19.5], [13.4, 17.3], [11.6, 17.3], [11.3, 19.3], [10.2, 20.2], [10.2, 22.7], [11.4, 23.0]];
const FINF = subFrame([0, 0, 0], [0, 0, 30], 1);   // pp(): rotate([0, 0, 30]) translate([0, d, 0])
const BODY = [[-5.2, -3, 4.6], [-6.6, -3, 10], [-5, -3, 15], [-3.2, -2.5, 19.5], [-2.1, -2, 24], [-2.4, -1.6, 27.5]];
const BODY_R = [4.6, 4.2, 3.7, 3.0, 2.7, 2.6];
const ARM_R = [[-6.8, -4.2, 17], [-10.1, -5.5, 18.3], [-11.3, -6, 16.6]];
const ARM_L = [[-1.2, -4.6, 16.5], [4.6, -6, 17.4], [6.9, -7, 15.9]];
const ARM_RS = [1.1, 0.95, 0.85];
const spine = ['spine1', 'spine2', 'neck'];
const tail = ['tail1', 'tail2', 'tail3'];

const eyeL = { side: 'L', at: [2.45, -2.3, 0.95], size: 1.5, yaw: 90, squash: 0.75, frame: H };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: GREENS[0] });

const joints = [
  { name: 'root', at: [1.5, 2.5, 0] },
  { name: 'spine1', parent: 'root', at: BODY[1] },
  { name: 'spine2', parent: 'spine1', at: BODY[2] },
  { name: 'neck', parent: 'spine2', at: BODY[3] },
  { name: 'head', parent: 'neck', at: H.world([0, 0.8, -2.6]), rot: [0, 0, -55] },
  { name: 'jaw', parent: 'head', at: H.world([0, 0.5, -2.2]), rot: [0, 0, -55] },
  { name: 'armL', parent: 'spine2', at: ARM_L[0] },
  { name: 'foreL', parent: 'armL', at: ARM_L[1] },
  { name: 'armR', parent: 'spine2', at: ARM_R[0] },
  { name: 'foreR', parent: 'armR', at: ARM_R[1] },
  { name: 'tail1', parent: 'root', at: TAIL[1] },
  { name: 'tail2', parent: 'tail1', at: TAIL[2] },
  { name: 'tail3', parent: 'tail2', at: TAIL[3] },
  ...face.joints,
];

function assign(c, rgb) {
  const h = H.local(c);
  const headD = blobD(h, SKULL);
  const jawD = blobD(jawLocal(h), JAW);
  const armR = chainHit(c, ARM_R, ARM_RS);
  const armL = chainHit(c, ARM_L, ARM_RS);
  const arm = armL.d < armR.d ? ['L', armL] : ['R', armR];
  if (isAny(rgb, HEAD_ONLY)) return 'head';
  if (isAny(rgb, RUFF)) return 'neck';
  if (near(rgb, CLAW)) return headD < 2.5 ? 'head' : `fore${arm[0]}`;   // the fangs ride the upper jaw
  if (near(rgb, INK)) return jawD < 1.1 ? 'jaw' : 'head';                 // mouth, nostrils, eye sockets
  if (near(rgb, BELLY) && jawD < 1.15) return 'jaw';
  const coil = Math.min(chainHit(c, COIL, COIL_R).d, near(rgb, BELLY_DK) && c[2] < 6 ? 0.9 : 9);
  const tl = chainHit(c, TAIL, TAIL_R);
  const f = FINF.local(c);
  const fin = plateD([f[0], f[1] + 2.3, f[2]], FIN, 1.4);
  const bd = chainHit(c, BODY, BODY_R);
  const bodyAt = bd.i < 1 ? 'root' : bd.i < 4 ? spine[bd.i - 1] : 'neck';
  return closest([
    ['root', coil],
    [tl.i === 0 ? 'root' : `tail${Math.min(tl.i, 3)}`, tl.d],
    ['tail3', fin],
    [bodyAt, isAny(rgb, [BELLY, BELLY_DK]) ? bd.d * 0.9 : bd.d],
    ['head', headD * 0.97],
    ['jaw', jawD],
    [arm[1].i === 0 ? `arm${arm[0]}` : `fore${arm[0]}`, arm[1].d],
  ]);
}

const clips = serpentClips({ face, spine, tail });

export default rigDef({ joints, assign, extras: face.extras, clips });
