// Darkone's rig: a little shadow bobbing on a mist of fire. The model is a sculpt (sculpt/darkone.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. Its plume streams in two links and flutters over the brow on a third; the skirt swings in four parts, the lappet behind and the
// mist below follow in two each; wisps lick on its shoulders; a drop of fire hangs from each claw and stays upright. Fidget: it flares up (idle_flare), as
// before, and juggles its two drops (idle_drops).
//
// spirit() is the shared engine of this batch's hovering ghosts: Darkyon, Aonred, Nerohat, Fedoraith, Miscarmen and Mismagmen build theirs with it.
import { EYES, HANDS, J } from '../sculpt/darkone.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

export const SIDES = ['L', 'R'];
export const rotOf = (axes) => euler(tr(axes));
/** The joints of a pair of dragonEyes(), and the face they make: open (blink 0..1 shuts them), shut or happy. */
export const eyeJoints = (E, parent = 'head', happy = true) => SIDES.flatMap((s) => [['eye', 1], ['shut', 0], ...(happy ? [['happy', 0]] : [])].map(([n, k]) => ({ name: `${n}${s}`, parent, at: E[s].at, rot: rotOf(E[s].axes), ...(k ? {} : { scale: HIDE }) })));
export function eyes(kind = 'open', blink = 0, wide = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.8 ? 'shut' : null; const b = Math.min(1, Math.max(0, blink));
  const e = line ? HIDE : [1 + 0.05 * wide, 1 - 0.7 * smooth((b - 0.55) / 0.4), 1 - 0.88 * b + 0.07 * wide]; const show = (n) => (line === n ? 1 : HIDE);
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: show('shut') }, shutR: { s: show('shut') }, happyL: { s: show('happy') }, happyR: { s: show('happy') } };
}
/** Arm and hand joints for a pair of clawHand()s; `hand` false for arms that end in something else. */
export const armJoints = (P, H, parent = 'chest', bend = 1.8) => SIDES.flatMap((s) => [
  { name: `arm${s}`, parent, at: P.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: P.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: P.wrist[s], rot: rotOf(H[s]) },
  { name: `grip${s}`, parent: `hand${s}`, at: P.wrist[s].map((v, i) => v + bend * H[s][1][i]), rot: rotOf(H[s]) },
]);
/** What hangs or burns off a limb stays upright: the turns of the joints above it (`chain`, outermost last), taken back by `k`. */
export const upright = (pose, joint, chain, k = 1) => { let M = matR([0, 0, 0]); for (const j of chain) M = mm(M, matR(pose[j]?.r ?? [0, 0, 0])); return merge(pose, { [joint]: { r: euler(tr(M)).map((v) => v * k) } }); };
/** A pair: the right one written as the left and mirrored. */
export const pair = (n, r, p, s) => ({ [`${n}L`]: { r, ...(p ? { p } : {}), ...(s ? { s } : {}) }, [`${n}R`]: { r: [r[0], -r[1], -r[2]], ...(p ? { p: [-p[0], p[1], p[2]] } : {}), ...(s ? { s } : {}) } });
/** A flame's flicker as a scale: wide and tall out of step, whole cycles only. */
export const lick = (u, n, ph = 0, k = 1, a = 0.07) => [Math.max(1e-3, k * (1 + a * 0.6 * osc(u, n, ph))), Math.max(1e-3, k * (1 + a * 0.6 * osc(u, n, ph + 0.3))), Math.max(1e-3, k * (1 + a * osc(u, n, ph + 0.55)))];
/** A skirt in four parts: `back` streams it, `out` flares it, `sw` sways, `g` the breeze. */
export const skirtOf = (name, u, { back = 0, out = 0, g = 1, n = 1, sw = 0 }, a = 2) => ({
  [`${name}F`]: { r: [back * 0.6 - out + a * g * osc(u, n, 0.1), sw, 0] }, [`${name}B`]: { r: [back + out + a * g * osc(u, n, 0.6), sw, 0] },
  [`${name}L`]: { r: [back * 0.7, -out + sw + a * g * osc(u, n, 0.35), 0] }, [`${name}R`]: { r: [back * 0.7, out + sw + a * g * osc(u, n, 0.85), 0] },
});

