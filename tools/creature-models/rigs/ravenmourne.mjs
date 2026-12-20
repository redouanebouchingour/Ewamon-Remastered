// Ravenmourne's rig: a tall raven wrapped in its feather cloak (the body), the wings hanging like a cape at its sides,
// a violet hood (game stance: looking straight ahead) with the bone plague mask inside, a gold chain with swinging charms and
// dark legs under the hem. The mask's eyes blink under dark lids (eyeKit) and flare by scaling (gemL / gemR).
// Numbers are scad/ravenmourne.scad's (the sprite-match model, 2026-12).
import { withFly } from './lib/fly.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, ell, inFrame, limb } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { closest, isAny, near, plateD, side, subFrame } from './lib/geo.mjs';

const LEG = [[0.20, 0.19, 0.22], [0.36, 0.35, 0.37]];
const CHARM = [[0.85, 0.65, 0.30], [0.55, 0.40, 0.18], [0.46, 0.19, 0.64], [0.80, 0.55, 0.95]];
const EYE = [[0.98, 0.97, 0.98], [0.46, 0.19, 0.64], [0.80, 0.55, 0.95], [1, 1, 1]];
const SOCKET = [0.06, 0.05, 0.07];

// the head block: translate(H) rotate([0, 0, HR]) headLocal(), HR = 0 since the game-stance pass (2026-12-10)
const HF = subFrame([0.6, 1.5, 31], [0, 0, 0]);
const eyeL = { side: 'L', at: [2.8, -5.5, -0.2], size: 1.6, yaw: 30, frame: HF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: SOCKET });
const GEM_L = HF.world(eyeL.at);
const GEM_R = HF.world([-eyeL.at[0], eyeL.at[1], eyeL.at[2]]);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [3.2, 0.8, 7.5] },
  { name: 'legR', parent: 'root', at: [-3.2, 0.8, 7.5] },
  { name: 'body', parent: 'root', at: [0, 1, 4] },
  { name: 'head', parent: 'body', at: [0.6, 1.5, 25] },
  { name: 'gemL', parent: 'head', at: GEM_L },
  { name: 'gemR', parent: 'head', at: GEM_R },
  { name: 'charm', parent: 'body', at: [-0.4, -5.6, 22.6] },
  { name: 'wingL', parent: 'body', at: [4.0, 1.5, 25] },
  { name: 'wingR', parent: 'body', at: [-4.6, 1.5, 24.5] },
  ...face.joints,
];

// the cape plates (sheet x - 0.75, divided by 0.866) at y 1.5
const wx = (pts) => pts.map(([x, z]) => [(x - 0.75) / 0.866, z]);
const NEAR = wx([[2.4, 25.6], [4.5, 27.7], [8.7, 24.8], [7.4, 24.1], [10.7, 20.8], [9.1, 20.1], [12, 15.2], [10.5, 15.6],
  [12.3, 11.9], [10, 12.3], [13.1, 7.9], [10.3, 7.9], [14.1, 4.1], [10.5, 4.7], [11.4, 2.9], [7.2, 5], [7.8, 3],
  [3.4, 7.4], [3, 12]]);
const FAR = wx([[-3.4, 25.6], [-6.2, 24.7], [-10, 21.2], [-8.7, 20.5], [-12.4, 15.9], [-11.6, 15.2], [-14, 9.2],
  [-12.4, 10.5], [-13.5, 5.8], [-11.1, 7.9], [-10.6, 6.7], [-9.1, 9.6], [-8.2, 7.9], [-6.2, 9], [-5.1, 6.5], [-4, 12]]);
const capeD = (pts) => (c) => plateD([c[0], c[1] - 1.5, c[2]], pts, 2.4);

const headTest = inFrame(HF, any(ell([6.4, 7.4, 7.0], [0, -0.8, 0.4]), limb([0, 1.2, 5], [0, 3.6, 9.4], 3.2, 0.4),
  limb([0, 4, 0], [0, 7.8, 0], 3, 0.3), ell([3.9, 4.0, 3.8], [0, -3.6, 0.4]), limb([0, -5.4, -1.4], [0, -11, -7.2], 2.4, 0.35)));
