// Necrion's rig: a crowned flame spirit still chained to its four gold rings. Floater template: the waist is the body
// (it bobs; the ribcage, gorget, back plate, upper pauldron lames, skirt and tassets ride it), the core its glowing
// diamond, the mask the head (crown, flame hood, the glowing eye slits on their own joint), the flame hair a small
// middle plume (wisp1, wisp2) and two big side tongues (hairL / hair2L), the arms arm (upper arm, lower pauldron lame)
// + fore (elbow, forearm, cuff) + hand (palm, thumb) + fing (the four clawed fingers: the hand opens and closes), the
// wisp a hanging chain tail1..tail5 (its tongues ride the nearest link). Each ring is its own joint off the body
// (ringUL / ringLL, mirrored); the chain links ride the ring for their upper half and the cuff for the lower one, the
// swag across the front its own joint except the links by the cuffs. The rings follow the cuffs as the arms move (they
// are chained to them), so a raised arm drags its rings along. The flame tendrils: tendU (+ tendU2 past the ring),
// tendM (+ tendM2, the burst), tendD (+ tendD2, tendD3) off the body. Numbers are scad/necrion.scad's.
import { K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { floaterClips } from './lib/floater.mjs';
import { capD, capsule, chainHit, closest, ellD, fold, polyD, rot, subFrame, unrot } from './lib/geo.mjs';

// ---- colours (scad/necrion.scad)
const C = {
  mask: [0.23, 0.25, 0.31], slate: [0.3, 0.27, 0.34], slateLt: [0.44, 0.42, 0.52], slateDk: [0.13, 0.15, 0.19],
  inner: [0.11, 0.22, 0.26], gold: [0.82, 0.64, 0.33], ring: [0.87, 0.7, 0.37], cuff: [0.76, 0.58, 0.29],
  cuffDk: [0.56, 0.42, 0.21], chain: [0.67, 0.5, 0.25], hair: [0.5, 0.86, 0.88], hairHi: [0.72, 0.97, 0.97],
  tend: [0.42, 0.8, 0.84], tendHi: [0.62, 0.93, 0.95], tail: [0.46, 0.82, 0.85], tailHi: [0.67, 0.96, 0.93],
  hand: [0.56, 0.9, 0.95], claw: [0.84, 1, 0.99], bone: [0.74, 0.96, 0.92], spine: [0.35, 0.62, 0.66],
  gem: [0.36, 0.88, 0.92], core: [0.8, 1, 1], coreRim: [0.28, 0.8, 0.88], eye: [0.7, 1, 0.98],
};
const is = (rgb, ...names) => names.some((n) => Math.abs(rgb[0] - C[n][0]) < 0.016 && Math.abs(rgb[1] - C[n][1]) < 0.016 && Math.abs(rgb[2] - C[n][2]) < 0.016);

// ---- numbers
const S = [5.4, 0.6, 23.0];
const E = [9.0, 0.5, 19.6];
const W = [12.4, -0.6, 16.3];
const HAND = subFrame(W, [35, 12, -12], 1.35);
const RU = [13.4, 1.0, 33.0];
const RL = [16.8, 0.5, 23.0];
const CORE = [0, -2.8, 22.2];
const TAIL = [[0, 0.6, 12.4], [0, 1.0, 9.4], [0, 2.0, 5.8], [0.3, 4.4, 2.8], [0.6, 7.4, 1.2], [0.8, 10.0, 0.4]];
const TAIL_R = [3.4, 3.9, 3.6, 2.6, 1.6, 0.6];
const CHAIN_U = [[15.9, 1.0, 30.6], [15.1, 0.7, 27.0], [14.1, 0.2, 22.6], [13.2, -0.4, 18.2]];
const CHAIN_L = [[16.8, 0.5, 19.6], [15.4, 0.0, 18.4], [13.9, -0.6, 17.3]];
const SWAG = [[10.9, -0.6, 15.6], [10.2, -2.0, 12.8], [8.4, -3.7, 11.0], [6.0, -4.9, 10.2], [3.4, -5.4, 10.0], [1.2, -5.2, 9.9], [0, -5.1, 9.9]];
const TEND_U = [[4.2, 26.6], [6.5, 28.6], [8.7, 30.6], [11.0, 32.2], [13.4, 33.0], [15.2, 33.8], [16.4, 35.3], [16.2, 37.0], [15.2, 37.9], [14.3, 37.5]];
const TEND_M = [[6.0, 22.4], [8.5, 22.0], [11.0, 22.3], [13.6, 22.8], [16.8, 23.0], [18.6, 23.3]];
const BURST = [[16.6, 21.7], [18.6, 21.3], [20.2, 22.4], [21.8, 22.1], [21.1, 23.8], [22.3, 25.6], [20.8, 26.5], [20.0, 27.9], [20.8, 30.2],
  [18.8, 29.0], [18.0, 27.6], [18.6, 26.1], [17.3, 24.6], [16.4, 24.0]];
const TEND_D = [[4.6, 22.6], [5.3, 19.6], [6.5, 16.5], [8.0, 13.7], [10.2, 11.9], [13.0, 11.1], [15.6, 10.1], [17.6, 8.3], [18.8, 6.1], [19.2, 4.5]];
const D_FRAME = subFrame([4.6, 1.8, 0], [0, 0, 10]);
const dWorld = ([x, z]) => D_FRAME.world([x - 4.6, 0, z]);
const HAIR = subFrame([2.2, 1.5, 29.6], [-12, 0, 20], [1.1, 1, 1.25]);
const HAIR_PTS = [[-0.7, 0], [1.6, 0.3], [2.5, 1.9], [3.7, 2.3], [3.0, 3.1], [3.2, 4.8], [4.1, 5.8], [4.9, 8.6], [3.5, 7.6], [2.4, 6.0],
  [1.5, 4.4], [0.4, 4.9], [0.8, 3.2], [-0.4, 1.9]];
const PLUME = subFrame([0, 2.0, 34.4], [-28, 0, 0]);
const PLUME_PTS = [[-1.4, 0], [1.4, 0], [1.1, 1.5], [1.6, 2.7], [0.6, 2.3], [0.2, 3.8], [-0.3, 2.5], [-1.3, 3.1], [-1.0, 1.5]];
// the pauldrons' lames (scad lame(p, r, rot)): the upper rides the body, the lower the arm
const LAME_U = [[6.2, 0.4, 24.6], [3.6, 3.3, 2.5], [0, 22, 0]];
const LAME_L = [[8.4, 0.4, 23.2], [3.0, 2.9, 2.0], [0, 42, 0]];
const lameD = (f, [p, r, rr]) => ellD(unrot(rr, [f[0] - p[0], f[1] - p[1], f[2] - p[2]]), r);
const BLADE = [[3.8, 26.0], [4.7, 29.6], [6.4, 28.5], [11.6, 25.0], [8.8, 25.4], [6.2, 26.6]];

const mir = (p) => [-p[0], p[1], p[2]];
const tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const wisp = ['wisp1', 'wisp2'];
const sides = (name, parent, at, rest) => [
  { name: `${name}L`, parent: parent && `${parent}L`.replace(/^bodyL$/, 'body').replace(/^headL$/, 'head'), at, ...(rest ? { rot: rest } : {}) },
  { name: `${name}R`, parent: parent && `${parent}R`.replace(/^bodyR$/, 'body').replace(/^headR$/, 'head'), at: mir(at), ...(rest ? { rot: [rest[0], -rest[1], -rest[2]] } : {}) },
];

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0.6, 16.0] },
  { name: 'core', parent: 'body', at: CORE },
  { name: 'head', parent: 'body', at: [0, 0.4, 26.6] },
  { name: 'eyes', parent: 'head', at: [0, -2.3, 30.65] },
  { name: 'wisp1', parent: 'head', at: PLUME.world([0, 0, 0]) },
  { name: 'wisp2', parent: 'wisp1', at: PLUME.world([0, 0, 1.8]) },
  ...sides('hair', 'head', HAIR.world([0, 0, 0])),
  ...sides('hair2', 'hair', HAIR.world([2.2, 0, 4.4])),
  ...sides('arm', 'body', S),
  ...sides('fore', 'arm', E),
  ...sides('hand', 'fore', W),
  ...sides('fing', 'hand', HAND.world([2.5, 0, 0.15]), [35, 12, -12]),
  ...sides('ringU', 'body', RU),
  ...sides('ringL', 'body', RL),
  ...sides('tendU', 'body', [4.2, 1.0, 26.6]),
  ...sides('tendU2', 'tendU', [12.2, 1.0, 32.7]),
  ...sides('tendM', 'body', [6.0, 0.5, 22.4]),
  ...sides('tendM2', 'tendM', [15.0, 0.5, 22.9]),
  ...sides('tendD', 'body', dWorld([4.6, 22.6])),
  ...sides('tendD2', 'tendD', dWorld([8.0, 13.7])),
  ...sides('tendD3', 'tendD2', dWorld([13.0, 11.1])),
  { name: 'swag', parent: 'body', at: [0, -1.0, 15.5] },
  ...tail.map((name, i) => ({ name, parent: i === 0 ? 'body' : tail[i - 1], at: TAIL[i] })),
];

