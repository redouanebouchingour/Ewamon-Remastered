// Ravatar, water relic: Ravatar's body (sculpt/ravatar.mjs) in pale scale armour. From the sprite: blue hair and teal antlers,
// a glowing blue arrow and blue eyes, a silver-blue cuirass rippled like shallow water, front and back, with blue signs on the
// chest and round blue gems, pauldrons whose layered fins sweep up behind the shoulders over a hem of teal scales, water
// gauntlets with a fin at the elbow, dark teal leggings with a pale plate at the knee, a teal scale loincloth, teal claws, blue
// streaks swinging past the hands, a whirlpool round each foot, and a tail that is one great wave with a curling crest.
import { across, add, cross, lerp3, mix, mul, spline, sub, unit } from '../src/sculpt.mjs';
import { J as BJ, arc, armW, bodyW, decal, gem, make, panel, plate, rim, settleOn, shell, shinW, side, skirtW, spiral, strand, stream, tailW, wisp } from './ravatar.mjs';

const RAMPS = {
  hair: [[0, '#0b1626'], [0.25, '#17334a'], [0.5, '#2a5570'], [0.75, '#437c98'], [1, '#74aebf']],
  antler: [[0, '#0f2333'], [0.35, '#1d4a5e'], [0.65, '#3b8296'], [1, '#8fd0d6']],
  claw: [[0, '#0c2230'], [0.4, '#1f5a70'], [0.75, '#4c9fb4'], [1, '#a6e2e8']],
  scale: [[0, '#2b4c6c'], [0.28, '#5b8db0'], [0.5, '#93c6de'], [0.74, '#c8eaf4'], [1, '#f8ffff']],
  water: [[0, '#1d4a74'], [0.3, '#3f7fae'], [0.56, '#76b4d6'], [0.8, '#b9e3f0'], [1, '#f6ffff']],
  teal: [[0, '#0a2a38'], [0.35, '#145566'], [0.65, '#248a92'], [1, '#6fd3cd']],
  leg: [[0, '#0a1a2c'], [0.35, '#14384f'], [0.65, '#20597a'], [1, '#4a93ae']],
  blue: [[0, '#0f2f9a'], [0.5, '#1f7cf0'], [1, '#8fe6ff']],
  blueEye: [[0, '#0a35d0'], [0.6, '#1f86ff'], [1, '#6fd0ff']],
  orb: [[0, '#0c2f8c'], [0.5, '#1f6fe0'], [1, '#6cb8ff']],
};
const SIDES = ['L', 'R'];
const only = (j) => () => [[j, 1]];
const TAIL = [[0.2, 3.0, 13.6], [3.0, 5.6, 9.2], [8.0, 6.8, 6.8], [12.8, 6.6, 8.6], [14.6, 6.2, 13.6], [14.4, 5.8, 19.0], [16.0, 5.4, 24.0], [19.8, 5.0, 25.8], [22.8, 4.8, 23.4], [22.6, 4.8, 20.2]];

