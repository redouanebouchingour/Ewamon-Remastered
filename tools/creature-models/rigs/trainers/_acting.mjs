// The acting clips of the cutscenes, written ONCE for everybody (src/acting.mjs samples them into public/people/acting.json; the game
// lays them over each person's own way of standing, render stage/acting.ts). Frame and signs as in lib/anim.mjs: Z up, the face looks along
// -Y, +X is their own left, rx > 0 nods forward. Numbers are those of the reference body, plan({}).
//
// A clip is { seconds, loop: [from, to], props, gaze, pose(t) }:
//   loop    the part a looping clip repeats (its two ends are the same pose); played once, a clip runs from 0 to `seconds`
//   props   'keep': a tool stays in the hand and that arm at rest (the clip is mirrored if it is the right one); 'away': both hands are needed
//   gaze    how much of a look (setSceneLook) the clip leaves to the head, 1 all of it
//   pose(t) what changes against the person standing there:
//     hips  { p, r }        moved by p, turned about the middle of the hips
//     feet  { L, R }        { p, r } against where they stand; the legs follow (IK in the game, by each body's own legs)
//     chest, neck, head     [rx, ry, rz] on top of the person's own
//     L, R                  an arm: { k, up, fore, hand } from hand(…) below; k = how much of the arm is the clip's, 0 their own rest
// Arms are directions of the upper arm and the forearm in the chest's frame, always written as if for the left one (x > 0 is outwards).
import { K, clamp01, osc, smooth, win } from '../lib/anim.mjs';
import { lerp, mm, mv, tr, turn, unit } from '../lib/limbs.mjs';

const POSES = {
  hang: [[0.3, 0.05, -1], [0.18, -0.22, -1], 0],
  offer: [[0.34, -0.22, -1], [0.3, -1, 0.02], 62], open: [[0.62, -0.12, -1], [0.85, -0.8, 0.12], 70], raise: [[0.42, -0.38, -0.95], [0.3, -0.85, 0.62], 40], self: [[0.62, -0.28, -0.9], [-0.72, -0.75, 0.3], -12],
  lowOpen: [[0.42, -0.02, -1], [0.5, -0.8, -0.42], 60],
  load: [[0.62, -0.1, -0.85], [0.12, -0.55, 0.95], 0], chop: [[0.36, -0.6, -0.75], [0.02, -1, -0.12], 14], wide: [[0.8, -0.25, -0.8], [0.95, -0.62, 0.3], 72], fist: [[0.55, -0.35, -0.85], [-0.1, -0.85, 0.7], 0],
  draw: [[0.7, 0.35, -0.75], [-0.1, -0.85, 0.55], 0], aim: [[0.1, -1, -0.02], [0.02, -1, 0.05], -25], aimFar: [[0.06, -1, 0.06], [0.0, -1, 0.1], -25],
  back: [[0.42, 0.35, -1], [0.3, 0.02, -1], 0],
  pocket: [[0.5, 0.3, -1], [-0.42, -0.5, -0.5], 0], give: [[0.16, -0.86, -0.62], [-0.02, -1, 0.1], 72], support: [[0.3, -0.6, -0.85], [-0.42, -1, 0.02], 60],
  heart: [[0.66, -0.2, -0.95], [-0.95, -0.62, 0.42], -20], seam: [[0.32, -0.1, -1], [0.12, -0.35, -1], 0],
  ward: [[0.72, -0.5, -0.5], [0.15, -0.55, 1], -30], wardLow: [[0.6, -0.3, -0.85], [-0.1, -0.75, 0.8], -20],
  marvel: [[0.6, -0.12, -1], [0.45, -0.8, 0.28], 40],
  knee: [[0.3, -0.72, -0.72], [-0.18, -0.95, -0.3], -10], floor: [[0.5, 0.62, -1], [0.3, 0.3, -1], 0], brace: [[0.45, -0.55, -0.9], [0.1, -0.9, -0.55], 0],
  thigh: [[0.38, -0.2, -1], [0.0, -0.75, -0.72], -20], lap: [[0.32, -0.66, -0.8], [-0.35, -0.9, -0.1], -10],
  broomTop: [[0.5, -0.22, -0.85], [-0.62, -0.82, 0.42], 0], broomLow: [[0.3, -0.5, -0.9], [-0.22, -1, -0.62], 0],
  reach: [[0.12, -0.92, -0.5], [0.02, -1, -0.34], 68], coax: [[0.1, -1, -0.36], [0.0, -1, -0.2], 74], elbowKnee: [[0.36, -0.62, -0.75], [-0.5, -0.82, 0.05], -10],
};
const REST = [unit([2, 0.75, -5.3]), unit([1, -1.5, -4.8])];   // the left arm of plan({}) as modelled
export const ARM_REST = REST;
const twist = (axis, deg) => { const a = (deg * Math.PI) / 180; const [x, y, z] = axis; const c = Math.cos(a); const s = Math.sin(a); const t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]]; };