// ---- assign helpers
const seg2 = ([x, z], pts) => {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]; const [bx, bz] = pts[i + 1];
    const dx = bx - ax; const dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
/** Nearest point on a 3D polyline: the distance and the arc fraction (0 at its first point). */
function along(c, pts) {
  let total = 0; const lens = [];
  for (let i = 0; i < pts.length - 1; i++) { lens.push(Math.hypot(...pts[i + 1].map((v, k) => v - pts[i][k]))); total += lens[i]; }
  let best = { d: Infinity, s: 0 }; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const h = capsule(c, pts[i], pts[i + 1], 1, 1);
    if (h.d < best.d) best = { d: h.d, s: (acc + h.t * lens[i]) / total };
    acc += lens[i];
  }
  return best;
}

function assign(c, rgb) {
  const L = c[0] >= 0 ? 'L' : 'R';
  const f = fold(c);
  if (is(rgb, 'eye')) return 'eyes';
  if (is(rgb, 'core', 'coreRim')) return 'core';
  if (is(rgb, 'gem')) return c[2] > 32.5 ? 'head' : 'body';
  if (is(rgb, 'mask', 'slateLt', 'slateDk')) return 'head';
  if (is(rgb, 'inner', 'bone', 'spine')) return 'body';
  if (is(rgb, 'cuff', 'cuffDk')) return `fore${L}`;
  if (is(rgb, 'ring')) return Math.hypot(...f.map((v, k) => v - RU[k])) < Math.hypot(...f.map((v, k) => v - RL[k])) ? `ringU${L}` : `ringL${L}`;
  if (is(rgb, 'chain')) {
    const u = along(f, CHAIN_U); const l = along(f, CHAIN_L); const w = along(f, SWAG);
    if (u.d <= l.d && u.d <= w.d) return u.s < 0.5 ? `ringU${L}` : `fore${L}`;
    if (l.d <= w.d) return l.s < 0.4 ? `ringL${L}` : `fore${L}`;
    return w.s < 0.2 ? `fore${L}` : 'swag';
  }
  if (is(rgb, 'hand', 'claw')) return HAND.local(f)[0] > 2.55 ? `fing${L}` : `hand${L}`;
  if (is(rgb, 'hair', 'hairHi')) {
    const p = PLUME.local(c);
    if (Math.abs(p[1]) < 0.65 && polyD([p[0], p[2]], PLUME_PTS) < 0.5) return p[2] > 1.8 ? 'wisp2' : 'wisp1';
    const h = HAIR.local(f);
    if (Math.abs(h[1]) < 0.65 && polyD([h[0], h[2]], HAIR_PTS) < 0.5) return h[2] > 4.4 ? `hair2${L}` : `hair${L}`;
    return 'head';
  }
  if (is(rgb, 'tend', 'tendHi')) {
    const dl = D_FRAME.local(f);
    const dz = [dl[0] + 4.6, dl[2]];
    const cands = [
      ['U', Math.abs(f[1] - 1.0) < 0.7 ? seg2([f[0], f[2]], TEND_U) : Infinity],
      ['M', Math.abs(f[1] - 0.5) < 0.7 ? Math.min(seg2([f[0], f[2]], TEND_M), Math.max(0, polyD([f[0], f[2]], BURST))) : Infinity],
      ['D', Math.abs(dl[1]) < 0.7 ? seg2(dz, TEND_D) : Infinity],
    ].sort((a, b) => a[1] - b[1]);
    const k = cands[0][0];
    if (k === 'U') return f[0] < 12.2 ? `tendU${L}` : `tendU2${L}`;
    if (k === 'M') return f[0] < 15.0 ? `tendM${L}` : `tendM2${L}`;
    return dz[1] > 13.7 ? `tendD${L}` : dz[0] < 13.0 ? `tendD2${L}` : `tendD3${L}`;
  }
  if (is(rgb, 'tail', 'tailHi')) return tail[Math.min(tail.length - 1, chainHit(c, TAIL, TAIL_R).i)];
  if (is(rgb, 'gold')) {
    if (c[2] > 32.5 && f[0] < 4.5) return 'head';
    if (capD(f, [1.95, -1.75, 29.7], [0.72, -2.4, 27.3], 0.2, 0.16) < 1.8) return 'head';
    if (f[0] > 5 && c[2] > 20 && lameD(f, LAME_L) < Math.min(lameD(f, LAME_U), 1.3)) return `arm${L}`;
    return 'body';
  }
  // the slate armour: the body's, unless it is on an arm
  if (f[0] < 5 || c[2] < 15) return 'body';
  return closest([
    ['body', Math.min(lameD(f, LAME_U), Math.abs(f[1] - 0.7) < 0.7 && polyD([f[0], f[2]], BLADE) < 0.4 ? 0.9 : Infinity)],
    [`arm${L}`, Math.min(capD(f, S, E, 1.4, 1.25), lameD(f, LAME_L))],
    [`fore${L}`, Math.min(capD(f, E, W, 1.3, 1.45), ellD(f, [1.3, 1.3, 1.3], E))],
  ]);
}

