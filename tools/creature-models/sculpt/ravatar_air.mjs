// Ravatar, air relic: Ravatar's body (sculpt/ravatar.mjs) in pale swirl armour. From the sprite: a cyan-white arrow and
// blazing cyan eyes that trail back to the ears, silver breast plates and back discs with glowing swirls, a pale gem on the
// breastbone and the belt, pauldrons whose wing curls up over the shoulder, bracers with the same fin, petals of silver on the
// thighs, round knee pads, flared steel greaves, a steel loincloth, wind round the claws, whirls on the ground, and a tail of
// cloud: strands of white and slate with scrolls along its edge, ending in curling wisps.
import { DEG, across, add, cross, lerp3, mix, mul, spline, sub, unit } from '../src/sculpt.mjs';
import { J as BJ, arc, armW, bodyW, curl, decal, gem, headPlace, make, panel, plate, rim, shell, shinW, side, skirtW, spiral, tailW, wisp } from './ravatar.mjs';

export const RAMPS = {
  metal: [[0, '#454b54'], [0.3, '#8b929a'], [0.52, '#c2c4c0'], [0.75, '#e9e4d8'], [1, '#fffaf0']],
  steel: [[0, '#262f3c'], [0.35, '#525f70'], [0.65, '#838f9c'], [1, '#c4cbd0']],
  aqua: [[0, '#2b7f96'], [0.5, '#7fdfe8'], [1, '#d2fdff']],
  cloudD: [[0, '#4e5664'], [0.35, '#8b939f'], [0.65, '#c4c8cc'], [1, '#f6f4ef']],
  cloud: [[0, '#767e8a'], [0.35, '#bcc1c6'], [0.65, '#ebe9e4'], [1, '#fffdf8']],
  aquaEye: [[0, '#4fc8dc'], [1, '#eaffff']],
  gem: [[0, '#4a8f80'], [0.5, '#a8e2c6'], [1, '#f4fff0']],
};
const SIDES = ['L', 'R'];
const only = (j) => () => [[j, 1]];
const TAIL = [[0.2, 3.0, 13.6], [2.6, 5.6, 9.4], [7.2, 7.0, 6.8], [11.8, 7.0, 8.8], [13.6, 6.6, 13.8], [14.0, 6.2, 18.6], [17.2, 5.8, 22.4], [22.0, 5.2, 24.2]];

