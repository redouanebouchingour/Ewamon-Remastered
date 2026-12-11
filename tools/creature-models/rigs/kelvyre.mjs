// Kelvyre's rig: a lean biped split down the middle, fire on its right (-X), ice on its left (+X), standing in the
// game stance: head straight ahead, legs mirrored, the ice arm hanging, the fire arm held with its forearm forward and
// a flame floating over the clawed palm, a long ice tail with a burning tip trailing behind along +Y. The head sits in
// its own frame (scad headFrame(), now unturned); its eyes are painted almonds, blinked by eyeKit lids in each half's
// skin. The flames get joints of their own so they flicker (the hand flame, the crown on the head, the tail tip); the
// shoulder and forearm flames ride their arm. Numbers are scad/kelvyre.scad's. kelvyreRig(col, opts) is shared with
// the battle forms (kelvyre_majin, kelvyre_tenjin), which keep this body and change its colours and flame sizes.
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bipedClips } from './lib/biped.mjs';
import { blinks, eyeKit } from './lib/face.mjs';
import { capD, chainHit, closest, ellD, isAny, subFrame } from './lib/geo.mjs';

// fire / fireDk / ice / iceHi: the skins, the fire ear and the ice shards; flame: every glowing colour that is
// either a flame or laid on the skin (cracks, the seam); ring: the neck ring's colours
export const KELVYRE = {
  fire: [0.55, 0.21, 0.17],
  fireDk: [0.36, 0.15, 0.14],
  flame: [[0.96, 0.48, 0.06], [0.97, 0.76, 0.30], [0.97, 0.96, 0.85], [0.78, 0.25, 0.07]],
  ice: [0.54, 0.80, 0.97],
  iceHi: [0.68, 0.86, 0.96],
  ring: [[0.42, 0.44, 0.50], [0.55, 0.30, 0.12]],
};