// ---- the parts the template does not move
const ringSway = (u, a = 1, k = 1) => ({
  ...both('ringU', { r: [3 * a * osc(u, k, 0.1), 2 * a * osc(u, k, 0.35), 12 * a * osc(u, k, 0.2)], p: [0, 0, 0.35 * a * osc(u, 2 * k, 0.15)] },
    { r: [3 * a * osc(u, k, 0.6), 2 * a * osc(u, k, 0.85), 12 * a * osc(u, k, 0.7)], p: [0, 0, 0.35 * a * osc(u, 2 * k, 0.65)] }),
  ...both('ringL', { r: [4 * a * osc(u, k, 0.4), 0, 16 * a * osc(u, k, 0.55)], p: [0, 0, 0.3 * a * osc(u, 2 * k, 0.4)] },
    { r: [4 * a * osc(u, k, 0.9), 0, 16 * a * osc(u, k, 0.05)], p: [0, 0, 0.3 * a * osc(u, 2 * k, 0.9)] }),
});
// the tendrils flow: ry swings a tendril in its own plane (> 0 droops it), rz swings it back (> 0) or forward
const tendFlow = (u, a = 1, k = 2, back = 0, lift = 0) => ({
  ...both('tendU', { r: [0, 4 * a * osc(u, k) - lift, 4 * a * osc(u, k, 0.25) + back] }, { r: [0, 4 * a * osc(u, k, 0.5) - lift, 4 * a * osc(u, k, 0.75) + back] }),
  ...both('tendU2', { r: [0, 7 * a * osc(u, k, -0.15) - lift, 6 * a * osc(u, k, 0.1) + back] }, { r: [0, 7 * a * osc(u, k, 0.35) - lift, 6 * a * osc(u, k, 0.6) + back] }),
  ...both('tendM', { r: [0, 4 * a * osc(u, k, 0.3) - lift, 4 * a * osc(u, k, 0.55) + back] }, { r: [0, 4 * a * osc(u, k, 0.8) - lift, 4 * a * osc(u, k, 0.05) + back] }),
  ...both('tendM2', { r: [5 * a * osc(u, k, 0.2), 8 * a * osc(u, k, 0.15) - lift, 6 * a * osc(u, k, 0.4) + back] }, { r: [5 * a * osc(u, k, 0.7), 8 * a * osc(u, k, 0.65) - lift, 6 * a * osc(u, k, 0.9) + back] }),
  ...both('tendD', { r: [3 * a * osc(u, k, 0.6) + back * 0.6, 0, 3 * a * osc(u, k, 0.1) + back * 0.4] }, { r: [3 * a * osc(u, k, 0.1) + back * 0.6, 0, 3 * a * osc(u, k, 0.6) + back * 0.4] }),
  ...both('tendD2', { r: [6 * a * osc(u, k, 0.45) + back * 0.6, 3 * a * osc(u, k, 0.2), 6 * a * osc(u, k, 0.3)] }, { r: [6 * a * osc(u, k, 0.95) + back * 0.6, 3 * a * osc(u, k, 0.7), 6 * a * osc(u, k, 0.8)] }),
  ...both('tendD3', { r: [8 * a * osc(u, k, 0.3) + back * 0.8, 5 * a * osc(u, k, 0.05), 9 * a * osc(u, k, 0.15)] }, { r: [8 * a * osc(u, k, 0.8) + back * 0.8, 5 * a * osc(u, k, 0.55), 9 * a * osc(u, k, 0.65)] }),
});
// the flame hair: rx < 0 streams it back, ry > 0 sways the tip out
const hairFlow = (u, a = 1, k = 2, back = 0, s = 1) => ({
  ...both('hair', { r: [-3 * a * (osc(u, k) * 0.5 + 0.5) - back, 3 * a * osc(u, k, 0.25), 0], s }, { r: [-3 * a * (osc(u, k, 0.5) * 0.5 + 0.5) - back, 3 * a * osc(u, k, 0.75), 0], s }),
  ...both('hair2', { r: [-6 * a * osc(u, k, -0.15) - back * 0.6, 6 * a * osc(u, k, 0.1), 0] }, { r: [-6 * a * osc(u, k, 0.35) - back * 0.6, 6 * a * osc(u, k, 0.6), 0] }),
});
const fingers = (open) => both('fing', { r: [0, open, 0] });
const swag = (rx, rz = 0) => ({ swag: { r: [rx, 0, rz] } });

