// Resilian's rig: a dragonfly nymph, all eyes and twitch, on six planted claws. The model is a sculpt (sculpt/resilian.mjs) with its own skin weights; this
// file has the skeleton (its pivots) and the clips. Feet stay put by IK (fourPaws, six of them), it scuttles on two tripods; the abdomen is a chain of five that
// waves its two downy leaves; four wings shiver, whirr and lift it off the ground; feelers in two links. Fidgets: it waves its down like a cheerleader
// (idle_pompom), as before, and tries its wings (idle_buzz).
//
// bug() is the shared engine: Resilith builds its own with it, Resilithorn takes the gait and the legs.
import { EYES, J, LEG } from '../sculpt/resilian.mjs';
import { SIDES, eyeJoints, eyes, pair } from './darkone.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';

/** A stride of legs on the ground: two sets out of step. `phase(n)` 0 or 0.5; `step` half a stride, `lift` how high a claw rises, `down` its share on the ground. */
export const gait = (names, phase, { step = 2.2, lift = 2, down = 0.58 } = {}) => (u, k = 1) => Object.fromEntries(names.map((n) => {
  const v = (((u + phase(n)) % 1) + 1) % 1; if (v < down) return [n, { p: [0, k * step * ((2 * v) / down - 1), 0] }];
  const w = (v - down) / (1 - down); return [n, { p: [0, k * step * (1 - 2 * smooth(w)), k * lift * Math.sin(Math.PI * w)] }];
}));

/**
 * Every clip of an insect on many planted legs. J the pivots { body, head, jaw, tail: [...], wing, wing2, ant1, ant2 }, LEG as for fourPaws (names <number><side>), E its
 * eyes, `parts` its other joints. `step`, `lift`, `trot` its scuttle; `sink` how far it can drop; `leap` its spring; `open` degrees of jaw; `buzz` how far the wings beat;
 * `arch` how strongly the abdomen strikes over the back, `droop` how far it falls when it faints; `phase` its gait; `layer(u, fx, clip)` its own joints, fx = { up, back, tail, n, down, mad }.
 */
export function bug({ J: P, LEG: L, E, parts = [], step = 2.2, lift = 2, trot = 0.5, sink = 2.6, leap = 4, open = 24, buzz = 24, arch = 14, droop = 72, joy = 'happy', chin = 0, phase = (n) => ((Number(n[0]) + (n.at(-1) === 'L' ? 0 : 1)) % 2) * 0.5, layer = () => ({}), fidgets = () => ({}), after = (p) => p }) {
  const names = Object.keys(L); const tails = P.tail.map((_, i) => `tail${i + 1}`); const front = names.filter((n) => n[0] === '1');
  const joints = [
    { name: 'root', at: [0, 0, 0] }, ...names.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: L[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: L[n].knee }]),
    { name: 'body', parent: 'root', at: P.body }, { name: 'head', parent: 'body', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...eyeJoints(E),
    ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: P.tail[i] })), ...SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'body', at: P.wing[s] }, { name: `wing2${s}`, parent: 'body', at: P.wing2[s] }, { name: `ant1${s}`, parent: 'head', at: P.ant1[s] }, { name: `ant2${s}`, parent: `ant1${s}`, at: P.ant2[s] }]), ...parts,
  ];
  const stand = fourPaws(L, P.body); const walk = gait(names, phase, { step, lift }); const feet = (list, f) => Object.fromEntries(list.map((n) => [n, f(n, n.at(-1) === 'L' ? 1 : -1)]));
  /** Wings: `up` raises them, `back` sweeps them, `b` beats `c` times a clip. */
  const wings = (u, { up = 0, back = 0, b = 2, c = 2 } = {}) => merge(pair('wing', [0, -up - b * osc(u, c), back]), pair('wing2', [0, -0.7 * up - 0.9 * b * osc(u, c, -0.16), back * 0.8]));
  /** The abdomen: a slow wave, `curl` arches it over the back (below 0 it hangs), `side` leans it. */
  const tail = (u, { amp = 2.4, c = 1, curl = 0, side = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.1, amp: [amp * 0.5, amp * 0.8, 0], grow: 0.12 }), Object.fromEntries(tails.map((n) => [n, { r: [curl / tails.length, side / tails.length, 0] }])));
  const feel = (u, { amp = 5, c = 2, back = 0, out = 0 } = {}) => Object.fromEntries(SIDES.flatMap((s, i) => [[`ant1${s}`, { r: [-back + amp * osc(u, c, 0.1 + 0.3 * i), (i ? -1 : 1) * out, 0] }], [`ant2${s}`, { r: [-0.7 * back + 1.3 * amp * osc(u, c, -0.05 + 0.3 * i), (i ? -1 : 1) * out * 0.5, 0] }]]));
  const say = (u, clip, { p = [0, 0, 0], r = [0, 0, 0], h = [0, 0, 0], b = [0, 0, 0], step: f = {}, eye = ['open', 0, 0], jaw = 0, w = {}, t = {}, a = {}, fx = {} }) => after(merge(stand(p, r, f), { body: { r: b }, head: { r: [h[0] + chin, h[1], h[2]] }, jaw: { r: [open * jaw, 0, 0] } }, eyes(...eye), wings(u, w), tail(u, t), feel(u, a), layer(u, { up: 0, back: 0, n: 1, down: 0, mad: 0, ...fx }, clip)), u, clip);

  const clips = {
    // on its toes, the abdomen swaying, wings shivering now and then, the head cocked left and right
    idle: { seconds: 4, pose: (t, u) => { const look = K(u, [[0, 0], [0.13, 0], [0.2, 16], [0.42, 16], [0.5, -14], [0.78, -14], [0.86, 0]]); const tilt = K(u, [[0, 0], [0.2, 0], [0.27, 9], [0.4, 9], [0.5, 0], [0.58, -8], [0.72, -8], [0.82, 0]]); const sh = win(u, 0.44, 0.54, 0.02) + win(u, 0.9, 0.98, 0.02); return say(u, 'idle', { p: [0.25 * osc(u, 1), 0, -0.3 + 0.22 * osc(u, 2)], r: [0.6 * osc(u, 2, 0.2), 0.8 * osc(u, 1), 0], h: [1.4 * osc(u, 2, 0.4), tilt, look], eye: ['open', blinks(u, [[0.36, 0.395], [0.64, 0.67], [0.685, 0.715]])], jaw: 0.06 + 0.06 * osc(u, 4), w: { b: 1.6, c: 2, up: 5 * sh * osc(u, 40) }, t: { amp: 2.6 }, a: { amp: 6 } }); } },
    walk: { seconds: trot, pose: (t, u) => { const s = osc(u, 1, 0.2); return say(u, 'walk', { p: [0.25 * s, 0, -0.45 + 0.22 * osc(u, 2)], r: [1.5 + 0.8 * osc(u, 2, 0.3), 1.6 * s, 2.0 * s], h: [-1 + 1.6 * osc(u, 2, 0.3), 0, -2.6 * s], step: walk(u), eye: ['open', 0.04], jaw: 0.05, w: { b: 4, c: 2, up: 3, back: 5 }, t: { amp: 4, curl: -5 }, a: { amp: 5, back: 8, c: 1 }, fx: { back: 6 } }); } },
    // fidget: something small goes by: it leans over sideways and follows it, feelers pointing
    idle_look: { seconds: 2.4, pose: (t, u) => { const o = K(u, [[0, 0], [0.14, 1], [0.76, 1], [0.92, 0]]); const f = K(u, [[0.18, 0], [0.3, 1], [0.48, 1], [0.58, -0.4], [0.72, -0.4], [0.86, 0]]); return say(u, 'idle_look', { p: [0.7 * o, -0.6 * o, -0.7 * o], r: [3 * o, 3 * o, 3 * o], h: [-3 * o, 20 * o, 10 * o + 12 * f], eye: ['open', blinks(u, [[0.52, 0.56]]), 1.2 * o], t: { side: 6 * o }, a: { amp: 9, c: 4, back: -8 * o } }); } },
    // battle: it rears on its hind legs, wings up, the abdomen cocked over its back
    windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return say(u, 'windup', { p: [0, 1.6 * w, 0.4 * w], r: [-13 * w, 0, 0], h: [7 * w, 0, 0], step: feet(front, (n, o) => ({ p: [0.8 * o * w, -1.4 * w, 4.4 * w] })), eye: ['open', 0.25 * w], jaw: 0.5 * w, w: { up: 20 * w, b: 0, back: -6 * w }, t: { amp: 0, curl: arch * w }, a: { amp: 0, back: 16 * w }, fx: { mad: w, up: 10 * w } }); } },
    // battle: and shoots forward, jaws first; it lands at u = 0.4
    lunge: { seconds: 0.3, pose: (t, u) => { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.6, 1], [1, 0]]); const bite = K(u, [[0, 0.5], [0.26, 1], [0.4, 0.1], [1, 0]]); return say(u, 'lunge', { p: [0, 1.6 * pre - leap * hit, 0.4 * pre - 0.5 * hit], r: [-13 * pre + 8 * hit, 0, 0], h: [7 * pre - 5 * hit, 0, 0], step: { ...feet(names, () => ({ p: [0, -leap * 0.5 * hit, 0] })), ...feet(front, (n, o) => ({ p: [0.8 * o * pre, -1.4 * pre - leap * 0.9 * hit, 4.4 * pre + 1.4 * Math.sin(Math.PI * Math.min(1, u / 0.4)) * hit] })) }, eye: ['open', 0.2], jaw: bite, w: { up: 20 * pre - 12 * hit, b: 0, back: 16 * hit }, t: { amp: 0, curl: arch * pre + 1.3 * arch * hit }, a: { amp: 0, back: 16 * pre + 6 * hit }, fx: { mad: 1, back: 12 * hit } }); } },
    // battle: hit: knocked flat on its toes, everything flung back
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return say(u, 'hurt', { p: [0.4 * sh, 1.4 * k, -0.9 * k], r: [-7 * k, 3 * sh, 3 * sh], h: [-6 * k, 9 * sh, 6 * sh], eye: [u > 0.05 ? 'shut' : 'open', 0], jaw: 0.75 * k, w: { up: 14 * k, b: 6 * k, c: 6, back: 14 * k }, t: { amp: 3, c: 3, curl: -14 * k }, a: { amp: 6, c: 4, back: 22 * k, out: 8 * k }, fx: { back: 8 * k } }); } },
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return say(u, 'recoil', { p: [0, 0.8 * k, -1.0 * k], r: [-3 * k, 0, 4 * k], h: [4 * k, 0, 6 * k], eye: ['open', 0.7 * k], w: { up: -6 * k, b: 0, back: 10 * k }, t: { amp: 0, curl: -6 * k }, a: { amp: 0, back: 16 * k } }); } },
    // battle: knocked out: the legs give, it settles on its belly, wings and abdomen sinking last
    faint: { seconds: 0.9, pose: (t, u) => { const jolt = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.14) / 0.5); const late = smooth((u - 0.34) / 0.5); const kick = Math.max(0, Math.sin(TAU * 2 * ((u - 0.72) / 0.24))) * win(u, 0.72, 0.96, 0.03); return say(u, 'faint', { p: [0, 0.8 * jolt, 0.4 * jolt - sink * d], r: [-6 * jolt + 2 * d, 5 * d, 0], h: [-6 * jolt + 6 * d, 9 * late, -5 * late], step: feet(names, (n, o) => ({ p: [o * 1.6 * d, 0, n === '1L' ? 1.6 * kick : 0] })), eye: [u > 0.06 ? 'shut' : 'open', 0], jaw: 0.6 * jolt + 0.25 * d, w: { up: 12 * jolt - 30 * late, b: 0, back: 10 * late }, t: { amp: 0.4, curl: 10 * jolt - droop * late, side: 14 * late }, a: { amp: 1, back: -14 * late, out: 14 * late }, fx: { down: late } }); } },
    // battle / evolution: up into the air on whirring wings
    celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.2, 0.09); const k = K(u, [[0.12, 0], [0.4, 1], [0.7, 1], [1, 0]]); return say(u, 'celebrate', { p: [0, 0, -0.9 * g + 4.6 * k], r: [4 * g - 6 * k, 4 * osc(u, 2) * k, 0], h: [-3 * k, 8 * osc(u, 2) * k, 0], step: feet(names, (n, o) => ({ p: [o * -0.9 * k, 0, 4.0 * k] })), eye: [k > 0.4 && joy === 'happy' ? 'happy' : 'open', 0, k], jaw: 0.7 * k, w: { up: 14 * k, b: buzz * k, c: 6 }, t: { amp: 5, c: 2, curl: 8 * k }, a: { amp: 9, c: 3, back: -6 * k }, fx: { up: 12 * k, n: 2 } }); } },
    // sent out: drops in crouched, legs wide, springs up and shakes its wings out
    enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.14) / 0.42); const over = win(u, 0.5, 0.96, 0.18); return say(u, 'enter', { p: [0, 0, -sink * 0.92 * c + 0.4 * over], r: [2 * c - 3 * over, 0, 0], h: [6 * c - 4 * over, 0, 0], step: feet(names, (n, o) => ({ p: [o * 1.2 * c, 0, 0] })), eye: [u < 0.16 ? 'shut' : 'open', 0, over], jaw: 0.5 * over, w: { up: -14 * c + 16 * over, b: buzz * 0.5 * over, c: 5, back: 10 * c }, t: { amp: 1, curl: -20 * c + 8 * over }, a: { amp: 3, back: 20 * c }, fx: { up: 8 * over } }); } },
    // recalled: a front claw lifted in a wave
    exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.4, 0.24); return say(u, 'exit', { p: [-0.8 * k, 0.4 * k, -0.3 * k], r: [-3 * k, -3 * k, 0], h: [0, 9 * k, 10 * k], step: { '1L': { p: [1.6 * k + 0.9 * osc(u, 2) * k, -1.0 * k, 7 * k] } }, eye: [u > 0.24 && joy === 'happy' ? 'happy' : 'open', 0], w: { up: 6 * k, b: 3 }, t: { side: 8 * osc(u, 1) }, a: { amp: 7 } }); } },
  };
  return { joints, clips: Object.fromEntries(Object.entries({ ...clips, ...fidgets({ say, feet, names, front }) }).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) };
}

