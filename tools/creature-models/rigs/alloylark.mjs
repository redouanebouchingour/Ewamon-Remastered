// Alloylark's rig: a steel songbird, a silver helm and crest blade, wings of long blade feathers half open and raised,
// a blade tail. Numbers are scad/alloylark.scad's (game stance, 2026-12-09): the bird is built straight along Y and
// mirrored about x = 0, so the joints need no rest turn.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, ell, limb, petal, pick } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';

/** scad S(s, z, w) and SW (the wing blades, their back sweep shortened). */
const S = (s, z, w = 0) => [w, s, z];
const SW = (s, z, w = 0) => [w, 1 + 0.45 * (s - 1), z];

const DARK = [0.2, 0.19, 0.25];

/** blade(a, b, w): a flat blade feather, tested as a tapering capsule. */
const bl = (a, b, w) => limb(a, b, w * 0.8, 0.3);

// The painted cyan slits on the head's sides, looking outward and a little forward (yaw 90 - 20).
const eyeAt = (side) => S(-12.3, 29.4, 3.9 * side);
const face = eyeKit({
  eyes: [
    { side: 'L', at: eyeAt(1), size: 1, yaw: 70 },
    { side: 'R', at: eyeAt(-1), size: 1, yaw: -70 },
  ],
  skin: DARK,
  lid: [1.05, 0.85, 1.17],
});

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: S(-2.5, 10.5, 3) },
  { name: 'legR', parent: 'root', at: S(-2.5, 10.5, -3) },
  { name: 'body', parent: 'root', at: S(-2, 9) },
  { name: 'head', parent: 'body', at: S(-12, 23.5) },
  { name: 'crest1', parent: 'head', at: S(-15, 30.5) },
  { name: 'wingL', parent: 'body', at: SW(1.5, 23.5, 5) },
  { name: 'wingR', parent: 'body', at: SW(1.5, 23.5, -5) },
  { name: 'tail1', parent: 'body', at: S(5, 13.5) },
  ...face.joints,
];

const CH = S(-10.5, 18.5);
const CHR = [5.2, 5.6, 7];
const thighPlate = (k) => petal([2.2, 4.4, 3.2], S(-2, 12, 3.4 * k), [20, 0, 0]);
/** one leg (k = 1 left, -1 right): thigh to the bent-back heel, shank, ankle, three talons forward and one back, the
 * thigh plate */
const leg = (k) => any(limb(S(-2.5, 10.5, 3 * k), S(0.6, 6.9, 3.1 * k), 1.8, 1.35), ell([1.35, 1.35, 1.35], S(0.6, 6.9, 3.1 * k)),
  limb(S(0.6, 6.9, 3.1 * k), S(-2.5, 3.6, 3.2 * k), 1.35, 1.2), ell([1.3, 1.3, 1.2], S(-2.5, 3.2, 3.2 * k)),
  bl(S(-2.5, 3, 3.2 * k), S(-7, 0.5, 4.6 * k), 1.5), bl(S(-2.5, 3, 3.2 * k), S(-7.6, 0.25, 3 * k), 1.5),
  bl(S(-2.5, 3, 3.2 * k), S(-6.8, 0.5, 1.7 * k), 1.4), bl(S(-2.5, 3, 3.2 * k), S(1.6, 0.5, 2.8 * k), 1.25), thighPlate(k));

const parts = [
  ['legL', leg(1)],
  ['legR', leg(-1)],
  ['body', any(petal(CHR, CH, [22, 0, 0]), ell([5.2, 5, 4.5], S(-3, 19.5)), ell([5, 6, 4], S(-2, 12.5)),
    ell([3.8, 5, 3.4], S(5, 14.5)), ell([3.8, 3.8, 4.4], S(-12.5, 23.5)))],
  ['body*', any(petal([2.4, 4.6, 5], S(-1.5, 21, 4.3), [15, 0, 0]), petal([2.2, 5, 3.4], S(4, 16, 3.4), [-15, 0, 0]),
    petal([2, 4.2, 2.4], S(8.5, 12.5, 2.2), [-10, 0, 0]))],
  ['head', any(ell([4.4, 6, 4.4], S(-13.5, 27.3)), ell([3, 3, 2.8], S(-18.5, 25.8)), limb(S(-19.5, 25.6), S(-23.8, 25.1), 1.4, 0.2),
    // the helm ridge
    limb(S(-24.8, 26.2), S(-19, 28.7), 0.3, 1.4), ell([2.4, 2.4, 1.4], S(-19, 28.7)), ell([3.6, 3.4, 1.6], S(-13, 31.2)),
    ell([2, 2.4, 1.3], S(-7.5, 33.3)), limb(S(-7.5, 33.3), S(-2.4, 35.6), 1.3, 0.3),
    bl(S(-19, 27), S(-24.5, 31.2), 1.8))],
  ['head*', any(ell([2.6, 2.8, 2.6], S(-8.5, 28.4, 2.2)), ell([1.4, 3.4, 1.5], S(-14.5, 25.6, 3.3)),
    ell([0.5, 0.85, 1.15], S(-12.3, 29.4, 3.9)))],
  ['crest1', any(bl(S(-15.5, 30.5), S(-7, 39.8), 2.3), bl(S(-18, 29.3), S(-25.2, 36.4), 1.9))],
  ['wing*', any(limb(SW(3, 23.5, 5.5), SW(12, 26.5, 11), 2.6, 2.4), bl(SW(0.5, 24.5, 5.5), SW(22.7, 37.8, 19), 2.6),
    bl(SW(4.5, 24, 6), SW(25, 31, 21), 2.4), bl(SW(5.5, 21.5, 6), SW(21, 22.8, 18.5), 2.2), bl(SW(7, 19.5, 4.5), SW(10, 17.5, 11), 0.7))],
  ['tail1', any(bl(S(5, 14.5, 1.2), S(18.3, 16.2, 2.6), 1.7), bl(S(5, 12.5, 1.2), S(16, 10.6, 3), 1.6),
    bl(S(6, 15.8, 0.6), S(11.5, 17.8, 1.2), 1.2))],
];

// body* / head* are mirrored parts of the body and head: strip the side suffix pick() adds.
const assign = (c) => {
  const n = pick(c, parts);
  return n === 'bodyL' || n === 'bodyR' ? 'body' : n === 'headL' || n === 'headR' ? 'head' : n;
};

const clips = birdClips({
  face, crest: ['crest1'], tail: ['tail1'], flapUp: 30,
  add: { hurt: (t, u) => ({ crest1: { r: [-10 * win(u, 0, 1, 0.1), 0, 0] } }) },
});

// fidget: a little song, the head thrown back and the beak trilling, the crest blades ringing
clips.idle_sing = {
  seconds: 2,
  pose: (t, u) => {
    const up = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
    const trill = osc(u, 14) * win(u, 0.2, 0.78, 0.04);
    return merge({
      body: { r: [-4 * up, 0, 0] },
      head: { r: [-16 * up + 2 * trill, 0, 6 * Math.sin(TAU * 2 * u) * up] },
      crest1: { r: [3 * trill, 0, 2 * trill] },
      ...face.pose(up > 0.5 ? 'happy' : 'open', blinks(u, [[0.9, 0.95]])),
      wingL: { r: [0, -6 * up, 0] },
      wingR: { r: [0, 6 * up, 0] },
    });
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