/**
 * An arm through keyed poses [[t, name], …]. The forearm comes `lag` s after the upper arm and the hand drags behind the forearm (`flop`), so
 * a gesture whips and settles instead of moving as a stick. `sway` is added to both directions.
 */
function hand(t, keys, k, { lag = 0.05, flop = 0.9, sway = [0, 0, 0] } = {}) {
  const at = (q) => [0, 1, 2].map((i) => K(q, keys.map(([u, n]) => [u, POSES[n][i]])));
  const up = unit(lerp(at(t)[0], at(t)[0].map((v, i) => v + sway[i]), 1)); const [, f, roll] = at(t - lag); const fore = unit(f.map((v, i) => v + sway[i] * 1.6));
  const late = unit(at(t - lag - 0.1)[1].map((v, i) => v + sway[i] * 1.6)); const tip = unit(fore.map((v, i) => v + flop * (late[i] - v)));
  const Ra = turn(REST[0], up); const Rf = mm(turn(REST[1], mv(tr(Ra), fore)), twist(REST[1], -roll * 0.45));
  const Rh = mm(turn(REST[1], mv(tr(mm(Ra, Rf)), tip)), twist(REST[1], -roll * 0.55));
  return { k: clamp01(k), up: Ra, fore: Rf, hand: Rh };
}
/** A swinging settle after something stops at t0. */
const settle = (t, t0, hz = 3, fade = 5) => (t < t0 ? 0 : Math.sin((t - t0) * Math.PI * 2 * hz) * Math.exp(-(t - t0) * fade));
/** One breath over a clip's loop, so that it closes. */
const breath = (t, a, b) => 0.5 - 0.5 * Math.cos(((t - a) / (b - a)) * Math.PI * 2);

