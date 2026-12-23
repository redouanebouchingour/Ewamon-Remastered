// Tombdune's rig: a spirit and its sarcophagus, one creature. The model is a sculpt (sculpt/tombdune.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. The coffin stands on its own feet and carries everything: it waddles from side to side to walk, hops when there is something to hop for,
// and its lid talks along. The spirit in it is the ghost of rigs/darkone.mjs with its foot fast in the box; beaten or called back it sinks in and pulls the
// lid shut, and that is how it arrives. Fidgets: `idle_peek` (it ducks and looks over the rim), `idle_knock` (it shuts itself in; a knock from inside; out again).
import { EYES, HANDS, J } from '../sculpt/tombdune.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { spirit, upright } from './darkone.mjs';

const SIDES = ['L', 'R']; const SHUT = 101;   // how far the lid swings to lie on the box
/** The coffin tipped onto the feet of one side (`tilt` degrees, above 0 onto its left), turned by `turn`, lifted by `up`, moved by `y`. */
const box = (tilt = 0, turn = 0, up = 0, y = 0, nod = 0) => { const a = (tilt * Math.PI) / 180; const e = 7.6 * Math.abs(Math.sin(a)); const b = (nod * Math.PI) / 180; return { box: { r: [nod, tilt, turn], p: [0, y, up + e + 6.6 * Math.abs(Math.sin(b))] } }; };
const lid = (a) => ({ lid: { r: [a, 0, 0] } });
/** The tongues over the rim, drawn in by `k`. */
const draw = (k) => ({ spill: { p: [0, 3.2 * k, -3.6 * k], s: [1 - 0.5 * k, Math.max(0.05, 1 - 0.95 * k), 1 - 0.6 * k] } });
/** The spirit gathered into its box: `k` 0 out, 1 so deep that the lid can shut over it. */
const inside = (k) => ({ ...draw(k), body: { p: [0, 0.8 * k, -9.6 * k], s: [1 - 0.12 * k, 1 - 0.12 * k, 1 - 0.1 * k] }, chest: { s: 1 - 0.12 * k }, armL: { s: 1 - 0.55 * k }, armR: { s: 1 - 0.55 * k } });
const parts = [{ name: 'box', parent: 'root', at: J.box }, { name: 'lid', parent: 'box', at: J.lid }, { name: 'spill', parent: 'box', at: J.spill }, ...SIDES.map((s) => ({ name: `drop${s}`, parent: `fore${s}`, at: J.drop[s] }))];

