// Twinklit's rig: a star asleep on the wing. The model is a sculpt (sculpt/twinklit.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) on a body that is all head. It sleeps through everything but a fight: the eyes open
// (great dark ones) when it strikes or is struck, and it beams with shut ones when it has won. The five points are joints of their own, so it breathes, stretches, waves
// and curls up like a cushion; the trail of sparkles winds round below. Fidgets: a sleepy twinkle that ends in a cartwheel (idle_twinkle), as before, and a yawn
// (idle_yawn).
import { EYES, J } from '../sculpt/twinklit.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { spirit } from './darkone.mjs';

const parts = [...['tipT', 'tipL', 'tipR', 'footL', 'footR'].map((name) => ({ name, parent: 'head', at: J[name] })), { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'trail', parent: 'root', at: J.trail }];
/** The points: `lift` the arms up, `fold` everything in and forward, `spread` the feet apart, `tip` the top one's nod; `g` the breath through them. */
const points = (u, n, { lift = 0, fold = 0, spread = 0, tip = 0, g = 1, l = 0, r = 0 }) => ({
  tipT: { r: [fold * 0.9 + tip + 1.4 * g * osc(u, n, 0.15), 2.2 * g * osc(u, n, 0.4), 0] }, tipL: { r: [0, -lift - l - 2.6 * g * osc(u, n, 0.05), -fold * 1.1] }, tipR: { r: [0, lift + r + 2.6 * g * osc(u, n, 0.05), fold * 1.1] },
  footL: { r: [-fold * 1.1 - 1.2 * g * osc(u, n, 0.3), -spread - 1.8 * g * osc(u, n, 0.55), 0] }, footR: { r: [-fold * 1.1 - 1.2 * g * osc(u, n, 0.8), spread + 1.8 * g * osc(u, n, 0.55), 0] },
});
const turns = { idle: 1, walk: 1, idle_look: 1, idle_twinkle: 1, idle_yawn: 1, celebrate: 1 };
function layer(u, fx, clip) {
  const { back, out, up, g, n, sink } = fx; const w = turns[clip] ? 360 * turns[clip] * (clip.startsWith('idle_') || clip === 'celebrate' ? smooth(u) : u) : 40 * u;
  return { ...points(u, n, { lift: out * 2.4 + up * 0.7, fold: Math.max(0, back) * 0.7 + 12 * sink, spread: out * 1.4, g }), trail: { r: [2 * osc(u, 1), 2 * osc(u, 1, 0.25), w], s: 1 + 0.04 * out - 0.3 * sink, p: [0, 0, 0.7 + 0.6 * osc(u, 1, 0.4) + (clip === 'celebrate' ? 1.4 : 0)] } };
}
const AWAKE = new Set(['windup', 'lunge', 'hurt']);
/** Asleep unless it fights; `ajar` opens the mouth by 0..1 for a gasp or a yawn. */
const after = (pose, u, clip) => {
  const q = pose; const open = AWAKE.has(clip) && !(clip === 'windup' && u < 0.25) && !(clip === 'lunge' && u > 0.85); const happy = q.happyL?.s === 1; const o = (clip === 'lunge' ? win(u, 0.1, 0.8, 0.2) : clip === 'hurt' ? K(u, [[0, 0], [0.2, 1], [1, 0.4]]) : clip === 'celebrate' ? win(u, 0.2, 0.9, 0.1) * 0.7 : 0);
  const show = (on, k = 1) => ({ s: on ? k : HIDE }); const e = q.eyeL?.s; const big = Array.isArray(e) ? e : 1;
  return { ...q, eyeL: show(open, big), eyeR: show(open, big), shutL: show(!open && !happy), shutR: show(!open && !happy), happyL: show(!open && happy), happyR: show(!open && happy), smile: show(o < 0.12), mouth: show(o >= 0.12, [0.5 + 0.4 * o, 1, 0.3 + 0.75 * o]) };
};

const { joints, clips } = spirit({
  J, E: EYES, parts, layer, after, bob: 1.3, pep: 1.3, lean: 9, dip: 1.4, nod: 0.5, spin: 360,
  fidgets: ({ say, hover }) => ({
    // fidget: it rocks from point to point in its sleep, then turns a slow cartwheel, and never wakes
    idle_twinkle: { seconds: 2.8, pose: (t, u) => { const rock = 13 * osc(u, 2) * win(u, 0.03, 0.46, 0.09); const wheel = 360 * smooth((u - 0.46) / 0.42); const o = win(u, 0.42, 0.94, 0.1); return say(u, 'idle_twinkle', { p: [0, 0, hover(u, 1) + 1.6 * o], r: [0, rock + wheel, 0], s: 1 + 0.03 * osc(u, 4) * o, eye: [o > 0.5 ? 'happy' : 'open', 0, 0], fx: { out: 3 * o, n: 2 } }); } },
    // fidget: a yawn that stretches every point, and it settles smaller than before
    idle_yawn: { seconds: 2.8, pose: (t, u) => { const y = K(u, [[0.06, 0], [0.34, 1], [0.56, 1], [0.76, 0]]); const c = win(u, 0.7, 0.98, 0.1); const tr = Math.sin(TAU * 9 * u) * win(u, 0.34, 0.56, 0.05); return merge(say(u, 'idle_yawn', { p: [0, 0, hover(u, 1) + 0.7 * y - 0.4 * c], r: [-7 * y + 3 * c, 0.8 * tr, 0], s: [1 + 0.03 * y + 0.02 * c, 1, 1 + 0.05 * y - 0.05 * c], fx: { out: 5 * y - 1.5 * c, up: 6 * y } }), { ajar: { s: y } }); } },
  }),
});
const fixed = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const { ajar, ...q } = c.pose(t, u); if (!ajar) return q; const o = Number(ajar.s); return { ...q, smile: { s: o < 0.12 ? 1 : HIDE }, mouth: { s: o < 0.12 ? HIDE : [0.55 + 0.45 * o, 1, 0.3 + 0.95 * o] } }; } }]));

export default rigDef({ joints, clips: fixed });