const add = {
  idle: (t, u) => merge(ringSway(u), tendFlow(u), hairFlow(u), swag(4 * osc(u, 2, 0.3), 2 * osc(u, 1)),
    fingers(16 * (0.5 + 0.5 * osc(u, 1, -0.25))), both('fore', { r: [0, -3 * osc(u, 2, 0.2), 0] }),
    { eyes: { s: [1, 1, 1 + 0.06 * (osc(u, 4) * 0.5 + 0.5)] } }),
  // gliding: the rings trail behind, the tendrils and the hair stream back, the swag swings back
  walk: (t, u) => merge(ringSway(u, 0.6, 2), tendFlow(u, 1.2, 2, 12), hairFlow(u, 1.4, 2, 12), swag(14 + 4 * osc(u, 2)),
    fingers(8), both('ringU', { p: [0, 1.4, 0.3] }), both('ringL', { p: [0, 1.6, 0] }), both('fore', { r: [0, 0, 10] })),
  // the arms rise and draw back, the forearms lift, the rings are pulled in, the flames flare, the core blazes
  windup: (t, u) => {
    const w = smooth(u / 0.8);
    return merge(ringSway(u, 0.5, 1), tendFlow(u, 0.6, 1, 10 * w, 8 * w), hairFlow(u, 0.6, 1, 10 * w, 1 + 0.12 * w), swag(-6 * w),
      fingers(22 * w), both('fore', { r: [0, -28 * w, 0] }),
      both('ringU', { p: [-3.2 * w, 0.6 * w, -1.4 * w], r: [0, 0, 30 * w] }), both('ringL', { p: [-2.4 * w, 0.4 * w, -0.4 * w], r: [0, 0, -30 * w] }),
      { core: { s: 1 + 0.15 * w } });
  },
  // the arms and the rings swing forward at the foe, the tendrils whip after them: the hit at u = 0.4
  lunge: (t, u) => {
    const back = K(u, [[0, 0.6], [0.12, 1], [0.22, 0]]);
    const hit = K(u, [[0.12, 0], [0.4, 1], [0.62, 1], [1, 0]]);
    return merge(ringSway(u, 0.4, 1), tendFlow(u, 0.6, 1, 10 * back - 16 * hit, 6 * back), hairFlow(u, 0.6, 1, 14 * hit), swag(-6 * back + 14 * hit),
      fingers(22 * back + 10 * hit), both('fore', { r: [0, -28 * back - 12 * hit, 0] }),
      // the rings swing forward and out at the foe, clear of the face
      both('ringU', { p: [-3.2 * back + 3.4 * hit, 0.6 * back - 2.4 * hit, -1.4 * back - 1.2 * hit], r: [0, 0, 30 * back - 40 * hit] }),
      both('ringL', { p: [-2.4 * back + 2.2 * hit, 0.4 * back - 2.8 * hit, -0.4 * back], r: [0, 0, -30 * back + 40 * hit] }),
      { core: { s: 1 + 0.15 * back + 0.25 * hit }, eyes: { s: [1 + 0.1 * hit, 1, 1 + 0.15 * hit] } });
  },
  hurt: (t, u) => {
    const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]);
    const sh = shake(u, 5);
    return merge(ringSway(u, 0.4, 1), tendFlow(u, 0.5, 1, 14 * k), hairFlow(u, 0.5, 1, 14 * k), swag(-10 * k + 8 * sh),
      fingers(-14 * k), both('fore', { r: [0, -12 * k, 0] }),
      both('ringU', { p: [1.2 * k, 0.6 * sh, 0.8 * k], r: [10 * sh, 0, 20 * sh] }), both('ringL', { p: [1.2 * k, -0.6 * sh, 0], r: [-10 * sh, 0, -20 * sh] }));
  },
  recoil: (t, u) => {
    const k = K(u, [[0, 0], [0.4, 1], [1, 0]]);
    return merge(ringSway(u, 0.4, 1), tendFlow(u, 0.4, 1, 8 * k), hairFlow(u, 0.4, 1, 8 * k), swag(-6 * k), fingers(-8 * k),
      both('ringU', { p: [0.6 * k, 0.4 * k, 0] }), both('ringL', { p: [0.6 * k, 0.4 * k, 0] }));
  },
  // the flames go limp, the rings sag on their chains, the hands curl shut
  faint: (t, u) => {
    const down = smooth((u - 0.15) / 0.6);
    return merge(tendFlow(u, 0.3, 1, 0, -16 * down), hairFlow(u, 0.3, 1, -20 * down), swag(-8 * down),
      fingers(-18 * down), both('fore', { r: [0, 18 * down, 0] }),
      both('ringU', { p: [0, 0, -1.6 * down], r: [14 * down, 0, 10 * down] }), both('ringL', { p: [0, 0, -1.2 * down], r: [10 * down, 0, -10 * down] }),
      { eyes: { s: [1, 1, 1 - 0.15 * down] } });
  },
  celebrate: (t, u) => {
    const up = win(u, 0, 1, 0.15);
    return merge(ringSway(u, 1, 2), tendFlow(u, 1, 2, 0, 12 * up), hairFlow(u, 1, 2, 6 * up, 1 + 0.12 * up), swag(10 * osc(u, 2)),
      fingers(22 * up), both('fore', { r: [0, -20 * up, 0] }), both('ringU', { r: [0, 0, 90 * u] }), both('ringL', { r: [0, 0, -90 * u] }));
  },
  enter: (t, u) => merge(ringSway(u, 1, 1), tendFlow(u, 1, 1), hairFlow(u, 1, 1), fingers(20 * win(u, 0.4, 0.95, 0.12))),
  exit: (t, u) => merge(ringSway(u, 1, 1), tendFlow(u, 1, 1, 10 * u), hairFlow(u, 1, 1, 10 * u), fingers(14)),
};