// the cloak's cone (the scad's lathe profile) grown by the feather tiers' flare (polish 2026-12-10)
const BODY_R = [[4.5, 2], [5, 6.6], [7, 7.6], [10, 7.6], [14, 7.2], [18, 6.4], [22, 5.4], [25, 4.4], [27.5, 3.4]];
const bodyR = (z) => {
  if (z <= BODY_R[0][0]) return BODY_R[0][1];
  for (let i = 1; i < BODY_R.length; i++) {
    const [z1, r1] = BODY_R[i], [z0, r0] = BODY_R[i - 1];
    if (z <= z1) return r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
  }
  return BODY_R[BODY_R.length - 1][1];
};
const tiers = (c) => (c[2] > 1.5 && c[2] < 24 ? Math.hypot(c[0], c[1] - 0.6) / (bodyR(Math.max(c[2], 5)) + 2.2) : Infinity);
const bodyTest = any(ell([7.9, 7.9, 6], [0, 0.6, 7]), ell([7.4, 7.4, 6], [0, 0.6, 13]), ell([6, 6, 6], [0, 0.6, 19]),
  ell([4.6, 4.6, 4], [0, 0.6, 25]), tiers);

function assign(c, rgb) {
  const S = side(c);
  if (isAny(rgb, LEG, 0.03) && c[2] < 9) return `leg${S}`;
  if (isAny(rgb, EYE, 0.03) && c[2] > 27) return c[0] >= 0.6 ? 'gemL' : 'gemR';
  if (isAny(rgb, CHARM, 0.03) && c[1] < 0 && c[2] < 21.6) return 'charm';
  if (near(rgb, SOCKET, 0.02) && c[2] > 24) return 'head';
  return closest([['head', headTest(c)], ['body', bodyTest(c)], ['wingL', capeD(NEAR)(c)], ['wingR', capeD(FAR)(c)]]);
}

// the eyes: the template's faces close the dark lids; the gems flare bigger; the charms swing
const gems = (k) => ({ gemL: { s: k }, gemR: { s: k } });
const swing = (a, cycles, u, ph = 0) => ({ charm: { r: [0, 0, a * osc(u, cycles, ph)] } });

const base = birdClips({
  face, flapUp: 45,
  add: {
    idle: (t, u) => swing(4, 1, u),
    walk: (t, u) => merge(swing(10, 1, u, 0.2), { charm: { r: [8, 0, 0] } }),
    windup: (t, u) => gems(1 + 0.3 * smooth(u)),
    lunge: (t, u) => merge(gems(1.3), swing(12, 1, u)),
    hurt: (t, u) => swing(16, 2, u),
    faint: (t, u) => swing(10, 1.5, u),
    celebrate: (t, u) => merge(gems(1.2), swing(14, 2, u)),
  },
});

const clips = {
  ...base,

  // fidget: throws its wings wide like a cape, the gems flare, then wraps them back round itself
  idle_cloak: {
    seconds: 2.6,
    pose: (t, u) => {
      const open = K(u, [[0, 0], [0.22, 1], [0.6, 1], [0.8, 0]]);
      return merge({
        body: { r: [-4 * open, 0, 0] },
        head: { r: [-8 * open, 0, 0] },
        wingL: { r: [0, -55 * open, -10 * open] },
        wingR: { r: [0, 55 * open, 10 * open] },
      }, gems(1 + 0.35 * open), swing(6, 2, u));
    },
  },

  // fidget: three slow, deep caws: the masked head bows and rises, the pendant jolting each time
  idle_caw: {
    seconds: 2.4,
    pose: (t, u) => {
      const caw = Math.max(0, Math.sin(TAU * 3 * ((u - 0.1) / 0.75))) * win(u, 0.1, 0.85, 0.04);
      return merge({
        body: { r: [6 * caw, 0, 0] },
        head: { r: [-14 * caw, 0, 0] },
        wingL: { r: [0, -10 * caw, 0] },
        wingR: { r: [0, 10 * caw, 0] },
      }, gems(1 + 0.2 * caw), swing(8, 3, u));
    },
  },
};
delete clips.idle_preen;
delete clips.idle_flap;

// Ewa Utopia's free flight: the wing beat it loops in the air (lib/fly.mjs)
export default withFly(rigDef({ joints, assign, extras: face.extras, clips }), { wingRest: [0, -45, 0], up: 32, down: 38, beats: 3, seconds: 1.2, pitch: 16 });
