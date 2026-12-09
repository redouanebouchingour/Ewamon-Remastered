// Bloomduck's rig: a plump scowling duck, a hibiscus worn on its head (the crest), stink squiggles floating above it,
// teal wings folded over both flanks with their feather tips sticking out behind, and a fan of leafy tail feathers.
// The wings are thin shells folded onto the body, so they are flapL / flapR here with small beats of their own
// instead of the bird template's big flaps. Game stance (2026-12-09): it faces -Y with the body along Y, the head, bill
// and eyes straight ahead, the wings mirrored. Numbers are scad/bloomduck.scad's.
import { K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { ellD, isAny, near } from './lib/geo.mjs';

// body yellow-green, pale chest, cheek / leaf green, and the tail's three other greens
const GREENS = [[0.71, 0.81, 0.23], [0.93, 0.94, 0.52], [0.46, 0.65, 0.18], [0.55, 0.70, 0.20], [0.37, 0.58, 0.20], [0.23, 0.43, 0.16]];
const TEALS = [[0.04, 0.31, 0.27], [0.07, 0.44, 0.38]];
const FOOT = [0.93, 0.40, 0.28];
const PINK = [0.98, 0.39, 0.54];
const RED = [0.60, 0.06, 0.19];
const STAMEN = [0.96, 0.88, 0.40];
const CENTRE = [0.10, 0.23, 0.17];
const STINK = [0.80, 0.70, 0.36];

const BC = [0, 1, 11.2];
const BR = [9.6, 10.8, 7.4];
const HC = [0, -4, 21.3];
const HR = [6.0, 6.0, 5.9];
const FC = [0, -2, 26.8];
const LEG_X = 7.1;
const TAIL_ROOT = [0, 8.6, 9.2];
const RUMP = [[3.6, 3.4, 3.2], [0, 9.6, 9.8]];

// the eye pair: each eye 5.3 out from the head's axis at +-29 deg, z 21.7, a sclera 2.5 x 0.95 x 1.65
const a29 = (29 * Math.PI) / 180;
const eyeL = { side: 'L', at: [5.3 * Math.sin(a29), HC[1] - 5.3 * Math.cos(a29), 21.7], size: 2, yaw: 29, flat: 0.45 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], parent: 'head', skin: GREENS[0], lid: [1.38, 0.65, 0.8] });

const joints = [
  { name: 'root', at: [0, -1, 0] },
  ...[['L', 1], ['R', -1]].map(([S, s]) => ({ name: `leg${S}`, parent: 'root', at: [LEG_X * s, -1, 5.5] })),
  { name: 'body', parent: 'root', at: [0, -1, 4] },
  { name: 'head', parent: 'body', at: [0, -2, 16] },
  { name: 'crest1', parent: 'head', at: FC },
  { name: 'stink', parent: 'head', at: [0, 0, 32] },
  // the wings hinge at the shoulder, the front top of the folded wing
  ...[['L', 1], ['R', -1]].map(([S, s]) => ({ name: `flap${S}`, parent: 'body', at: [7.4 * s, -4, 14] })),
  { name: 'tail1', parent: 'body', at: TAIL_ROOT },
  ...face.joints,
];

function assign(c, rgb) {
  const bodyD = Math.min(ellD(c, BR, BC), ellD(c, [7.6, 8.4, 1.6], [0, 1, 4.6]));
  if (near(rgb, STINK)) return 'stink';
  if (near(rgb, PINK) || near(rgb, RED) || near(rgb, STAMEN) || near(rgb, CENTRE)) return 'crest1';
  if (near(rgb, FOOT) && c[2] < 7) return c[0] > 0 ? 'legL' : 'legR';
  // the wings: the patch folded over each flank, its coverts and the feather tips behind, hinged at the shoulder
  if (isAny(rgb, TEALS)) return c[0] > 0 ? 'flapL' : 'flapR';
  if (isAny(rgb, GREENS)) {
    // the leaf feathers fan back from the rump
    if (c[1] > TAIL_ROOT[1] + 0.5 && c[2] < 19 && bodyD > 1.04 && ellD(c, RUMP[0], RUMP[1]) > 1.05) return 'tail1';
    const headD = Math.min(ellD(c, HR, HC), ellD(c, [5.5, 5.5, 4.7], [0, -2, 16.4]));
    return headD < bodyD ? 'head' : 'body';
  }
  return c[2] > 15 ? 'head' : 'body';      // bill, eyes; the breast
}

