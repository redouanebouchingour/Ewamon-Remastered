// Sproutgrub's rig: a sleepy grub curled up in a round leaf sleeping bag. The bag is the body, the seed head sits in
// the bag's opening (head, pivot low inside the bag so a nod tips it in its hood), the two sprout leaves on top are a
// pair of one-link antennae, and the curled tail end low on the back (+Y) is a one-link tail. It faces -Y, the bag
// along Y, the face straight ahead (game stance, 2026-12-09). No legs: it walks by inching
// (the bag squashes and stretches, the tail end pushes). Numbers are scad/sproutgrub.scad's.
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { ellD, near } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

const BC = [0, 1, 15.5];
const BR = [16, 17, 15.5];
const HC = [0, -14.8, 20];
const HR = [12, 10.6, 9.4];
// each paw: the pad over the blanket's lip and the wrist up under the chin (PAW in the scad)
const PAWS = [1, -1].flatMap((sx) => [[[2.1, 1.5, 1.15], [4.6 * sx, -19.6, 10.8]], [[1.5, 1.4, 1.3], [4.6 * sx, -18.4, 12.4]]]);
const nearPaw = (c) => PAWS.some(([r, p]) => ellD(c, r.map((v) => v + 0.4), p) < 1.2);
const BROWN = [0.62, 0.37, 0.19];
const FACE = [0.86, 0.88, 0.34];
const INK = [0.05, 0.1, 0.15];
const SPOT = [0.98, 0.77, 0.12];
const LEAF = [0.78, 0.84, 0.26];
const STEM = [0.6, 0.72, 0.18];
const TAILC = [0.4, 0.55, 0.08];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'head', parent: 'body', at: [0, -10.5, 14.5] },
  { name: 'antL1', parent: 'head', at: [0.2, -14, 33.9] },
  { name: 'antR1', parent: 'head', at: [-0.2, -14, 33.9] },
  { name: 'tail1', parent: 'body', at: [0, 12.5, 7.4] },
];

function assign(c, rgb) {
  if (near(rgb, LEAF, 0.03)) return c[0] < 0 ? 'antR1' : 'antL1';
  if (near(rgb, STEM, 0.03)) return 'head';
  if (near(rgb, TAILC, 0.03)) return 'tail1';
  if (near(rgb, BROWN) || near(rgb, INK)) { if (nearPaw(c)) return 'body'; }   // the paws and their toe grooves
  if (near(rgb, BROWN)) return 'head';
  if (near(rgb, FACE) || near(rgb, INK)) return 'head';
  if (near(rgb, SPOT)) return ellD(c, HR, HC) < ellD(c, BR, BC) ? 'head' : 'body';
  return 'body';
}

const tail = ['tail1'];
const base = insectClips({ tail, legs: 0, ant: 1 });
// inching: the bag squashes and stretches, the tail end pushes, the head bobs
const inch = (u) => ({
  body: { s: [1, 1 + 0.05 * osc(u, 1), 1 - 0.04 * osc(u, 1)] },
  tail1: { r: [-10 * Math.max(0, osc(u, 1, 0.2)), 0, 0] },
  head: { r: [3 * osc(u, 1, 0.3), 0, 0] },
});

const clips = {
  ...base,
  walk: { ...base.walk, pose: (t, u) => merge(base.walk.pose(t, u), inch(u)) },
  // fidget: a big snore, the bag swelling, the sprout leaves lifting on the breath, then a sleepy smack
  idle_snore: {
    seconds: 3,
    pose: (t, u) => {
      const br = K(u, [[0, 0], [0.45, 1], [0.6, 1], [0.8, 0]]);
      const smack = Math.sin(TAU * 4 * u) * win(u, 0.82, 0.98, 0.03);
      return merge(base.idle.pose(t, u), {
        body: { s: [1 + 0.05 * br, 1 + 0.03 * br, 1 + 0.06 * br] },
        head: { r: [-4 * br + 2 * smack, 0, 0] },
        antL1: { r: [0, -16 * br, 0] }, antR1: { r: [0, 16 * br, 0] },
      });
    },
  },
  // fidget: rolls over a little in its sleep and settles
  idle_roll: {
    seconds: 2.4,
    pose: (t, u) => {
      const r = K(u, [[0, 0], [0.3, 1], [0.6, 1], [0.9, 0]]);
      return merge(base.idle.pose(t, u), {
        body: { r: [0, 8 * r, 0] },
        head: { r: [0, 6 * r, 10 * r] },
        tail1: { r: [0, -6 * r, 0] },
      });
    },
  },
};

export default rigDef({ joints, assign, clips });
