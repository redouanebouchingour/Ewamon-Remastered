// Raikoni's rig: the thunder oni with its ring of eight drums. The model is a sculpt (sculpt/raikoni.mjs) with its own skin weights. It
// stands on the same pivots as its Majin form and is the same mountain in motion, so the skeleton and the battle clips come from
// rigs/raikoni_majin.mjs. What differs is its temper: the Majin is modelled roaring and pants, this one keeps its mouth shut (the jaw
// is modelled closed and opens only for a blow or a laugh) and stands with one fist raised, weighing it, as the sprite does.
import { DRUMS, HEAD, J } from '../sculpt/raikoni.mjs';
import majin from './raikoni_majin.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { armPoser } from './lib/kit.mjs';
import { add } from './lib/limbs.mjs';

const OWN = { jaw: { at: J.jaw }, eyeL: { at: J.eye.L, rot: [HEAD.pitch, -30, 0] }, eyeR: { at: J.eye.R, rot: [HEAD.pitch, 30, 0] }, maneT: { at: J.maneT }, beard: { at: J.beard } };
const joints = majin.joints.map((j) => ({ ...j, ...OWN[j.name] }));

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const { arm, arms } = armPoser(J, { raised: [[0.92, -0.42, -0.62], [0.18, -0.72, 0.86]], up: [[0.9, -0.5, -0.4], [0.12, -0.6, 1]], flung: [[1, 0.2, 0.05], [0.8, -0.4, 0.4]], slack: [[0.85, -0.3, -0.75], [0.25, -0.85, -0.42]] });
/** The right fist held up and weighed: `on` 0..1 from the guard, `beat` a small lift of the forearm. */
const weigh = (u, on, beat = 0) => arm('R', on, [[0, 'guard'], [1, 'raised']], [0, 0.04 * beat, 0.1 * beat]);

/** How far the form's jaw may open here: the Majin's roar is 0, its rest half open; this one is shut unless the clip is a loud one. */
const LOUD = { lunge: 1, celebrate: 1, hurt: 0.8, faint: 0.5, enter: 0.8, idle_point: 0.75, idle_drumroll: 0.5 };
const TOP = 23;   // degrees between the Majin's modelled roar and its shut mouth
const quiet = (n, pose) => {
  const { jaw, eyeL, ...rest } = pose; const open = Math.max(0, TOP + (jaw?.r[0] ?? 0)); const k = LOUD[n] ?? 0;
  const shut = eyeL && eyeL.s[2] < 0.24 ? { eyeL: { s: HIDE }, eyeR: { s: HIDE } } : { eyeL, eyeR: pose.eyeR };   // shut for good: put away, and the drawn lash under them shows
  // the commas stay upright while the ring turns under them, so every drum looks like the next
  for (let i = 1; i <= 8; i++) { const d = rest[`drum${i}`]; rest[`drum${i}`] = { ...d, r: add(d?.r ?? [0, 0, 0], [0, -(rest.ring?.r[1] ?? 0), 0]) }; }
  return { ...rest, ...shut, jaw: { r: [k * Math.max(0, open - (k < 1 ? 8 : 0)) * 1.05, 0, 0] } };
};

const own = {
  // it stands with a fist up, clenching it, breathing slowly through its nose
  // (the ring only rocks here: a turn that stops short of a full circle would jump where the loop closes)
  idle: (u, p) => ({ ...p, ring: { ...p.ring, r: [p.ring.r[0], 9 * osc(u, 1), p.ring.r[2]] }, ...Object.fromEntries(DRUMS.map((_, i) => [`drum${i + 1}`, { ...p[`drum${i + 1}`], r: [0, -9 * osc(u, 1), 0] }])), ...weigh(u, 1, osc(u, 2, 0.15)), handR: { s: 1 + 0.025 * Math.max(0, osc(u, 4, 0.1)), r: [0, 0, 4 * osc(u, 1, 0.3)] } }),
  faint: (u, p) => ({ ...merge(p, { head: { r: [-17 * smooth((u - 0.16) / 0.6), 0, 0] } }), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'slack']]) }),   // fists on the ground, not in it
  idle_look: (u, p) => ({ ...p, ...weigh(u, 1 - K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]) * 0.55) }),
};

const clips = {
  ...majin.clips,

  // fidget: a slow flex: the raised fist goes up beside its head, the arm swells, a drum answers each squeeze
  idle_flex: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const sq = Math.max(0, osc(u, 4)) * win(u, 0.22, 0.78, 0.04); const base = majin.clips.idle.pose((t * 4) / 3, u); const { handR, ...rest } = base; void handR;
      const p = merge(rest, { chest: { r: [-3 * on, 0, -7 * on] }, head: { r: [-3 * on, -4 * on, -14 * on] } });
      return { ...p, ...arm('R', on, [[0, 'raised'], [1, 'up']], [0, 0.05 * sq, 0.12 * sq]), armR: { ...arm('R', on, [[0, 'raised'], [1, 'up']], [0, 0.05 * sq, 0.12 * sq]).armR, s: 1 + 0.05 * sq }, handR: { s: 1 + 0.05 * sq }, ...Object.fromEntries([1, 8, 7].map((i) => [`drum${i}`, { s: 1 + 0.2 * sq * Math.abs(Math.sin(TAU * i * 0.17)) + 0.05 * sq, p: [0, -0.8 * sq, 0] }])) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const p = quiet(n, c.pose(t, u)); return own[n] ? own[n](u, p) : p; } }])) });
