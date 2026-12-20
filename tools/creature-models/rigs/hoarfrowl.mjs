// Hoarfrowl's rig: a standing snowy owl with feather-tuft ears, long wings hanging in front of its sides, a short
// tail fan and a curl of frosty breath off its beak. Numbers are scad/hoarfrowl.scad's.
import { withFly } from './lib/fly.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, ell, limb, pair, petal, pick, plate, ppFrame, slab, inFrame } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { near, rot, subFrame } from './lib/geo.mjs';

const WHITE = [0.93, 0.97, 0.98];
const NAVY = [0.24, 0.25, 0.41];
const FROST = [0.78, 0.9, 0.97];

// the head: a superellipse lathe squeezed to 0.88 front to back
const HZ = 29.8;
function headD([x, y, z]) {
  const t = (z - HZ) / 7.4;
  const e = t < 0 ? 2.3 : 2.8;
  return ((Math.hypot(x, y / 0.88) / 9.3) ** e + Math.abs(t) ** e) ** (1 / e);
}
const WING = [[4.5, 23.4], [6.5, 23.7], [9, 23.2], [10.7, 21.5], [12.3, 19], [13.5, 16.5], [14.2, 13], [15.3, 10], [14.8, 7.5],
  [14.2, 1.7], [12.5, 3.0], [10.5, 3.0], [8, 3.5], [6.6, 4.8], [6.5, 7], [5, 12], [3.3, 14.5], [2.7, 16], [2.5, 18.5], [3, 21]];
// wingFrame(): rotate([0, 0, 38]) translate([-1, -7, 0])
const WING_F = subFrame(rot([0, 0, 38], [-1, -7, 0]), [0, 0, 38]);
const PP = ppFrame(0);
// the ear tufts: flat feather blades, earFrame() = translate(EAR_T) rotate(EAR_R)
const EAR = [[-2.4, -1.5], [-2.2, 2.0], [-1.3, 5.0], [-0.4, 7.6], [0.9, 5.4], [2.0, 6.6], [4.6, 9.4], [4.3, 6.8], [4.5, 3.4],
  [4.2, -1.5]];
const EAR_T = [4.6, -1.6, 33.0];
const EAR_F = subFrame(EAR_T, [-14, 16, 14]);
const BREATH = [[-6.8, -6.5, 23.9, 1.2], [-8.6, -6.3, 23.9, 1.9], [-11.0, -6.1, 24.0, 2.1], [-13.2, -5.9, 25.0, 1.8],
  [-14.6, -5.6, 26.8, 1.4], [-14.2, -5.4, 28.4, 1.15], [-12.8, -5.1, 29.2, 1.0], [-11.7, -4.9, 30.3, 0.8], [-12.1, -4.7, 31.4, 0.55]];

// the eyes sit on the head's surface: rim 2.2 x 0.9 x 2.15
const face = eyeKit({
  eyes: [
    { side: 'L', at: [5.85, -5.85, 27.7], size: 2.2, yaw: 34, flat: 0.41, squash: 0.55 },
    { side: 'R', at: [-2.05, -7.6, 27.7], size: 2.2, yaw: -10, flat: 0.41, squash: 0.55 },
  ],
  skin: WHITE,
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [4.5, -1.2, 4.5]),
  { name: 'body', parent: 'root', at: [0, 0, 4] },
  { name: 'head', parent: 'body', at: [0, 0, 22] },
  ...pair('ear*', 'head', EAR_T),
  { name: 'breath', parent: 'head', at: PP.world(BREATH[0].slice(0, 3)) },
  ...pair('wing*', 'body', [7.5, -3, 22]),
  { name: 'tail1', parent: 'body', at: [0, 6.5, 5.5] },
  ...face.joints,
];

const parts = [
  ['leg*', ell([2.6, 2.6, 2.9], [4.54, -1.21, 3.6])],
  ['body', ell([8, 7.5, 10.5], [0, 0, 12.5])],
  ['head', any(headD, limb([0.5, -7.1, 25.7], [0.6, -8.1, 23.7], 1.25, 0.3))],
  ['ear*', inFrame(EAR_F, plate(EAR, 1.6))],
  ['wing*', inFrame(WING_F, slab(WING, 3.6, 1.4))],
  ['tail1', any(...[-25, 0, 25].map((a) => petal([1.6, 0.9, 4], [Math.sin((a * Math.PI) / 180) * 2.2, 7.2, 4.5], [-50, a, 0])))],
];

