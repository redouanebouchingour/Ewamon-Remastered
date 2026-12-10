// Corvlet's rig: a round raven chick under a big pointed cowl (game stance: the head looks straight ahead with both
// eyes), a gold ring hanging under its beak, low swept wings with purple fingers and a few loose feathers drifting round it. Numbers are
// scad/corvlet.scad's (the sprite-match model, 2026-12).
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { birdClips } from './lib/bird.mjs';
import { any, blob, ell, fromSheet, inFrame, limb, pair, petal, pick } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { ellD, near, plateD, subFrame } from './lib/geo.mjs';

const DARK = [0.10, 0.09, 0.12];
const GOLD = [[0.91, 0.69, 0.28], [0.55, 0.38, 0.12]];
const LOOSE = [[fromSheet(-16.2, 26.3, 0), 3.8], [fromSheet(14.3, 24.4, 0), 3.8], [fromSheet(16.5, 15.5, 2), 3.2],
  [fromSheet(-15, 16, 5), 3.2]];

// the head block: translate(H) rotate([0, 0, HR]) headLocal(), HR = 0 since the game-stance pass
const HF = subFrame([-1.0, 0.8, 28.6], [0, 0, 0]);
const eyeL = { side: 'L', at: [3.3, -6.9, -2.2], size: 2.7, yaw: 20, frame: HF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: DARK });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...pair('leg*', 'root', [3.3, 0.2, 7.8]),
  { name: 'body', parent: 'root', at: [0, 0, 4] },
  { name: 'head', parent: 'body', at: [-0.5, 0.5, 21] },
  { name: 'crest1', parent: 'head', at: HF.world([0, 3, 6]) },
  { name: 'ring', parent: 'head', at: HF.world([0, -8.8, -6.6]) },
  ...pair('wing*', 'body', [4.5, 1, 15]),
  { name: 'tail1', parent: 'body', at: [0, 6, 7] },
  { name: 'drift', parent: 'root', at: [0, 0, 16] },
  ...face.joints,
];

// the wing plates: mirror_x() translate([4.5, 1, 15]) rotate([0, 0, 15]) rotate([0, 14, 0]) translate([-4.5, 0, -15])
const WF = subFrame([4.5, 1, 15], [0, 14, 15]);
const wingLocal = (c) => { const q = WF.local(c); return [q[0] + 4.5, q[1], q[2] + 15]; };
const FINGERS = [[4.5, 13.5], [9, 13.2], [13, 13.4], [16.5, 13.2], [17.6, 11.8], [16.6, 10.8], [17.3, 9.2], [15.4, 9.4],
  [15.4, 7.8], [13.4, 8.7], [12.9, 7.2], [11, 8.3], [10, 7.2], [8.6, 8.6], [6.6, 8.4], [4.6, 10]];
const COVERTS = [[4, 18.4], [8, 17.3], [12, 15.6], [15.2, 13.8], [15.6, 12.6], [12.8, 12.2], [10.6, 11.2], [8.6, 12],
  [6.4, 11.4], [4.4, 12.2]];
const wing = (c) => { const q = wingLocal(c); return Math.min(plateD(q, FINGERS, 1.0 + 0.9), plateD(q, COVERTS, 1.7 + 0.9)); };

// the bib (polish 2026-12-10): flat pointed blades, tips down, each row set in a V
const bib = [];
const bibR = (z) => 7 * Math.sqrt(Math.max(0, 1 - ((z - 13.5) / 7.4) ** 2)) + 0.15;
for (const [top, n, step] of [[21, 5, 24], [18.2, 4, 26], [15.4, 5, 24]]) {
  for (let k = 0; k < n; k++) {
    const off = k - (n - 1) / 2;
    const a = (off * step * Math.PI) / 180;
    const zt = top + 0.55 * Math.abs(off);
    const rr = bibR(zt - 1.6);
    bib.push(ell([2.4, 1.4, 2.4], [rr * Math.sin(a), 0.5 - rr * Math.cos(a) - 0.3, zt - 1.6]));
  }
}

