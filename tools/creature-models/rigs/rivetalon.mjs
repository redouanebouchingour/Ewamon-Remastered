// Rivetalon's rig: a steel raptor, huge blade wings half open and raised, a crown of blade crests, a gold hooked beak,
// a blade tail fanned straight back. Numbers are scad/rivetalon.scad's (game stance, 2026-12-09): the bird is built
// straight along Y and mirrored about x = 0 (the right wing is the left one's mirror), so the joints need no rest turn.
import { withFly } from './lib/fly.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, ell, limb, petal, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';

/** scad S(s, z, w) and SW (the wing blades, their back sweep shortened). */
const S = (s, z, w = 0) => [w, 1.1 * s, z];
const SW = (s, z, w = 0) => [w, 1 + 0.3 * (s - 2), z];
/** the mirror about x = 0 */
const mx = (p) => [-p[0], p[1], p[2]];
const add = (a, b) => a.map((v, i) => v + b[i]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const DARK = [0.2, 0.2, 0.31];
const WW = 1.3;

/** blade(a, b, w): a flat blade feather, tested as a tapering capsule. */
const bl = (a, b, w) => limb(a, b, w * 0.8, 0.3);

// [root, tip, half-width, cyan tip] as in the scad: the left wing (the right one is its mirror) and the tail
const NEAR = [
  [SW(4.5, 28, 7), SW(22.9, 39.9, 24), 2.7], [SW(5.5, 26.5, 7.5), SW(24.2, 32.7, 25), 2.7], [SW(5.5, 24.5, 7.5), SW(20, 26.1, 22), 2.5],
  [SW(4.5, 23, 7), SW(14.5, 21, 17), 2.0], [SW(5, 27, 7.5), SW(18.5, 33.5, 19), 2.4], [SW(5.5, 25.5, 7.5), SW(18, 28.5, 19), 2.4],
  [SW(5, 24, 7.5), SW(14, 24.5, 15), 2.2],
  [SW(-0.5, 25.5, 5.5), SW(8.4, 30.9, 10), 1.8], [SW(2.5, 27, 6.5), SW(13.5, 35.1, 13), 2.0], [SW(3, 25.5, 6.5), SW(15.5, 30, 16), 1.9],
  [SW(3, 24.5, 6.5), SW(11, 27.5, 12), 1.9], [SW(2.5, 23.5, 6), SW(9, 24.5, 10.5), 1.7],
  [SW(3, 22.5, 6.5), SW(8.5, 17.5, 11), 1.3, 'tip'], [SW(4, 23, 7), SW(12, 18.5, 14), 1.4, 'tip'],
];
const FAR = NEAR.map(([a, b, ...r]) => [mx(a), mx(b), ...r]);
const TAILC = [[S(4, 15, 0), S(18.5, 12.5, 0), 1.9], [S(3.5, 13.5, 0), S(11.5, 11.5, 0), 1.4]];
const TAILL = [[S(4, 15.5, 1), S(16.7, 16.2, 4), 1.7], [S(4, 14, 1.2), S(18, 8.5, 6), 1.9], [S(3.5, 13, 0.8), S(12.5, 5, 4.5), 1.6]];
const TAIL = [...TAILC, ...TAILL, ...TAILL.map(([a, b, w]) => [mx(a), mx(b), w])];

const CHEST = [S(-9, 19.5), [4.6, 5, 6]];
const BACK = [S(-2.5, 20.5), [5.2, 6.2, 5.2]];
const BELLY = [S(-3.5, 14.5), [4.6, 6, 4.2]];
const RUMP = [S(3.5, 15), [3.8, 5, 3.8]];
const HEAD = [S(-10.3, 26.8), [3.1, 3.7, 3.2]];
const EYE = S(-11.6, 28.3, 2.45);

// lib.scad eye(EYE, 0.72, yaw = 45, lid = 0.3) on each side (mirror_x())
const face = eyeKit({
  eyes: [
    { side: 'L', at: EYE, size: 0.72, yaw: 45 },
    { side: 'R', at: mx(EYE), size: 0.72, yaw: -45 },
  ],
  skin: DARK,
});

const WINGL = [5, -2, 25];
const WINGR = [-5, -2, 25];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: S(-3, 11, 3.6) },
  { name: 'legR', parent: 'root', at: S(-3, 11, -3.6) },
  { name: 'body', parent: 'root', at: S(-2, 10) },
  { name: 'head', parent: 'body', at: S(-9.8, 23.5) },
  { name: 'crest1', parent: 'head', at: S(-12, 29.5) },
  { name: 'wingL', parent: 'body', at: WINGL },
  { name: 'wingR', parent: 'body', at: WINGR },
  { name: 'tail1', parent: 'body', at: S(4, 13.5) },
  ...face.joints,
];

