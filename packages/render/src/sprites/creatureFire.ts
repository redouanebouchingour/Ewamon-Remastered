/**
 * Fire that burns (IMPLEMENTATION-NOTES "Fire that burns"): the flames on a 3D creature move. `tools/creature-models` marks them in the
 * GLB (`src/fire.mjs`, the `_fire` attribute); this is what the creature material does with the marks:
 *
 * - The flame's own surface sways and stretches, more towards its tip; the tip frays and tears off in rising noise, and
 *   its heat runs up it: pale in the heart, deep at the rim.
 * - Loose licks: quads the vertex stage turns to the camera, each rising off its place on the flame, tapering and going
 *   out, over and over. They are part of the creature's mesh and hang on its bones, so a flame on a hand goes where the hand
 *   goes and a flame a clip hides (a joint shrunk to nothing) takes its licks along.
 *
 * All of it is cut out, not blended (`alphaTest`): the same draw call as the body, no sorting, nothing on the CPU per frame. The
 * hue is the creature's own (vertex colour, so a shiny's flames shift with it); the heat only moves it between a deep and a pale tone.
 */
import type { BufferGeometry, Node } from 'three/webgpu';
import {
  abs, attribute, cameraWorldMatrix, exp, float, fract, length, mix, modelWorldMatrixInverse, mx_noise_float, normalLocal, oneMinus, positionLocal, select,
  sin, smoothstep, sqrt, step, varying, vec2, vec3, vec4,
} from 'three/tsl';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** The attribute's name as `GLTFLoader` gives it (`_FIRE`). */
export const FIRE_ATTRIBUTE = '_fire';

export const CREATURE_FIRE = Object.freeze({
  /** The size (m on the 1 m creature) of a lick marked 240 of 255 (`LICK_MAX`, `LICK_STEPS` in fire.mjs). */
  lickMax: 0.5,
  lickSteps: 240,
  /** A skinned normal's length at scale 1: the rig keeps positions in steps of 1 / 2048 m and folds the scale into its inverse binds. */
  skinScale: 32767 / 2048,
  /** Lives per second of a loose lick, slowest to quickest; how far it rises in one (× its size). */
  lickRate: [0.95, 1.65] as const,
  lickRise: 1.05,
  /** The sway at the tip of a flame, × its length. */
  sway: 0.13,
  stretch: 0.12,
  /** The noise in a flame: cells along its length, cycles per second upwards. */
  cells: 2.6,
  climb: 2.3,
  /** Emissive gain on the fire's colour. */
  gain: 1.5,
  /** The share of its colour a flame still shows by the day's light. */
  lit: 0.12,
  /** The fire's tone: exposure of its hue from the coldest rim to the hottest heart. */
  cold: 0.55,
  hot: 15,
});

/** Whether a body has flames marked (then it draws with the material that burns). */
export function hasFire(g: BufferGeometry): boolean {
  return g.getAttribute(FIRE_ATTRIBUTE) !== undefined;
}

export interface CreatureFireNodes {
  /** The vertex stage: the skinned position with the flames' sway, and the loose licks' corners. */
  readonly position: V3;
  /** 1 on fire, 0 on the body. */
  readonly on: F;
  /** 1 where there is flame (or body), 0 where it is torn away. */
  readonly shown: F;
  /** The fire's colour for a hue (linear rgb). */
  color(hue: V3): V3;
}