const clips = floaterClips({ tail, wisp, bob: 0.8, add });
delete clips.idle_spin;
delete clips.idle_cackle;

// fidget: the rings rattle on their chains. Two tugs of the arms yank the chains, the rings jump and judder, the swag
// swings, the mask turns to look at its left rings
clips.idle_rattle = {
  seconds: 2.2,
  pose: (t, u) => {
    const on = win(u, 0.06, 0.9, 0.08);
    const tug = K(u, [[0, 0], [0.12, 1], [0.24, 0], [0.38, 1], [0.5, 0]]);
    const jit = Math.sin(TAU * 13 * u) * on;
    const jit2 = Math.sin(TAU * 11 * u + 1) * on;
    const look = K(u, [[0, 0], [0.12, 1], [0.7, 1], [0.88, 0]]);
    return merge({
      body: { p: [0, 0, 0.4 + 0.3 * on], r: [0, 0, 3 * tug] },
      head: { r: [4 * look, 6 * look, 16 * look] },
      core: { s: 1 + 0.08 * tug },
    }, ringSway(u, 0.5, 1), tendFlow(u, 0.6, 2), hairFlow(u, 0.6, 2), fingers(-10 * tug + 6 * on),
    both('arm', { r: [0, 9 * tug, -4 * tug] }), both('fore', { r: [0, 12 * tug, 0] }),
    both('ringU', { p: [0.25 * jit, 0.2 * jit2, 0.5 * tug + 0.15 * Math.abs(jit)], r: [6 * jit, 4 * jit2, 10 * jit] },
      { p: [0.25 * jit2, 0.2 * jit, 0.5 * tug + 0.15 * Math.abs(jit2)], r: [6 * jit2, 4 * jit, 10 * jit2] }),
    both('ringL', { p: [0.2 * jit2, 0.25 * jit, -0.6 * tug], r: [8 * jit2, 0, 12 * jit] },
      { p: [0.2 * jit, 0.25 * jit2, -0.6 * tug], r: [8 * jit, 0, 12 * jit2] }),
    swag(12 * Math.sin(TAU * 3 * u) * on + 10 * tug, 4 * jit));
  },
};
// fidget: the mask tilts to one side and the flames flare: the hair and the tendrils rise and swell, the eyes and the
// core blaze, the hands open wide, then it all settles
clips.idle_flare = {
  seconds: 2.6,
  pose: (t, u) => {
    const on = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.08) / 0.84)));
    const tilt = K(u, [[0, 0], [0.2, 1], [0.6, 1], [0.85, 0]]);
    return merge({
      body: { p: [0, 0, 0.4 + 0.8 * on], r: [-4 * on, 0, 0] },
      head: { r: [-6 * on, -14 * tilt, -6 * tilt] },
      core: { s: 1 + 0.2 * on },
      eyes: { s: [1 + 0.15 * on, 1, 1 + 0.2 * on] },
      ...both('tendU', { s: 1 + 0.12 * on }), ...both('tendM2', { s: 1 + 0.2 * on }), ...both('tendD3', { s: 1 + 0.15 * on }),
      wisp1: { s: 1 + 0.25 * on }, wisp2: { s: 1 + 0.15 * on },
    }, ringSway(u, 0.8, 1), tendFlow(u, 1 + on, 2, 0, 10 * on), hairFlow(u, 1 + on, 2, 6 * on, 1 + 0.18 * on), swag(4 * osc(u, 2)),
    fingers(24 * on), both('arm', { r: [0, -14 * on, 0] }), both('fore', { r: [0, -10 * on, 0] }));
  },
};

