// Tombdune's rig: a sandstone sarcophagus that stays put on its feet (root) with its tall arched lid standing open
// behind (it creaks on a hinge at the back of the rim), and the speckled purple ooze spirit welling out of it on the
// floater template: the ooze body bobs, the masked head (built in its own frame, turned -12 deg) turns, the dripping
// arms reach over the rim. Numbers are scad/tombdune.scad's.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { capD, chainHit, closest, ellD, fold, isAny, near, side, subFrame } from './lib/geo.mjs';
import { floaterClips } from './lib/floater.mjs';

const STONE = [[0.78, 0.63, 0.4], [0.6, 0.46, 0.3], [0.95, 0.76, 0.3]];
const INSIDE = [0.2, 0.16, 0.19];
const OOZE_DK = [0.34, 0.21, 0.51];
const EYE = [[0.98, 0.94, 0.98], [0.93, 0.5, 0.85]];
const PEBBLE = [0.36, 0.28, 0.24];
const HF = subFrame([-0.5, -1, 29.5], [0, 0, -12], 1);
const ARM = [[4, -1, 21], [9, -1.6, 22.2], [13, -1.6, 21.6], [16.6, -1, 20.6]];
const ARM_R = [2.4, 1.5, 2.1, 1.6];
// the scad's drips under each hand: [x, top z, bottom z, root radius]
const DRIPS = [[11.6, 19.6, 16.6, 0.85], [13.4, 18.8, 15.2, 1.0], [15.1, 18.6, 16.0, 0.85], [16.9, 18.4, 17.0, 0.65]];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'lid', parent: 'root', at: [-0.5, 9, 19.5] },
  { name: 'body', parent: 'root', at: [0, 0, 18] },
  { name: 'head', parent: 'body', at: [-0.5, -1, 25] },
  { name: 'eyes', parent: 'head', at: HF.world([0, -5.6, -0.9]) },
  { name: 'armL', parent: 'body', at: ARM[0] },
  { name: 'handL', parent: 'armL', at: ARM[2] },
  { name: 'armR', parent: 'body', at: [-ARM[0][0], ARM[0][1], ARM[0][2]] },
  { name: 'handR', parent: 'armR', at: [-ARM[2][0], ARM[2][1], ARM[2][2]] },
];

// the mask's dome in the head frame (the tiara and diamond are layers a hair proud of it)
const maskD = (h) => ellD(h, [7.6, 3.3, 6.8], [-1, -3, 0.3]);

function assign(c, rgb) {
  const S = side(c);
  const f = fold(c);
  const h = HF.local(c);
  if (isAny(rgb, EYE, 0.03)) return 'eyes';
  if (near(rgb, OOZE_DK, 0.03)) return c[2] > 24 ? 'eyes' : `hand${S}`;   // the eye sockets; the drop under each hand
  if (near(rgb, INSIDE, 0.03)) return 'lid';
  if (near(rgb, PEBBLE, 0.03)) return 'head';
  if (isAny(rgb, STONE, 0.03)) {
    if (c[2] > 23 && maskD(h) < 1.12) return 'head';                    // the mask, its tiara and brow diamond
    return c[2] > 19.5 ? 'lid' : 'root';
  }
  // the ooze and its white speckles
  const body = Math.min(ellD(c, [8.2, 7.4, 2.4], [0, 0, 17.6]), ellD(c, [5.6, 5, 3.6], [-0.5, -1, 23]),
    ellD(c, [4.2, 2.4, 2.2], [-1.4, -6.6, 17]), capD(c, [-1.2, -7.2, 18.2], [-1.2, -8.9, 15.6], 1.1, 0.7));
  const head = ellD(h, [4.6, 4.4, 5], [0.8, 0.6, -0.4]);
  // the upper arm with its top lump, the web under the shoulder and the drip under the elbow
  const arm = Math.min(capD(f, ARM[0], ARM[1], ARM_R[0], ARM_R[1]), ellD(f, [1.4, 1.3, 1.1], [6, -1.2, 23.1]),
    capD(f, [4.4, -1, 19.2], [8.6, -1.6, 20.6], 1.6, 0.8), capD(f, [8, -1.6, 20.9], [8.3, -1.7, 18.2], 0.75, 0.5)) * 1.02;
  const hand = Math.min(chainHit(f, ARM.slice(1), ARM_R.slice(1)).d, ellD(f, [2.6, 1.8, 2.5], [13.6, -1.5, 20.6]),
    ellD(f, [1.3, 1.1, 1.2], [17.3, -1.1, 18.8]), ellD(f, [1.2, 1.1, 0.9], [10.6, -1.7, 23.1]), ellD(f, [1.5, 1.3, 1.1], [14.4, -1.3, 22.7]),
    ...DRIPS.map((d) => capD(f, [d[0], -1.6, d[1]], [d[0] + 0.25, -1.7, d[2]], d[3], d[3] * 0.7)));
  return closest([['head', head], ['body', body], [`arm${S}`, arm], [`hand${S}`, hand]]);
}

// the lid creaks on its hinge now and then
const creak = (u, amp, cycles = 1) => ({ lid: { r: [amp * osc(u, cycles, 0.3), 0, 0] } });

const base = floaterClips({
  bob: 0.7,
  add: {
    idle: (t, u) => creak(u, 1.5),
    walk: (t, u) => creak(u, 3, 2),
    hurt: (t, u) => ({ lid: { r: [-8 * K(u, [[0, 0], [0.2, 1], [1, 0.3]]), 0, 0] } }),
    faint: (t, u) => ({ lid: { r: [12 * K(u, [[0.3, 0], [0.9, 1]]), 0, 0] } }),
    celebrate: (t, u) => creak(u, 6, 2),
  },
});

const clips = {
  ...base,

  // fidget: sinks back into the coffin to peek over the rim, then oozes up again with a little wave
  idle_peek: {
    seconds: 2.8,
    pose: (t, u) => {
      const down = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.8, 0]]);
      const look = K(u, [[0.2, 0], [0.32, 18], [0.45, 18], [0.55, -18], [0.62, 0]]);
      const wave = Math.sin(Math.PI * 2 * 3 * u) * win(u, 0.78, 0.98, 0.04);
      return merge({
        body: { p: [0, 0, -3.5 * down], s: [1 + 0.06 * down, 1 + 0.06 * down, 1 - 0.12 * down] },
        head: { r: [0, 0, look] },
        armL: { r: [0, 20 * down - 40 * win(u, 0.78, 0.98, 0.06), 0] },
        armR: { r: [0, -20 * down, 0] },
        handL: { r: [0, 0, 20 * wave] },
        eyes: { s: [1, 1, 1 - 0.2 * down] },
      }, creak(u, 2));
    },
  },
};

export default rigDef({ joints, assign, clips });