function extra(S, kit) {
  const { body, legs, jit, R } = kit; const lit = { m: 'blue', glow: 0.6, s: 0.6, ao: 0 };
  // the cuirass, rippled: rings of shallow water running out from the breastbone and the spine
  const ripple = (cx, cz) => (x, y, z) => { const r = Math.hypot(Math.abs(x) - cx, (z - cz) * 1.25); return 0.1 * Math.sin(r * 3.4) + 0.05 * Math.sin(z * 2.2); };
  const water = (cx, cz) => (p, n, { cav, ridge }) => ({ m: 'scale', s: 0.62 - 0.7 * cav + 0.6 * (ridge - 0.25) + 0.16 * n[2] + 0.14 * Math.sin(Math.hypot(Math.abs(p[0]) - cx, (p[2] - cz) * 1.25) * 3.4) });
  const front = shell(S, 'cuirass', body, { c: [0, -3.5, 20.2], out: [0, -1, 0.05], rx: 6.4, ry: 5.7, th: 0.45, dome: 0.3, depth: 3.0, R: (a) => 1 + 0.05 * Math.cos(2 * a) - 0.1 * Math.max(0, Math.sin(a)) ** 6, tris: 1150, skin: bodyW, h: 0.2, rough: ripple(3.0, 21.4), paint: water(3.0, 21.4), crease: 0.5 });
  const back = shell(S, 'back plate', body, { c: [0, 4.3, 20.2], out: [0, 1, 0.05], rx: 6.4, ry: 5.9, th: 0.5, dome: 0.3, depth: 3.0, R: (a) => 1 + 0.12 * Math.max(0, Math.sin(2 * a) * Math.sign(Math.cos(a))) - 0.24 * Math.max(0, -Math.sin(2 * a) * Math.sign(Math.cos(a))), tris: 1000, skin: bodyW, h: 0.22, rough: ripple(0, 25), paint: water(0, 25), crease: 0.5 });
  rim(S, 'cuirass rim', front, { k: 0.95, w: 0.2, seg: 36, a0: 15, a1: 165, m: 'scale', s: 1, skin: bodyW });
  rim(S, 'back rim', back, { k: 0.95, w: 0.2, seg: 36, a0: 5, a1: 175, m: 'scale', s: 1, skin: bodyW });
  const orb = (name, at, out, r, skin) => { const n = unit(out); for (const [q, w, t, m, s, g] of [[0, r * 1.3, r * 0.35, 'scale', 0.95, 0], [0.12, r, r * 0.75, 'orb', 1, 0.15]]) gem(S, `${name}${q}`, { at: add(at, mul(n, q)), out: n, w, h: w, t, m, glow: g, sides: 8, skin }); void 0; };
  orb('breast orb', [0, -4.05, 22.0], [0, -1, 0.15], 0.72, bodyW); orb('belt orb', [0, -4.75, 14.9], [0, -1, 0.05], 0.95, only('body'));
  { const q = settleOn(back)([0, 7, 20.4]); orb('spine orb', q.p, q.n, 1.05, bodyW); }
  for (const s of SIDES) {
    const k = side(s); const aw = only(`arm${s}`);
    // signs on the chest: a hook of blue curling into a wave
    decal(S, `sign ${s}`, front, { pts: spiral([k * 3.0, -4.7, 21.2], [k, 0.2, 0.25], [0, 0, 1], { r: 1.6, r1: 0.3, turns: 1.1, a0: 160, squash: 0.72 }), w: (t) => 0.38 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.15 + t))), seg: 20, ...lit, skin: bodyW });
    orb(`collar orb ${s}`, [k * 4.3, -2.75, 23.6], [k * 0.5, -1, 0.3], 0.62, bodyW); { const q = settleOn(back)([k * 3.4, 7, 22.4]); orb(`blade orb ${s}`, q.p, q.n, 0.9, bodyW); }
    // pauldrons: a cap, three fins sweeping up and back, a hem of teal scales
    const sh = add(BJ.shoulder[s], [k * 0.5, -0.1, 0.35]);
    shell(S, `pauldron ${s}`, body, { c: sh, out: unit([k * 0.85, -0.12, 0.6]), rx: 3.4, ry: 3.3, th: 0.75, dome: 0.15, depth: 0.5, tris: 330, skin: aw, h: 0.24, rough: ripple(8, 25), paint: water(8, 25) });
    orb(`pauldron orb ${s}`, add(sh, mul(unit([k * 0.85, -0.75, 0.0]), 3.75)), [k * 0.85, -0.75, 0], 0.78, aw);
    [[-1.9, 0.2, 5.6, 1.9, 0, 0.0], [-0.9, 0.9, 8.2, 2.3, 0.05, 0.12], [0.6, 1.6, 7.6, 2.1, -0.06, 0.3], [1.9, 2.2, 5.6, 1.8, -0.1, 0.5]].forEach(([y, back2, L, W, tone, sp], i) => {
      const o = unit([k * 0.35, -0.95 + 0.12 * i, 0.55]); const dir = unit([k * (0.95 - 0.1 * sp), 0.3 * back2, 0.62]);
      plate(S, `fin ${s}${i}`, { root: add(sh, [k * -0.6, y, 2.0 - 0.1 * i]), dir, end: unit([k * 0.42, 0.25 + 0.15 * i, 1.05]), out: across(o, dir), L, W, T: 0.3, m: 'scale', lit: 0.7, grain: 0.1, tone, skin: aw, seg: 7, sides: 8, base: 0.8, waist: 0.35, tip: 1.25, bow: 0.05, edge: { m: 'scale', s: 1 } });
    });
    for (let i = 0; i < 9; i++) { const a = mix(-2.0, 2.0, i / 8); const o = unit([k * Math.cos(a), Math.sin(a), 0]); const dir = unit([k * 0.55 + o[0] * 0.12, o[1] * 0.12, -1]); const row = i % 2; plate(S, `hem ${s}${i}`, { root: add(add(BJ.shoulder[s], [k * 1.2, 0, -1.2 - 0.3 * row]), mul(o, 2.85)), dir, out: across(o, dir), L: 2.5, W: 1.15, T: 0.3, m: 'teal', tone: row ? 0.08 : -0.05, skin: aw, seg: 4, base: 0.85, tip: 2.4, waist: 0.5 }); }
    // the gauntlet: water shaped into scale, its fin past the elbow, a horn of water off the wrist
    const e = BJ.elbow[s]; const w = BJ.wrist[s]; const ax = unit(sub(e, w)); const mid = lerp3(e, w, 0.62); const bo = across([k, -0.35, 0.35], ax); const bx = cross(ax, bo); const fw = (p) => armW(s, p);
    shell(S, `gauntlet ${s}`, body, { c: mid, out: bo, up: ax, rx: 4, ry: 2.7, th: 0.5, dome: 0, depth: 4, tris: 440, skin: fw, h: 0.22, m: 'water', rough: (x, y, z) => 0.09 * Math.sin(z * 3 + x * 2), paint: (p, n, { cav, ridge }) => ({ m: 'water', s: 0.66 - 0.6 * cav + 0.6 * (ridge - 0.25) + 0.14 * Math.sin(p[2] * 3 + p[0] * 2) + 0.12 * n[2] }) });
    [[0.2, 6.6, 1.9, 0.75, 0], [1.2, 5.2, 1.6, 0.6, 0.1], [-0.8, 5.0, 1.6, 0.6, -0.08], [2.6, 3.4, 1.3, 0.35, -0.1], [-2.1, 3.4, 1.3, 0.35, -0.1]].forEach(([a, L, W, sp, tone], i) => { const o = add(mul(bo, Math.cos(a)), mul(bx, Math.sin(a))); const dir = unit(add(ax, mul(o, sp))); plate(S, `gauntlet fin ${s}${i}`, { root: add(add(mid, mul(ax, -0.2)), mul(o, 2.05)), dir, end: unit(add(ax, mul(o, -0.25))), out: across(o, dir), L, W, T: 0.34, m: 'water', lit: 0.7, tone, grain: 0.1, skin: only(`fore${s}`), seg: 6, sides: 6, base: 0.85, waist: 0.35, tip: 1.2, edge: { m: 'water', s: 1 } }); });
    orb(`gauntlet orb ${s}`, add(add(mid, mul(ax, -1.3)), mul(bo, 2.3)), bo, 0.62, fw);
    // blue streaks swinging past the hand
    const hy = mul(ax, -1); const hc = add(w, mul(hy, 2.4)); const hx = across([k, 0, 0], hy); const hz = cross(hy, hx);
    [[4.6, 5.0, -75, 45, 0.8, 0.5, 'blue'], [4.0, 4.4, 80, 200, -0.8, 0.45, 'water'], [5.2, 5.0, -30, 20, 2.2, 0.28, 'blue']].forEach(([r0, r1, a0, a1, d, W, m], i) => wisp(S, `stream ${s}${i}`, { pts: arc(add(hc, mul(hy, d)), hx, hz, { r0, r1, a0, a1, rise: -1.6, z: hy }), out: (t, p) => sub(p, hc), W: W * 1.5, m, tone: 0.05, glow: m === 'blue' ? (t, x) => 0.5 * (1 - Math.abs(x)) : null, thick: 0.6, skin: only(`stream${s}`) }));
    // legs: a pale plate at the knee, a cuff over the foot
    const kn = BJ.knee[s]; const an = BJ.ankle[s]; const up = unit(sub(BJ.hip[s], kn)); const ko = unit([k * 0.6, -1, 0.2]); const lw = only(`leg${s}`);
    plate(S, `knee plate ${s}`, { root: add(kn, add(mul(ko, 2.35), mul(up, -2.4))), dir: unit(add(up, [k * 0.1, 0, 0.1])), out: across(ko, up), L: 5.6, W: 1.75, T: 0.36, m: 'scale', lit: 0.7, skin: lw, seg: 6, base: 0.2, waist: 0.45, tip: 1.3, edge: { m: 'scale', s: 1 } });
    S.sweep(`cuff ${s}`, { pts: [add(an, [0, 0.1, -1.1]), add(an, [0, 0.1, -0.2]), add(an, [0, 0, 0.8])], seg: 5, sides: 14, up: [0, -1, 0], caps: false, ao: 0.4, width: (t) => 2.75 - 0.5 * t + 0.12 * Math.sin(t * 9), paint: ({ t, a }) => ({ m: 'scale', s: 0.72 + 0.12 * Math.sin(a * 5 + t * 8) - 0.2 * t }), skin: shinW(s) });
    // the whirlpool: rings of water, a wall of it rising behind the heel, drops
    const g0 = [an[0], an[1] - 0.6, 0]; const wl = only(`whirl${s}`);
    [[4.3, 5.3, 10, 230, 0.45, 0.9, 1.0, 'water'], [5.6, 4.6, 200, 390, 0.45, 1.7, 1.0, 'water'], [6.6, 6.9, 40, 180, 0.28, 0.1, 0.42, 'water'], [7.0, 6.4, 230, 360, 0.28, 0.1, 0.42, 'water']].forEach(([r0, r1, a0, a1, z, rise, W, m], i) => wisp(S, `whirl ${s}${i}`, { pts: arc(add(g0, [0, 0, z]), [k, 0, 0], [0, 1, 0], { r0, r1, a0, a1, rise }), out: (t, p) => add(unit(sub(p, g0)), [0, 0, 1.2]), W, m, seg: 11, skin: wl }));
    [[4.7, 5.9, 20, 200, 0.5, 2.6, 1.15], [5.2, 5.6, 60, 175, 0.9, 3.9, 0.85]].forEach(([r0, r1, a0, a1, z, rise, W], i) => wisp(S, `surf ${s}${i}`, { pts: arc(add(g0, [0, 0, z]), [k, 0, 0], [0, 1, 0], { r0, r1, a0, a1, rise }), out: (t, p) => add(unit(sub(p, g0)), [0, 0, 0.25]), W, m: 'water', base: 0.35, tipS: 1, seg: 11, skin: wl }));
    void legs;
  }
  // belt, loincloth, side cloths, all scale
  S.sweep('belt', { pts: [[0, 0.7, 13.5], [0, 0.7, 14.7], [0, 0.7, 15.9]], seg: 6, sides: 26, up: [0, -1, 0], caps: false, ao: 0.4, width: (t) => 5.35 + 0.4 * Math.sin(Math.PI * t), thick: (t) => 4.25 + 0.4 * Math.sin(Math.PI * t), paint: ({ t, a }) => ({ m: 'scale', s: t < 0.15 || t > 0.85 ? 0.95 : 0.5 + 0.08 * Math.sin(a * 8) }), skin: only('body') });
  panel(S, 'loincloth', { pts: [[0, -3.7, 14.0], [0, -4.5, 10.8], [0, -4.7, 6.8]], out: [0, -1, 0.1], W: 2.3, m: 'teal', folds: 2, edge: { m: 'teal', s: 0.2 }, skin: skirtW(0), seg: 9 });
  for (const k of [1, -1]) panel(S, `back cloth ${k}`, { pts: [[k * 1.8, 4.6, 14.2], [k * 2.3, 5.2, 11.0], [k * 2.4, 5.4, 7.8]], out: [k * 0.2, 1, 0.1], W: 2.1, m: 'teal', folds: 2, edge: { m: 'teal', s: 0.2 }, skin: skirtW(Math.PI - k * 0.35) });
  // the wave
  stream(S, 'tail', {
    path: TAIL, radii: [1.3, 2.3, 3.0, 3.2, 3.0, 2.9, 2.8, 2.4, 1.7, 0.4], rows: 8, per: 8, flow: 0.42, W: 1.35, R, from: 0.02, to: 0.7,
    core: () => ({ m: 'water', s: 0.45 }),
    style: (u, c, a, i) => ({ m: 'water', base: (i % 3 === 0 ? 0.86 : i % 3 === 1 ? 0.56 : 0.34) + jit(0.06), tipS: (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.75 : 0.5), lift: 0.12, swirl: 0.5, flank: 0.14, thick: 0.28, soft: 0.6 }),
  });
  // the crest: fingers of foam curling over the lip, and the drops they throw
  const at = (u) => spline(TAIL, u); const skin = () => tailW(1);
  for (let i = 0; i < 11; i++) {
    const u = mix(0.66, 0.96, i / 10); const c = at(u); const tan = unit(sub(at(Math.min(1, u + 0.02)), at(u - 0.02))); const o = across([-tan[2] * -1, 0, -tan[0]], tan); const y = (i % 3 - 1) * 1.3; const out = o[2] > 0 || u > 0.85 ? o : mul(o, -1);
    const p = add(c, [0, y, 0]); const L = 3.0 + 1.4 * R();
    strand(S, `foam ${i}`, { pts: [add(p, mul(out, 1.2)), add(p, add(mul(out, 2.2), mul(tan, L * 0.35))), add(p, add(mul(out, 2.4), mul(tan, L * 0.75))), add(p, add(mul(out, 1.5), mul(tan, L * 1.1)))], out, W: 0.85, seg: 6, m: 'water', base: 0.7, tipS: 1, head: 0.4, thick: 0.45, skin });
  }
  for (const [i, [x, y, z, r]] of [[17.2, 5.2, 29.6, 0.75], [20.4, 5, 30.0, 0.9], [23.6, 4.8, 28.6, 0.85], [26.0, 4.8, 25.8, 0.7], [26.0, 4.8, 22.2, 0.8], [23.2, 4.6, 16.6, 0.95], [25.2, 5.0, 18.6, 0.6], [13.4, 5.4, 27.6, 0.6]].entries()) {
    S.sweep(`drop ${i}`, { pts: [[x - r, y, z], [x, y, z + r * 0.3], [x + r, y, z]], seg: 4, sides: 6, up: [0, 0, 1], caps: false, ao: 0, occludes: false, width: (t) => r * 0.72 * Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) + 0.02, paint: ({ top }) => ({ m: 'water', s: 0.78 + 0.2 * top }), skin: only('drops') });
  }
}

export const CREST = spline(TAIL, 0.86);
export const model = make({
  ramps: RAMPS, marks: { m: 'blue', glow: 0.65, shade: (t) => 0.25 + 0.5 * t }, tats: null, eyes: 'blueEye', eyeGlow: 0.45, bracers: true, mantle: 'nape', chestV: false, spine: 30, torsoTris: 1500,
  tail: false, tailPath: TAIL, skirt: false, thighs: false, greaves: false, legRamp: 'leg', glove: 'water', extra,
});
export const J = model.J;
export const build = model.build;
export default model;