const thighPlate = (k) => petal([2.6, 3.8, 4], S(-2.5, 13, 4 * k), [15, 0, 0]);
/** a wing: its blades, the inner fan (root to 38 % of each blade), the arm along the leading edge and the gold trim */
const wing = (list, root, k) => any(
  ...list.map(([a, b, w]) => bl(a, b, w * WW)),
  ...list.filter((b) => !b[3]).map(([a, b]) => limb(root, lerp(a, b, 0.38), 1.6, 0.9)),
  limb(root, SW(10, 29.5, 11 * k), 1.8, 1),
  limb(add(root, [-0.5 * k, -0.4, 2.6]), SW(10, 31, 11 * k), 0.4, 0.35),
);
/** a leg (k = 1 left, -1 right): thigh to the bent-back heel, shank, ankle cuff, three talons forward and the spur
 * back, the thigh plate */
const leg = (k) => any(limb(S(-3, 11, 3.6 * k), S(1.4, 7.6, 3.7 * k), 2.2, 1.75), ell([1.75, 1.75, 1.75], S(1.4, 7.6, 3.7 * k)),
  limb(S(1.4, 7.6, 3.7 * k), S(-2.5, 4.2, 3.8 * k), 1.75, 1.6), ell([2.1, 2.2, 1.9], S(-2.5, 4, 3.8 * k)),
  limb(S(-2.5, 3.6, 3.8 * k), S(-6.5, 1.2, 5.6 * k), 1.2, 0.25), limb(S(-2.5, 3.6, 3.8 * k), S(-7.2, 0.2, 3.8 * k), 1.3, 0.25),
  limb(S(-2.5, 3.6, 3.8 * k), S(-6.5, 1, 2.1 * k), 1.2, 0.25), limb(S(-2.5, 3.6, 3.8 * k), S(0.8, 1.2, 3.8 * k), 1.0, 0.2),
  thighPlate(k));

const parts = [
  ['legL', leg(1)],
  ['legR', leg(-1)],
  // the torso (the gold plates and seams lie on it, grown a little)
  ['body', any(...[CHEST, BACK, BELLY, RUMP].map(([p, r]) => ell(r, p)))],
  ['body*', petal([1.9, 4.4, 3.6], S(-1.5, 24.5, 4.6), [20, 15, 0])],
  ['head', any(ell(HEAD[1], HEAD[0]), limb(S(-9.5, 21.5), add(HEAD[0], [0, 0.6, -0.8]), 3.6, 2.8),
    // beak, lower beak, the visor
    limb(S(-13, 26.2), S(-16.8, 24.2), 1.5, 0.25), limb(S(-12.8, 25), S(-15, 24.6), 1.1, 0.3),
    limb(S(-15.4, 26.4), S(-12.5, 29.1), 0.35, 1.4), ell([2.9, 3, 1.4], S(-9.5, 29.4)), ell([1.5, 2, 1], S(-12.5, 29.1)))],
  ['head*', any(limb(S(-12.8, 29.2, 1.6), S(-8, 30.2, 2.4), 0.4, 0.8), ell([0.85, 0.85, 0.95], EYE))],
  ['crest1', any(bl(S(-12.5, 29.2), S(-11.6, 35), 0.9), bl(S(-12.8, 29.6), S(-7.3, 37.2), 1.6))],
  ['crest1*', any(bl(S(-11.5, 29.4, 1), S(-3.6, 35, 1.6), 1.5), bl(S(-11.5, 29, 1.8), S(-2, 32.8, 2.6), 1.4),
    bl(S(-10.5, 28.6, 2.3), S(-3, 30.5, 3.2), 1.0))],
  ['wingL', wing(NEAR, WINGL, 1)],
  ['wingR', wing(FAR, WINGR, -1)],
  ['tail1', any(...TAIL.map(([a, b, w]) => bl(a, b, w)))],
];

// '*' parts are mirrored parts of one joint: strip the side suffix pick() adds.
const assign = (c) => pick(c, parts).replace(/^(body|head|crest1)[LR]$/, '$1');

const clips = birdClips({
  face, crest: ['crest1'], tail: ['tail1'], flapUp: 24,
  add: { hurt: (t, u) => ({ crest1: { r: [-10 * win(u, 0, 1, 0.1), 0, 0] } }) },
});

// fidget: a slow display, the great wings spread wider and the blades rattle, the head raised proudly
clips.idle_display = {
  seconds: 2.4,
  pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.72, 1], [0.92, 0]]);
    const rattle = osc(u, 18) * win(u, 0.25, 0.7, 0.05);
    return merge({
      body: { r: [-5 * on, 0, 0] },
      head: { r: [-10 * on, 0, 8 * Math.sin(TAU * u) * on] },
      crest1: { r: [2 * rattle, 0, 0] },
      ...face.pose('open', blinks(u, [[0.8, 0.85]])),
      wingL: { r: [0, -12 * on - 2 * rattle, -6 * on] },
      wingR: { r: [0, 12 * on + 2 * rattle, 6 * on] },
      tail1: { r: [0, 0, 4 * smooth(on) * osc(u, 2)] },
    });
  },
};

// Ewa Utopia's free flight: the wing beat it loops in the air (lib/fly.mjs)
export default withFly(rigDef({ joints, assign, extras: face.extras, clips }), { wingRest: [0, -45, 0], up: 32, down: 38, beats: 3, seconds: 1.2, pitch: 16 });
