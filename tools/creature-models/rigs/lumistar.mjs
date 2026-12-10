// Lumistar's rig: a puffy star head (turned 20° towards the camera) with a painted face and a tilted halo ring, a navy
// cloak, mitten hands held up, and a wisp tail instead of legs (it rests on the tail, so the biped template runs without
// legs and the tail is a chain off the root). Gold sparkles float around it. Numbers are scad/lumistar.scad's (the
// sprite-matched model, 2026-12-04). The eyes are painted shells over the cream face: a blink or a shut eye squashes
// them flat onto it (no hole opens, the face is whole under them).
import { K, both, merge, osc, rigDef, win } from './lib/anim.mjs';
import { bipedClips, ell, limb, pair, pick } from './lib/biped.mjs';
import { blinks } from './lib/face.mjs';
import { capD, isAny, near, subFrame, unrot } from './lib/geo.mjs';

const HC = [0, 0, 27];
const HF = subFrame(HC, [0, 0, 20]);
const TH = 4.2;
const TIPS = [[9.8, 83, 2.9], [9.6, 20, 2.9], [9.6, 160, 2.9], [8.4, -33, 2.6], [8.4, 213, 2.6]];
const EYE_COLS = [[0.07, 0.06, 0.18], [0.13, 0.13, 0.4], [0.3, 0.47, 0.76], [1, 0.98, 0.86]];
const SPARKS = [[-13.63, -1, 28], [16.16, -1, 34.3], [-12.7, -1, 36.3]];
const TP = [[-1.2, -1.6, 9], [0.4, -1.6, 5.4], [3.4, -1.1, 3], [7, -0.5, 1.7], [10.8, 0, 1.15]];

// headStar(): per tip, the hull of a squashed core and the tip, about the head frame
const headD = (c) => {
  const q = HF.local(c);
  const s = [q[0], (q[1] * 7.4) / TH, q[2]];
  return Math.min(...TIPS.map(([r, a, t]) => capD(s, [0, 0, 0], [r * Math.cos((a * Math.PI) / 180), 0, r * Math.sin((a * Math.PI) / 180)], 7.4, t * 1.8)));
};
// halo: in the head frame, translate([0, 1, 4.5]) rotate([60, 0, 0]) scale([14.6, 4.2, 1]) of a unit ring
const HALO_AT = HF.world([0, 1, 4.5]);
const haloD = (c) => {
  const l = HF.local(c);
  const q = unrot([60, 0, 0], [l[0], l[1] - 1, l[2] - 4.5]);
  return Math.hypot((Math.hypot(q[0] / 14.6, q[1] / 4.2) - 1) / 0.05, q[2] / 0.7);
};
// the cloak: a bell of half-width CLOAK(z) (depth 0.82 of it) from the hem (z 7.6 .. 10.6) to the collar
const CLOAK = [[7.2, 8.8], [8.2, 9.5], [9.5, 10.1], [11, 10.45], [12.5, 10.35], [14, 9.75], [15.8, 8.75], [17.5, 7.55],
  [19, 6.35], [20.5, 5.3], [21.4, 4.6], [21.9, 3.6]];
const cloakR = (z) => {
  if (z <= CLOAK[0][0]) return CLOAK[0][1];
  for (let i = 1; i < CLOAK.length; i++) {
    const [z1, r1] = CLOAK[i];
    if (z <= z1) { const [z0, r0] = CLOAK[i - 1]; return r0 + ((r1 - r0) * (z - z0)) / (z1 - z0); }
  }
  return CLOAK[CLOAK.length - 1][1];
};
const cloakD = (c) => Math.min(
  (() => { if (c[2] < 7.2 || c[2] > 22.2) return Infinity; const r = cloakR(c[2]); return Math.hypot(c[0] / r, (c[1] - 0.1) / (0.82 * r)); })(),
  ell([5.8, 5.2, 1.9], [0, 0.3, 21])(c), limb([0, 4.3, 20.6], [0, 6.3, 17], 2, 1)(c), limb([0, -2.4, 16.5], [0, -4.6, 8.8], 2.2, 3)(c));

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 12] },
  { name: 'head', parent: 'body', at: [0, 0, 21.5] },
  { name: 'eyes', parent: 'head', at: [1.1, -4.5, 26.8] },
  { name: 'halo', parent: 'head', at: HALO_AT, rot: [60, 0, 20] },
  ...pair('arm*', 'body', [4.6, 0, 18.6]),
  ...pair('hand*', 'arm*', [9.4, -0.8, 18.25]),
  { name: 'tail1', parent: 'root', at: TP[1] },
  { name: 'tail2', parent: 'tail1', at: TP[3] },
  ...SPARKS.map((p, i) => ({ name: `spark${i + 1}`, parent: 'root', at: p })),
];

