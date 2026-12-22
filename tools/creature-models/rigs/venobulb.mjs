// Venobulb's rig: a mouth on four legs, Snapling grown into a brute. The model is a sculpt (sculpt/venobulb.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. Gorilla's arms and short hind legs planted by IK (`beast`, slow and heavy); the maw's two halves hinge deep in the body
// (`gape`: 1 as sculpted, 0 lip on lip) and slam on the bite; slime hangs from its teeth and goes when it shuts; the small flytraps on the shoulders sway and snap
// on their own; the thorny tail lies round its left side and sweeps the ground. Its fidgets are the old ones: a yawn and a gulp, and the traps after flies.
import { J, LEG, LID, MAW, PIVOT, SPROUTS, TAIL_JOINTS } from '../sculpt/venobulb.mjs';
import { HIDE, K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { lying } from './lib/kit2.mjs';
import { euler } from './lib/limbs.mjs';
import { beast, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  { name: 'trap', parent: 'head', at: J.head }, { name: 'jaw', parent: 'head', at: J.head }, { name: 'drool', parent: 'trap', at: J.drool },
  ...SIDES.map((s) => ({ name: `spr${s}`, parent: 'chest', at: J.spr[s] })), ...SPROUTS.map(([s], i) => ({ name: `lid${i}`, parent: `spr${s}`, at: J.lids[i], rot: euler([0, 1, 2].map((k) => J.lidAxes[i].map((a) => a[k]))) })),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'root', at: J.tail[i] })),
];
/** How far the maw is open: 1 as sculpted, 0 shut. The slime hangs straight down whatever the lip does. */
const gape = (o) => ({ trap: { r: [MAW.up * (1 - o), 0, 0] }, jaw: { r: [-MAW.low * (1 - o), 0, 0] }, drool: { r: [-MAW.up * (1 - o), 0, 0], s: o < 0.45 ? HIDE : [1, 1, smooth((o - 0.4) / 0.5)] } });
const face = (kind, blink, o = 0.9) => gape(kind === 'shut' ? 0.4 + 0.35 * o : o);
/** The shoulder traps: `up` lifts the bushes, `snap` 0..1 shuts them (one number, or one per trap). */
const sprouts = (u, { up = 0, g = 1, snap = 0, sw = 0 } = {}) => ({
  sprL: { r: [2.5 * g * osc(u, 2, 0.1) - 7 * up, 3 * g * osc(u, 1, 0.2) - 5 * up, sw] }, sprR: { r: [2.5 * g * osc(u, 2, 0.35) - 7 * up, 3 * g * osc(u, 1, 0.6) + 5 * up, sw] },
  ...Object.fromEntries(SPROUTS.map((_, i) => [`lid${i}`, { r: [LID * 1.8 * Math.min(1, Array.isArray(snap) ? snap[i] : snap) - 7 * g * Math.max(0, osc(u, 1, i * 0.27)), 0, 0] }])),
});
const ears = (up) => ({ sprL: { r: [-3 * up, -3 * up, 0] }, sprR: { r: [-3 * up, 3 * up, 0] } });
/** The tail sweeps flat over the ground. */
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(Object.fromEntries(tails.map((n, i) => [n, { r: [0, 0, 2.2 * g * (1 + 0.25 * i) * osc(u, cycles, -0.12 * i)] }])), sprouts(u, { up: 0.6 * up - 0.5 * back - 0.9 * down, g }));
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.4, lift: 2.0, pace: 0.95, sink: 3.0, rest: 0.86, bounce: 0.12, narrow: 0.4, idle: 4.4, look: 8, low: 0.25, rear: 11, toe: 5 });
const jaws = (name, fn, more = null) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => merge({ ...c.pose(t, u), ...gape(fn(u)) }, more?.(u)) }; };
const shutAll = (q) => Object.fromEntries(SPROUTS.map((_, i) => [`lid${i}`, { r: [LID * 1.8 * q, 0, 0] }]));
jaws('windup', (u) => 0.86 + 0.24 * K(u, [[0, 0], [0.85, 1]]));
jaws('lunge', (u) => K(u, [[0, 1.1], [0.26, 1.16], [0.4, 0.06], [0.66, 0.06], [1, 0.86]]), (u) => shutAll(win(u, 0.36, 0.72, 0.06)));
jaws('celebrate', (u) => K(u, [[0, 0.86], [0.18, 0.5], [0.4, 1.12], [0.8, 1.12], [1, 0.86]]), (u) => shutAll(Math.max(0, osc(u, 4)) * win(u, 0.1, 0.9, 0.1)));
jaws('enter', (u) => K(u, [[0, 0.1], [0.36, 0.1], [0.7, 1.1], [1, 0.86]]));
jaws('exit', (u) => K(u, [[0, 0.86], [0.7, 0.1]]), (u) => shutAll(smooth(u / 0.6)));

Object.assign(clips, {
  // fidget: the maw gapes in a huge yawn, shuts, and gulps: a shudder goes through the whole body
  idle_gulp: { seconds: 3, pose: (t, u) => {
    const y = K(u, [[0, 0], [0.22, 1], [0.44, 1], [0.54, 0]]); const shut = win(u, 0.52, 0.8, 0.05); const g = win(u, 0.56, 0.78, 0.05); const sh = osc(u, 18) * g;
    return merge(stand([0.12 * sh, 0.8 * y - 0.6 * g, 0.7 * y - 1.0 * g], [-3 * y + 2 * g, 0.6 * sh, 0]), air(u, { g: 1 - 0.4 * y }), { chest: { r: [-3 * y + 2 * g, 0, 0], s: 1 + 0.03 * y - 0.02 * g }, head: { r: [-4 * y, 2 * y, 3 * y] } }, gape(0.86 + 0.28 * y - 0.78 * shut), shutAll(shut));
  } },
  // fidget: the traps on its shoulders snap at flies, one after the other; the maw grins along
  idle_sprouts: { seconds: 2.4, pose: (t, u) => {
    const s = [0.16, 0.46, 0.3, 0.6].map((a) => Math.min(1, win(u, a, a + 0.12, 0.035) + win(u, a + 0.2, a + 0.3, 0.03))); const l = Math.max(s[0], s[1]); const r = Math.max(s[2], s[3]);
    return merge(stand([0.3 * (l - r), 0, -0.2], [0, 1.2 * (l - r), 0]), air(u, { g: 0.8 }), { head: { r: [0, 0, 5 * (l - r)] }, sprL: { r: [-6 * l, 5 * l, 5 * l] }, sprR: { r: [-6 * r, -5 * r, -5 * r] } }, sprouts(u, { snap: s, g: 0.5 }), gape(0.86 - 0.3 * win(u, 0.1, 0.9, 0.1) + 0.06 * osc(u, 4)));
  } },
});

const flat = lying(J.tail[0]);   // the tail stays on the ground whatever the body does
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => flat(c.pose(t, u)) }])) });
