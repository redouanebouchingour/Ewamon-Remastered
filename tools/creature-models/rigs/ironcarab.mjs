// Ironcarab's rig: a steel beetle that shoves things. The model is a sculpt (sculpt/ironcarab.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. Six feet are planted by IK, so the shell sinks, tips and heaves over them; the head drives the nose horn, the jaw hooks work under
// it, and the two wing cases sit on hinges at the collar. Fidgets: `idle_shove` (it lowers its horn and clears a log that is not there), `idle_rattle` (the
// cases lift and rattle down).
//
// `bug()` is the shared rig of the six-legged insects in this batch (hexroach, blighthex, ampmite, luxtrik): every contract clip over planted feet, each part tunable.
import { EYES, J, LEGS } from '../sculpt/ironcarab.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { faceRig, legJoints, stepOf } from './grubolt.mjs';

const SIDES = ['L', 'R'];

/**
 * bug({ legs: { 1: { L, R }, 2, 3 }, eyes, mouth, head, abdomen, mand, jaw, ant: { L: [points], R }, pivot, extra: joints, … }) returns { joints, clips, tools }. Joints: root (the trunk),
 * leg/shin/foot<n><s>, head, abdomen, mandL/R, jaw, antL1…, plus `extra`. Options for the clips: `walk` { A, lift, seconds }, `drop` (how far the belly may sink), `rear` (how high it
 * rears up), `strike(u, pre, hit)` and `add` { clip: (t, u, tools) => pose } to layer on top, `clips` { name: clip } to replace or add. In a pose function use the tools: stand, head, mand, ant, face, abd.
 */