const ARMS = {   // [upper arm, forearm] for the left arm; the right mirrors x
  up: [[0.8, -0.1, 0.65], [0.35, -0.3, 1]], reach: [[0.55, -1, 0], [0.1, -1, 0.05]], back: [[0.9, 0.55, 0.25], [0.6, 0.2, 0.9]], swipe: [[0.35, -0.95, -0.15], [-0.45, -0.9, -0.1]], wide: [[1, 0.1, 0.2], [0.9, -0.15, 0.55]],
  ward: [[0.75, -0.7, 0], [-0.45, -0.85, 0.5]], limp: [[0.75, -0.1, -0.7], [0.45, -0.35, -0.8]], trail: [[0.85, 0.45, -0.3], [0.75, 0.45, -0.3]], shrug: [[0.9, -0.2, -0.25], [0.6, -0.6, 0.6]],
};

/**
 * Every clip of a hovering ghost. J the pivots { body, chest?, head, jaw?, shoulder?, elbow?, wrist? }, E its eyes (dragonEyes), `parts` the rest of its joints,
 * `poses` its own arm poses over ARMS, `layer(u, fx, clip)` what hangs, burns and flutters: fx = { back, out, up, g, n, sw, fl (how high fires burn, 1 at rest),
 * sink }, `after(pose)` a last word (upright flames), `one` for a single eye, its left. Numbers: `bob` the hover, `pep` how lively, `lean` its glide, `dip` how far it sinks when it faints,
 * `open` degrees the jaw drops, `joy` 'happy' or 'open' eyes in the cheer, `nod` and `bow` how far head and chest may bend forward (the camera looks down on a hat), `chin` the head's rest pitch, `spin` a twirl in the cheer. `fidgets(kit)` its own.
 */