// The rings are chained to the cuffs: wherever a pose takes the arms, each ring follows its cuff (most of the way, a
// beat behind in the clips' own offsets), the swag the two cuffs' middle. Computed from the pose's own arm and fore
// rotations, so a template arm raise drags the rings along instead of tearing the chains apart.
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
function cuffMove(q, side) {
  const m = side === 'L' ? (p) => p : mir;
  const s = m(S); const e = m(E); const w = m(W);
  const ra = q[`arm${side}`]?.r ?? [0, 0, 0];
  const rf = q[`fore${side}`]?.r ?? [0, 0, 0];
  const moved = add3(s, rot(ra, add3(sub3(e, s), rot(rf, sub3(w, e)))));
  return sub3(moved, w);
}
for (const c of Object.values(clips)) {
  const base = c.pose;
  c.pose = (t, u) => {
    const q = base(t, u);
    const dl = cuffMove(q, 'L');
    const dr = cuffMove(q, 'R');
    const k = (d, f) => d.map((v) => v * f);
    return merge(q, {
      ringUL: { p: k(dl, 0.85) }, ringLL: { p: k(dl, 0.9) },
      ringUR: { p: k(dr, 0.85) }, ringLR: { p: k(dr, 0.9) },
      swag: { p: k(add3(dl, dr), 0.4) },
    });
  };
}

export default rigDef({ joints, assign, clips });