function extra(S, kit) {
  const { body, legs, head } = kit;
  const glow = { m: 'aqua', glow: 0.55 };
  // the eyes trail light back to the ears
  for (const k of [1, -1]) decal(S, `eye trail ${k}`, head, { pts: [[2.7 * k, -3.2, -0.1], [3.4 * k, -2.0, 0.35], [3.8 * k, -0.6, 0.9]], w: (t) => 0.34 * (1 - t) + 0.03, seg: 7, m: 'aqua', s: 0.9, glow: 0.8, place: headPlace, skin: only('head'), ao: 0, lift: 0.1 });
  for (const s of SIDES) {
    const k = side(s); const X = [k, 0.2, 0.25]; const Yu = [0, 0, 1];
    // breast plates, their outer corner drawn up to the shoulder
    const pec = shell(S, `breast ${s}`, body, { c: [k * 3.05, -3.7, 21.9], out: [k * 0.3, -1, 0.22], rx: 3.35, ry: 2.75, R: (a) => 1 + 0.2 * Math.cos(2 * (a - (k > 0 ? 38 : 142) * DEG)) + 0.05 * Math.cos(4 * a), th: 0.45, tris: 380, skin: bodyW, h: 0.19 });
    rim(S, `breast rim ${s}`, pec, { ...glow, w: 0.19, seg: 26, skin: bodyW });
    decal(S, `breast swirl ${s}`, pec, { pts: spiral([k * 3.0, -4.6, 21.4], X, Yu, { r: 1.35, r1: 0.2, turns: 1.45, a0: 150, squash: 0.75 }), w: 0.2, seg: 20, ...glow, s: 0.85, skin: bodyW, ao: 0 });
    // the back: a round disc on each shoulder blade
    const disc = shell(S, `disc ${s}`, body, { c: [k * 3.15, 4.6, 21.0], out: [k * 0.22, 1, 0.1], rx: 2.7, ry: 2.7, th: 0.56, dome: 0.2, tris: 260, skin: bodyW, h: 0.2 });
    rim(S, `disc rim ${s}`, disc, { ...glow, w: 0.22, seg: 24, skin: bodyW });
    decal(S, `disc swirl ${s}`, disc, { pts: spiral([k * 3.15, 5.4, 21.0], [-k, 0.2, 0], Yu, { r: 1.75, r1: 0.25, turns: 1.7, a0: 60 }), w: 0.26, seg: 24, ...glow, s: 0.85, skin: bodyW, ao: 0 });
    // pauldrons: a round cap, a lit hem, a swirl, and the wing that sweeps up off it
    const sh = add(BJ.shoulder[s], [k * 0.5, -0.1, 0.35]); const po = unit([k * 0.85, -0.12, 0.55]); const aw = only(`arm${s}`);
    const cap = shell(S, `pauldron ${s}`, body, { c: sh, out: po, rx: 3.45, ry: 3.5, th: 0.75, dome: 0.15, depth: 0.6, tris: 300, skin: aw, h: 0.22 });
    rim(S, `pauldron rim ${s}`, cap, { ...glow, w: 0.24, seg: 28, k: 0.9, skin: aw });
    { const n = unit([k * 0.8, -0.6, 0.2]); const y = across([0, 0, 1], n); const x = cross(y, n); decal(S, `pauldron swirl ${s}`, cap, { pts: spiral(add(sh, mul(n, 3.8)), x, y, { r: 1.6, r1: 0.2, turns: 1.5, a0: 170, dir: k }), w: 0.22, seg: 22, ...glow, s: 0.85, skin: aw, ao: 0 }); }
    const wing = (name, pts, W, tone) => S.sweep(name, { pts: pts.map(([x, y, z]) => add(sh, [k * x, y, z])), seg: 12, sides: 8, up: [k * 0.5, -0.85, 0.25], round: 0.45, ao: 0.4, caps: false, width: (t) => W * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.7 + 0.1))) * (1 - t ** 2.6) + 0.05, thick: (t) => W * 0.42 * (1 - t ** 2) + 0.05,
      paint: ({ side: q, t, top }) => (Math.abs(q) > 0.9 ? { m: 'aqua', s: 0.75, glow: 0.5 } : { m: 'metal', s: 0.68 + 0.14 * t - (top < 0 ? 0.2 : 0) + tone }), skin: aw });
    wing(`wing ${s}`, [[-0.6, -1.6, 2.7], [1.4, -0.8, 3.7], [3.4, 0.4, 4.3], [4.6, 1.2, 5.8], [4.2, 1.2, 7.4], [3.2, 0.9, 7.5]], 1.25, 0.04);
    wing(`wing b ${s}`, [[0.4, 1.4, 2.8], [2.0, 2.4, 3.3], [3.4, 3.2, 4.4], [3.6, 3.4, 5.8]], 0.95, -0.06);
    // bracers: wound silver from the elbow to the wrist, a swirl, and a fin that curls back past the elbow
    const e = BJ.elbow[s]; const w = BJ.wrist[s]; const ax = unit(sub(e, w)); const mid = lerp3(e, w, 0.58); const bo = across([k, -0.35, 0.35], ax); const fw = (p) => armW(s, p);
    const br = shell(S, `bracer ${s}`, body, { c: mid, out: bo, up: ax, rx: 4, ry: 2.35, th: 0.42, dome: 0, depth: 4, tris: 380, skin: fw, h: 0.2, R: (a) => (Math.abs(Math.sin(a)) > 0.72 ? 1 : 1) });
    for (const q of [-1, 1]) S.sweep(`bracer hem ${s}${q}`, { pts: [-0.22, 0, 0.22].map((d) => add(mid, mul(ax, q * 2.25 + d))), seg: 2, sides: 16, up: bo, caps: false, ao: 0, width: (t) => (q > 0 ? 2.5 : 2.12) + 0.2 * Math.sin(Math.PI * t), paint: ({ t }) => ({ m: 'aqua', s: 0.72, glow: 0.45 * Math.sin(Math.PI * t) }), skin: fw });
    decal(S, `bracer swirl ${s}`, br, { pts: spiral(add(mid, mul(bo, 2.4)), cross(ax, bo), ax, { r: 1.2, r1: 0.2, turns: 1.4, a0: 90, dir: -k }), w: 0.2, seg: 18, ...glow, s: 0.85, skin: fw, ao: 0 });
    { const o = add(mid, mul(bo, 1.9)); const P = [add(o, mul(ax, -1.8)), add(add(o, mul(ax, 0.6)), mul(bo, 1.0)), add(add(o, mul(ax, 3.0)), mul(bo, 1.5)), add(add(o, mul(ax, 4.6)), mul(bo, 1.0)), add(add(o, mul(ax, 5.0)), mul(bo, 0.1))]; S.sweep(`fin ${s}`, { pts: P, seg: 11, sides: 8, up: cross(ax, bo), round: 0.45, caps: false, ao: 0.4, width: (t) => 1.0 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.55)) * (1 - t ** 3) + 0.04, thick: (t) => 0.34 * (1 - t ** 2) + 0.04, paint: ({ side: q, t }) => (Math.abs(q) > 0.9 ? { m: 'aqua', s: 0.78, glow: 0.5 } : { m: 'metal', s: 0.7 + 0.12 * t }), skin: only(`fore${s}`) }); }
    // legs: petals down the outside of the thigh, a round knee pad, flared greaves
    const h = BJ.hip[s]; const kn = BJ.knee[s]; const an = BJ.ankle[s]; const up = unit(sub(h, kn)); const lw = only(`leg${s}`); const edge = { m: 'aqua', s: 0.72, glow: 0.42 };
    [[0.62, 0.35, 4.4, 1.35], [0.55, 1.1, 4.8, 1.4], [0.5, 1.9, 4.6, 1.35], [0.3, 0.65, 4.2, 1.3], [0.22, 1.5, 4.4, 1.3]].forEach(([u, g, L, W], i) => {
      const fwd = across([k * 0.15, -1, 0], up); const outw = across([k, 0, 0.5], up); const r = add(mul(fwd, Math.cos(g)), mul(outw, Math.sin(g)));
      let q = add(lerp3(kn, h, u), mul(r, 4)); for (let j = 0; j < 8; j++) q = sub(q, mul(legs.grad(...q), Math.min(1.5, legs.at(...q)))); const n = legs.grad(...q, 0.6);
      const dir = unit(add(across(mul(up, -1), n), mul(n, 0.12)));
      plate(S, `petal ${s}${i}`, { root: add(q, mul(n, 0.05 + 0.12 * (i > 2 ? 1 : 0))), dir, end: across(mul(up, -1), n), out: across(n, dir), L, W, T: 0.34, bow: 0.1, m: 'metal', lit: 0.68, grain: 0.03, edge, sides: 8, seg: 6, base: 0.35, tip: 2, skin: lw });
    });
    const ko = unit([k * 0.45, -1, 0.25]);
    const pad = shell(S, `knee ${s}`, legs, { c: add(kn, [k * 0.3, -0.6, 0.1]), out: ko, rx: 2.15, ry: 2.15, th: 0.6, dome: 0.4, tris: 260, skin: lw, h: 0.2 });
    rim(S, `knee rim ${s}`, pad, { ...glow, w: 0.2, seg: 20, skin: lw });
    { const y = across([0, 0, 1], ko); decal(S, `knee swirl ${s}`, pad, { pts: spiral(add(kn, mul(ko, 3)), cross(y, ko), y, { r: 1.2, r1: 0.2, turns: 1.4, a0: 120, dir: k }), w: 0.2, seg: 18, ...glow, s: 0.85, skin: lw, ao: 0 }); }
    const c0 = add(an, [0, 0.1, -1.0]); const sw = shinW(s);
    S.sweep(`greave ${s}`, { pts: [c0, lerp3(c0, kn, 0.3), lerp3(c0, kn, 0.65), lerp3(c0, kn, 0.95)], seg: 10, sides: 16, up: [0, -1, 0], caps: false, ao: 0.5, width: (t) => 2.95 - 1.1 * Math.sin(Math.PI * Math.min(1, t * 1.15) * 0.5) + 1.0 * t + 0.1 * Math.sin(t * 20), paint: ({ t, a }) => (t < 0.06 || t > 0.95 ? { m: 'aqua', s: 0.72, glow: 0.4 } : { m: 'steel', s: 0.66 + 0.16 * Math.sin(a * 5 + t * 7) }), skin: sw });
    [[0.7, 3.6], [2.5, 3.8], [-0.8, 3.0]].forEach(([g, L], i) => { const r = unit([k * Math.sin(g), -Math.cos(g), 0]); const dir = unit(add(mul(r, 0.75), [0, 0.2, 0.75])); plate(S, `ankle fin ${s}${i}`, { root: add(an, add(mul(r, 1.9), [0, 0, 0.3])), dir, end: unit(add(dir, [0, 0, 0.6])), out: across(r, dir), L, W: 1.1, m: 'metal', edge, sides: 8, seg: 5, grain: 0.03, skin: only(`shin${s}`) }); });
    // wind round the claws, on a joint that turns about the arm
    const hy = unit(sub(w, e)); const hc = add(w, mul(hy, 2.6)); const hx = across([0, -1, 0], hy); const hz = cross(hy, hx);
    [[3.1, 3.7, 0, 230, -1.6, 0.6], [3.7, 3.0, 130, 380, 0.0, 0.72], [2.9, 3.7, 250, 470, 1.8, 0.52], [4.4, 4.6, 40, 170, 1.4, 0.4]].forEach(([r0, r1, a0, a1, d, W], i) => wisp(S, `gust ${s}${i}`, { pts: arc(add(hc, mul(hy, d)), hx, hz, { r0, r1, a0, a1, rise: 1.4, z: hy }), out: (t, p) => sub(p, hc), W, m: 'cloud', skin: only(`gust${s}`) }));
    // whirls on the ground, one of them rearing up into a scroll
    const g0 = [an[0], an[1] - 0.6, 0];
    [[4.6, 5.6, 20, 210, 0.5, 0.7, 0.95], [5.8, 4.8, 190, 380, 0.5, 1.3, 0.85], [7.2, 6.8, 60, 170, 0.35, 0.4, 0.5], [7.3, 6.4, 250, 350, 0.4, 0.8, 0.55]].forEach(([r0, r1, a0, a1, z, rise, W], i) => wisp(S, `whirl ${s}${i}`, { pts: arc(add(g0, [0, 0, z]), [k, 0, 0], [0, 1, 0], { r0, r1, a0, a1, rise }), out: (t, p) => add(unit(sub(p, g0)), [0, 0, 1.4]), W, m: 'cloud', tone: i > 1 ? -0.12 : 0, skin: only(`whirl${s}`) }));
    curl(S, `whirl scroll ${s}`, { c: add(g0, [k * 6.0, 1.6, 3.0]), x: [k, 0, 0], y: [0, 0.1, 1], r: 1.35, r1: 0.3, turns: 1.2, a0: 200, dir: -1, w: 0.36, w1: 0.12, seg: 16, sides: 5, m: 'cloud', skin: only(`whirl${s}`), ao: 0.1, lead: [add(g0, [k * 4.0, 3.2, 0.5]), add(g0, [k * 5.2, 2.4, 1.1])] });
  }
  gem(S, 'breast gem', { at: [0, -4.35, 21.0], out: [0, -1, 0.1], w: 0.95, h: 1.35, t: 0.55, m: 'gem', glow: 0.45, skin: bodyW });
  // the plate across the upper back the discs sit on
  { const bk = shell(S, 'back plate', body, { c: [0, 4.4, 21.2], out: [0, 1, 0.1], rx: 6.1, ry: 4.6, R: (a) => (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.2, th: 0.42, depth: 2.6, tris: 380, skin: bodyW, h: 0.24, s: 0.78 }); rim(S, 'back plate rim', bk, { ...glow, w: 0.17, seg: 34, skin: bodyW, k: 0.92 }); }
  // the belt and its cloths
  S.sweep('belt', { pts: [[0, 0.7, 13.7], [0, 0.7, 14.8], [0, 0.7, 16.0]], seg: 8, sides: 28, up: [0, -1, 0], caps: false, ao: 0.4, width: (t) => 5.35 + 0.35 * Math.sin(Math.PI * t), thick: (t) => 4.25 + 0.35 * Math.sin(Math.PI * t), paint: ({ t, a }) => (t < 0.1 || t > 0.9 ? { m: 'aqua', s: 0.72, glow: 0.4 } : { m: 'metal', s: 0.62 + 0.12 * Math.sin(a * 8 + t * 12) }), skin: only('body') });
  gem(S, 'belt gem', { at: [0, -4.1, 14.8], out: [0, -1, 0], w: 1.0, h: 1.5, t: 0.6, m: 'gem', glow: 0.45, skin: only('body') });
  for (const k of [1, -1]) curl(S, `belt scroll ${k}`, { c: [k * 2.7, -3.55, 14.85], x: [k, 0.42, 0], y: [0, 0, 1], r: 1.0, r1: 0.25, turns: 1.1, a0: 180, w: 0.2, w1: 0.13, seg: 14, sides: 5, m: 'aqua', s: 0.75, glow: 0.4, skin: only('body'), ao: 0 });
  const edge = { m: 'aqua', s: 0.72, glow: 0.4 };
  panel(S, 'loincloth', { pts: [[0, -3.6, 14.2], [0, -4.4, 11.0], [0, -4.7, 7.4]], out: [0, -1, 0.1], W: 2.1, m: 'steel', edge, skin: skirtW(0) });
  for (const k of [1, -1]) {
    panel(S, `side cloth ${k}`, { pts: [[k * 2.6, -3.1, 14.0], [k * 3.1, -3.7, 11.6], [k * 3.0, -3.9, 9.2]], out: [k * 0.35, -1, 0.1], W: 1.5, m: 'steel', tone: -0.12, edge, skin: skirtW(k * 0.7) });
    panel(S, `back cloth ${k}`, { pts: [[k * 1.7, 4.6, 14.2], [k * 2.2, 5.3, 11.0], [k * 2.3, 5.5, 7.6]], out: [k * 0.2, 1, 0.1], W: 2.0, m: 'steel', edge, skin: skirtW(Math.PI - k * 0.35) });
  }
  // the tail's scrolls, billowing off its upper edge, and the wisps it ends in
  const at = (u) => spline(TAIL, u);
  [[0.52, [3.3, -0.8, 1.2], 2.1, 1], [0.42, [3.6, 0.0, -1.4], 1.9, 1], [0.62, [-2.9, -0.8, 1.8], 2.0, -1], [0.74, [-2.6, -0.6, 2.6], 2.4, -1], [0.86, [-0.6, -0.3, 2.9], 1.8, -1], [0.3, [2.9, 0.2, -2.0], 1.4, 1], [0.8, [2.0, 0.2, -2.7], 1.5, 1]].forEach(([u, d, r, dir], i) => {
    curl(S, `scroll ${i}`, { c: add(at(u), d), x: [1, 0, 0], y: [0, 0.12, 1], r, r1: 0.35, turns: 1.4, a0: dir > 0 ? 215 : -35, dir, w: r * 0.46, w1: r * 0.2, seg: 12, sides: 6, m: 'cloud', s: 0.86, skin: () => tailW(u) });
  });
  const tip = at(0.96);
  [[[3.0, 0, 1.0], [5.2, -0.2, 3.0], [4.4, -0.3, 5.2], [2.6, -0.2, 5.0], [2.6, -0.1, 3.9], 1.15], [[2.2, 0.3, -0.6], [5.0, 0.4, -0.4], [7.0, 0.4, 0.8], [7.2, 0.3, 2.4], [6.0, 0.2, 2.6], 0.42], [[-0.4, 0, 1.6], [0.6, 0, 4.0], [-0.6, 0, 5.4], [-2.0, 0, 4.8], [-1.6, 0, 3.8], 0.34], [[1.6, 0.4, -1.6], [3.8, 0.6, -2.8], [5.4, 0.6, -2.4], [5.6, 0.5, -1.2], [4.8, 0.4, -1.0], 0.28]].forEach((q, i) => {
    const W = q.pop(); wisp(S, `tail wisp ${i}`, { pts: [add(at(0.84), [0, 0, 0]), add(tip, [0, 0, 0]), ...q.map((p) => add(tip, p))], out: [0, -1, 0.2], W: W * 1.25, m: 'cloud', seg: 13, thick: 0.6, full: 0.3, skin: () => tailW(1) });
  });
  void mix;
}

export const model = make({
  ramps: RAMPS, marks: { m: 'aqua', glow: 0.7, shade: (t) => 0.95 - 0.25 * t }, tats: { m: 'aqua', glow: 0.55, s: 0.85 }, chestTats: false, shoulderTats: false, backTats: false, bracers: true,
  eyes: 'aquaEye', skirt: false, thighs: false, greaves: false, mantle: 'nape', chestV: false, spine: 30, tailPath: TAIL, tailR: [1.3, 2.3, 3.1, 3.3, 2.9, 2.6, 2.0, 0.6], tailRamps: ['cloudD', 'cloud'], tailInner: [6.5, 19], tailRows: 7, tailFlow: 1.45, tailWide: 1.1, torsoTris: 1250, thinFur: true, extra,
});
export const J = model.J;
export const build = model.build;
export default model;