const parts = [
  ['leg*', any(limb([3.3, 0.2, 7.8], [4.6, -0.4, 1.2], 2.1, 1.5), ell([4.6, 4.6, 1.6], [4.6, -1.4, 0.7]))],
  ['body', any(blob([[[7, 6.8, 7], [0, 0.5, 13.5]], [[6.4, 6.2, 5], [0, 0.3, 9]]]), ...bib)],
  ['head', inFrame(HF, any(blob([[[7.8, 9.4, 9.0], [0, 0.6, 0.6]], [[6.6, 8.0, 5.8], [0, -2.2, -3.8]]]),
    limb([0, -6.2, -4], [0, -11.2, -6.4], 2.5, 0.45), limb([0, -6.4, -5.6], [0, -9.4, -6.2], 1.7, 0.45)))],
  ['crest1', inFrame(HF, any(limb([0, 2.2, 7.4], [0, 6.6, 9.8], 3.0, 1.3), limb([0, 6.6, 9.8], [0, 11.8, 11.2], 1.3, 0.3),
    limb([0, 6.8, 7.6], [0, 12.8, 8.6], 1.5, 0.3), limb([0, 7.4, 4.6], [0, 12.2, 4.8], 1.5, 0.3)))],
  ['wing*', wing],
  ['tail1', any(...[-22, 0, 22].map((a) => petal([1.6, 0.7, 4.2], [Math.sin((a * Math.PI) / 180) * 2.2, 7, 7], [-58, a, 0])))],
];

function assign(c, rgb) {
  if (GOLD.some((g) => near(rgb, g))) return 'ring';
  if (LOOSE.some(([q, r]) => ellD(c, [r, r, r], q) < 1)) return 'drift';   // the loose feathers
  return pick(c, parts);
}

const ringSwing = (amp, cycles, u) => ({ ring: { r: [amp * osc(u, cycles, 0.2), 0, 0.6 * amp * osc(u, cycles, 0.45)] } });
const drift = (u, cycles = 1) => ({ drift: { p: [0, 0, 0.8 * osc(u, cycles)], r: [0, 0, 6 * osc(u, cycles, 0.25)] } });

const clips = birdClips({
  face, crest: ['crest1'], tail: ['tail1'], flapUp: 55,
  add: {
    idle: (t, u) => merge(ringSwing(5, 2, u), drift(u)),
    walk: (t, u) => merge(ringSwing(12, 2, u), drift(u, 1)),
    idle_flap: (t, u) => merge(ringSwing(14, 4, u), drift(u, 2)),
    idle_preen: (t, u) => merge(ringSwing(6, 2, u), drift(u)),
    idle_peck: (t, u) => merge(ringSwing(10, 3, u), drift(u)),
    lunge: (t, u) => ringSwing(-18 * K(u, [[0, 0], [0.4, 1], [1, 0]]), 0.5, 0.25),
    hurt: (t, u) => merge(ringSwing(16, 3, u), drift(u, 2)),
    celebrate: (t, u) => merge(ringSwing(16, 2, u), drift(u, 2)),
    faint: (t, u) => ({ ring: { r: [-20 * smooth((u - 0.2) / 0.5), 0, 0] } }),
  },
});

// fidget: drops the ring onto its foot, panics, snatches it back up, then a proud fluff with ^ ^
clips.idle_ring = {
  seconds: 2.6,
  pose: (t, u) => {
    const drop = K(u, [[0, 0], [0.12, 1], [0.48, 1], [0.6, 0]]);
    const panic = osc(u, 10) * win(u, 0.14, 0.46, 0.04);
    const bend = K(u, [[0.36, 0], [0.48, 1], [0.6, 0]]);
    const proud = win(u, 0.64, 0.95, 0.06);
    return merge({
      body: { r: [18 * bend, 0, 4 * panic], s: [1 + 0.04 * proud, 1 + 0.04 * proud, 1 + 0.03 * proud] },
      head: { r: [10 * drop + 14 * bend - 8 * proud, 0, 8 * panic] },
      ring: { p: [0, 0, -14 * drop], r: [30 * drop, 0, 0] },
      ...face.pose(proud > 0.4 ? 'happy' : 'open', blinks(u, [[0.2, 0.24]])),
      wingL: { r: [0, -30 * Math.abs(panic), 0] },
      wingR: { r: [0, 30 * Math.abs(panic), 0] },
    }, drift(u, 1), { tail1: { r: [0, 0, 8 * Math.sin(TAU * 4 * u) * proud] } });
  },
};

export default rigDef({ joints, assign, extras: face.extras, clips });