// ---- Resilian -------------------------------------------------------------------------------------------------------------

const parts = SIDES.map((s) => ({ name: `plume${s}`, parent: 'tail5', at: J.plume[s] }));
/** The downy leaves nod a beat after the abdomen. */
const layer = (u, { up, back, n, down }, clip) => { const c = clip === 'idle' ? 2 : n; const a = clip === 'idle_pompom' ? 0 : 5; return { plumeL: { r: [-0.6 * back + a * osc(u, c, 0.05) - 30 * down, a * 0.8 * osc(u, c, 0.3) + 0.6 * up + 20 * down, 0] }, plumeR: { r: [-0.6 * back + a * osc(u, c, 0.25) - 30 * down, a * 0.8 * osc(u, c, 0.5) - 0.6 * up - 20 * down, 0] } }; };

const { joints, clips } = bug({
  J, LEG, E: EYES, parts, layer, sink: 3.0, chin: -3,
  fidgets: ({ say }) => ({
    // fidget: hooray, hooray: the two white leaves swing together and apart
    idle_pompom: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.04, 0.95, 0.1); const a = osc(u, 3) * o; const q = say(u, 'idle_pompom', { p: [0.7 * a, 0, -0.6 * o + 0.5 * Math.abs(osc(u, 3)) * o], r: [0, 3 * a, 0], h: [-3 * o, -7 * a, 0], eye: [o > 0.6 ? 'happy' : 'open', 0], jaw: 0.35 * o, t: { amp: 0, side: 24 * a, curl: 7 * o }, a: { amp: 8, c: 3 }, w: { up: 6 * o, b: 4 * o, c: 6 } }); return merge(q, { plumeL: { r: [0, 20 * osc(u, 6, 0.1) * o + 8 * o, 0] }, plumeR: { r: [0, -20 * osc(u, 6, 0.1) * o - 8 * o, 0] } }); } },
    // fidget: it tries its wings: a whirr, two seconds off the ground, surprised at itself
    idle_buzz: { seconds: 2.2, pose: (t, u) => { const o = K(u, [[0.12, 0], [0.34, 1], [0.7, 1], [0.84, 0]]); const g = win(u, 0.02, 0.24, 0.08) + 0.8 * win(u, 0.82, 0.96, 0.05); return say(u, 'idle_buzz', { p: [0.5 * osc(u, 2) * o, 0, -0.9 * g + (3.0 + 0.5 * osc(u, 4)) * o], r: [2 * g - 4 * o, 4 * osc(u, 2, 0.1) * o, 0], h: [4 * o, 0, 8 * osc(u, 2, 0.2) * o], step: Object.fromEntries(Object.keys(LEG).map((n, i) => [n, { p: [n.at(-1) === 'L' ? -0.8 * o : 0.8 * o, 0.5 * osc(u, 4, i * 0.17) * o, (2.6 + 0.5 * osc(u, 4)) * o] }])), eye: ['open', 0, 1.4 * o], jaw: 0.3 * o, w: { up: 10 * o, b: 22 * o, c: 20 }, t: { amp: 3, curl: 4 * o }, a: { amp: 7, c: 4 } }); } },
  }),
});
export default rigDef({ joints, clips });
