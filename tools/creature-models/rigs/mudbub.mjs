// Mudbub's rig: the muddy froglet. The model is a sculpt (sculpt/mudbub.mjs) with its own skin weights; the pivots come from it, most clips are the batch's
// `critter` (rigs/gnashfin.mjs), soft as a water bag. It hops instead of walking, and it strikes with its tongue. The mouth is sculpted a little open: at rest the
// jaw joint shuts it, lip on lip. The old rig's fidgets stay: the croak with a swelling throat, and a wriggle deeper into the mud.
import { EYES, GAPE, J } from '../sculpt/mudbub.mjs';
import { critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';

const joints = [...trunkJoints(J), ...eyeJoints(EYES), { name: 'tongue', parent: 'jaw', at: J.tongue }, { name: 'sac', parent: 'jaw', at: J.sac }, ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at }))];
const air = (u, { g = 1, c = 1, up = 0, back = 0 } = {}) => ({ tail1: { r: [0.7 * up - 0.2 * back, 0, 3 * g * osc(u, c)] }, tail2: { r: [0.4 * up, 0, 4 * g * osc(u, c, -0.13)] }, tail3: { r: [0, 3 * g * osc(u, c, 0.1), 6 * g * osc(u, c, -0.26)] }, sac: { s: 1 + 0.025 * g * osc(u, 2 * c, 0.1) } });
const lids = eyesOf();
/** The mouth: 0 shut, 1 wide open; the sculpt itself stands at about 0.35. */
const face = (kind, blink = 0, mouth = 0) => { const m = Math.max(0, mouth - 0.1); return { ...lids(kind, blink), jaw: { r: [-GAPE + 34 * m, 0, 0] }, tongue: { r: [GAPE * 0.6 * (1 - Math.min(1, 3 * m)), 0, 0], s: [1, 1, 0.1 + 0.9 * Math.min(1, 3 * m)] } }; };
const poses = {
  back: [[0.7, 0.35, -0.5], [0.4, -0.4, -0.6]], strike: [[0.5, -0.9, 0.0], [-0.1, -1, 0.1]], low: [[0.6, -0.5, -0.7], [-0.1, -0.6, -0.9]], block: [[0.45, -0.85, 0.2], [-0.5, -0.5, 0.75]], wide: [[0.95, -0.2, 0.1], [0.75, -0.5, 0.35]], sky: [[0.85, -0.25, 0.55], [0.5, -0.3, 0.9]],
  drop: [[0.85, -0.4, -0.45], [0.7, -0.6, -0.4]], bow: [[0.4, -0.8, -0.45], [-0.75, -0.6, -0.1]],
};
const C = critter({ J, poses, face, loose: air, h: 0.8, soft: 0.07, quick: 0.8, stride: { x: 0, A: 1.2, H: 1, t: 0.6, toe: 7, heel: 3 }, attack: 'bite', faintZ: 1.6, nod: 0.6, z0: 0.1, swing: 0.15, extra: (n, u) => (n === 'hurt' ? { tail1: { r: [7 * win(u, 0, 1.4, 0.15), 0, 0] } } : n === 'faint' ? { tail1: { r: [7 * win(u, 0, 1.4, 0.12), 0, 0] } } : null) });
const { stance, trunk, arms, loose } = C;
const feet = (z, y, r) => ({ L: { p: [0, y, z], r: [r, 0, 0] }, R: { p: [0, y, z], r: [r, 0, 0] } });

