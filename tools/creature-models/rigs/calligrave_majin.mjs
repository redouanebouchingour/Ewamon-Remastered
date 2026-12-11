// Calligrave Majin's rig: Calligrave's body (calligrave.mjs) in its black-crimson colours. The glowing cracks count as
// skin, so each goes with the part it is laid on; the dropped jaw (cream, with the lower fangs) gets the template's
// jaw joint, and the jagged blade strokes behind the coil sway on their own joints, one per side. Numbers are
// scad/calligrave_majin.scad's.
import { osc, win } from './lib/anim.mjs';
import { plate } from './lib/biped.mjs';
import { chainHit, ellD, fold, isAny, near, side, subFrame, unrot } from './lib/geo.mjs';
import { TAIL_M, TAIL_R, TAIL_S, calligraveRig } from './calligrave.mjs';

const CREAM = [0.92, 0.84, 0.74];
const FANG = [0.93, 0.88, 0.8];
const CRACK = [1, 0.23, 0.23];
const MAW = [0.42, 0.05, 0.1];
const JAW = [[2.3, 3.4, 1.1], [0, -9.4, 29.9]];
const BLADE = [[-1.2, 0], [1.4, 0], [2, 3.6], [1.2, 5.8], [2.8, 8.6], [1.8, 11], [3.4, 14.6], [0.6, 11.8], [-0.2, 8.4], [0.8, 6.4], [-0.8, 3.4]];
const BLADES = [subFrame([4.4, 12.4, 5], [16, 10, 90], [1.4, 1, 1.4]), subFrame([8.6, 8.8, 5], [24, 8, 70], [1.2, 1, 1.2])];
const bladeD = (c) => Math.min(...BLADES.map((F) => plate(BLADE, 0.9, F)(fold(c))));

const jawLocal = (c) => unrot([14, 0, 0], [c[0] - JAW[1][0], c[1] - JAW[1][1], c[2] - JAW[1][2]]);

export default calligraveRig({
  fur: [[0.3, 0.12, 0.2], CRACK],
  cream: [CREAM],
  tan: [[0.7, 0.53, 0.47]],
  slate: [[0.34, 0.34, 0.41], [0.47, 0.47, 0.54]],
  ink: [[0.14, 0.06, 0.12]],
  scarf: [[0.8, 0.63, 0.56]],
  scrollEnd: [[0.45, 0.25, 0.27]],
}, {
  more: [
    { name: 'jaw', parent: 'head', at: [0, -7, 30.8] },
    { name: 'bladeL', parent: 'root', at: [5.6, 10.6, 5] },
    { name: 'bladeR', parent: 'root', at: [-5.6, 10.6, 5] },
  ],
  pre: (c, rgb) => {
    if (c[2] > 28 && c[2] < 31.4 && c[1] < -6 && (near(rgb, CREAM, 0.03) || near(rgb, FANG, 0.03))) {
      if (near(rgb, FANG, 0.03)) return c[2] < 31 ? 'jaw' : 'head';
      if (ellD(jawLocal(c), JAW[0]) < 1.2) return 'jaw';
    }
    if (near(rgb, MAW, 0.03)) return 'head';
    if (c[1] > 6 && c[2] > 4 && isAny(rgb, [[0.3, 0.12, 0.2], CRACK], 0.03)) {
      // the plate's rounded rim reaches about 2.7 on this scale; a tail shaft through the stroke stays a tail
      const b = bladeD(c);
      const t = Math.min(chainHit(c, TAIL_M, TAIL_R).d, chainHit(fold(c), TAIL_S, TAIL_R).d);
      if (b < 3.2 && t > 1.12) return `blade${side(c)}`;
    }
    return null;
  },
  // the blade strokes lash like flames; the jaw hangs a little open all the time and snaps in the lunge
  layer: (name, t, u) => {
    const k = name === 'walk' || name === 'lunge' || name === 'hurt' || name === 'celebrate' ? 2 : 1;
    const steps = name === 'idle' ? 4 : name === 'walk' ? 2 : 1;
    return {
      bladeL: { r: [5 * k * osc(u, steps), 0, 7 * k * osc(u, steps, 0.3)] },
      bladeR: { r: [5 * k * osc(u, steps, 0.5), 0, -7 * k * osc(u, steps, 0.8)] },
      jaw: { r: [name === 'lunge' ? 14 * win(u, 0.1, 0.4, 0.1) : 3 * (osc(u, steps) * 0.5 + 0.5), 0, 0] },
    };
  },
});
