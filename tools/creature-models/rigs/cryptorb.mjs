// Cryptorb's rig: a knot of code that keeps falling apart and catching itself. The model is a sculpt (sculpt/cryptorb.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) on a body without limbs: the eye is its head. Two steel
// lids close over it; the whirl winds on without end; ten plates on joints of their own drift out and snap back round a ring that turns the other way; the numbers
// and the bits sway against each other. Fidgets, as before: a whole turn (idle_spin) and a scan in steps (idle_scan).
import { EYE_AT, J, LID_OPEN, LID_ROLL, PLATE_DIR } from '../sculpt/cryptorb.mjs';
import { HIDE, K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { rotOf, spirit } from './darkone.mjs';

const a = (LID_ROLL * Math.PI) / 180; const roll = rotOf([[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]);
const parts = [
  { name: 'lidT', parent: 'head', at: EYE_AT, rot: roll }, { name: 'lidB', parent: 'head', at: EYE_AT, rot: roll }, { name: 'whirl', parent: 'body', at: J.whirl }, { name: 'flecks', parent: 'body', at: J.whirl }, { name: 'ring', parent: 'body', at: J.body },
  ...J.plate.map((at, i) => ({ name: `plate${i + 1}`, parent: 'ring', at })), { name: 'code1', parent: 'body', at: J.code }, { name: 'code2', parent: 'body', at: J.code }, { name: 'bits', parent: 'body', at: J.bits },
];
/** The shell `far` out (units), each plate rocking on its own; `drop` lets the pieces hang. */
const shell = (u, n, far, rock = 3, drop = 0, k = 1) => Object.fromEntries(PLATE_DIR.map((d, i) => { const o = far + 0.5 * osc(u, n, i * 0.37); const z = J.plate[i][2]; return [`plate${i + 1}`, { p: [d[0] * o, d[1] * o, d[2] * o - drop * Math.max(0, z - 6) * 0.34], r: [rock * osc(u, n, i * 0.29) + drop * 24 * Math.sin(i * 2.1), rock * osc(u, n, i * 0.53) + drop * 30 * Math.cos(i * 1.7), rock * osc(u, n, i * 0.17)], ...(k !== 1 ? { s: k } : {}) }]; }));
const LOOP = { idle: [1, 1], walk: [1, 1], idle_look: [1, 1], idle_scan: [1, 1], idle_spin: [2, 1] };   // whole turns of the whirl per clip, so every loop closes

function layer(u, fx, clip) {
  const { back, out, up, n, sink } = fx; const turns = (LOOP[clip] ?? [0.35])[0]; const calm = clip.startsWith('idle') || clip === 'walk';
  const far = 0.55 * osc(u, n, 0.2) + 0.32 * out + 0.12 * up - 0.05 * Math.max(0, back); const enter = clip === 'enter' ? sink : 0; const drop = clip === 'enter' ? 0 : sink;
  const wild = { windup: [-34 * smooth(u / 0.85), -1.6], lunge: [-34 + 124 * K(u, [[0.08, 0], [0.42, 1]]), -1.6 + 4 * K(u, [[0.1, 0], [0.4, 1], [0.7, 1], [1, 0.4]])], celebrate: [360 * smooth(u), 0], enter: [-150 * enter, -9 * enter], exit: [-110 * smooth(u), -4 * smooth(u)] }[clip] ?? [calm ? 11 * osc(u, 1) : 0, 0];
  const low = Math.max(0, far + Math.max(0, wild[1])) + 0.9 * drop + (clip === 'hurt' ? 0.8 : 0);   // the lowest plate stays off the ground
  return {
    root: { p: [0, 0, low] }, whirl: { r: [0, -360 * turns * (clip === 'faint' ? 0.5 * smooth(u) : u), 0], s: 1 - 0.12 * drop - 0.25 * enter }, flecks: { r: [4 * osc(u, 1), -360 * (calm ? turns * 2 : turns * 1.6) * u, 0], s: 1 + 0.02 * out - 0.2 * drop - 0.3 * enter },
    ring: { r: [2 * osc(u, 1, 0.2), wild[0], 0] }, ...shell(u, n, far + wild[1], calm ? 4 : 6, drop, 1 - 0.55 * enter),
    code1: { r: [3 * osc(u, 1, 0.1) + 10 * drop, 0, 9 * osc(u, 1, 0.3)], p: [0, 0, -3 * drop], s: 1 + 0.012 * out - 0.5 * enter - 0.12 * drop }, code2: { r: [-3 * osc(u, 1, 0.3) - 8 * drop, 0, -9 * osc(u, 1, 0.1)], p: [0, 0, -3.5 * drop], s: 1 + 0.012 * out - 0.5 * enter - 0.12 * drop },
    bits: { r: [0, -7 * osc(u, 1) - 0.5 * wild[0] * (clip === 'celebrate' ? 2 : 1), 6 * osc(u, 1, 0.4)], p: [0, 0, -3 * drop], s: 1 + 0.02 * out - 0.55 * enter - 0.1 * drop },
  };
}
/** The face the ghost's clips ask for, done with two lids; the eye itself looks further than a head would turn. */
const after = (pose) => {
  const e = pose.eyeL?.s ?? 1; const happy = pose.happyL?.s === 1; const shut = e === HIDE && !happy; const blink = shut ? 1 : Array.isArray(e) ? Math.max(-0.1, (1 - e[2]) / 0.88) : 0; const h = pose.head.r;
  return { ...merge(pose, { lidT: { r: [LID_OPEN * (happy ? 0.3 : blink), 0, 0] }, lidB: { r: [-LID_OPEN * (happy ? 1.08 : blink), 0, 0] } }), head: { r: [h[0] * 1.2, h[1] * 0.4, h[2] * 1.9] } };
};

const { joints, clips } = spirit({
  J, parts, layer, after, bob: 0.9, dip: 0.5, lean: 6, nod: 0.5, one: false,
  fidgets: ({ say, hover }) => ({
    // fidget: everything lets go, turns right round once and snaps home
    idle_spin: { seconds: 2.6, pose: (t, u) => { const o = win(u, 0.06, 0.8, 0.14); const q = say(u, 'idle_spin', { p: [0, 0, hover(u, 1) + 0.6 * o], eye: ['open', 0.25 * o, 0], fx: { out: 9 * o, n: 2 } }); return { ...q, ring: { r: [0, 360 * smooth((u - 0.08) / 0.74), 0] }, bits: { r: [0, -360 * smooth((u - 0.08) / 0.74), 0], s: q.bits.s } }; } },
    // fidget: a scan: the shell locks, the lids narrow, the eye goes left and right in steps; then it blinks and lets go
    idle_scan: { seconds: 3, pose: (t, u) => { const look = K(u, [[0, 0], [0.09, 17], [0.2, 17], [0.27, 6], [0.34, 6], [0.41, -16], [0.54, -16], [0.62, 0]]); const on = win(u, 0.04, 0.66, 0.05); const pop = win(u, 0.7, 0.96, 0.08); return say(u, 'idle_scan', { p: [0, 0, hover(u, 1)], r: [0, 0, 0.3 * look], h: [2 * on * osc(u, 6), 0, look], eye: ['open', Math.max(0.45 * on, win(u, 0.66, 0.74, 0.03)), 0], fx: { out: -5 * on + 7 * pop } }); } },
  }),
});

export default rigDef({ joints, clips });