function assign(c, rgb) {
  if (near(rgb, FROST)) return 'breath';
  if (near(rgb, NAVY)) return c[2] < 4 ? (c[0] >= 0 ? 'legL' : 'legR') : 'head';
  return pick(c, parts);
}

// the breath curls and fades in and out; the ear tufts twitch
const puff = (u, cycles = 1, amp = 1) => {
  const k = 0.85 + 0.15 * amp * osc(u, cycles);
  return { breath: { s: [k, k, k], r: [0, 0, 6 * amp * osc(u, cycles, 0.25)] } };
};
const ears = (amp, cycles, u) => ({ earL: { r: [0, -amp * osc(u, cycles), 0] }, earR: { r: [0, amp * osc(u, cycles, 0.15), 0] } });

const clips = birdClips({
  face, tail: ['tail1'], flapUp: 45,
  add: {
    idle: (t, u) => merge(puff(u, 2), ears(3, 2, u)),
    walk: (t, u) => merge(puff(u, 2), ears(5, 2, u)),
    idle_flap: (t, u) => merge(puff(u, 4), ears(8, 4, u)),
    idle_preen: (t, u) => merge(puff(u, 1), ears(3, 1, u)),
    idle_peck: (t, u) => merge(puff(u, 2), ears(3, 2, u)),
    windup: (t, u) => ({ ...ears(-12 * smooth(u / 0.8), 0.25, 0.25), breath: { s: 1 + 0.2 * smooth(u / 0.8) } }),
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return { breath: { s: 1 + 0.5 * hit, r: [0, 0, -14 * hit] } }; },
    hurt: (t, u) => merge(ears(14, 3, u), { breath: { s: 1 - 0.4 * K(u, [[0, 0], [0.2, 1], [1, 0.5]]) } }),
    faint: (t, u) => ({ ...ears(-18 * smooth((u - 0.2) / 0.5), 0.25, 0.25), breath: { s: Math.max(1e-4, 1 - smooth((u - 0.1) / 0.6)) } }),
    celebrate: (t, u) => merge(puff(u, 2, 1.5), ears(10, 4, u)),
  },
});

// fidget: the owl's head swivel, round to one side, all the way round to the other, and back with a blink
clips.idle_swivel = {
  seconds: 3,
  pose: (t, u) => {
    const turn = K(u, [[0, 0], [0.15, 0], [0.3, 70], [0.48, 70], [0.66, -70], [0.82, -70], [0.95, 0]]);
    return merge({
      head: { r: [0, 0, turn] },
      ...face.pose('open', blinks(u, [[0.55, 0.6], [0.9, 0.94]])),
    }, puff(u, 2), ears(4, 3, u));
  },
};

// fidget: a deep breath in, then a long frosty sigh, eyes half shut
clips.idle_sigh = {
  seconds: 2.4,
  pose: (t, u) => {
    const inh = K(u, [[0, 0], [0.3, 1], [0.45, 1], [0.8, 0]]);
    const out = win(u, 0.42, 0.9, 0.08);
    return merge({
      body: { s: [1 + 0.04 * inh, 1 + 0.04 * inh, 1 + 0.03 * inh] },
      head: { r: [-6 * inh + 6 * out, 0, 0] },
      breath: { s: 0.6 + 0.4 * inh + 0.5 * out, r: [0, 0, -10 * out] },
      ...face.pose('open', 0.5 * out),
      wingL: { r: [0, -6 * inh, 0] },
      wingR: { r: [0, 6 * inh, 0] },
    }, ears(3, 2, u), { tail1: { r: [0, 0, 6 * Math.sin(TAU * 2 * u) * out] } });
  },
};

// Ewa Utopia's free flight: the wing beat it loops in the air (lib/fly.mjs)
export default withFly(rigDef({ joints, assign, extras: face.extras, clips }), { wingRest: [0, -45, 0], up: 32, down: 38, beats: 3, seconds: 1.2, pitch: 12 });