const LEG = [[2.8, 0.2, 15.2], [3.6, -2.4, 9.8], [3.4, 1.0, 4.2], [3.6, -3.4, 1.2]];
const mx = (p, k) => [k * p[0], p[1], p[2]];
const [hipI, kneeI, ankleI, toeI] = LEG;
const [hipF, kneeF, ankleF, toeF] = LEG.map((p) => mx(p, -1));
const shF = [-5.2, 0.2, 25.2];
const elF = [-7.2, 0.6, 19.0];
const haF = [-7.4, -5.2, 20.8];
const shI = [5.2, 0.2, 25.0];
const elI = [7.2, 0.6, 19.0];
const haI = [7.0, -1.4, 13.6];
const TAIL = [[0, 2.6, 13.2], [1.0, 6.0, 9.4], [2.2, 9.6, 4.8], [3.4, 13.4, 2.2], [4.4, 17.4, 2.8], [4.8, 20.0, 6.2], [4.4, 19.8, 10.2]];
const TAILR = [1.9, 1.8, 1.75, 1.75, 1.8, 1.85, 1.6];
const tails = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'];
const BX = 0;
const NECK = [0, -0.4, 29.4];
const HEAD = subFrame([0, -0.4, 0], [0, 0, 0]);
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HAND_FLAME = add3(haF, [0, -0.4, 2.8]);
const TAIL_FLAME = add3(TAIL[6], [0, 0, -0.6]);
const CROWN = HEAD.world([-0.9, 0, 34.3]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// the part whose primitive c lies on (normalised distance), null beyond `max`
function bodyPart(c, max = Infinity) {
  const t = chainHit(c, TAIL, TAILR);
  const h = HEAD.local(c);
  return closest([
    ['head', Math.min(ellD(h, [5.4, 3.6, 2.7], [0, 0.6, 33.8]), ellD(h, [4.3, 3.1, 2.1], [0, -0.4, 31.3]),
      ellD(h, [2.0, 1.9, 1.0], [0, -1.5, 29.6]), ellD(h, [1.9, 1.8, 1.2], [-4.4, 1.0, 35.0]), ellD(h, [1.6, 1.8, 1.1], [4.0, 1.0, 34.9]),
      capD(c, add3(NECK, [0, 0, -0.6]), NECK, 1.8, 1.8))],
    ['body', Math.min(capD(c, [BX, 0.2, 15.6], [BX, 0.1, 18.4], 3.8, 3.0), capD(c, [BX, 0.1, 18.4], [BX, -0.3, 23.0], 3.0, 4.4),
      ellD(c, [5.6, 3.0, 1.9], [BX, 0.2, 25.3]), capD(c, [BX, 0.3, 25.5], add3(NECK, [0, 0, -0.8]), 2.0, 1.8))],
    ['armL', Math.min(ellD(c, [2, 2, 2], shI), capD(c, shI, elI, 1.75, 1.5))],
    ['foreL', capD(c, elI, haI, 1.5, 1.2)],
    ['handL', Math.min(ellD(c, [1.35, 1.15, 1.45], haI), capD(c, add3(haI, [0, -0.3, -0.6]), add3(haI, [0, -0.6, -2.8]), 1.3, 1.0))],
    ['armR', Math.min(ellD(c, [2.1, 2.1, 2.1], shF), capD(c, shF, elF, 2.0, 1.75))],
    ['foreR', capD(c, elF, haF, 1.75, 1.35)],
    ['handR', Math.min(ellD(c, [1.5, 1.5, 1.2], haF), capD(c, add3(haF, [0, -0.4, 0.4]), add3(haF, [0, -0.9, 2.5]), 1.7, 1.0))],
    ['legL', Math.min(capD(c, hipI, kneeI, 2.8, 1.9), capD(c, kneeI, ankleI, 1.8, 1.3), capD(c, ankleI, toeI, 1.6, 1.4))],
    ['legR', Math.min(capD(c, hipF, kneeF, 2.8, 1.9), capD(c, kneeF, ankleF, 1.8, 1.3), capD(c, ankleF, toeF, 1.6, 1.4))],
    [`tail${Math.min(6, t.i + 1)}`, t.d],
  ], max);
}

// col: the colours (KELVYRE's keys). opts.fk scales the flames (the scad's h and w; the roots stay put), opts.extra
// (c, rgb) claims a form's own parts first (a joint name, or null to fall through)
export function kelvyreRig(col, { fk = 1, extra = null } = {}) {
  const FIRE = col.fire;
  const FIRE_DK = col.fireDk;
  const FLAME = col.flame;
  const ICE = col.ice;
  const ICE_HI = col.iceHi;
  const RING = col.ring;
  // the middle of a scad flame(p, h, w, turn = 0, lean): its root plus half its height along its tilted axis
  const flameMid = (p, h, lean) => {
    const a = (lean * Math.PI) / 180;
    return add3(p, [Math.sin(a) * h * fk * 0.5, 0, Math.cos(a) * h * fk * 0.5]);
  };
  const ARM_FLAMES = [
    flameMid(add3(elF, [-1.2, 0.2, -1.2]), 4.6, 205),
    flameMid(add3(lerp3(elF, haF, 0.45), [-1.3, 0, -0.6]), 4.2, 240),
    flameMid(add3(lerp3(elF, haF, 0.8), [-1.2, 0, -0.4]), 3.2, 255),
  ];
  const SHOULDER_FLAME = flameMid(add3(shF, [-1.2, 1.0, 0]), 6.6, -10);

  // painted almonds on the face (scad decals): eyeKit's lids, sized to cover them, in the head's frame
  const face0 = eyeKit({
    eyes: [
      { side: 'L', at: [2.2, -2.6, 30.8], size: 1.2, yaw: 22, frame: HEAD },
      { side: 'R', at: [-2.1, -2.6, 30.7], size: 1.15, yaw: -22, frame: HEAD },
    ],
    skin: ICE,
  });
  // each eye's lid in its own half's skin
  const face = { ...face0, extras: face0.extras.map((x) => (x.joint === 'lidR' ? { ...x, color: FIRE } : x)) };

  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'legL', parent: 'root', at: hipI },
    { name: 'legR', parent: 'root', at: hipF },
    { name: 'body', parent: 'root', at: [BX, 0.2, 15.5] },
    { name: 'head', parent: 'body', at: [0, -0.4, 28.6] },
    { name: 'crown', parent: 'head', at: CROWN },
    { name: 'armL', parent: 'body', at: shI },
    { name: 'foreL', parent: 'armL', at: elI },
    { name: 'handL', parent: 'foreL', at: haI },
    { name: 'armR', parent: 'body', at: shF },
    { name: 'foreR', parent: 'armR', at: elF },
    { name: 'handR', parent: 'foreR', at: haF },
    { name: 'flameH', parent: 'handR', at: HAND_FLAME },
    { name: 'tail1', parent: 'body', at: TAIL[0] },
    ...tails.slice(1).map((n, i) => ({ name: n, parent: tails[i], at: TAIL[i + 1] })),
    { name: 'flameT', parent: 'tail6', at: TAIL_FLAME },
    ...face.joints,
  ];

  function assign(c, rgb) {
    if (extra) {
      const j = extra(c, rgb);
      if (j) return j;
    }
    // flames, the molten cracks and the seam share their colours: a triangle on a skin surface (a crack or the seam,
    // laid 0.16 to 0.22 proud, or a painted eye) belongs to that part, the rest to the flame whose middle is nearest
    if (isAny(rgb, FLAME)) {
      const skin = bodyPart(c, 1.2);
      if (skin !== null) return skin;
      return closest([
        ['flameH', dist(c, add3(HAND_FLAME, [0, 0, 2.3 * fk])) / (3 * fk)],
        ['crown', dist(c, HEAD.world([-0.9, 0, 37 + 2.7 * (fk - 1)])) / (3.4 * fk)],
        ['armR', dist(c, SHOULDER_FLAME) / (3.6 * fk)],
        ['foreR', Math.min(...ARM_FLAMES.map((m) => dist(c, m))) / (2.6 * fk)],
        ['flameT', dist(c, add3(TAIL_FLAME, [-0.6 * fk, 0, 4 * fk])) / (4.8 * fk)],
      ]);
    }
    // the neck ring and its drips ride the body
    if (isAny(rgb, RING) && c[2] > 24.5 && c[2] < 30 && Math.hypot(c[0], c[1] + 0.4) < 4.5) return 'body';
    // the fire ear
    if (isAny(rgb, [FIRE_DK]) && c[2] > 33.5) return 'head';
    // ice shards: the crest on the head, the shoulder and forearm shards, the knee shards, the tail ridge
    if (isAny(rgb, [ICE_HI])) {
      if (c[2] > 31.5) return 'head';
      const t = chainHit(c, TAIL, TAILR);
      return closest([
        ['armL', Math.min(dist(c, add3(shI, [0.8, 0.4, 3.0])) / 3.2, capD(c, shI, elI, 2.6, 2.4))],
        ['foreL', capD(c, elI, haI, 2.8, 2.4)],
        ['legL', Math.min(dist(c, add3(kneeI, [1.0, 1.6, 0.6])) / 1.8, dist(c, add3(kneeI, [1.8, 0.6, -1.7])) / 1.6)],
        [`tail${Math.min(6, t.i + 1)}`, t.d * 0.9],
      ]);
    }
    return bodyPart(c);
  }

  // the flames flicker: a quick uneven stretch and sway, `n` whole beats per clip so loops close
  const flick = (u, n, k = 1) => {
    const f = (ph) => 0.5 * osc(u, n, ph) + 0.5 * osc(u, n * 2, ph + 0.3);
    return {
      flameH: { s: [1 - 0.06 * k * f(0), 1, 1 + 0.16 * k * f(0.1)], r: [0, 7 * k * f(0.4), 0] },
      crown: { s: [1, 1, 1 + 0.12 * k * f(0.55)], r: [0, 6 * k * f(0.2), 0] },
      flameT: { s: [1 - 0.05 * k * f(0.7), 1, 1 + 0.14 * k * f(0.8)], r: [0, 8 * k * f(0.9), 0] },
    };
  };

  const base = bipedClips({
    face, tail: tails, hipH: 14, stride: 18, armSwing: 10,
    // it thrusts the fire palm at the foe: the arm swings up forward and the bent forearm straightens along it
    punch: { arm: [-70, 0, 0], fore: [80, 0, 0] },
    add: {
      idle: (t, u) => flick(u, 8),
      walk: (t, u) => flick(u, 4),
      idle_look: (t, u) => flick(u, 6),
      windup: (t, u) => merge(flick(u, 2, 1.5), { flameH: { s: 1 + 0.45 * smooth(u / 0.8) } }),
      lunge: (t, u) => merge(flick(u, 2, 1.5), { flameH: { s: 1 + 0.5 * K(u, [[0, 1], [0.4, 1.2], [0.7, 0.2], [1, 0]]) } }),
      hurt: (t, u) => flick(u, 3, 2),
      recoil: (t, u) => flick(u, 2, 1.5),
      celebrate: (t, u) => merge(flick(u, 4, 1.6), { flameH: { s: 1 + 0.35 * Math.abs(Math.sin(TAU * u)) }, flameT: { s: 1 + 0.25 * Math.abs(Math.sin(TAU * u)) } }),
      faint: (t, u) => ({ flameH: { s: 1 - 0.85 * smooth(u) }, crown: { s: [1, 1, 1 - 0.7 * smooth(u)] }, flameT: { s: 1 - 0.8 * smooth(u) } }),
      enter: (t, u) => merge(flick(u, 2), { flameH: { s: smooth(u / 0.7) } }),
      exit: (t, u) => flick(u, 2),
    },
  });

  const clips = {
    ...base,

    // fidget: it studies the flame in its palm, which swells and spins while frost creeps along the ice arm (a shiver)
    idle_flare: {
      seconds: 2.6,
      pose: (t, u) => {
        const on = win(u, 0.08, 0.86, 0.12);
        const swell = K(u, [[0, 0], [0.3, 0.2], [0.5, 1], [0.7, 0.8], [0.9, 0], [1, 0]]);
        return merge({
          head: { r: [-6 * on, 0, -16 * on] },
          armR: { r: [-10 * on, 0, 8 * on] },
          foreR: { r: [-6 * on, 0, 0] },
          flameH: { s: 1 + 0.6 * swell, r: [0, 0, 360 * smooth((u - 0.3) / 0.5)] },
          foreL: { r: [0, 2.5 * Math.sin(TAU * 9 * u) * swell, 0] },
          ...face.pose('open', blinks(u, [[0.9, 0.95]])),
          body: { r: [0, 0, -4 * on] },
        }, flick(u, 6));
      },
    },

    // fidget: the two halves disagree: the fire hand clenches and the ice hand flexes, it shakes them both out
    idle_shake: {
      seconds: 2.0,
      pose: (t, u) => {
        const s1 = win(u, 0.1, 0.45, 0.06);
        const s2 = win(u, 0.5, 0.85, 0.06);
        return merge({
          handR: { s: [1, 1, 1 - 0.18 * s1] },
          handL: { s: [1, 1, 1 - 0.18 * s1] },
          foreR: { r: [0, 0, 6 * Math.sin(TAU * 8 * u) * s2] },
          foreL: { r: [0, 0, -6 * Math.sin(TAU * 8 * u) * s2] },
          head: { r: [4 * s1, 0, 8 * Math.sin(TAU * 2 * u) * s2] },
          ...face.pose('open', 0.4 * s1),
        }, flick(u, 4, 1 + s1));
      },
    },
  };

  return rigDef({ joints, assign, extras: face.extras, clips });
}

export default kelvyreRig(KELVYRE);