export const CLIPS = {
  // calm, an open hand: offer, a small beat, open it out, back to oneself; the other hand joins for one phrase
  talk_a: { seconds: 6, loop: [0.6, 5.4], props: 'keep', gaze: 1, pose: (t) => {
    const e = win(t, 0, 6, 0.6); const u = (t - 0.6) / 4.8; const q = u - Math.floor(u); const s = osc(u, 1, 0.05); const beat = (a, w = 0.05) => win(q, a - w, a + w, w);
    const nod = beat(0.12) + 0.7 * beat(0.42) + 0.8 * beat(0.78);
    const main = [[0, 'offer'], [0.1, 'offer'], [0.15, 'lowOpen'], [0.24, 'raise'], [0.36, 'open'], [0.5, 'open'], [0.62, 'self'], [0.76, 'self'], [0.88, 'offer'], [1, 'offer']];
    const other = [[0, 'seam'], [0.28, 'seam'], [0.4, 'lowOpen'], [0.54, 'open'], [0.68, 'seam'], [1, 'seam']];
    return { hips: { p: [0.75 * s * e, -0.15 * e, -0.12 * e], r: [1.2 * e, -1.6 * s * e, 3.2 * s * e] }, chest: [(1.5 * nod + 1.2) * e, 2.4 * s * e, (-3 * s - 4 * win(q, 0.3, 0.56, 0.12)) * e],
      neck: [0.8 * nod * e, 0, 2 * win(q, 0.3, 0.56, 0.1) * e], head: [(3.2 * nod - 1.5) * e, (-3.5 * s + 3 * win(q, 0.58, 0.82, 0.1)) * e, (3 * osc(u, 2, 0.2)) * e],
      R: hand(q, main, smooth(t / 0.55) * smooth((6 - t) / 0.6), { lag: 0.02, sway: [0, 0.03 * osc(u, 3), 0.05 * osc(u, 2, 0.3)] }), L: hand(q, other, 0.85 * win(q, 0.26, 0.72, 0.12) * e, { lag: 0.025 }) };
  } },
  // meaning it: both hands load and come down on the word, one counts it out, then everything is thrown open
  talk_b: { seconds: 5, loop: [0.5, 4.5], props: 'keep', gaze: 1, pose: (t) => {
    const e = win(t, 0, 5, 0.5); const u = (t - 0.5) / 4; const q = u - Math.floor(u); const hit = (a) => win(q, a - 0.012, a + 0.1, 0.035); const load = (a) => win(q, a - 0.11, a + 0.02, 0.05);
    const H = Math.max(hit(0.14), 0.75 * hit(0.32), hit(0.84)); const W = Math.max(load(0.14), 0.8 * load(0.32), load(0.84)); const wide = win(q, 0.44, 0.7, 0.07);
    const main = [[0, 'load'], [0.06, 'load'], [0.13, 'chop'], [0.2, 'chop'], [0.26, 'load'], [0.31, 'chop'], [0.38, 'chop'], [0.5, 'wide'], [0.64, 'wide'], [0.76, 'load'], [0.83, 'chop'], [0.9, 'chop'], [1, 'load']];
    const other = [[0, 'fist'], [0.07, 'load'], [0.15, 'chop'], [0.24, 'fist'], [0.4, 'fist'], [0.53, 'wide'], [0.66, 'wide'], [0.8, 'fist'], [1, 'fist']];
    const s = osc(u, 1, 0.62);
    return { hips: { p: [0.6 * s * e, (-0.9 * H + 0.7 * W - 0.3) * e, (-0.45 * H - 0.12) * e], r: [(4.5 * H - 1.5 * W + 1.5) * e, -1.5 * s * e, (5 * s) * e] }, chest: [(7 * H - 4 * W - 4 * wide + 2) * e, 2 * s * e, (-7 * s + 3 * W) * e],
      neck: [(-2 * H + 1.5 * wide) * e, 0, 0], head: [(4 * H - 3 * W + 1) * e, (4 * wide - 2 * s) * e, (5 * osc(q, 5) * win(q, 0.46, 0.68, 0.06)) * e],
      R: hand(q, main, smooth(t / 0.42) * smooth((5 - t) / 0.5), { lag: 0.012, flop: 1.1 }), L: hand(q, other, 0.95 * Math.max(win(q, 0.02, 0.26, 0.07), win(q, 0.42, 0.76, 0.08)) * e, { lag: 0.018, flop: 1.1 }) };
  } },
  // the arm is drawn back, shot out with the shoulder behind it, overshoots and stays
  point: { seconds: 2.8, loop: [0.9, 1.9], props: 'keep', gaze: 0.85, pose: (t) => {
    const w = win(t, 0, 0.36, 0.17); const out = smooth((t - 0.26) / 0.2) * (1 - smooth((t - 2.0) / 0.6)); const j = settle(t, 0.46, 3.2, 6); const live = win(t, 0.9, 1.9, 0.2) * osc(t, 1);
    return { hips: { p: [-0.2 * w + 0.5 * out, 0.9 * w - 1.5 * out, -0.35 * w - 0.5 * out], r: [-2 * w + 3.5 * out, 0, -9 * w + 9 * out] }, chest: [-4 * w + 4 * out + 1.5 * j, 0, -12 * w + 13 * out], neck: [0, 0, 7 * w - 8 * out], head: [2 * w - 3.5 * out - j, -3 * out, 12 * w - 13 * out],
      feet: { R: { p: [0, 0.35 * out, 0.25 * out], r: [9 * out, 0, 0] } },
      R: hand(t, [[0, 'hang'], [0.24, 'draw'], [0.28, 'draw'], [0.47, 'aimFar'], [0.7, 'aim'], [2.0, 'aim'], [2.6, 'hang'], [2.8, 'hang']], smooth(t / 0.16) * smooth((2.8 - t) / 0.5), { flop: 1.2, sway: [0, 0, 0.05 * j + 0.018 * live] }),
      L: hand(t, [[0, 'back'], [2.8, 'back']], 0.55 * out) };
  } },
  // both hands: fetched at the hip with a glance down, held out on an open palm, the other hand under it, a little nudge: go on, take it
  hand_over: { seconds: 3, loop: [1.15, 2.1], props: 'keep', gaze: 0.9, pose: (t) => {
    const get = win(t, 0, 0.62, 0.2); const out = smooth((t - 0.46) / 0.42) * (1 - smooth((t - 2.25) / 0.6)); const nudge = win(t, 1.3, 1.95, 0.2);
    return { hips: { p: [-0.55 * get + 0.3 * out, 0.3 * get - 1.3 * out - 0.25 * nudge, -0.25 * get - 0.45 * out], r: [1 * get + 5 * out, 0, -9 * get + 5 * out] }, chest: [3 * get + 5 * out + 1.5 * nudge, 0, -10 * get + 6 * out], neck: [5 * get - 2 * out, 0, -3 * get - 3 * out], head: [15 * get - 5 * out + 3 * nudge, 2.5 * out, -10 * get - 6 * out],
      feet: { L: { p: [0, 0.3 * out, 0.15 * out], r: [6 * out, 0, 0] } },
      R: hand(t, [[0, 'hang'], [0.3, 'pocket'], [0.5, 'pocket'], [0.92, 'give'], [2.2, 'give'], [2.8, 'hang'], [3, 'hang']], smooth(t / 0.2) * smooth((3 - t) / 0.55), { lag: 0.08, sway: [0, -0.08 * nudge, 0.06 * nudge] }),
      L: hand(t, [[0, 'hang'], [0.55, 'hang'], [1.05, 'support'], [2.1, 'support'], [2.7, 'hang'], [3, 'hang']], 0.9 * smooth((t - 0.45) / 0.35) * smooth((2.75 - t) / 0.5), { lag: 0.08 }) };
  } },
  // from the hips, a hand on the heart, the other at the seam; the head goes last and comes up last
  bow: { seconds: 2.6, loop: [0.95, 1.35], props: 'away', gaze: 0.1, pose: (t) => {
    const up = win(t, 0, 0.26, 0.12); const b = smooth((t - 0.14) / 0.62) * (1 - smooth((t - 1.45) / 0.72)); const h = smooth((t - 0.3) / 0.6) * (1 - smooth((t - 1.62) / 0.78));
    return { hips: { p: [0, 1.9 * b, 0.12 * up - 0.35 * b], r: [-1.5 * up + 25 * b, 0, 0] }, chest: [-3 * up + 15 * b, 0, 0], neck: [6 * h, 0, 0], head: [-3 * up + 13 * h, 1.5 * h, 0],
      feet: { L: { p: [0, -0.7 * b, 0], r: [0, 0, 0] } },
      R: hand(t, [[0, 'hang'], [0.46, 'heart'], [1.75, 'heart'], [2.35, 'hang'], [2.6, 'hang']], smooth(t / 0.25) * smooth((2.6 - t) / 0.45)), L: hand(t, [[0, 'seam'], [0.6, 'back'], [1.5, 'back'], [2.2, 'seam']], 0.85 * b) };
  } },
  // the eyes find it, the head follows, the weight sinks back and one hand comes up by itself
  look_up: { seconds: 3.4, loop: [1.1, 2.5], props: 'keep', gaze: 0.15, pose: (t) => {
    const h = smooth((t - 0.05) / 0.6) * (1 - smooth((t - 2.65) / 0.6)); const b = smooth((t - 0.22) / 0.75) * (1 - smooth((t - 2.6) / 0.7)); const pan = win(t, 1.1, 2.5, 0.35) * osc((t - 1.1) / 1.4, 1);
    return { hips: { p: [0.35 * b, 0.95 * b, -0.15 * b], r: [-3.5 * b, -1 * b, 2 * b] }, chest: [-8.5 * b - 1.5 * breath(t, 1.1, 2.5) * b, 1.5 * b, -3 * b + 1.5 * pan], neck: [-11 * h, 0, 3 * pan], head: [-21 * h, 3 * b, 5 * pan],
      feet: { R: { p: [0, 0.9 * b, 0.25 * win(t, 0.25, 0.7, 0.2)], r: [0, 0, -4 * b] } },
      R: hand(t, [[0, 'hang'], [0.4, 'hang'], [1.05, 'marvel'], [2.5, 'marvel'], [3.1, 'hang'], [3.4, 'hang']], 0.9 * smooth((t - 0.35) / 0.45) * smooth((3.3 - t) / 0.55), { lag: 0.08, sway: [0, 0, 0.03 * pan] }), L: hand(t, [[0, 'back'], [3.4, 'back']], 0.5 * b) };
  } },
  // a jolt: down a hair, then away from it, the hands up before the chest and the breath held
  shocked: { seconds: 2.2, loop: [0.6, 1.3], props: 'keep', gaze: 0.8, pose: (t) => {
    const dip = win(t, 0, 0.14, 0.06); const k = smooth((t - 0.08) / 0.14); const off = 1 - smooth((t - 1.45) / 0.65); const j = settle(t, 0.22, 5, 5) * off; const s = k * off; const shiver = win(t, 0.35, 1.4, 0.2) * Math.sin(t * Math.PI * 2 * 10) * 0.5;
    return { hips: { p: [0, 2.0 * s + 0.3 * j, -0.5 * dip - 0.75 * s], r: [3 * dip - 6 * s, 0, 5 * s] }, chest: [5 * dip - 9 * s - 2 * j + 0.5 * shiver, 0, 6 * s], neck: [-3 * s, 0, -4 * s], head: [-4 * dip + 7 * s + 3 * j, -3 * s, -6 * s + shiver],
      feet: { R: { p: [-0.5 * s, 3.6 * s, 1.3 * win(t, 0.08, 0.3, 0.09) + 1.0 * win(t, 1.5, 2.0, 0.2) + 0.25 * s], r: [14 * s, 0, -8 * s] } },
      L: hand(t, [[0, 'hang'], [0.09, 'hang'], [0.27, 'ward'], [0.55, 'wardLow'], [1.4, 'wardLow'], [2.0, 'hang'], [2.2, 'hang']], smooth(t / 0.12) * smooth((2.2 - t) / 0.55), { lag: 0.03, sway: [0, 0.04 * j, 0.008 * shiver] }),
      R: hand(t, [[0, 'hang'], [0.06, 'hang'], [0.23, 'ward'], [1.4, 'ward'], [1.95, 'hang'], [2.2, 'hang']], smooth(t / 0.1) * smooth((2.2 - t) / 0.55), { lag: 0.03, sway: [0, 0.05 * j, 0.008 * shiver] }) };
  } },
  // down on the ground: the hips go back over the heels, a hand finds the floor behind, the knees come up and an arm goes round one
  sit: { seconds: 5.2, loop: [1.5, 3.7], props: 'away', gaze: 0.9, pose: (t) => {
    const lean = win(t, 0, 0.95, 0.35) + win(t, 3.8, 4.8, 0.35); const d = K(t, [[0.1, 0], [0.95, 1], [3.95, 1], [4.85, 0]]); const seat = smooth((t - 0.85) / 0.45) * (1 - smooth((t - 3.75) / 0.4)); const j = settle(t, 0.95, 2.6, 6); const br = breath(t, 1.5, 3.7) * seat;
    const live = seat * osc((t - 1.5) / 2.2, 1);
    return { hips: { p: [0.2 * seat, 5.4 * d, -15.75 * d + 0.15 * Math.max(0, j)], r: [26 * lean * (1 - 0.35 * d) - 13 * seat, 0, 4 * seat] }, chest: [16 * lean + 13 * seat + 2 * j + 1.2 * br, 1.5 * seat, -5 * seat + 1.5 * live], neck: [-4 * lean + 3 * seat, 0, 0], head: [-14 * lean - 3 * seat - j, 2 * seat + live, 3 * live],
      feet: { L: { p: [0.5 * seat, -5.2 * seat, 0.9 * (win(t, 0.8, 1.2, 0.2) + win(t, 3.65, 4.0, 0.17))], r: [0, 0, 6 * seat] }, R: { p: [-0.5 * seat, -3.0 * seat, 0.9 * (win(t, 0.95, 1.35, 0.2) + win(t, 3.8, 4.15, 0.17))], r: [0, 0, -6 * seat] } },
      L: hand(t, [[0, 'hang'], [0.5, 'brace'], [0.8, 'floor'], [4.0, 'floor'], [4.5, 'brace'], [5.0, 'hang'], [5.2, 'hang']], smooth(t / 0.3) * smooth((5.2 - t) / 0.45)), R: hand(t, [[0, 'hang'], [0.5, 'brace'], [0.95, 'brace'], [1.4, 'lap'], [3.75, 'lap'], [4.2, 'brace'], [5.0, 'hang'], [5.2, 'hang']], smooth(t / 0.3) * smooth((5.2 - t) / 0.45), { sway: [0, 0, 0.02 * live] }) };
  } },
  // one knee down: the left foot steps out, the right knee follows it to the ground, a forearm comes to rest on the knee
  kneel: { seconds: 4.2, loop: [1.3, 2.9], props: 'away', gaze: 0.9, pose: (t) => {
    const st = K(t, [[0.05, 0], [0.42, 1], [3.55, 1], [4.0, 0]]); const bk = K(t, [[0.3, 0], [0.78, 1], [3.2, 1], [3.65, 0]]); const d = K(t, [[0.2, 0], [0.98, 1], [3.05, 1], [3.85, 0]]); const j = settle(t, 0.98, 2.8, 6); const rest = smooth((t - 0.95) / 0.35) * (1 - smooth((t - 2.95) / 0.35)); const live = rest * osc((t - 1.3) / 1.6, 1);
    const go = win(t, 0.1, 1.0, 0.35) + win(t, 3.0, 3.8, 0.35);
    return { hips: { p: [0.25 * d, -0.9 * d, -9.0 * d + 0.12 * j], r: [11 * go * (1 - 0.4 * d) + 2 * rest, 0, -5 * d] }, chest: [9 * go + 8 * rest + 1.5 * j + 1.2 * breath(t, 1.3, 2.9) * rest, 0, -4 * rest], neck: [0, 0, 2 * rest], head: [-9 * go - 5 * rest, 1.5 * rest + live, 3 * rest + 2 * live],
      feet: { L: { p: [0.3 * st, -6.9 * st, 1.7 * (win(t, 0.05, 0.4, 0.15) + win(t, 3.6, 4.0, 0.17))], r: [0, 0, 5 * st] }, R: { p: [-0.1 * bk, 6.6 * bk, 1.1 * bk + 0.5 * win(t, 0.34, 0.72, 0.15)], r: [60 * bk, 0, 0] } },
      L: hand(t, [[0, 'hang'], [0.6, 'brace'], [1.15, 'knee'], [2.95, 'knee'], [3.4, 'brace'], [4.0, 'hang'], [4.2, 'hang']], smooth(t / 0.3) * smooth((4.2 - t) / 0.45)), R: hand(t, [[0, 'hang'], [0.8, 'back'], [1.25, 'thigh'], [2.95, 'thigh'], [3.4, 'back'], [4.0, 'hang'], [4.2, 'hang']], smooth(t / 0.3) * smooth((4.2 - t) / 0.45)) };
  } },
  // down to somebody small: low on the heels, one arm over a knee, the other hand held out low and open, waiting
  crouch: { seconds: 4, loop: [1.2, 2.9], props: 'away', gaze: 1, pose: (t) => {
    const d = K(t, [[0.08, 0], [0.8, 1], [3.05, 1], [3.75, 0]]); const go = win(t, 0, 0.8, 0.3) + win(t, 3.0, 3.8, 0.35); const j = settle(t, 0.8, 2.6, 6); const rest = smooth((t - 0.75) / 0.35) * (1 - smooth((t - 2.95) / 0.35)); const live = rest * osc((t - 1.2) / 1.7, 1); const live2 = rest * osc((t - 1.2) / 1.7, 2, 0.2);
    return { hips: { p: [0.2 * d, 1.5 * d, -11.2 * d + 0.25 * j], r: [14 * go * (1 - 0.3 * d) + 10 * d, 0, 4 * rest] }, chest: [8 * go + 11 * rest + 1.5 * j + 1.0 * live2, 0, 5 * rest], neck: [-3 * rest, 0, -2 * rest], head: [-10 * go - 17 * rest, -5 * rest + 1.5 * live, -4 * rest + 2 * live],
      feet: { L: { p: [0.9 * d, -0.9 * d, 0], r: [0, 0, 14 * d] }, R: { p: [-0.9 * d, 1.5 * d, 1.0 * d], r: [30 * d, 0, -14 * d] } },
      L: hand(t, [[0, 'hang'], [0.5, 'brace'], [1.0, 'elbowKnee'], [2.95, 'elbowKnee'], [3.4, 'brace'], [3.85, 'hang'], [4, 'hang']], smooth(t / 0.28) * smooth((4 - t) / 0.42)),
      R: hand(t, [[0, 'hang'], [0.55, 'hang'], [1.1, 'reach'], [1.6, 'coax'], [2.2, 'coax'], [2.9, 'reach'], [3.35, 'brace'], [3.85, 'hang'], [4, 'hang']], smooth(t / 0.28) * smooth((4 - t) / 0.42), { lag: 0.09, sway: [0, 0, 0.03 * live2] }) };
  } },
  // on a bench: a look back for it with the hips, down onto it, the hands in the lap; a townsperson's rest (the seat is as high as a child's hip)
  bench: { seconds: 8, loop: [1.4, 6.6], props: 'away', gaze: 0.95, pose: (t) => {
    const d = K(t, [[0.05, 0], [0.85, 1], [7.05, 1], [7.85, 0]]); const go = win(t, 0, 0.95, 0.35) + win(t, 6.9, 7.9, 0.35); const rest = smooth((t - 0.8) / 0.45) * (1 - smooth((t - 6.7) / 0.35)); const j = settle(t, 0.85, 2.6, 6);
    const u = (t - 1.4) / 5.2; const live = rest * osc(u, 1); const live2 = rest * osc(u, 2, 0.3);
    return { hips: { p: [0.15 * live, 5.1 * d, -4.3 * d + 0.12 * Math.max(0, j)], r: [17 * go * (1 - 0.4 * d) - 4 * rest, 0, 1.5 * live] }, chest: [9 * go + 6 * rest + 1.5 * j + 1.3 * live2, 0, 2.2 * live], neck: [0, 0, 1.5 * live], head: [-9 * go - 1.5 * rest, 1.5 * live, 5 * live],
      feet: { L: { p: [0.5 * rest, -2.6 * d, 0.25 * go], r: [0, 0, 7 * rest] }, R: { p: [-0.5 * rest, -1.7 * d, 0.25 * go], r: [0, 0, -7 * rest] } },
      L: hand(t, [[0, 'hang'], [0.5, 'back'], [1.2, 'thigh'], [6.8, 'thigh'], [7.4, 'brace'], [7.9, 'hang'], [8, 'hang']], smooth(t / 0.3) * smooth((8 - t) / 0.45)), R: hand(t, [[0, 'hang'], [0.5, 'back'], [1.3, 'lap'], [6.7, 'lap'], [7.4, 'brace'], [7.9, 'hang'], [8, 'hang']], smooth(t / 0.3) * smooth((8 - t) / 0.45), { sway: [0, 0, 0.02 * live2] }) };
  } },
  // both hands on a broom: a long pull across, a short lift back, the weight going with it; the game draws the broom through the two hands
  sweep: { seconds: 3, loop: [0.4, 2.6], props: 'away', gaze: 0.2, pose: (t) => {
    const e = win(t, 0, 3, 0.4); const u = (t - 0.4) / 2.2; const q = u - Math.floor(u); const pull = K(q, [[0, -1], [0.62, 1], [1, -1]]); const lift = win(q, 0.62, 1, 0.14);
    return { hips: { p: [0.9 * pull * e, -0.5 * e, (-0.7 - 0.3 * (1 - lift)) * e], r: [6 * e, 0, -9 * pull * e] }, chest: [11 * e - 2 * lift * e, 0, -13 * pull * e], neck: [5 * e, 0, 4 * pull * e], head: [9 * e, 0, 6 * pull * e],
      feet: { L: { p: [0.5 * e, -1.5 * e, 0], r: [0, 0, 6 * e] }, R: { p: [-0.5 * e, 1.2 * e, 0], r: [0, 0, -8 * e] } },
      R: hand(t, [[0, 'broomTop'], [3, 'broomTop']], e, { flop: 0, sway: [0.05 * pull, 0, 0.1 * lift] }), L: hand(t, [[0, 'broomLow'], [3, 'broomLow']], e, { flop: 0, sway: [-0.16 * pull, 0, 0.14 * lift] }) };
  } },
};