export function bug(o) {
  const names = Object.keys(o.legs).flatMap((n) => SIDES.map((s) => `${n}${s}`)); const at = (n) => o.legs[n.slice(0, -1)][n.slice(-1)]; const { drop = 4, rear = 1, still = 1, open = 0 } = o; const W = { A: 2.6, lift: 2.2, seconds: 0.6, ...o.walk };
  const front = Object.keys(o.legs)[0]; const stand0 = fourPaws(Object.fromEntries(names.map((n) => [n, at(n)])), o.pivot ?? [0, 2, 12]); const { joints: fj, face } = faceRig(o.eyes, o.mouth ?? null, 'head');
  const stand = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand0(p, r, feet); const nAnt = o.ant ? o.ant.L.length : 0; const sgn = (s) => (s === 'L' ? 1 : -1);
  const joints = [
    { name: 'root', at: [0, 0, 0] }, ...legJoints(names, at), { name: 'head', parent: 'root', at: o.head }, { name: 'abdomen', parent: 'root', at: o.abdomen }, ...fj, ...(o.jaw ? [{ name: 'jaw', parent: 'head', at: o.jaw }] : []), ...(o.mand ? SIDES.map((s) => ({ name: `mand${s}`, parent: 'head', at: o.mand[s] })) : []),
    ...(nAnt ? SIDES.flatMap((s) => o.ant[s].map((p, i) => ({ name: `ant${s}${i + 1}`, parent: i ? `ant${s}${i}` : 'head', at: p }))) : []), ...(o.extra ?? []),
  ];
  /** The jaw hooks spread by `k` degrees (below 0 they close), the jaw dropped by `j`. */
  const mand = (k = 0, j = 0) => ({ mandL: { r: [-0.3 * k, 0, k] }, mandR: { r: [-0.3 * k, 0, -k] }, jaw: { r: [j, 0, 0] } });
  /** The feelers: they wave by `amp` degrees, `n` times a clip, bend back by `back`, apart by `out`. */
  const ant = (u, { amp = 5, n = 2, back = 0, out = 0 } = {}) => Object.fromEntries(SIDES.flatMap((s, i) => Array.from({ length: nAnt }, (_, k) => { const w = (k + 1) / nAnt; return [`ant${s}${k + 1}`, { r: [-back * (0.5 + 0.5 * w) + amp * w * osc(u, n, 0.23 * i - 0.13 * k), sgn(s) * out * (0.6 + 0.4 * w), amp * 0.8 * w * osc(u, n, 0.3 + 0.31 * i - 0.13 * k)] }]; })));
  const head = (x = 0, y = 0, z = 0) => ({ head: { r: [x, y, z] } }); const abd = (br = 0, x = 0, z = 0) => ({ abdomen: { r: [x, 0, z], s: [1 + 0.012 * br, 1, 1 + 0.016 * br] } });
  /** Feet by name: every one the same `q(name, side, index)`. */
  const feet = (q) => Object.fromEntries(names.map((n) => [n, q(n, sgn(n.slice(-1)), Number(n.slice(0, -1)))])); const gait = (u, g = W) => feet((n, k, i) => stepOf(u, (i % 2 === 0) === (k > 0) ? 0.5 : 0, { down: 0.56, tip: 10, ...g }));
  const tools = { stand, head, mand, ant, face, abd, feet, gait, front, sgn };
  const paws = (f) => Object.fromEntries(SIDES.map((s) => [`${front}${s}`, f(sgn(s))]));
  const base = {
    // it breathes, feels the air, turns its head this way and that, shifts one foot
    idle: { seconds: 4, pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.12, 0], [0.18, 14], [0.4, 14], [0.46, -11], [0.72, -11], [0.78, 0]]); const chew = Math.max(0, osc(u, 6)) * win(u, 0.2, 0.7, 0.05); const tap = win(u, 0.82, 0.96, 0.05);
      return merge(stand([0.25 * osc(u, 1) * still, 0, 0.22 * br * still], [0.5 * br, 0.5 * osc(u, 1, 0.2) * still, look * 0.1], { [`${front}R`]: { p: [0, -0.8 * tap, 1.3 * tap] } }), head(1.4 * osc(u, 2, 0.3), look * 0.25, look), mand(6 * chew, 4 * chew), ant(u, { amp: 6 }), abd(br), face('open', blinks(u, [[0.15, 0.18], [0.43, 0.46], [0.75, 0.78]]), open));
    } },
    // the tripod gait, three feet down at a time
    walk: { seconds: W.seconds, pose: (t, u) => { const s = osc(u, 1); return merge(stand([0.3 * s, 0, 0.3 * osc(u, 2, 0.1)], [1.5, 1.6 * s, 2 * osc(u, 1, 0.2)], gait(u)), head(-1 + 1.5 * osc(u, 2, 0.3), -s, -2.5 * osc(u, 1, 0.2)), mand(3, 0), ant(u, { amp: 5, back: 8 }), abd(0, 0, -3 * osc(u, 1, 0.1)), face('open', 0, open)); } },
    // fidget: head over, one eye on you, the feelers forward
    idle_look: { seconds: 2.6, pose: (t, u) => { const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const f = K(u, [[0, 1], [0.44, 1], [0.52, -1], [1, -1]]); return merge(stand([0.4 * on * f, -0.4 * on, 0.3 * on], [-1.5 * on, 0, 5 * on * f]), head(-2 * on, 13 * on * f, 12 * on * f), mand(5 * on), ant(u, { amp: 8, n: 4, back: -8 * on }), abd(osc(u, 1)), face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]]), open)); } },
    // battle: it rears back, front feet off the ground, jaws wide
    windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85) * rear; return merge(stand([0, 2.0 * w, 1.0 * w], [-14 * w, 0, 0], paws((k) => ({ p: [k * 1.5 * w, -1.5 * w, 10.5 * w], r: [-44 * w, 0, 0] }))), head(5 * w), mand(22 * w, 10 * w), ant(u, { amp: 3, back: 14 * w }), abd(0, -3 * w), face('open', 0.15 * w, 0.4 * w)); } },
    // battle: it throws itself forward and snaps; it lands at u = 0.4
    lunge: { seconds: 0.3, pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const bite = K(u, [[0, 1], [0.3, 1.1], [0.42, -0.2], [0.7, -0.2], [1, 0]]); return merge(stand([0, 2.0 * pre * rear - 3.6 * hit, 1.0 * pre * rear + 0.3 * hit], [-14 * pre * rear + 5 * hit, 0, 0], paws((k) => ({ p: [k * 1.5 * pre, -2.0 * hit - 1.5 * pre, 10.5 * pre * rear], r: [-44 * pre * rear, 0, 0] }))), head(5 * pre - 6 * hit), mand(22 * bite, 8 * bite), ant(u, { amp: 2, back: 14 * pre + 20 * hit }), abd(0, 4 * hit), face('open', 0.25, 0.9 * Math.max(0, bite))); } },
    // battle: hit, knocked back on its hind legs, the feelers flung
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(stand([0.4 * sh, 1.8 * k, 0.1 * k], [-6 * k, 3 * sh, 2 * sh], paws((q) => ({ p: [q * 0.8 * k, 0, 2.4 * k], r: [-10 * k, 0, 0] }))), head(-9 * k, 6 * sh, 5 * sh), mand(18 * k, 10 * k), ant(u, { amp: 5 * k, back: 24 * k, out: -6 * k }), abd(0, 3 * k), face(u > 0.06 ? 'shut' : 'open', 0, k)); } },
    // battle: it ducks under its shell
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]); return merge(stand([0, 0.9 * k, -0.45 * drop * k], [2 * k, 0, 4 * k]), head(4 * k, 0, 5 * k), mand(-5 * k), ant(u, { amp: 2, back: 26 * k }), abd(), face(k > 0.35 ? 'shut' : 'open')); } },
    // battle: knocked out: it staggers, the legs slide out, the belly comes down
    faint: { seconds: 0.9, pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.07); const d = smooth((u - 0.2) / 0.5); const late = smooth((u - 0.45) / 0.45); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return merge(stand([0.8 * sway, 0.8 * jolt, -drop * d], [-5 * jolt + 1 * d, 3 * sway + 4 * d, 2 * d], feet((n, k, i) => ({ p: [k * 2.2 * d, (i - 2) * 1.0 * d, 0] }))), head(-8 * jolt + 5 * d, 9 * late, 7 * late), mand(16 * jolt + 6 * d, 5 * d), ant(u, { amp: 4 * (1 - d), back: 12 * jolt - 22 * late, out: 12 * late }), abd(0, 2 * d), face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.3 * d)); } },
    // battle / evolution: up on its hind legs, front feet drumming the air
    celebrate: { seconds: 0.6, pose: (t, u) => { const up = win(u, 0, 1, 0.2); const b = Math.abs(Math.sin(TAU * u)); const w = osc(u, 3); return merge(stand([0, 1.6 * up, (0.9 + 0.7 * b) * up], [-14 * up * rear, 0, 2 * osc(u, 1)], paws((k) => ({ p: [k * 2.0 * up, -1.5 * up, (11 + 2.6 * k * w) * up * rear], r: [-46 * up, 0, 0] }))), head(-2 * up, 6 * osc(u, 2), 0), mand((10 + 8 * osc(u, 4)) * up, 4 * up), ant(u, { amp: 12, n: 3, back: -4 * up }), abd(b), face('happy', 0, up)); } },
    // sent out: it lands flat on its belly and heaves itself up
    enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.46, 0.98, 0.18); return merge(stand([0, 0, -0.85 * drop * c + 0.8 * over], [-3 * over, 0, 0], feet((n, k) => ({ p: [k * 1.4 * c, 0, 0] }))), head(-3 * c - 4 * over), mand(14 * over), ant(u, { amp: 6, back: 24 * c - 10 * over }), abd(over), face(u < 0.28 ? 'shut' : 'open', 0, 0.6 * over)); } },
    // recalled: one front foot waved
    exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.35); const w = osc(u, 2); return merge(stand([-0.5 * k, 0.5 * k, 0.3 * k], [-3 * k, -2 * k, 4 * k], { [`${front}L`]: { p: [2.5 * k, -2.0 * k, (10.5 + 2.2 * w) * k], r: [-46 * k, 0, 0] } }), head(-2 * k, -6 * k, 5 * k), mand(6 * k), ant(u, { amp: 8 }), abd(), face(k > 0.3 ? 'happy' : 'open', 0, 0.6 * k)); } },
  };
  const wrap = (name, c) => ({ ...c, pose: (t, u) => { const q = c.pose(t, u, tools); const more = o.add?.[name]?.(t, u, tools); return merge(q, more, o.every?.(name, t, u, tools)); } });
  return { joints, tools, clips: Object.fromEntries(Object.entries({ ...base, ...(o.clips ?? {}) }).map(([n, c]) => [n, wrap(n, c)])) };
}