const waddle = (u) => { const s = osc(u, 1); return box(5.5 * s, 5 * osc(u, 1, 0.25), 0, 0, 0); };
/** What the stone does in each clip. */
const STONE = {
  idle: (u) => lid(1.2 * osc(u, 1, 0.3)), walk: (u) => merge(waddle(u), lid(3.5 * Math.abs(osc(u, 1, 0.12)))), idle_look: (u) => lid(2 * osc(u, 1)),
  windup: (u) => { const w = smooth(u / 0.85); return merge({ spill: { r: [-6 * w, 0, 0] } },box(0, 0, 0, 0.6 * w, -3 * w), lid(-7 * w)); },
  lunge: (u) => { const pre = K(u, [[0, 1], [0.2, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.6, 1], [1, 0]]); return merge(box(0, 0, 0, 0.6 * pre - 1.2 * hit, -3 * pre + 5 * hit), lid(-7 * pre + 9 * hit)); },
  hurt: (u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.6], [1, 0.2]]); return merge(box(3 * osc(u, 3) * (1 - u), 0, 0, 0.8 * k, -4 * k), lid(-6 * k + 7 * osc(u, 4) * (1 - u))); },
  recoil: (u) => { const k = K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]); return merge(box(0, 0, 0, 0.5 * k, 0), lid(16 * k)); },
  faint: (u) => { const d = smooth((u - 0.2) / 0.4); const sh = K(u, [[0.46, 0], [0.74, 1], [0.8, 0.955], [0.86, 1]]); return merge(inside(d), lid(SHUT * sh), box(1.6 * Math.sin(TAU * 3 * u) * win(u, 0.72, 0.98, 0.04), 0, 0)); },
  celebrate: (u) => { const h = Math.abs(Math.sin(TAU * u)); return merge(box(4 * osc(u, 1), 0, 2.4 * h * win(u, 0.02, 0.98, 0.08)), lid(10 * osc(u, 4) * win(u, 0, 1, 0.15))); },
  enter: (u) => { const c = 1 - smooth((u - 0.2) / 0.34); const l = K(u, [[0.06, 1], [0.32, -0.09], [0.5, 0.03], [0.62, 0]]); return merge(inside(c), lid(SHUT * l), box(0, 0, 1.2 * win(u, 0.26, 0.6, 0.1))); },
  exit: (u) => { const d = smooth((u - 0.12) / 0.5); return merge(inside(d), lid(SHUT * smooth((u - 0.42) / 0.5))); },
};
function layer(u, fx, clip) {
  const { fl, n } = fx; const q = (p) => { const x = (((u * Math.max(1, n) * 2 + p) % 1) + 1) % 1; return { s: Math.max(0.01, fl * Math.min(1, x * 3) * (1 - smooth((x - 0.86) / 0.14))), p: [0, 0, -2.6 * Math.max(0, x - 0.4)] }; };
  return merge(STONE[clip]?.(u), { dropL: q(0.1), dropR: q(0.6) });
}
const after = (pose) => { let q = pose; for (const s of SIDES) q = upright(q, `drop${s}`, ['box', 'body', 'chest', `arm${s}`, `fore${s}`]); return q; };
const ghost = spirit({
  J, E: EYES, hands: HANDS, parts, layer, after, bob: 0.5, pep: 0.7, lean: 4, dip: 0, nod: 0.7, bow: 0.8, bend: 2.2,
  poses: { limp: [[0.9, -0.4, -0.1], [0.55, -0.5, -0.55]], trail: [[0.95, 0.05, 0.05], [0.85, 0.2, 0.1]], ward: [[0.7, -0.75, 0.15], [-0.4, -0.75, 0.65]] },
  fidgets: ({ say, hover }) => ({
    // fidget: it ducks, and only the mask looks over the rim, left and right; then up again with a wave
    idle_peek: { seconds: 3, pose: (t, u) => { const d = K(u, [[0, 0], [0.14, 1], [0.6, 1], [0.72, 0]]); const y = K(u, [[0.18, 0], [0.26, 22], [0.38, 22], [0.46, -22], [0.56, -22], [0.62, 0]]); const w = win(u, 0.72, 0.96, 0.06); return merge(say(u, 'idle_peek', { p: [0, -0.5 * d, -6.2 * d + (1 - d) * hover(u, 1)], r: [0, 0, 0.2 * y], c: [2 * d, 0, 0.3 * y], h: [-4 * d, 0, 0.7 * y], eye: [w > 0.4 ? 'happy' : 'open', blinks(u, [[0.41, 0.45]]), 0.5 * d], k: Math.max(d, 0), L: [[0, 'guard'], [1, 'ward']], R: [[0, 'guard'], [1, 'ward']], sL: [0.3 * w, 0, (0.9 + 0.35 * osc(u, 12)) * w], sR: [0, 0, 0], grip: [16 * d, 16 * d], fx: { n: 1 } }), draw(0.9 * d), lid(9 * d), { armL: { s: 1 - 0.2 * d }, armR: { s: 1 - 0.2 * d } }); } },
    // fidget: it pulls the lid shut; silence; two knocks from inside that lift the whole box; then out it bursts
    idle_knock: { seconds: 3.6, pose: (t, u) => { const d = K(u, [[0.02, 0], [0.16, 1], [0.66, 1], [0.76, 0]]); const l = K(u, [[0.1, 0], [0.24, 1], [0.26, 0.96], [0.29, 1], [0.62, 1], [0.7, -0.08], [0.8, 0]]); const kn = (a) => win(u, a, a + 0.07, 0.03); const k = kn(0.4) + kn(0.5); const out = win(u, 0.7, 0.94, 0.07); return merge(say(u, 'idle_knock', { p: [0, 0, (1 - d) * hover(u, 1) + 1.0 * out], c: [-5 * out, 0, 0], h: [-3 * out, 6 * osc(u, 6) * out, 0], eye: [d > 0.4 ? 'shut' : out > 0.4 ? 'happy' : 'open', 0], k: Math.max(0, out), L: [[0, 'guard'], [1, 'up']], sL: [0, 0, 0.12 * osc(u, 9) * out], sR: [0, 0, -0.12 * osc(u, 9) * out], fx: { fl: 1 - d } }), inside(d), lid(SHUT * l - 9 * k), box(1.8 * osc(u, 14) * k, 0, 1.1 * k + 1.3 * win(u, 0.68, 0.8, 0.05))); } },
  }),
});
const joints = [];   // the spirit hangs in the box, not in the air: its root joint is the coffin
for (const j of [ghost.joints[0], ...parts.slice(0, 1), ...ghost.joints.slice(1).filter((q) => q.name !== 'box')]) joints.push(j.name === 'body' ? { ...j, parent: 'box' } : j);
export default rigDef({ joints, clips: ghost.clips });