export function spirit({ J: P, E, hands = HANDS, parts = [], poses = {}, layer = () => ({}), after = (p) => p, bob = 0.8, pep = 1, lean = 11, dip = 0.8, open = 0, joy = 'happy', nod = 1, bow = 1, chin = 0, spin = 0, one = false, lash = true, bend = 1.8, armOn = P.chest ? 'chest' : 'body', faceOn = 'head', fidgets = () => ({}) }) {
  const joints = [{ name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: P.body }, ...(P.chest ? [{ name: 'chest', parent: 'body', at: P.chest }] : []), { name: 'head', parent: P.chest ? 'chest' : 'body', at: P.head }, ...(P.jaw ? [{ name: 'jaw', parent: 'head', at: P.jaw }] : []), ...(E ? eyeJoints(E, faceOn, lash).filter((j) => !one || j.name.endsWith('L')) : []), ...(P.shoulder ? armJoints(P, hands, armOn, bend) : []), ...parts];
  const A = P.shoulder ? armPoser(P, { ...ARMS, ...poses }) : null;
  const hover = (u, n = 2, a = bob) => a * (0.5 + 0.5 * osc(u, n, -0.1));
  /** One frame: body { p, r }, chest / head r, eye [kind, blink, wide], jaw 0..1, L / R arm keys over `k`, sway, grip [left, right], bow at the wrists, fx. */
  const say = (u, clip, { p = [0, 0, 0], r = [0, 0, 0], c = [0, 0, 0], h = [0, 0, 0], s = null, eye = ['open', 0, 0], jaw = 0, k = u, L = [[0, 'guard']], R = L, sL = [0, 0, 0], sR = sL, grip = [0, 0], wrist = [0, 0], fx = {} }) => after(merge(
    { body: { p, r: P.chest ? r : r.map((v, i) => v + 0.7 * c[i]), ...(s ? { s } : {}) }, chest: { r: [c[0] * (c[0] > 0 ? bow : 1), c[1], c[2]] }, head: { r: [h[0] * (h[0] > 0 ? nod : 1) + chin, h[1], h[2]] }, jaw: { r: [open * jaw, 0, 0] } }, eyes(eye[0] === 'happy' && !lash ? 'shut' : eye[0], eye[1], eye[2] ?? 0),
    A ? { ...A.arm('L', k, L, sL), ...A.arm('R', k, R, sR), handL: { r: [wrist[0], 0, 0] }, handR: { r: [wrist[1], 0, 0] }, gripL: { r: [-grip[0], 0, 0] }, gripR: { r: [-grip[1], 0, 0] } } : {},
    layer(u, { back: 0, out: 0, up: 0, g: 1, n: 1, sw: 0, fl: 1, sink: 0, ...fx }, clip),
  ), u, clip);

  const clips = {
    // hanging in the air, breathing; the head turns to follow you, the claws work
    idle: { seconds: 4, pose: (t, u) => {
      const look = (one ? -1 : 1) * K(u, [[0, 0], [0.14, 0], [0.25, 15], [0.45, 15], [0.58, -13], [0.81, -13], [0.94, 0]]);   // a single left eye turns to the camera's side first
      return say(u, 'idle', { p: [0.5 * osc(u, 1), 0, hover(u)], r: [1 * osc(u, 2, 0.2), 1.6 * osc(u, 1), 1.5 * osc(u, 1, 0.3)], c: [1.4 * osc(u, 2, 0.35), 1 * osc(u, 1, 0.2), look * 0.16], h: [1.8 * osc(u, 2, 0.5), look * 0.3, look], eye: ['open', blinks(u, [[0.36, 0.395], [0.66, 0.69], [0.71, 0.74]])], jaw: 0.04 + 0.04 * osc(u, 2), sL: [0.04 * osc(u, 1), 0, 0.07 * osc(u, 2, 0.1)], sR: [0, 0, 0.07 * osc(u, 2, 0.4)], grip: [7 + 7 * osc(u, 2, 0.2), 7 + 7 * osc(u, 2, 0.6)], wrist: [4 * osc(u, 1), 4 * osc(u, 1, 0.3)], fx: { n: 2 } });
    } },
    // gliding, everything loose streaming behind
    walk: { seconds: 0.9, pose: (t, u) => say(u, 'walk', { p: [0, 0, 0.2 + hover(u, 1)], r: [lean, 2.4 * osc(u, 1), 2 * osc(u, 1, 0.25)], c: [lean * 0.35, 0, -2.6 * osc(u, 1, 0.2)], h: [-lean * 1.05 + 1.6 * osc(u, 1, 0.3), 0, 2 * osc(u, 1, 0.2)], eye: ['open', 0.05], jaw: 0.08, L: [[0, 'trail']], sL: [0, 0, 0.1 * osc(u, 1)], sR: [0, 0, 0.1 * osc(u, 1, 0.5)], grip: [6, 6], wrist: [6, 6], fx: { back: 10, up: 3, g: 1.5 } }) },
    // fidget: it tips right over to one side and stares
    idle_look: { seconds: 2.6, pose: (t, u) => { const o = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); return say(u, 'idle_look', { p: [0.7 * o, 0, hover(u, 1)], r: [3 * o, 4 * o, 4 * o], c: [5 * o, 0, 6 * o], h: [-2 * o, 21 * o, 15 * o], eye: ['open', blinks(u, [[0.44, 0.49]]), 1.2 * o], jaw: 0.12 * o, k: o, L: [[0, 'guard'], [1, 'limp']], R: [[0, 'guard'], [1, 'ward']], grip: [8 * o, 14 * o + 7 * osc(u, 4) * o], fx: { sw: 2 * o } }); } },
    // battle: it rears up and back, one arm behind its head
    windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return say(u, 'windup', { p: [0, 1.3 * w, 0.4 + 0.8 * w], r: [-8 * w, 0, -9 * w], c: [-6 * w, 0, -12 * w], h: [8 * w, 0, 17 * w], eye: ['open', 0.3 * w], jaw: 0.3 * w, R: [[0, 'guard'], [0.85, 'back']], L: [[0, 'guard'], [0.85, 'up']], grip: [6 * w, -12 * w], fx: { back: -6 * w, up: 5 * w, fl: 1 + 0.15 * w } }); } },
    // battle: and comes down on you, claws first; it lands at u = 0.4
    lunge: { seconds: 0.3, pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return say(u, 'lunge', { p: [0, 1.3 * pre - 2.6 * hit, 0.4 + 0.8 * pre], r: [-8 * pre + 13 * hit, 0, -9 * pre + 7 * hit], c: [-6 * pre + 8 * hit, 0, -12 * pre + 18 * hit], h: [8 * pre - 17 * hit, 0, 17 * pre - 20 * hit], eye: ['open', 0.25 * hit], jaw: 0.3 * pre + hit, R: [[0, 'back'], [0.1, 'back'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']], L: [[0, 'up'], [0.38, 'trail'], [0.62, 'trail'], [1, 'guard']], grip: [0, -12 * pre + 26 * hit], fx: { back: -6 * pre + 13 * hit, up: 6 * hit, fl: 1.15 + 0.2 * hit } }); } },
    // battle: hit: knocked back, arms flung wide, eyes screwed shut
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return say(u, 'hurt', { p: [0.5 * sh, 1.5 * k, 0.4], r: [-10 * k, 4 * sh, 4 * sh], c: [-8 * k, 3 * sh, 5 * sh], h: [-6 * k, 8 * sh, 7 * sh], s: [1 + 0.03 * k, 1 + 0.03 * k, 1 - 0.05 * k], eye: [u > 0.05 ? 'shut' : 'open', 0], jaw: 0.75 * k, k, L: [[0, 'guard'], [1, 'wide']], grip: [-16 * k, -16 * k], fx: { back: -8 * k, out: 5 * k, up: 8 * k, n: 3, fl: 1 - 0.3 * k } }); } },
    // battle: a smaller blow: an arm before its face
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return say(u, 'recoil', { p: [0, 1.0 * k, 0.3], r: [-3 * k, 0, 6 * k], c: [3 * k, 0, 5 * k], h: [1 * k, 0, 4 * k], eye: ['open', 0.6 * k], k, L: [[0, 'guard'], [1, 'ward']], R: [[0, 'guard'], [1, 'limp']], grip: [20 * k, 20 * k], fx: { back: -4 * k, fl: 1 - 0.1 * k } }); } },
    // battle: knocked out: a jolt, then it sinks into its own hem, eyes shut, fires low
    faint: { seconds: 0.9, pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.58); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return say(u, 'faint', { p: [0.4 * sway, 0.8 * jolt + 0.4 * d, 0.5 * jolt - dip * d], r: [-6 * jolt + 6 * d, 4 * sway - 5 * d, 3 * sway], c: [-6 * jolt + 14 * d, 3 * sway, 0], h: [-7 * jolt + 10 * d, 12 * d + 4 * sway, -6 * d], eye: [u > 0.06 ? 'shut' : 'open', 0], jaw: 0.7 * jolt + 0.35 * d, L: [[0, 'guard'], [0.14, 'wide'], [0.7, 'limp']], grip: [-10 * jolt + 6 * d, -10 * jolt + 6 * d], fx: { out: 5 * d, g: 1 - 0.9 * d, up: 5 * jolt - 3 * d, fl: 1 - 0.62 * d, sink: d } }); } },
    // battle / evolution: arms up, fires high, and round it goes
    celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.36, 1], [0.78, 1], [1, 0]]); return say(u, 'celebrate', { p: [0, 0, 0.4 + 2.2 * k * pep - 0.3 * g], r: [4 * g - 4 * k, 4 * osc(u, 2) * k * pep, spin * smooth((u - 0.1) / 0.8)], c: [7 * g - 6 * k, 0, 6 * osc(u, 2) * k], h: [4 * g - 4 * k, 6 * osc(u, 2) * k, 0], eye: [k > 0.4 && joy === 'happy' ? 'happy' : 'open', 0, k], jaw: 0.45 * k + 0.35 * Math.abs(osc(u, 3)) * k, L: [[0, 'guard'], [0.16, 'ward'], [0.36, 'up'], [0.78, 'up'], [1, 'guard']], sL: [0, 0, 0.12 * osc(u, 4) * k], sR: [0, 0, -0.12 * osc(u, 4) * k], grip: [20 * g - 8 * k + 8 * osc(u, 4) * k, 20 * g - 8 * k + 8 * osc(u, 4) * k], fx: { out: 7 * k, up: 12 * k, g: 1.5, n: 2, fl: 1 + 0.35 * k } }); } },
    // sent out: gathers itself up out of its own hem, then a flourish
    enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.44); const over = win(u, 0.52, 0.96, 0.18); return say(u, 'enter', { p: [0, 0, -dip * c + 0.8 * over], r: [6 * c - 3 * over, 0, 30 * c], c: [14 * c - 5 * over, 0, 0], h: [9 * c - 6 * over, 0, 0], eye: [u < 0.2 ? 'shut' : 'open', 0, over], jaw: 0.4 * over, L: [[0, 'limp'], [0.2, 'limp'], [0.6, 'up'], [0.76, 'up'], [1, 'guard']], grip: [20 * c - 10 * over, 20 * c - 10 * over], fx: { out: 4 * c, up: -3 * c + 7 * over, fl: 0.45 + 0.55 * (1 - c) + 0.25 * over, sink: c } }); } },
    // recalled: a bow, one arm swept wide
    exit: { seconds: 0.35, pose: (t, u) => { const k = smooth(u / 0.65); return say(u, 'exit', { p: [0, 0.3 * k, 0.2], r: [6 * k, 0, 0], c: [9 * k, 0, 0], h: [0, 0, 0], eye: [u > 0.3 && joy === 'happy' ? 'happy' : 'open', 0.3 * k], L: [[0, 'guard'], [0.65, 'wide']], R: [[0, 'guard'], [0.65, 'ward']], sR: [0, 0, -0.45 * k], grip: [10 * k, 10 * k], fx: { up: 3 * k, fl: 1 - 0.15 * k } }); } },
  };
  const clamped = Object.fromEntries(Object.entries({ ...clips, ...fidgets({ say, hover, A }) }).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }]));
  return { joints, clips: clamped };
}

