// What the rigs of Marmug and Marmettle share: the face, the ears, the tail, two feet that step.
import { HIDE, both, osc, win } from './anim.mjs';
import { cross, dot, euler, mm, sub, tr, unit } from './limbs.mjs';

/** Eyes: `kind` open, shut or happy; `lid` turns the hood (above 0 it closes, about `full` is shut; below 0 it lifts). */
export const eyes = (kind = 'open', lid = 0, wide = 1) => { const l = kind !== 'open' ? kind : null; return Object.assign({}, ...['L', 'R'].map((s) => ({ [`eye${s}`]: { s: l ? HIDE : wide }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE }, [`lid${s}`]: l ? { s: HIDE } : { r: [lid, 0, 0] } }))); };
export const blinkAt = (u, ...at) => Math.max(0, ...at.map((q) => win(u, q - 0.016, q + 0.02, 0.016)));
/** Where both eyes look: down (+) or up (-), to its left (+) or right (-). */
export const gaze = (p = 0, y = 0) => ({ eyeL: { r: [p, 0, y] }, eyeR: { r: [p, 0, y] } });
export const mouth = (o = 0) => ({ smile: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.6 + 0.4 * o, 1, 0.35 + 0.65 * o] : HIDE } });
/** Ears: up above 0, laid back below; `l` a flick of the left one. */
export const ears = (up = 0, l = 0) => ({ earL: { r: [22 * Math.min(0, up) * -1, -10 * up - l, -26 * Math.min(0, up)] }, earR: { r: [22 * Math.min(0, up) * -1, 10 * up, 26 * Math.min(0, up)] } });
/** One foot of a step: phase 0..0.5 it is in the air and goes forward, 0.5..1 it stands and goes back. */
export const step = (f, far, high) => { const a = Math.PI * 2 * f; const up = Math.max(0, Math.sin(a)); return { p: [0, far * Math.cos(a), high * up], r: [-16 * up + 12 * Math.max(0, -Math.cos(a)) * (Math.sin(a) > 0 ? 1 : 0), 0, 0] }; };
export const steps = (u, far, high) => ({ footL: step(u, far, high), footR: step((u + 0.5) % 1, far, high) });
/** The tail's three joints: a wave, a lift (above 0 it goes up), a swing to a side. */
export const tail = (u, { wave = 5, cycles = 1, lift = 0, side = 0, curl = 0 } = {}) => Object.fromEntries([1, 2, 3].map((i) => [`tail${i}`, { r: [lift * (i === 1 ? 0.6 : 0.3) + curl * i * 0.4, wave * 0.5 * osc(u, cycles, 0.15 - i * 0.14) * (i === 1 ? 0.5 : 1), side * (i === 1 ? 0.7 : 0.25) + wave * osc(u, cycles, -i * 0.12)] }]));
/** A rotation about the unit axis `u`. */
const spin = ([x, y, z], a) => { const c = Math.cos(a); const s = Math.sin(a); const t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
const frame = (u, f) => { const x = unit(u); const z = unit(cross(x, f)); const y = cross(z, x); return tr([x, y, z]); };
/**
 * An arm { sh, el, wr } led to where its upper half points along `up` and its lower half along `fore`, `k` of the way. The shoulder carries the plane of the bend along
 * and the elbow only opens or closes: aimArm keeps the shoulder from rolling, and a paw that goes from the hip to the hat then turns its elbow inside out.
 */
export function swingArm({ sh, el, wr }, up, fore, k = 1) {
  const u0 = unit(sub(el, sh)); const f0 = unit(sub(wr, el)); const R = mm(frame(up, fore), tr(frame(u0, f0))); const a = Math.acos(Math.max(-1, Math.min(1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2)));
  const ax = a < 1e-5 ? [0, 0, 1] : unit([R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]); const bend = Math.acos(dot(unit(up), unit(fore))) - Math.acos(dot(u0, f0));
  return { arm: euler(spin(ax, a * k)), fore: euler(spin(unit(cross(u0, f0)), bend * k)) };
}
export { both };
