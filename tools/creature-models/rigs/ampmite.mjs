// Ampmite's rig: a beetle with too much charge in it. The model is a sculpt (sculpt/ampmite.mjs) with its own skin weights; the skeleton and the contract clips
// come from `bug()` (rigs/ironcarab.mjs), six feet planted by IK, quick and jittery. Here: the two globes ride a joint each and wobble in their sockets, the four
// sparks on them jump about and never quite go out; the feelers end in lightning, so it aims them. Fidgets: `idle_spark` (the globes charge up, all sparks
// flare, it hops), `idle_groom` (it wipes one of those big eyes with a front foot).
import { EYES, J, LEGS, MOUTH } from '../sculpt/ampmite.mjs';
import { HIDE, K, TAU, hash, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
/** The globes: `k` swells them, `w` rocks them (degrees). */
const globes = (u, k = 0, w = 1, n = 2) => Object.fromEntries(SIDES.map((s, i) => [`globe${s}`, { s: 1 + 0.05 * k, r: [w * osc(u, n, 0.4 * i), w * osc(u, n, 0.2 + 0.35 * i), 0] }]));
/** The sparks: `size` 0 (out) to 2, changing `beats` times a clip. */
const sparks = (u, size = 1, beats = 12) => Object.fromEntries(Object.keys(J.spark).map((n, i) => { const f = Math.floor(u * beats + 1e-6) % beats; const a = hash(f * 3.7 + i * 11.3); const b = hash(f * 5.1 + i * 7.9); return [`spark${n}`, { s: Math.max(HIDE, size * (a < 0.22 ? 0.35 : 0.75 + 0.4 * b)), r: [(b - 0.5) * 26, (a - 0.5) * 26, 0] }]; }));
const SIZE = { faint: (u) => 1.2 * (1 - smooth((u - 0.2) / 0.5)), hurt: () => 0.8, celebrate: () => 1.5, windup: (u) => 1 + 0.6 * u, lunge: (u) => 1.6 - 0.6 * u, enter: (u) => smooth((u - 0.3) / 0.2) * 1.3, recoil: () => 0.7 };
const BEATS = { idle: 40, walk: 6, idle_look: 26, idle_groom: 26, faint: 12, celebrate: 9, exit: 5 };

const rig = bug({
  legs: LEGS, eyes: EYES, mouth: MOUTH, head: J.head, abdomen: J.abdomen, mand: J.mand, ant: J.ant, pivot: [0, 3, 10], drop: 3.6, walk: { A: 2.6, lift: 2.0, seconds: 0.5 },
  extra: [...SIDES.map((s) => ({ name: `globe${s}`, parent: 'root', at: J.globe[s] })), ...Object.entries(J.spark).map(([n, at]) => ({ name: `spark${n}`, parent: `globe${n[0]}`, at })), { name: 'tail', parent: 'abdomen', at: J.tail }],
  every: (name, t, u) => merge(name === 'idle_spark' ? null : merge(globes(u, 0, name === 'walk' || name === 'celebrate' ? 3 : 1, name === 'idle' ? 4 : 2), sparks(u, SIZE[name]?.(u) ?? 1, BEATS[name] ?? 6)), { tail: { r: [2 * osc(u, 2), 0, 5 * osc(u, name === 'idle' ? 2 : 1, 0.2)] } }),
  clips: {
    // battle: it crouches and charges up
    windup: { seconds: 0.25, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const w = smooth(u / 0.85); const tr = Math.sin(TAU * 5 * u) * w; return merge(stand([0.15 * tr, 2.0 * w, -1.6 * w], [-5 * w, 0, 0.8 * tr]), head(6 * w), mand(16 * w), ant(u, { amp: 2, back: 20 * w, out: 8 * w }), globes(u, 1.4 * w, 0), abd(0, 4 * w), face('open', 0.12 * w, 0.4 * w)); } },
    // battle: it springs, and both feelers crack forward like whips at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u, { stand, head, mand, ant, face, abd, feet }) => {
        const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const air = K(u, [[0.06, 0], [0.26, 1], [0.46, 0]]);
        return merge(stand([0, 2.0 * pre - 4.0 * hit, -1.6 * pre + 1.8 * air], [-5 * pre + 4 * hit, 0, 0], feet((n, k, i) => ({ p: [0, -2.4 * hit, (i === 1 ? 2.6 : 1.6) * air], r: [-12 * air, 0, 0] }))), head(6 * pre - 4 * hit), mand(16 * pre + 8 * hit), ant(u, { amp: 1, back: 20 * pre - 34 * hit, out: 8 * pre - 6 * hit }), globes(u, 1.4 * pre, 0), abd(0, 4 * pre), face('open', 0.15, 0.8 * hit));
      },
    },
    // fidget: the globes hum up, every spark flares, and it jumps at its own bang
    idle_spark: {
      seconds: 2.6,
      pose: (t, u, { stand, head, mand, ant, face, abd, feet }) => {
        const c = K(u, [[0, 0], [0.42, 1], [0.5, 1], [0.54, 0]]); const bang = win(u, 0.52, 0.78, 0.04); const tr = Math.sin(TAU * 20 * u) * c; const hop = Math.max(0, Math.sin(Math.PI * ((u - 0.53) / 0.16))) * (u > 0.53 && u < 0.69 ? 1 : 0); const glad = u > 0.7 && u < 0.95;
        return merge(stand([0.1 * tr, 0, -1.2 * c + 2.6 * hop], [-1.5 * c, 0.4 * tr, 0], feet(() => ({ p: [0, 0, 2.4 * hop], r: [10 * hop, 0, 0] }))), head(-6 * c + 3 * bang, 0, 0.8 * tr), mand(10 * bang), ant(u, { amp: 3, n: 4, back: -14 * c + 10 * bang, out: -8 * c + 8 * bang }), globes(u, 2.4 * c, 0.6 + 4 * bang, 6), sparks(u, 1 + 0.7 * c + 0.9 * bang, 48), abd(c), face(glad ? 'happy' : 'open', 0.25 * c, 0.9 * bang));
      },
    },
    // fidget: it wipes one big eye with a front foot
    idle_groom: { seconds: 2.6, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.92, 0]]); const rub = osc(u, 5) * win(u, 0.18, 0.74, 0.06); return merge(stand([-0.5 * on, 0.3 * on, 0.2 * on], [-2 * on, -1.5 * on, 0], { '1L': { p: [-7.6 * on, (-4.4 + 0.3 * rub) * on, (8.6 + 1.3 * rub) * on], r: [-44 * on, 0, 24 * on] } }), head((5 + 1.5 * rub) * on, 8 * on, 10 * on), mand(4 * on), ant(u, { amp: 5, back: -6 * on }), abd(osc(u, 1)), face(on > 0.6 ? 'shut' : 'open')); } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });
