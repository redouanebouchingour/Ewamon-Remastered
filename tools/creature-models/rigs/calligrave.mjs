// Calligrave's rig: an upright ink-weasel torso rising out of an enso coil (the serpent template: the coil is the
// root and stays on the ground, the torso a three-link spine), arms with the slate shoulder plates riding on them,
// the two scarf ends fluttering on their own joints, and three brush tails fanned behind, each on two links (the
// template moves the middle one; the side ones copy it, mirrored, with a little lag of their own). Numbers are
// scad/calligrave.scad's (new model, 2026-12-10). `calligraveRig()` is shared with calligrave_majin.mjs, which
// passes its own colours.
import { K, merge, mirror, osc, rigDef, win } from './lib/anim.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, capD, chainHit, closest, ellD, fold, isAny, side } from './lib/geo.mjs';
import { serpentClips } from './lib/serpent.mjs';

const DEG = Math.PI / 180;
const HEAD = [[[5.6, 5.4, 4.6], [0, -5, 34.5]], [[2.8, 3.8, 2.2], [0, -10.2, 32.4]], [[5, 4, 3], [0, -6.6, 31.8]]];
const SPINE = [[0, -5, 4.6], [0, -6, 10], [0, -5.6, 16], [0, -4.6, 21], [0, -4.2, 26], [0, -4.6, 30]];
const SPINE_R = [4.8, 4.9, 5, 5, 4.2, 3.8];
const CHEST = [[6.6, 4.8, 5.6], [0, -4.4, 20.8]];
const RING_A = []; for (let a = -90; a <= 250; a += 17) RING_A.push(a);
const RING_T = RING_A.map((a, i) => 5 - (2 * i) / (RING_A.length - 1));
const RING = RING_A.map((a, i) => [10.5 * Math.cos(a * DEG), 3.5 + 9.5 * Math.sin(a * DEG), RING_T[i]]);
const ARM = [[5.4, -4.6, 23], [8.6, -6, 18.4], [8.2, -8.6, 15.4]];
const HAND = [[1.6, 1.8, 1.4], [8, -9.4, 14.8]];
const PLATE = [6, -3.6, 24.8];
const END1 = [[2.4, -0.4, 28.6], [3.6, 3.6, 29.6], [4.4, 7.4, 31.2], [5, 10.6, 31.6]];
const END2 = [[-2.4, -0.4, 27.4], [-3.4, 3.4, 26.4], [-4.2, 7, 25.8], [-4.6, 9.6, 24.6]];
// the brush tails: shaft points, then bulb and tip (middle one, and the +X one; the -X one mirrors)
export const TAIL_M = [[0, 12, 6], [0, 14.6, 11.6], [0, 16.4, 17], [0, 17, 19.4], [0, 17.3, 21.8], [0, 17.4, 23.4], [0, 18.4, 26.6], [0, 19.8, 28.4]];
export const TAIL_S = [[2.2, 11.6, 6], [5, 14, 10.4], [7.4, 15.2, 14.2], [8.4, 15.7, 16.2], [9.1, 16.1, 18.5], [9.4, 16.3, 20.1], [10.6, 17.2, 22.9], [11.9, 18.3, 24.2]];
export const TAIL_R = [1.5, 1.2, 1.05, 1.6, 2.4, 2, 1.3, 0.12];

