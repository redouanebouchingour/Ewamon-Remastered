// Umbrit's rig: a small hooded shade, a bell cloak with a zigzag hem, a pointed hood tip (the template's wisp chain),
// a shield-shaped void face with two round white eyes and thin twig arms. Game stance: the hood faces -Y straight on
// (its own frame, no turn), the cloak billows back and the arms are mirrored. The lids are void-dark ellipsoids that
// close over the eyes; their strokes are drawn in the eyes' white. Numbers are scad/umbrit.scad's.
import { K, TAU, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { eyeKit } from './lib/face.mjs';
import { floaterClips } from './lib/floater.mjs';
import { capD, chainHit, closest, ellD, isAny, near, subFrame } from './lib/geo.mjs';

const HOOD = [0.27, 0.24, 0.29];
const HOOD_LT = [0.35, 0.34, 0.38];
const VOID = [0.12, 0.09, 0.15];
const RIM = [0.05, 0.04, 0.07];
const EYE = [0.85, 0.89, 0.89];
const TWIG = [0.15, 0.12, 0.17];

const HF = subFrame([0, -1.4, 30.4], [0, 0, 0]);           // the hood's frame (scad headFrame)
const TIP = [[0, 2.4, 7.2], [0.2, 6.6, 9.4], [0.5, 10.8, 8]];
const TIP_R = [3, 1.5, 0.45];
const wisp = TIP.slice(0, -1).map((_, i) => `wisp${i + 1}`);

const ARM_L = [[7.4, 0.4, 18.2], [11, -0.2, 16.2], [12.2, -0.8, 11.6]];
const ARM_R = ARM_L.map(([x, y, z]) => [-x, y, z]);

const eyes = [
  { side: 'L', at: [3.1, -7.15, -2.3], size: 1.4, flat: 0, yaw: 8, frame: HF },
  { side: 'R', at: [-3.1, -7.15, -2.3], size: 1.4, flat: 0, yaw: -8, frame: HF },
];
const face = eyeKit({ eyes, skin: VOID, ink: EYE });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0.8, 9] },
  { name: 'head', parent: 'body', at: [0, -0.7, 22] },
  { name: 'armL', parent: 'body', at: ARM_L[0] },
  { name: 'handL', parent: 'armL', at: ARM_L[1] },
  { name: 'armR', parent: 'body', at: ARM_R[0] },
  { name: 'handR', parent: 'armR', at: ARM_R[1] },
  ...wisp.map((name, i) => ({ name, parent: i === 0 ? 'head' : wisp[i - 1], at: HF.world(TIP[i]) })),
  ...face.joints,
];

function assign(c, rgb) {
  // the cloak's dark folds share the void's colour: only the ones in the hood are the face
  if (isAny(rgb, [VOID, RIM, EYE], 0.02)) return ellD(HF.local(c), [10.5, 10, 10.5]) < 1 ? 'head' : 'body';
  if (near(rgb, TWIG, 0.015)) {
    const arm = (A, S) => [
      [`arm${S}`, capD(c, A[0], A[1], 0.6, 0.5)],
      [`hand${S}`, Math.min(capD(c, A[1], A[2], 0.5, 0.45), ellD(c, [1.6, 1.4, 2.4], [A[2][0], A[2][1], A[2][2] - 1.2]))],
    ];
    return closest([...arm(ARM_L, 'L'), ...arm(ARM_R, 'R')]);
  }
  if (near(rgb, HOOD, 0.02) || near(rgb, HOOD_LT, 0.02)) {
    const h = HF.local(c);
    const w = chainHit(h, TIP, TIP_R);
    // the drooping end is a thin hull of few long triangles: everything of the tip behind the bend is wisp2
    if (w.d < 1.6 && h[1] > 7.6) return wisp[1];
    return closest([
      ['head', ellD(h, [9.3, 8.6, 9.3])],
      [wisp[w.i], w.d * 1.05],
    ]);
  }
  return 'body';                                                  // the cloak, its hem, folds, flaps and wisps
}

const base = floaterClips({ face, wisp, bob: 0.8 });

const clips = {
  ...base,

  // fidget: peeks out from the hood, the hood shrinking down shyly, then a little wave of a twig hand
  idle_shy: {
    seconds: 2.6,
    pose: (t, u) => {
      const hide = K(u, [[0, 0], [0.15, 1], [0.45, 1], [0.6, 0]]);
      const wave = win(u, 0.55, 0.9, 0.06);
      const wv = Math.sin(TAU * 3 * u);
      return merge({
        ...face.pose(hide > 0.6 ? 'shut' : 'open', 0),
        body: { p: [0, 0, 0.6 - 0.5 * hide], s: [1, 1, 1 - 0.05 * hide] },
        head: { r: [14 * hide, 0, 10 * wave] },
        ...both('arm', { r: [0, 12 * hide, -20 * hide] }),
        armL: { r: [0, -60 * wave, 0] },
        handL: { r: [0, -20 * wv * wave, 0] },
      }, Object.fromEntries(wisp.map((n, i) => [n, { r: [12 * hide, 0, 4 * osc(u, 2, -0.1 * i)] }])));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