const parts = [
  ['body', (c) => Math.min(cloakD(c), limb(TP[0], TP[1], 3, 2.5)(c))],
  ['tail1', (c) => Math.min(limb(TP[1], TP[2], 2.5, 1.7)(c), limb(TP[2], TP[3], 1.7, 0.95)(c))],
  ['tail2', limb(TP[3], TP[4], 0.95, 0.3)],
  ['head', headD],
  ['halo', haloD],
  ['arm*', limb([4.6, 0, 18.6], [9.2, -0.8, 18.2], 2.1, 1.85)],
  ['hand*', (c) => Math.min(ell([0.6, 2.3, 2.3], [9.4, -0.8, 18.25])(c), ell([1.55, 1.35, 1.9], [11, -1, 18.9])(c), ell([0.62, 0.62, 1.05], [11.7, -1.3, 20.7])(c))],
  ...SPARKS.map((p, i) => [`spark${i + 1}`, ell([1.4, 1.4, 1.6], p)]),
];

function assign(c, rgb) {
  if (isAny(rgb, EYE_COLS, 0.012) && c[2] > 24.5 && c[2] < 29.6 && headD(c) < 1.3) return 'eyes';
  if (near(rgb, [1, 0.9, 0.55], 0.012) && c[2] < 6) return 'root';   // the sparkles by the tail tip
  return pick(c, parts);
}

// painted eyes: a blink or a shut face squashes them flat onto the cream face
const face = {
  pose: (kind, blink = 0) => ({ eyes: { s: [1, 1, kind === 'open' ? Math.max(0.12, 1 - 0.88 * blink) : 0.12] } }),
};

// the halo rocks and the sparkles twinkle in every clip
const glow = (u, k = 1, cycles = 1) => ({
  halo: { r: [3 * k * osc(u, cycles), 0, 4 * k * osc(u, cycles, 0.25)] },
  ...Object.fromEntries(SPARKS.map((_, i) => [`spark${i + 1}`, { s: 1 + 0.35 * osc(u, 2 * cycles, i / 3), r: [0, 90 * u * cycles, 0], p: [0, 0, 0.5 * osc(u, cycles, i / 3)] }])),
});

const base = bipedClips({
  face, tail: ['tail1', 'tail2'], hopH: 0, hopScale: 0, droop: 0.5,
  // the arms stick out sideways: the "punch" swings the right mitten round to the front
  punch: { arm: [0, 0, 70] },
  cheer: { arm: [0, -45, 0] },
  add: {
    idle: (t, u) => glow(u),
    // it glides on the tail: a soft bob instead of steps
    walk: (t, u) => ({ ...glow(u, 1, 2), body: { p: [0, 0, 0.3 * osc(u, 2)], r: [6, 0, 0] } }),
    idle_look: (t, u) => glow(u, 1.5),
    hurt: (t, u) => glow(u, 3, 2),
    celebrate: (t, u) => ({ ...glow(u, 2, 2), halo: { r: [0, 0, 360 * u] } }),
    exit: (t, u) => glow(u, 1),
  },
});

const clips = {
  ...base,

  // fidget: a full spin of the star head with its eyes shut, the halo trailing
  idle_twirl: {
    seconds: 2.4,
    pose: (t, u) => {
      const spin = 360 * K(u, [[0, 0], [0.2, 0], [0.7, 1], [1, 1]]);
      const on = win(u, 0.15, 0.8, 0.08);
      return {
        body: { r: [0, 0, 6 * on] },
        head: { r: [0, spin, 0] },
        halo: { r: [0, 0, -spin * 0.5] },
        ...face.pose(on > 0.5 ? 'happy' : 'open'),
        ...both('arm', { r: [0, -20 * on, 0] }),
        ...glow(u, 1.5, 2),
      };
    },
  },

  // fidget: it reaches up and catches one of its sparkles, which hops to the hand and back
  idle_catch: {
    seconds: 2.6,
    pose: (t, u) => {
      const reach = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.9, 0]]);
      const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.5)));
      return merge(glow(u, 0.6), {
        head: { r: [-8 * reach, 0, 14 * reach] },
        ...face.pose('open', blinks(u, [[0.45, 0.5]])),
        armL: { r: [-10 * reach, -40 * reach, 0] },
        handL: { r: [0, 0, 20 * reach] },
        spark2: { p: [-4.5 * hop, -1 * hop, -11 * hop], s: 1 + 0.5 * hop },
      });
    },
  },
};

export default rigDef({ joints, assign, clips });