// ---- Darkone ------------------------------------------------------------------------------------------------------------

const parts = [
  { name: 'plume1', parent: 'head', at: J.plume1 }, { name: 'plume2', parent: 'plume1', at: J.plume2 }, { name: 'fringe', parent: 'plume1', at: J.fringe },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `skirt${k}`, parent: 'body', at: J[`skirt${k}`] })), { name: 'flap1', parent: 'body', at: J.flap1 }, { name: 'flap2', parent: 'flap1', at: J.flap2 }, { name: 'mist1', parent: 'body', at: J.mist1 }, { name: 'mist2', parent: 'mist1', at: J.mist2 },
  ...SIDES.flatMap((s) => [{ name: `wisp${s}`, parent: `arm${s}`, at: J.wisp[s] }, { name: `drop${s}`, parent: `fore${s}`, at: J.drop[s] }]),
];
function layer(u, fx, clip) {
  const { back, up, g, n, fl, sink } = fx; const q = clip === 'idle' ? 10 : clip.startsWith('idle') ? 8 : 4; const f = (p) => osc(u, q / 2, p);
  return {
    plume1: { r: [-back * 0.7 - up * 0.2 + 1.6 * f(0.1), 1.8 * f(0.4), 0], s: [0.9 + 0.1 * fl, 0.9 + 0.1 * fl, 0.4 + 0.6 * fl] }, plume2: { r: [-back * 1.1 + 4 * f(0.05), 6 * f(0.3) + 3 * osc(u, 1), 0], s: lick(u, q, 0.2, 1, 0.08) }, fringe: { r: [back * 0.3 - up * 0.3 + 2 * f(0.5), 0, 0], s: 0.86 + 0.14 * fl },
    ...skirtOf('skirt', u, fx), flap1: { r: [back * 0.5, -up * 0.5 + 4 * g * osc(u, n, 0.2), 4 * g * osc(u, n, 0.45)] }, flap2: { r: [back * 0.4, 7 * g * osc(u, n, 0.05), 6 * g * osc(u, n, 0.3)] },
    mist1: { r: [back * 0.6, 3 * g * osc(u, n, 0.3), 0], s: [1 + 0.05 * f(0.2) + 0.14 * sink, 1 + 0.05 * f(0.7) + 0.14 * sink, 1 - 0.1 * sink] }, mist2: { r: [back * 0.9, 6 * g * osc(u, n, 0.05), 0], s: [1 + 0.1 * sink, 1 + 0.1 * sink, 1 - 0.12 * sink] },
    wispL: { s: lick(u, q, 0.1, fl) }, wispR: { s: lick(u, q, 0.6, fl) }, dropL: { s: lick(u, q, 0.35, 0.3 + 0.7 * fl, 0.1) }, dropR: { s: lick(u, q, 0.85, 0.3 + 0.7 * fl, 0.1) },
  };
}
const after = (pose) => { let q = pose; for (const s of SIDES) { q = upright(q, `drop${s}`, ['body', 'chest', `arm${s}`, `fore${s}`]); q = upright(q, `wisp${s}`, ['body', 'chest', `arm${s}`], 0.8); } return q; };

