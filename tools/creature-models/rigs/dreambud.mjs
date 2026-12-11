// Dreambud's rig: a sleepy pastel cloud on stubby feet, a band of pink puffs, heavy-lidded painted eyes (squashed a
// little to blink, never far), a crescent moon on its brow that rocks, little stars drifting round it. Numbers are
// scad/dreambud.scad's (the sprite-matched model, 2026-12-04): the core ellipsoid C / R, the eye and moon decals are
// shells over the core (so they squash and rock without opening a hole), the feet stay on the root and the cloud
// only bobs a little above them.
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { floaterClips } from './lib/floater.mjs';
import { ellD, isAny, near } from './lib/geo.mjs';

const LAV_DK = [0.58, 0.5, 0.76];
const MOON = [0.99, 0.92, 0.6];
const LID = [0.52, 0.44, 0.72];
const STAR_PINK = [0.97, 0.7, 0.78];
const STARS = [STAR_PINK, [0.6, 0.74, 0.96], [0.66, 0.55, 0.9]];
const EYE = [[1, 1, 1], [0.05, 0.04, 0.07], LID];
// the scad's sheet offsets: sheet x = 0.866 x + 0.5 y - OX, sheet z = z - OZ
const OX = 2.4;
const OZ = -8.9;
// the scad turns the face decals FACE_TURN (-10.8 deg) about the core's axis: turn back before reading the sheet
const FT = (10.8 * Math.PI) / 180;
const sheet = (c) => {
  const x = c[0] * Math.cos(FT) - c[1] * Math.sin(FT);
  const y = c[0] * Math.sin(FT) + c[1] * Math.cos(FT);
  return [0.866 * x + 0.5 * y - OX, c[2] - OZ];
};

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 6] },
  { name: 'eyes', parent: 'body', at: [0, -10.8, 14] },
  { name: 'moon', parent: 'body', at: [0, -10.3, 20.4] },
  { name: 'stars', parent: 'root', at: [0, 0, 16] },
];

function assign(c, rgb) {
  if (near(rgb, LAV_DK) && c[2] < 3.6 && ellD(c, [2.9, 2.8, 1.9], [Math.sign(c[0]) * 5.5, -0.6, 1.7]) < 1.15) return 'root';
  if (near(rgb, MOON)) return 'moon';
  if (isAny(rgb, EYE) && c[1] < -4) {
    const [sx, sz] = sheet(c);
    if (Math.hypot(sx + 5.85, sz - 29.3) < 4) return 'moon';
    if (sz > 20.8 && sz < 27) return 'eyes';
  }
  if (isAny(rgb, STARS)) {
    // the two big ornaments sit on the head; the small ones drift
    if (near(rgb, STAR_PINK) && ellD(c, [5.5, 4, 5.5], [Math.sign(c[0]) * 12.6, -3.1, 22]) < 1) return 'body';
    return 'stars';
  }
  return 'body';
}

// the moon rocks on the brow and the little stars drift round
const sky = (u, amp = 1, cycles = 1) => ({
  moon: { r: [0, 4 * amp * osc(u, cycles), 0] },
  stars: { r: [0, 0, 8 * amp * osc(u, cycles, 0.2)], p: [0, 0, 0.6 * amp * osc(u, cycles * 2)] },
});
const add = {
  idle: (t, u) => sky(u, 1, 1),
  walk: (t, u) => sky(u, 1.4, 1),
  idle_spin: (t, u) => sky(u, 2, 2),
  idle_cackle: (t, u) => sky(u, 1.5, 4),
  hurt: (t, u) => ({ moon: { r: [0, 12 * win(u, 0.05, 0.8, 0.1), 0] } }),
  faint: (t, u) => ({ moon: { r: [0, -16 * K(u, [[0.2, 0], [0.7, 1]]), 0] } }),
  celebrate: (t, u) => sky(u, 3, 2),
};

const base = floaterClips({ bob: 0.5, add });

const clips = {
  ...base,
  // fidget: nods off, sinking and squashing a little, the eyes drooping, then jolts awake
  idle_doze: {
    seconds: 3.2,
    pose: (t, u) => {
      const nod = K(u, [[0, 0], [0.35, 1], [0.72, 1], [0.76, -0.3], [0.9, 0]]);
      return merge({
        body: { r: [6 * nod, 0, 3 * nod], s: [1 + 0.03 * nod, 1 + 0.03 * nod, 1 - 0.05 * nod] },
        eyes: { s: [1, 1, 1 - 0.22 * Math.max(0, nod)] },
      }, sky(u, 0.6 + Math.max(0, nod), 1));
    },
  },
};

export default rigDef({ joints, assign, clips });