const own = {
  // it hops: squash, off, stretched in the air with the legs trailing, and a soft landing
  walk: { seconds: 0.72, pose: (t, u) => {
    const v = (u + 0.12) % 1; const f = Math.min(1, Math.max(0, (v - 0.26) / 0.5)); const air0 = 4 * f * (1 - f); const sq = Math.max(win(v, 0.02, 0.3, 0.1), win(v, 0.74, 1.02, 0.1)); const z = 4.4 * air0; const trail = Math.sin(Math.PI * f) * (0.5 - f) * 2;
    return merge(stance([0, 0, (z - 1.1 * sq) / 0.8], [2 + 5 * trail, 0, 0], feet(Math.max(0, z * 0.82 - 0.2), 2.2 * Math.max(0, trail), 18 * Math.max(0, trail) - 7 * Math.max(0, -trail))), trunk([1 * sq, 0, 0], [2 * sq, 0, 0], [3 * sq - 4 * air0, 0, 0], 0.1 * sq - 0.07 * air0), face('open', 0.15 * sq, 0), arms(air0, [[0, 'guard'], [1, 'wide']], [0, 0, -0.45]), loose(u, { g: 0.6, c: 1, up: 12 * air0 - 5 * sq }));
  } },
  // battle: the tongue shoots out; it hits at u = 0.4 and snaps back
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.6, 1], [1, 0]]); const open = K(u, [[0, 0.3], [0.2, 0.95], [0.62, 0.9], [0.84, 0]]); const lick = K(u, [[0.16, 0], [0.38, 1], [0.48, 1], [0.7, 0]]); const q = face('open', 0.25, open);
    return merge(stance([0, 1.5 * pre - 2.4 * hit, -1.25 * pre + 0.2 * hit], [-2 * pre + 7 * hit, 0, 0]), trunk([-3 * pre + 5 * hit, 0, 0], [-5 * pre + 5 * hit, 0, 0], [pre - 9 * hit, 0, 0], 0.1 * pre - 0.06 * hit), { ...q, tongue: { r: [-3 * lick, 0, 0], p: [0, -2.0 * lick, 0.5 * lick], s: [1 - 0.35 * lick, 1 + 2.1 * lick, 1] } }, arms(u, [[0, 'back'], [0.36, 'low'], [0.62, 'low'], [1, 'guard']]), loose(u, { g: 0.6, c: 1, up: 9 * pre + 5 * hit }));
  } },
  // fidget: the croak: the throat fills, trembles, and out it comes; twice
  idle_croak: { seconds: 2.8, pose: (t, u) => {
    const a = Math.max(K(u, [[0.06, 0], [0.24, 1], [0.32, 0.9], [0.4, 0]]), K(u, [[0.48, 0], [0.62, 1], [0.7, 0.9], [0.8, 0]])); const out = win(u, 0.31, 0.44, 0.03) + win(u, 0.69, 0.84, 0.03); const tr = Math.sin(u * 190) * a;
    return merge(stance([0, 0, 0.3 * a - 0.5 * out]), trunk([-1 * a, 0, 0], [-3 * a + 2 * out, 0, 0], [-4 * a + 3 * out, 0, 0], -0.02 * a + 0.05 * out), face(a > 0.75 ? 'shut' : 'open', 0.4 * a, 0.42 * out), arms(a, [[0, 'guard'], [1, 'guard']], [0.06, 0, 0.1]), loose(u, { g: 0.8, c: 2 }), { sac: { s: [1 + 0.42 * a, 1 + 0.62 * a, 1 + 0.4 * a], p: [0, -0.5 * a + 0.05 * tr, 0] } });
  } },
  // fidget: it wriggles itself deeper into the mud and blinks, very content
  idle_wriggle: { seconds: 2.6, pose: (t, u) => {
    const on = win(u, 0.05, 0.62, 0.08); const s = osc(u, 5) * on; const glad = u > 0.5 && u < 0.88; const down = smooth(u / 0.5) * (1 - smooth((u - 0.86) / 0.12)); return merge(stance([0.8 * s, 0, -1.0 * down], [0, 1.5 * s, 0]), trunk([0, -3 * s, -5 * s], [0, 2 * s, -4 * s], [2 * down, 4 * s, 6 * s], 0.06 * down + 0.02 * Math.abs(s)), face(glad ? 'happy' : 'open', 0.2 * on, glad ? 0.14 : 0), arms(on, [[0, 'guard'], [1, 'drop']], [0, 0, 0.1 * s]), loose(u, { g: 0.7 + 1.4 * on, c: 5 }));
  } },
};
export default rigDef({ joints, clips: C.finish(own) });