const { joints, clips } = spirit({
  J, E: EYES, one: true, parts, layer, after, dip: 1.2, pep: 1.1, nod: 0.6,
  fidgets: ({ say, hover }) => ({
    // fidget: it swells with pride and all its fires stand up
    idle_flare: { seconds: 2.2, pose: (t, u) => { const g = win(u, 0.02, 0.3, 0.12); const k = K(u, [[0.24, 0], [0.4, 1], [0.7, 1], [0.94, 0]]); return say(u, 'idle_flare', { p: [0, 0, hover(u, 1) + 1.4 * k - 0.3 * g], r: [5 * g - 4 * k, 0, 0], c: [9 * g - 7 * k, 0, 1.2 * osc(u, 12) * k], h: [5 * g - 4 * k, 0, 0], eye: ['open', 0.6 * g, 1.5 * k], L: [[0, 'guard'], [0.2, 'ward'], [0.4, 'wide'], [0.7, 'wide'], [1, 'guard']], grip: [20 * g - 12 * k, 20 * g - 12 * k], fx: { out: 6 * k, up: 10 * k, g: 1 + 0.6 * k, n: 2, fl: 1 - 0.3 * g + 0.45 * k } }); } },
    // fidget: it plays with its two drops of fire, one up, one down
    idle_drops: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.04, 0.94, 0.12); const a = osc(u, 3) * o; return say(u, 'idle_drops', { p: [0.4 * a, 0, hover(u, 1)], r: [0, 3 * a, 0], c: [2 * o, 0, -4 * a], h: [2 * o, -4 * a, 11 * a], eye: ['open', 0, 0.6 * o], k: o, L: [[0, 'guard'], [1, 'shrug']], sL: [0, 0, 0.35 * a], sR: [0, 0, -0.35 * a], grip: [-10 * a, 10 * a], fx: { sw: 2 * a } }); } },
  }),
});
export default rigDef({ joints, clips });