// the wings: `up` lifts both (the right mirrors), `beat` sways them back and forth
const flap = (up, upR = up, beat = 0) => both('flap', { r: [beat, -up, 0] }, { r: [beat, -upR, 0] });
const stink = (t, u, k = 1, cycles = 2) => ({ stink: { p: [0, 0, 0.5 * k * osc(u, cycles)], r: [3 * k * osc(u, cycles, 0.3), 0, 6 * k * osc(u, cycles / 2, 0.1)], s: 1 + 0.06 * k * osc(u, cycles * 2) } });

const base = birdClips({
  face, crest: ['crest1'], tail: ['tail1'],
  add: {
    idle: (t, u) => merge(flap(2 * osc(u, 2)), stink(t, u)),
    walk: (t, u) => merge(flap(5 + 3 * osc(u, 2)), stink(t, u, 1.5, 1)),
    idle_peck: (t, u) => merge(flap(4 * win(u, 0.08, 0.85, 0.08)), stink(t, u)),
    windup: (t, u) => { const w = smooth(u / 0.8); return merge(flap(14 * w, 14 * w, 8 * w), stink(t, u, 1, 1)); },
    lunge: (t, u) => { const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]); return merge(flap(14 + 8 * hit, 14 + 8 * hit, 8 - 14 * hit), stink(t, u, 2, 1)); },
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); return merge(flap(22 * k + 3 * shake(u, 5)), { stink: { p: [0, 0, 1.5 * k], s: 1 + 0.25 * k } }); },
    recoil: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [1, 0]]); return merge(flap(-6 * k), stink(t, u, 1, 1)); },
    faint: (t, u) => { const d = smooth((u - 0.2) / 0.55); return merge(flap(-10 * d), { stink: { p: [0, 0, -1.5 * d], s: 1 - 0.5 * d } }); },
    celebrate: (t, u) => merge(flap(12 + 14 * (Math.sin(TAU * 4 * u) * 0.5 + 0.5)), stink(t, u, 2, 2)),
    enter: (t, u) => { const over = win(u, 0.4, 0.9, 0.12); return merge(flap(18 * over), { stink: { s: 0.3 + 0.7 * smooth((u - 0.3) / 0.5) } }); },
    exit: (t, u) => { const k = win(u, 0, 0.85, 0.2); return merge(flap((20 + 10 * Math.sin(TAU * 2 * u)) * k, 0), stink(t, u)); },
  },
});
const { idle_flap: _flap, idle_preen: _preen, ...clips0 } = base;

const clips = {
  ...clips0,

  // fidget: a grumpy huff: it puffs up its chest, turns its bill away with the eyes shut, and the stink puffs up
  idle_huff: {
    seconds: 2.4,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 1], [0.8, 0]]);
      const puff = win(u, 0.55, 0.75, 0.05);
      return merge({
        body: { r: [-6 * k, 0, -6 * k], s: [1 + 0.05 * k, 1 + 0.05 * k, 1 + 0.03 * k] },
        head: { r: [-8 * k, 4 * k, -24 * k] },
        ...face.pose(k > 0.5 ? 'shut' : 'open', blinks(u, [[0.9, 0.95]])),
        stink: { p: [0, 0, 2 * puff], s: 1 + 0.3 * puff },
      }, flap(6 * k + 10 * puff), Object.fromEntries([['crest1', { r: [-6 * puff, 0, 4 * puff] }], ['tail1', { r: [0, 0, 12 * puff] }]]));
    },
  },

  // fidget: fans the smell away with its left wing, nose wrinkled (> <), the squiggles blown sideways
  idle_fan: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.85, 0.1);
      const fan = Math.sin(TAU * 4 * u) * on;
      return merge({
        body: { r: [0, 0, 8 * on] },
        head: { r: [-6 * on, 0, 14 * on] },
        ...face.pose(on > 0.4 ? 'squeeze' : 'open'),
        flapL: { r: [10 * fan, -18 * on - 10 * fan, 0] },
        stink: { p: [-1.5 * on - 0.8 * fan, 0, 0.4 * on], r: [0, 0, 12 * fan] },
      });
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