export function calligraveRig(col, o = {}) {
  // o.more: extra joints (the Majin's jaw and blade strokes), o.pre(c, rgb): their assign rule, tried first,
  // o.layer(name, t, u): their motion, layered on every clip
  const { claws = [], more = [], pre = null, layer = null } = o;
  const eyeL = { side: 'L', at: [3.1, -9.3, 34.6], size: 1.95, yaw: 30, flat: 0.5 };
  const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: col.fur[0] });

  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'spine1', parent: 'root', at: [0, -5, 5] },
    { name: 'spine2', parent: 'spine1', at: [0, -5.8, 13] },
    { name: 'spine3', parent: 'spine2', at: [0, -5, 19.5] },
    { name: 'head', parent: 'spine3', at: [0, -4.4, 29.4] },
    { name: 'scarfA', parent: 'spine3', at: END1[0] },
    { name: 'scarfB', parent: 'spine3', at: END2[0] },
    { name: 'armL', parent: 'spine3', at: ARM[0] },
    { name: 'foreL', parent: 'armL', at: ARM[1] },
    { name: 'armR', parent: 'spine3', at: [-ARM[0][0], ARM[0][1], ARM[0][2]] },
    { name: 'foreR', parent: 'armR', at: [-ARM[1][0], ARM[1][1], ARM[1][2]] },
    // the tails rise: a rest tilt turns each base frame so its local +Y runs up the tail
    { name: 'tail1', parent: 'root', at: TAIL_M[0], rot: [70, 0, 0] },
    { name: 'tail2', parent: 'tail1', at: TAIL_M[3] },
    { name: 'tailL1', parent: 'root', at: TAIL_S[0], rot: [54, 0, -56] },
    { name: 'tailL2', parent: 'tailL1', at: TAIL_S[3] },
    { name: 'tailR1', parent: 'root', at: [-TAIL_S[0][0], TAIL_S[0][1], TAIL_S[0][2]], rot: [54, 0, 56] },
    { name: 'tailR2', parent: 'tailR1', at: [-TAIL_S[3][0], TAIL_S[3][1], TAIL_S[3][2]] },
    ...more,
    ...face.joints,
  ];

  const torsoJoint = (z) => (z < 12.5 ? 'spine1' : z < 19.5 ? 'spine2' : z < 29.6 ? 'spine3' : 'head');
  const tailHit = (c) => {
    const f = fold(c);
    const m = chainHit(c, TAIL_M, TAIL_R);
    const s = chainHit(f, TAIL_S, TAIL_R);
    if (m.d <= s.d) return [m.i >= 3 ? 'tail2' : 'tail1', m.d];
    return [`tail${side(c)}${s.i >= 3 ? 2 : 1}`, s.d];
  };

  function assign(c, rgb) {
    const f = fold(c);
    const S = side(c);
    const pj = pre?.(c, rgb);
    if (pj) return pj;
    const tl = tailHit(c);
    // the brush heads: ink tips, cream bulbs, slate bands, all near a tail
    if (c[1] > 10 && c[2] < 30 && tl[1] < 1.6 && !isAny(rgb, col.scarf, 0.03)) {
      if (!isAny(rgb, col.fur, 0.03)) return tl[0];
    }
    if (isAny(rgb, col.scarf, 0.03)) {
      if (c[1] > -0.2 && c[2] > 23.5 && Math.abs(c[0]) > 1.6) return c[0] > 0 ? 'scarfA' : 'scarfB';
      return 'spine3';
    }
    if (isAny(rgb, col.scrollEnd ?? [], 0.03)) return 'scarfA';
    if (isAny(rgb, [...col.ink, ...claws], 0.03) && c[2] < 17 && f[0] > 5.5) return `fore${S}`;
    if (isAny(rgb, col.ink, 0.03) && c[2] > 29) return 'head';   // whiskers
    if (isAny(rgb, col.slate, 0.03)) {
      if (c[2] > 30) return 'head';                                // the brow plates
      if (ellD(f, [4.6, 4.8, 4.6], PLATE) < 1.15 && f[0] > 3.5) return `arm${S}`;
      return c[2] < 20.5 ? 'spine2' : 'spine3';                    // the back shell
    }
    if (!isAny(rgb, [...col.fur, ...col.cream, ...col.tan], 0.03)) return c[2] > 29 ? 'head' : c[2] > 16 ? 'spine3' : torsoJoint(c[2]);   // eyes, nose; the seal
    // one fur / cream / tan body: the coil, the torso, the arms, the tails, the head
    const ring = chainHit(c, RING, RING_T);
    const sp = chainHit(c, SPINE, SPINE_R);
    const j = closest([
      ['root', ring.d],
      ['torso', Math.min(sp.d, ellD(c, ...CHEST))],
      ['head', blobD(c, HEAD)],
      [`arm${S}`, capD(f, ARM[0], ARM[1], 1.9, 1.6)],
      [`fore${S}`, Math.min(capD(f, ARM[1], ARM[2], 1.6, 1.4), ellD(f, ...HAND))],
      [tl[0], tl[1]],
    ]);
    if (j === 'torso') return torsoJoint(c[2]);
    return j;
  }

  // the scarf ends flutter back in the wind of the move
  const scarf = (u, cycles, amp, back = 0) => ({
    scarfA: { r: [-back + amp * osc(u, cycles), 0, 0.6 * amp * osc(u, cycles, 0.25)] },
    scarfB: { r: [back + amp * osc(u, cycles, 0.4), 0, -0.6 * amp * osc(u, cycles, 0.65)] },
  });
  // the side tails copy the middle one (mirrored), plus a sway of their own so the three never move as one
  const addR = (q, r) => ({ ...q, r: (q?.r ?? [0, 0, 0]).map((v, i) => v + r[i]) });
  const fan = (p, u, cycles = 1, amp = 4) => ({
    tailL1: addR(p.tail1, [0, 0, amp * osc(u, cycles, 0.2)]),
    tailL2: addR(p.tail2, [0, 0, 0]),
    tailR1: mirror(addR(p.tail1, [0, 0, amp * osc(u, cycles, 0.55)])),
    tailR2: mirror(addR(p.tail2, [0, 0, 0])),
  });

  const base = serpentClips({
    face, spine: ['spine1', 'spine2', 'spine3'], tail: ['tail1', 'tail2'],
    add: {
      idle: (t, u) => scarf(u, 2, 6),
      walk: (t, u) => scarf(u, 2, 10, 14),
      windup: (t, u) => scarf(u, 1, 4, 6),
      lunge: (t, u) => scarf(u, 1, 10, 22 * win(u, 0.1, 0.8, 0.1)),
      hurt: (t, u) => scarf(u, 3, 14),
      recoil: (t, u) => scarf(u, 1, 8),
      faint: (t, u) => scarf(u, 1, 6, -10 * u),
      celebrate: (t, u) => scarf(u, 3, 14, 10),
      enter: (t, u) => scarf(u, 1, 12, 8),
      exit: (t, u) => scarf(u, 1, 8),
      idle_hiss: (t, u) => scarf(u, 4, 8),
      idle_rear: (t, u) => scarf(u, 2, 7),
    },
  });

  const own = {
    // fidget: the three brushes write in the air in turn, one stroke each, the eyes narrowed in focus
    idle_write: {
      seconds: 3,
      pose: (t, u) => {
        const stroke = (u0) => win(u, u0, u0 + 0.22, 0.06) * osc(u, 6);
        const a = stroke(0.12); const b = stroke(0.38); const c = stroke(0.62);
        const focus = win(u, 0.08, 0.9, 0.08);
        return merge({
          spine3: { r: [3 * focus, 0, 0] },
          head: { r: [6 * focus, 0, 10 * a - 10 * c] },
          tail1: { r: [-12 * win(u, 0.38, 0.6, 0.06), 0, 14 * b] },
          tail2: { r: [18 * b, 0, 10 * b] },
          tailL1: { r: [-10 * win(u, 0.12, 0.34, 0.06), 0, 14 * a] },
          tailL2: { r: [18 * a, 0, 10 * a] },
          tailR1: { r: [-10 * win(u, 0.62, 0.84, 0.06), 0, -14 * c] },
          tailR2: { r: [18 * c, 0, -10 * c] },
          ...face.pose('open', 0.4 * focus + blinks(u, [[0.93, 0.97]])),
        }, scarf(u, 3, 5));
      },
    },

    // fidget: it smooths the scarf with one claw, then flicks the end back over its shoulder, ^ ^
    idle_scarf: {
      seconds: 2.4,
      pose: (t, u) => {
        const reach = K(u, [[0, 0], [0.2, 1], [0.55, 1], [0.7, 0]]);
        const flick = win(u, 0.58, 0.8, 0.05);
        const proud = win(u, 0.7, 0.96, 0.05);
        return merge({
          armL: { r: [-50 * reach, 20 * reach, 30 * reach] },
          foreL: { r: [-60 * reach, 0, 0] },
          head: { r: [10 * reach - 8 * proud, 0, 14 * reach] },
          scarfA: { r: [-30 * flick, 0, 20 * flick] },
          ...face.pose(proud > 0.4 ? 'happy' : 'open', blinks(u, [[0.3, 0.35]])),
        }, scarf(u, 2, 4));
      },
    },
  };

  // the side tails copy the middle one unless a clip writes them itself (idle_write)
  const clips = {};
  for (const [name, c] of Object.entries({ ...base, ...own })) {
    clips[name] = { ...c, pose: (t, u) => { const p = c.pose(t, u); return merge({ ...fan(p, u, name === 'walk' ? 1 : 2), ...p }, layer?.(name, t, u)); } };
  }

  return rigDef({ joints, assign, extras: face.extras, clips });
}

export default calligraveRig({
  fur: [[0.27, 0.28, 0.41]],
  cream: [[0.93, 0.87, 0.76]],
  tan: [[0.77, 0.68, 0.58]],
  slate: [[0.42, 0.43, 0.53], [0.55, 0.55, 0.62]],
  ink: [[0.11, 0.1, 0.18]],
  scarf: [[0.9, 0.84, 0.72]],
  scrollEnd: [[0.45, 0.35, 0.33]],
});
