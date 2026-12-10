// Devourest's rig: Malice grown into a horned indigo wraith: flat pink-rimmed wings, a glowing chest sigil (the core),
// painted crescent eyes and grin (decals on the head: scaled a little, never shrunk far), long arms with pink claws
// and an S tail hooking to the ground. Numbers are scad/devourest.scad's; the head is built in its own frame
// (translate(HC) rotate([0, 0, 22])), so the face tests run in that frame.
import { K, TAU, both, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { floaterClips } from './lib/floater.mjs';
import { capD, chainHit, closest, ellD, fold, isAny, near, side, subFrame } from './lib/geo.mjs';

const HAND = [[0.62, 0.36, 0.68], [0.9, 0.6, 0.86]];
// the wing's gradient bands, root to edge
const WING = [[0.27, 0.21, 0.44], [0.32, 0.24, 0.49], [0.41, 0.28, 0.56], [0.52, 0.31, 0.6], [0.66, 0.34, 0.66], [0.8, 0.37, 0.73],
  [0.96, 0.72, 0.92]];
const YELLOW = [0.95, 0.9, 0.64];
const SIGIL = [[0.91, 0.62, 0.86], [0.99, 0.88, 0.98]];
const SWIRL = [0.8, 0.5, 0.8];

const HF = subFrame([-0.7, -1.5, 30], [0, 0, 22], 1);
const TAIL = [[0.2, 0.3, 6], [4, 0.6, 5.4], [7.6, 0.8, 6.6], [9.5, 0.8, 4], [8.1, 0.8, 1.3], [10.4, 0.8, 1.1], [13.2, 0.8, 3.1],
  [14.8, 0.8, 4.6], [14.1, 0.8, 5.6]];
const TAIL_R = [3.6, 2.4, 1.7, 1.4, 1.2, 0.7, 0.45, 0.3, 0.2];
const tail = TAIL.slice(0, 6).map((_, i) => `tail${i + 1}`);
const ARM = [[5.2, 0, 22.4], [8.6, -0.4, 18.6], [11.6, -0.8, 14.4], [12.8, -1, 11.6]];
const ARM_R = [2.7, 2.5, 2.4, 2.2];
const HORN_L = [[-3.8, 0.5, 4.2], [-3.5, 0.5, 6.8], [-3, 0.5, 8.6], [-3.8, 0.5, 9.9]];
const HORN_R = [[4, 0.5, 4.2], [4.4, 0.5, 6.8], [5.5, 0.5, 8.6], [7.5, 0.6, 9.3], [9, 0.6, 9.2]];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 12] },
  { name: 'core', parent: 'body', at: [0.5, -5.6, 17.3] },
  { name: 'head', parent: 'body', at: [-0.7, -1, 24.5] },
  { name: 'eyes', parent: 'head', at: HF.world([0, -5, 1.1]) },
  { name: 'mouth', parent: 'head', at: HF.world([-0.6, -4.6, -1.8]) },
  { name: 'wingL', parent: 'body', at: [4.5, 0.6, 24.5] },
  { name: 'wingR', parent: 'body', at: [-4.5, 0.6, 24.5] },
  { name: 'armL', parent: 'body', at: ARM[0] },
  { name: 'handL', parent: 'armL', at: ARM[2] },
  { name: 'armR', parent: 'body', at: [-ARM[0][0], ARM[0][1], ARM[0][2]] },
  { name: 'handR', parent: 'armR', at: [-ARM[2][0], ARM[2][1], ARM[2][2]] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL[i] })),
];

function assign(c, rgb) {
  const S = side(c);
  const f = fold(c);
  const h = HF.local(c);
  if (near(rgb, YELLOW, 0.03)) return h[2] > -1 ? 'eyes' : 'mouth';
  if (isAny(rgb, SIGIL, 0.03)) return 'core';
  if (near(rgb, SWIRL, 0.03)) return Math.abs(c[0]) > 6 && c[2] > 20 ? `wing${S}` : 'body';
  if (isAny(rgb, WING, 0.03)) return `wing${S}`;
  if (isAny(rgb, HAND, 0.03)) return `hand${S}`;
  const t = chainHit(c, TAIL, TAIL_R);
  const a = chainHit(f, ARM, ARM_R);
  return closest([
    ['body', ellD(c, [6.4, 5.6, 10.4], [-0.5, 0, 14])],
    ['head', Math.min(ellD(h, [5.4, 5, 6]), chainHit(h, HORN_L, [1.9, 1.3, 0.85, 0.35]).d,
      chainHit(h, HORN_R, [1.9, 1.25, 0.85, 0.45, 0.2]).d)],
    [a.i < 2 ? `arm${S}` : `hand${S}`, a.d],
    [tail[Math.min(tail.length - 1, t.i)], t.d * 1.02],
  ]);
}

// the wings: a slow beat, spread wide for the strike and the cheer (ry < 0 lifts a wing reaching out along +X)
const wings = (open, beat = 0) => both('wing', { r: [0, -open - beat, 0] });
const add = {
  idle: (t, u) => wings(0, 5 * osc(u, 2)),
  walk: (t, u) => wings(4, 8 * osc(u, 2)),
  idle_spin: (t, u) => wings(8 * win(u, 0.1, 0.85, 0.1), 6 * osc(u, 6)),
  idle_cackle: (t, u) => wings(6 * win(u, 0.08, 0.85, 0.08), 5 * osc(u, 8)),
  windup: (t, u) => wings(18 * smooth(u / 0.8)),
  lunge: (t, u) => wings(18 * K(u, [[0, 1], [0.3, 1], [0.45, -0.4], [1, 0]])),
  hurt: (t, u) => wings(-10 * K(u, [[0, 0], [0.2, 1], [1, 0.4]])),
  faint: (t, u) => wings(-16 * smooth((u - 0.2) / 0.6)),
  celebrate: (t, u) => wings(14, 14 * Math.sin(TAU * 3 * u)),
  enter: (t, u) => wings(20 * win(u, 0.35, 0.95, 0.15)),
};

const base = floaterClips({ tail, bob: 1, add });

const clips = {
  ...base,
  // fidget: opens the wings wide like a cloak and the sigil throbs, the grin stretching
  idle_loom: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.72, 1], [0.9, 0]]);
      const th = osc(u, 4) * 0.5 + 0.5;
      return merge({
        body: { p: [0, 0, 1.2 * on], r: [-6 * on, 0, 0] },
        head: { r: [8 * on, 0, 0] },
        eyes: { s: [1.05, 1, 1 - 0.15 * on] },
        mouth: { s: [1 + 0.15 * on, 1, 1 + 0.2 * on] },
        core: { s: 1 + 0.12 * on * th },
        ...wings(22 * on, 3 * osc(u, 4) * on),
        ...both('arm', { r: [0, -25 * on, 15 * on] }),
      }, Object.fromEntries(tail.map((n, i) => [n, { r: [0, 0, 6 * osc(u, 2, -0.12 * i)] }])));
    },
  },
};

export default rigDef({ joints, assign, clips });