/** The nodes for a body with flames. `time`: seconds, scaled; `facing`: |normal · view|. */
export function creatureFire(time: F, facing: F): CreatureFireNodes {
  const C = CREATURE_FIRE;
  const mark = attribute(FIRE_ATTRIBUTE, 'vec4') as unknown as Node<'vec4'>;
  const isSkin = step(0.97, mark.x);
  const isLick = step(0.002, mark.x).mul(oneMinus(isSkin));
  const skin = varying(isSkin) as unknown as F;
  const lick = varying(isLick) as unknown as F;
  const m = varying(mark) as unknown as Node<'vec4'>;
  const at = positionLocal.toVar();
  const scale = length(normalLocal).div(C.skinScale);

  // ---- the flame's surface: a wave running up it, wider towards the tip
  const reach = mark.y;
  const len = mark.z.max(0.02);
  const k = float(1).div(len);
  const y = at.y.mul(k);
  const wave = vec3(
    sin(y.mul(3.6).sub(time.mul(7.1)).add(at.x.mul(9))).add(sin(y.mul(7.3).sub(time.mul(12.7)).add(at.z.mul(14))).mul(0.45)),
    sin(time.mul(8.3).add(at.x.mul(21)).add(at.z.mul(17))).mul(0.6).add(sin(time.mul(13.9).add(at.z.mul(31)).sub(at.x.mul(11))).mul(0.4)).mul(C.stretch / C.sway),
    sin(y.mul(3.1).sub(time.mul(6.3)).add(at.z.mul(8)).add(2.1)).add(sin(y.mul(6.7).sub(time.mul(11.1)).add(at.x.mul(13))).mul(0.45)),
  );
  const swayed = at.add(wave.mul(reach.mul(reach).mul(len).mul(C.sway).mul(scale)));

  // ---- a loose lick: born on the flame, rising, turned to the camera
  const phase = mark.y;
  const own = fract(phase.mul(37.7));
  const life = time.mul(mix(float(C.lickRate[0]), float(C.lickRate[1]), own)).add(phase);
  const age = fract(life);
  const size = mark.x.mul((255 / C.lickSteps) * C.lickMax).mul(scale);
  const grown = smoothstep(0, 0.22, age).mul(oneMinus(age.mul(0.45))).mul(oneMinus(smoothstep(0.62, 1, age).mul(0.7)));
  const axis = (v: V3): V3 => (modelWorldMatrixInverse.mul(cameraWorldMatrix.mul(vec4(v, 0))).xyz as unknown as V3).normalize() as unknown as V3;
  const right = axis(vec3(1, 0, 0) as unknown as V3);
  const up = axis(vec3(0, 1, 0) as unknown as V3).add(vec3(0, 0.6, 0)).normalize();
  const drift = sin(life.mul(5.3).add(own.mul(40))).mul(0.16).mul(age);
  const risen = at.add(vec3(0, size.mul(age).mul(C.lickRise), 0)).add(right.mul(size.mul(drift)));
  const corner = risen.add(right.mul(mark.z.sub(0.5).mul(size).mul(grown).mul(0.78))).add(up.mul(mark.w.sub(0.18).mul(size).mul(grown).mul(1.25)));
  const position = select(isLick.greaterThan(0.5), corner, swayed) as unknown as V3;

  // ---- the fragment stage
  const p = varying(at) as unknown as V3;
  const vAge = varying(age) as unknown as F;
  const vSeed = varying(phase.mul(61).add(life.sub(age).mul(3.7))) as unknown as F;   // another shape every life

  // the surface: two octaves climbing it, in cells of its own length
  const cells = float(C.cells).div(m.z.max(0.04)).clamp(7, 34);
  const q = p.mul(cells).mul(vec3(1, 0.6, 1));
  const n1 = mx_noise_float(q.sub(vec3(0, time.mul(C.climb), 0))) as unknown as F;
  const n2 = mx_noise_float(q.mul(2.3).sub(vec3(time.mul(0.7), time.mul(C.climb * 2.1), 0))) as unknown as F;
  const noise = n1.add(n2.mul(0.5));
  const skinShown = step(m.y, noise.mul(0.5).add(0.9));
  const skinHeat = mix(oneMinus(m.y), m.w, 0.35).add(noise.mul(0.62)).sub(oneMinus(facing).mul(0.6));

  // the lick: a drop with its point up, bent and frayed by the noise
  const cy = m.w;
  const bend = mx_noise_float(vec2(vSeed, cy.mul(1.7).sub(time.mul(1.9)))) as unknown as F;
  const cx = abs(m.z.mul(2).sub(1).add(bend.mul(cy).mul(0.9)));
  const fray = mx_noise_float(vec3(m.z.mul(3.2), cy.mul(2.6).sub(time.mul(3.1)), vSeed)) as unknown as F;
  const depth = sqrt(cy.max(0)).mul(oneMinus(cy)).mul(2.1).sub(cx).add(fray.mul(0.3)).sub(vAge.mul(vAge).mul(0.62));
  const lickShown = step(0.05, depth);
  const lickHeat = depth.mul(1.05).add(0.04).sub(vAge.mul(0.42)).sub(cy.mul(0.22));

  const isL = lick.greaterThan(0.5);
  const heat = select(isL, lickHeat, skinHeat).clamp(0, 1) as unknown as F;
  const on = skin.add(lick).clamp(0, 1) as unknown as F;
  const shown = select(isL, lickShown, select(skin.greaterThan(0.5), skinShown, float(1))) as unknown as F;
  const tone = exp(mix(float(Math.log(C.cold)), float(Math.log(C.hot)), heat));
  return {
    position, on, shown,
    // the hue over-exposed as film does it (orange goes to yellow, blue to cyan, never through grey), and purer where it cools: a yellow
    // flame's rim is orange, not olive
    color: (hue) => {
      const pure = hue.mul(hue).div(hue.r.max(hue.g).max(hue.b).max(0.01));
      return vec3(1).sub(exp(mix(pure, hue, heat).mul(tone).negate())) as unknown as V3;
    },
  };
}