/** The wing cases: lifted by `up` degrees and spread by `out`. */
const cases = (up, out = up * 0.6) => ({ caseL: { r: [up, 0, -out] }, caseR: { r: [up, 0, out] } });

const rig = bug({
  legs: LEGS, eyes: EYES, head: J.head, abdomen: J.abdomen, mand: J.mand, jaw: J.jaw, pivot: [0, 3, 14], drop: 5.2, rear: 0.85, walk: { A: 2.8, lift: 2.2, seconds: 0.75 },
  extra: SIDES.map((s) => ({ name: `case${s}`, parent: 'root', at: J.case[s] })),
  add: { celebrate: (t, u) => cases(7 * win(u, 0, 1, 0.2) + 2 * osc(u, 6) * win(u, 0.1, 0.9, 0.1)), hurt: (t, u) => cases(6 * win(u, 0, 1.2, 0.15)), enter: (t, u) => cases(12 * win(u, 0.3, 1, 0.2)), windup: (t, u) => cases(4 * smooth(u)) },
  clips: {
    // battle: horn down
    windup: { seconds: 0.25, pose: (t, u, { stand, head, mand, abd, face }) => { const w = smooth(u / 0.85); return merge(stand([0, 2.4 * w, -1.6 * w], [6 * w, 0, 0]), head(12 * w), mand(16 * w, 8 * w), abd(), face('open', 0.3 * w)); } },
    // battle: it charges in low and tosses its horn; that lands at u = 0.4
    lunge: { seconds: 0.3, pose: (t, u, { stand, head, mand, abd, face }) => { const pre = K(u, [[0, 1], [0.24, 0.2], [0.34, 0]]); const go = K(u, [[0, 0], [0.32, 1], [0.6, 1], [1, 0]]); const toss = K(u, [[0.26, 0], [0.42, 1], [0.62, 1], [1, 0]]); return merge(stand([0, 2.4 * pre - 4.2 * go, -1.6 * pre + 1.2 * toss], [6 * pre - 9 * toss, 0, 0], { '1L': { p: [0, -1.4 * go, 1.2 * toss] }, '1R': { p: [0, -1.4 * go, 1.2 * toss] } }), head(12 * pre - 17 * toss), mand(16 * pre + 10 * toss, 8 * toss), abd(), face('open', 0.3)); } },
    // fidget: head down, two shoves with the horn at a log that is not there, and a satisfied shake
    idle_shove: { seconds: 2.4, pose: (t, u, { stand, head, mand, abd, face }) => { const on = K(u, [[0, 0], [0.14, 1], [0.62, 1], [0.78, 0]]); const push = Math.max(0, Math.sin(TAU * 2 * ((u - 0.18) / 0.44))) * win(u, 0.18, 0.62, 0.03); const sh = Math.sin(TAU * 5 * u) * win(u, 0.76, 0.97, 0.06); return merge(stand([0, 1.0 * on - 3.2 * push, -1.4 * on + 0.6 * push], [5 * on - 7 * push, 0, 1.5 * sh]), head(10 * on - 16 * push, 0, 6 * sh), mand(6 * on + 10 * push), abd(), face('open', 0.35 * on)); } },
    // fidget: the wing cases lift, rattle, and clap shut
    idle_rattle: { seconds: 2, pose: (t, u, { stand, head, mand, abd, face }) => { const on = K(u, [[0, 0], [0.18, 1], [0.7, 1], [0.78, 0]]); const r = Math.sin(TAU * 14 * u) * win(u, 0.2, 0.7, 0.06); const thud = win(u, 0.76, 0.92, 0.05); return merge(stand([0, 0, 0.5 * on - 0.7 * thud], [-2 * on, 0, 0.4 * r]), head(-5 * on + 4 * thud, 0, 0), mand(8 * on), abd(on), cases(12 * on + 2.4 * r), face(thud > 0.4 ? 'shut' : 'open', blinks(u, [[0.4, 0.46]]))); } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });
