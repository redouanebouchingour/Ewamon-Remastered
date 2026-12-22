// Bogmaw's rig: the great toad of the bog on four planted feet. The model is a sculpt (sculpt/bogmaw.mjs) with its own skin weights; the pivots come from it. The
// clips are the shared four-legged engine (`drake`, rigs/budwing.mjs) without wings, slow and heavy; the jaw drops from the hinge under the ears, the throat
// breathes on a joint of its own, the tail lies on the ground whatever the body does. The old rig's fidgets stay: the double croak, and the snap at a fly.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/bogmaw.mjs';
import { blinks } from './lib/face.mjs';
import { K, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { drake, lying } from './lib/kit2.mjs';

const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const tail = (u, { amp = 3, c = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.12, amp: [0, 0, amp], grow: 0.3 }), { tail1: { r: [0.16 * lift, 0, 0.5 * curl] }, tail2: { r: [0.1 * lift, 0, 0.5 * curl] } });
const D = drake({ J, LEG, E: EYES, tailN: TAIL_JOINTS, z0: 0.2, sink: 2.1, step: 2.5, foot: 2.0, trot: 1.0, leap: 3.0, rear: 11, roar: 24, quick: 0.1, tailAmp: 3, calm: 0.7, tail, extra: [{ name: 'sac', parent: 'jaw', at: J.sac }] });
const { stand, jaw, eyes: face } = D;
/** The throat: it breathes with a slow swell, `k` blows it up. */
const throat = (u, c = 2, k = 0, g = 1) => ({ sac: { s: [1 + 0.02 * g * osc(u, c, 0.1) + 0.3 * k, 1 + 0.03 * g * osc(u, c, 0.1) + 0.46 * k, 1 + 0.025 * g * osc(u, c, 0.1) + 0.32 * k], p: [0, -0.8 * k, -0.2 * k] } });
const layer = { idle: (t, u) => throat(u, 4), walk: (t, u) => merge(throat(u, 2), Object.fromEntries(Object.entries(D.gait(u)).filter(([n]) => n[0] === 'B').map(([n, f]) => [`foot${n}`, { r: [-0.72 * f.r[0], 0, 0] }]))), /* the long hind feet stay nearly flat */ idle_look: (t, u) => throat(u, 3), windup: (t, u) => throat(u, 1, 0.45 * u, 0), lunge: (t, u) => throat(u, 1, 0.45 * (1 - Math.min(1, u * 4)), 0), hurt: (t, u) => throat(u, 2), recoil: (t, u) => throat(u, 1), faint: (t, u) => merge(throat(u, 1), { sac: { s: [1 + 0.06 * u, 1, 1 - 0.22 * u], p: [0, 0, 1.2 * u] } }), celebrate: (t, u) => throat(u, 1, 0.7 * win(u, 0.05, 0.5, 0.15), 0), enter: (t, u) => merge(throat(u, 1), { sac: { p: [0, 0, 0.8 * (1 - Math.min(1, u * 1.6))] } }), exit: (t, u) => throat(u, 1) };

const fidgets = {
  // fidget: the croak of the deep bog: the throat swells to a balloon, holds, and lets go; twice
  idle_croak: { seconds: 3.2, pose: (t, u) => {
    const a = Math.max(K(u, [[0.05, 0], [0.22, 1], [0.32, 0.95], [0.4, 0]]), K(u, [[0.47, 0], [0.62, 1], [0.72, 0.95], [0.82, 0]])); const out = win(u, 0.32, 0.46, 0.035) + win(u, 0.72, 0.88, 0.035); const tr = Math.sin(u * 170) * a;
    return merge(stand([0, 0.2 * a, 0.25 * a - 0.5 * out], [-1.5 * a + 1.5 * out, 0, 0]), { chest: { r: [-2 * a + 2 * out, 0, 0] }, head: { r: [-4 * a + 3 * out, 0, 0.25 * tr] } }, jaw(9 * out), face(a > 0.8 ? 'shut' : 'open', 0.5 * a), tail(u, { amp: 2, c: 2 }), throat(u, 1, a, 0));
  } },
  // fidget: a fly: the eyes follow it round, the head creeps after it, and the maw claps shut; a satisfied squint
  idle_fly: { seconds: 3, pose: (t, u) => {
    const on = win(u, 0.04, 0.94, 0.1); const look = K(u, [[0.05, 0], [0.18, 14], [0.32, -8], [0.46, 9]]) * (u < 0.62 ? 1 : 1 - Math.min(1, (u - 0.62) / 0.3)); const open = K(u, [[0.44, 0], [0.53, 1], [0.565, 0]]); const snap = win(u, 0.52, 0.66, 0.03); const glad = u > 0.62 && u < 0.88;
    return merge(stand([0, -0.9 * snap, -0.2 * on - 0.3 * snap], [2 * snap, 0, 0]), { chest: { r: [2 * snap, 0, 0.25 * look] }, head: { r: [-8 * open + 5 * snap, 0.15 * look, look] } }, jaw(25 * open), face(glad ? 'happy' : 'open', 0.3 * snap + blinks(u, [[0.26, 0.29]])), tail(u, { amp: 3, c: 2 }), throat(u, 2, glad ? 0.25 * win(u, 0.64, 0.8, 0.05) : 0));
  } },
};
const lay = lying(J.tail[0]);
const clips = { ...D.layered(layer), ...fidgets };
export default rigDef({ joints: D.joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => lay(c.pose(t, u)) }])) });
