/**
 * §10.5.4 — the `forge` set (Forgewall, Siege Route): granite houses with steel-plate roofs and riveted doors,
 * braziers, granite outcrops, stunted pines; set-pieces `forge_great_gate` (two towers on open steel legs, a gatehouse
 * with its cogs outside and an anvil and hammer on its roof) and `siege_trebuchet` (a timber trebuchet with its throwing arm and
 * counterweight beside a watch fire).
 */
import { Matrix4, Path } from 'three/webgpu';
import { windowCode } from '../../materials/windows.js';
import { Parts, beam, box, extrude, lathe, polyShape, trs } from '../geo.js';
import type { MoverSpec } from '../movers.js';
import type { BuildingStyle } from './buildings.js';
import { addPropTier, disposeProp, finish, spLights, tiers3 } from './common.js';
import { TREE_SHAPES } from './nature.js';
import { EMBER, GRANITE, buildBrazier, type PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import { standard } from './townscape.js';
import type { PropGeo } from '../types.js';

export const FORGE_BUILDING: BuildingStyle = {
  wall: 'castle_granite', upperWall: 'plaster', frame: null, plinth: 'castle_granite', door: 'charred_timber', glass: 'iron_grate', litGlass: 'glass_warm',
  sill: 'castle_granite', trim: 'rivet_iron', chimney: 'castle_granite', metal: 'rivet_iron', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'charred_timber', tile: 'forge_steel_plate', plate: 'forge_steel_plate' },
  storey: 2.9, pitchDeg: 36, overhang: 0.25, stoneBand: 0,
  // the granite is nobody's choice; the render, the plate of the roof and the door are
  paints: [
    { plaster: '#a8a294', forge_steel_plate: '#6f7274', slate_roof: '#4c5560', charred_timber: '#8f2f2a' },
    { plaster: '#a35f48', forge_steel_plate: '#767b80', slate_roof: '#565b63', charred_timber: '#3d5a78' },
    { plaster: '#7f8d9a', forge_steel_plate: '#8a5a48', slate_roof: '#6b4138', charred_timber: '#c79a3a' },
    { plaster: '#b59c6c', forge_steel_plate: '#6a6c6e', slate_roof: '#4c5560', charred_timber: '#8f2f2a' },
    { plaster: '#8d9288', forge_steel_plate: '#7d5247', slate_roof: '#5d4a47', charred_timber: '#3d5a78' },
  ],
  grandPaint: { plaster: '#8f8677', forge_steel_plate: '#7c2f2a', slate_roof: '#454b55', charred_timber: '#7c2f2a' },
  cornice: { surface: 'forge_steel_plate', color: '#77726b' },
  banner: { surface: 'banner_cloth', cloth: '#8e2a26', mark: '#d9b45a' },
  keepTrim: true,
  stacks: 0.9, crowSteps: '#9a968d',
};

export const FORGE_PROPS: PropStyle = {
  wood: 'charred_timber', metal: 'rivet_iron', stone: 'castle_granite', housingGlass: 'glass_warm', glow: 'coal_glow', crystal: 'coal_glow', candle: 'glass_warm',
  cloth: 'banner_cloth', canvas: 'plaster', awning: ['#8e2a26', '#c9c2b4'], soil: 'cinder_ash_soil', leaf: 'pine_needle', rock: 'castle_granite', water: 'water_pond',
};

/**
 * The Great Gate, in metres. Content lets people walk through all of it, so nothing broad stands on the ground: each of its towers rides on
 * four steel legs, and the two roads go under them.
 */
const GG = Object.freeze({ x: 6.4, leg: 1.5, under: 4.7, tower: 2.3, wall: 11.2, bridge: [6.1, 10.2] as const, deep: 1.45, anvil: 10.75 });

/** `forge_great_gate`: two plated towers on open legs, a gatehouse between them with its portcullis up and its gears outside, an anvil on the roof. */
function greatGate(ctx: SetPieceContext): PropGeo {
  const t = tiers3(); const G = GG; let slit = 0;
  for (const [k, parts] of t.entries()) {
    const near = k === 0; const seg = 8; const ph = Math.PI / 8;
    for (const s of [-1, 1]) {
      const cx = s * G.x; const c = trs(cx, 0, 0);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const [fx, fz] = [cx + dx * (G.leg + 0.22), dz * (G.leg + 0.22)]; const y0 = ctx.ground(fx, fz);
        box(parts.paint(GRANITE), 'stone_wall', fx, y0 - 0.3, fz, 0.72, 0.62, 0.72, 0, 0.06);
        parts.paint('#5f5b56'); beam(parts, 'forge_steel_plate', [fx, y0 + 0.3, fz], [cx + dx * G.leg, G.under, dz * G.leg], 0.34, 0.34, 0.05, [0, 0, 1]); parts.paint(null);
        // knee braces: high enough for a rider
        if (k < 2) { const q = (y: number): readonly [number, number] => { const u = (y - y0 - 0.3) / (G.under - y0 - 0.3); return [fx + (cx + dx * G.leg - fx) * u, fz + (dz * G.leg - fz) * u]; }; const [bx, bz] = q(3.35); beam(parts, 'rivet_iron', [bx, 3.35, bz], [cx + dx * 0.35, G.under, bz], 0.14, 0.14, 0.02); beam(parts, 'rivet_iron', [bx, 3.35, bz], [bx, G.under, dz * 0.35], 0.14, 0.14, 0.02); }
      }
      // the tower: a corbelled foot, granite, two belts of riveted plate, a wider head with merlons, a hat of red plate
      lathe(parts.paint(GRANITE), 'stone_wall', [[0.001, G.under - 0.32], [1.95, G.under - 0.3], [2.1, G.under], [2.6, G.under + 0.55], [2.6, G.under + 0.95], [G.tower, G.under + 1.05], [G.tower - 0.06, G.wall]], { segments: seg, smooth: false, phase: ph }, c); parts.paint(null);
      parts.paint('#75716b');
      for (const y of [6.7, 9.3]) lathe(parts, 'forge_steel_plate', [[G.tower - 0.02, y - 0.38], [G.tower + 0.07, y - 0.34], [G.tower + 0.07, y + 0.34], [G.tower - 0.04, y + 0.38]], { segments: seg, smooth: false, phase: ph }, c);
      parts.paint(null);
      if (near) for (const y of [6.7, 9.3]) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + ph / 3; const w = Math.cos(Math.PI / 8) / Math.cos(((((a - ph) % (TAU / 8)) + TAU / 8) % (TAU / 8)) - Math.PI / 8); for (const dy of [-0.24, 0.24]) lathe(parts, 'rivet_iron', [[0.055, 0], [0.035, 0.045], [0.001, 0.055]], { segments: 5, smooth: false }, trs(cx + Math.cos(a) * (G.tower + 0.06) * w, y + dy, Math.sin(a) * (G.tower + 0.06) * w, -a).multiply(new Matrix4().makeRotationZ(-Math.PI / 2))); }
      lathe(parts.paint(GRANITE), 'stone_wall', [[G.tower - 0.06, G.wall], [2.85, G.wall + 0.55], [2.85, G.wall + 0.95], [2.1, G.wall + 0.95]], { segments: seg, smooth: false, phase: ph }, c); parts.paint(null);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; box(parts.paint(GRANITE), 'stone_wall', cx + Math.cos(a) * 2.44, G.wall + 0.9, Math.sin(a) * 2.44, 0.95, 0.72, 0.42, -a + Math.PI / 2, 0.05); parts.paint(null); }
      parts.paint('#7c2f2a'); lathe(parts, 'forge_steel_plate', [[2.05, G.wall + 0.95], [2.0, G.wall + 1.5], [1.15, G.wall + 3.1], [0.4, G.wall + 4.6], [0.001, G.wall + 5.1]], { segments: seg, smooth: false, phase: ph }, c); parts.paint(null);
      beam(parts, 'rivet_iron', [cx, G.wall + 4.9, 0], [cx, G.wall + 6.9, 0], 0.09, 0.09, 0.02);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + (i % 2) * 0; if (k === 2 && i % 2 === 1) continue;
        for (const y of i % 2 === 0 ? [8.0] : [10.25]) { const g = c.clone().multiply(new Matrix4().makeRotationY(a)).multiply(trs(0, y - 0.5, (G.tower - 0.03) * Math.cos(Math.PI / 8))); box(parts, 'iron_grate', 0, 0, 0, 0.3, 0.95, 0.06, 0, 0.01, g, { uvOffset: [windowCode(ctx.seed & 0xffff, 1 + ((slit++) % 15)), -0.52] }); if (k < 2) box(parts, 'rivet_iron', 0, -0.1, 0.02, 0.5, 0.09, 0.14, 0, 0.015, g); }
      }
    }
    // the gatehouse: granite, a face of steel on each side, teeth under it
    const [b0, b1] = G.bridge; const bw = 2 * (G.x - G.tower) + 0.9;
    box(parts.paint(GRANITE), 'stone_wall', 0, b0, 0, bw, b1 - b0, 2 * G.deep, 0, 0.06); parts.paint(null);
    box(parts.paint(GRANITE), 'stone_wall', 0, b1, 0, bw, 0.34, 2 * G.deep + 0.5, 0, 0.05); parts.paint(null);
    for (const z of [-1, 1]) {
      const f = new Matrix4().makeRotationY(z > 0 ? 0 : Math.PI);
      parts.paint('#625f5b'); box(parts, 'forge_steel_plate', 0, b0 + 0.35, G.deep + 0.01, bw - 0.5, b1 - b0 - 0.6, 0.1, 0, 0.02, f); parts.paint(null);
      if (k < 2) for (const x of [-3.55, -1.2, 1.2, 3.55]) box(parts, 'rivet_iron', x, b0 + 0.3, G.deep + 0.06, 0.16, b1 - b0 - 0.5, 0.1, 0, 0.02, f);
      for (let x = -3.6; x <= 3.7; x += 1.2) box(parts.paint(GRANITE), 'stone_wall', x, b1 + 0.3, G.deep + 0.02, 0.72, 0.7, 0.4, 0, 0.05, f); parts.paint(null);
      // the hours' lamps along the parapet: one for each, six a side
      if (k < 2) for (let i = 0; i < 6; i++) { const x = -3 + i * 1.2; box(parts, 'glass_warm', x, b1 + 0.36, G.deep + 0.12, 0.2, 0.32, 0.2, 0, 0.03, f); box(parts, 'rivet_iron', x, b1 + 0.68, G.deep + 0.12, 0.3, 0.08, 0.3, 0, 0.02, f); }
    }
    if (k < 2) {
      for (let x = -3.6; x <= 3.61; x += near ? 0.6 : 1.2) { beam(parts, 'rivet_iron', [x, 5.0, 0], [x, b0 + 0.1, 0], 0.11, 0.11, 0.02); lathe(parts, 'rivet_iron', [[0.001, -0.3], [0.09, 0]], { segments: 4, smooth: false }, trs(x, 5.0, 0)); }
      for (const y of [5.25, 5.75]) beam(parts, 'rivet_iron', [-3.7, y, 0], [3.7, y, 0], 0.09, 0.09, 0.015);
    } else box(parts, 'rivet_iron', 0, 5.05, 0, 7.4, 1.1, 0.06, 0, 0.01);
    // the anvil on the roof, and the frame its hammer swings in
    const an = polyShape([[-1.15, 0], [1.05, 0], [0.95, 0.34], [0.5, 0.62], [0.5, 0.98], [1.0, 1.18], [1.15, 1.72], [-0.9, 1.72], [-2.1, 1.52], [-0.95, 1.12], [-0.5, 0.98], [-0.5, 0.62], [-1.05, 0.34]]);
    parts.paint('#2f3237'); extrude(parts, 'forge_steel_plate', an, 1.3, near ? 0.06 : 0, trs(ANVIL.x, G.anvil, -0.65)); parts.paint(null);
    parts.paint('#4a3a2e'); box(parts, 'forge_steel_plate', ANVIL.x, G.anvil - 0.3, 0, 2.6, 0.32, 1.7, 0, 0.04); parts.paint(null);
    for (const z of [-0.75, 0.75]) { beam(parts, 'rivet_iron', [HAMMER.x - 0.55, b1 + 0.3, z], [HAMMER.x, HAMMER.y, z], 0.2, 0.2, 0.03); beam(parts, 'rivet_iron', [HAMMER.x + 0.55, b1 + 0.3, z], [HAMMER.x, HAMMER.y, z], 0.2, 0.2, 0.03); }
    beam(parts, 'rivet_iron', [HAMMER.x, HAMMER.y, -0.95], [HAMMER.x, HAMMER.y, 0.95], 0.18, 0.18, 0.03);
    // the long colours on the towers, the short ones over the road
    for (const z of [1, -1]) for (const s of [-1, 1]) standard(parts, 'banner_cloth', '#8e2a26', '#d9b45a', [s * G.x, 9.0, z * (G.tower + 0.14)], [z, 0, 0], [0, 0, z], 1.35, 3.6);
    for (const s of [-1, 1]) pennon(parts, s * G.x, G.wall + 6.75);
    // fire bowls on chains from the towers' feet
    for (const l of spLights('forge_great_gate')) {
      const m = trs(l.x, l.y, l.z);
      lathe(parts, 'rivet_iron', [[0.001, -0.42], [0.2, -0.4], [0.5, -0.14], [0.62, 0.06], [0.55, 0.06], [0.42, -0.08]], { segments: near ? 12 : 7, smooth: false }, m);
      parts.paint(EMBER); lathe(parts, 'coal_glow', [[0.5, -0.04], [0.3, 0.1], [0.001, 0.2]], { segments: 8, smooth: false }, m); parts.paint(null);
      if (k < 2) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; beam(parts, 'rivet_iron', [l.x + Math.cos(a) * 0.55, l.y + 0.04, l.z + Math.sin(a) * 0.55], [l.x, G.under + 0.4, l.z - 0.1], 0.05, 0.05, 0.01); }
    }
  }
  return finish(t, ['stone_wall', 'forge_steel_plate', 'rivet_iron', 'coal_glow', 'iron_grate', 'glass_warm']);
}

const TAU = Math.PI * 2;

/** A long pennon from a pole at (x, y), blown toward +x: the wind takes its point (uv.y up = free). */
function pennon(parts: Parts, x: number, y: number): void {
  parts.paint('#d9b45a'); parts.tri('banner_cloth', [x, y - 0.75, 0, x + 2.1, y - 0.38, 0, x, y, 0], [0, 0, 1], [0.13, 0.2, 0.235, 0.8, 0.34, 0.2]); parts.paint(null);
}

/** Where the anvil stands on the gate's roof, and the hammer's axle (its head comes down on the anvil's face). */
const ANVIL = { x: 0.9 } as const;
const HAMMER = { x: -2.9, y: 12.75, reach: 3.75 } as const;
/** A blow every so many seconds: up slowly, a breath at the top, and down. */
export const HAMMER_S = 9;

/** The hammer's lift (0 = on the anvil … 1 = up) at `s` seconds. */
export function hammerAt(s: number): number {
  const u = (((s / HAMMER_S) % 1) + 1) % 1;
  if (u < 0.05) return 0.07 * Math.abs(Math.sin((u / 0.05) * Math.PI * 2)) * (1 - u / 0.05);   // it rings, and bounces
  if (u < 0.16) return 0;
  if (u < 0.86) { const k = (u - 0.16) / 0.7; return k * k * (3 - 2 * k); }
  if (u < 0.965) return 1;
  const k = (u - 0.965) / 0.035; return 1 - k * k;
}

/** A cogwheel of `n` teeth in the plane z = 0: five holes, a hub. */
function cog(parts: Parts, r: number, n: number, z: number, depth: number, turn: number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) for (const [u, rr] of [[-0.3, r - 0.1], [-0.17, r + 0.1], [0.17, r + 0.1], [0.3, r - 0.1]] as const) { const a = ((i + u) / n) * TAU + turn; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const shape = polyShape(pts);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; const h = new Path(); h.absarc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.2, 0, TAU, true); shape.holes.push(h); }
  parts.paint('#8b7440'); extrude(parts, 'forge_steel_plate', shape, depth, 0, trs(0, 0, z - depth / 2), { curveSegments: 5 });
  const hub = trs(0, 0, z).multiply(new Matrix4().makeRotationX(Math.PI / 2));
  parts.paint('#4b4743'); lathe(parts, 'forge_steel_plate', [[0.001, -depth], [r * 0.24, -depth * 0.9], [r * 0.24, depth * 0.9], [0.001, depth]], { segments: 8, smooth: false }, hub); parts.paint(null);
}

/** The gate's works: three cogs on both of its faces that never stop, and the hammer on its roof. */
function gateWorks(): MoverSpec[] {
  const y = 8.15; const [r1, n1, r2, n2] = [1.3, 22, 0.83, 14] as const; const w = 0.16; const z = GG.deep + 0.24;
  const gear = (r: number, n: number, turn: number): Parts => { const g = new Parts(); cog(g, r, n, z, 0.2, turn); cog(g, r, n, -z, 0.2, turn); return g; };
  const hammer = new Parts(); const R = HAMMER.reach;
  // one surface in four colours: a mover is a draw for every surface it wears
  const S = 'forge_steel_plate' as const;
  beam(hammer.paint('#4a3a2e'), S, [-1.1, 0, 0], [R + 0.35, 0, 0], 0.34, 0.34, 0.05);
  box(hammer.paint('#4a4f55'), S, R, -0.62, 0, 1.0, 1.35, 1.25, 0, 0.09);
  hammer.paint('#5d5852'); for (const dy of [-0.4, 0.45]) box(hammer, S, R, dy, 0, 1.08, 0.12, 1.33, 0, 0.02);
  box(hammer.paint(GRANITE), S, -1.15, -0.45, 0, 0.8, 0.9, 1.0, 0, 0.06); hammer.paint(null);
  return [
    { id: 'cog-a', parts: gear(r1, n1, 0), pose: (s, o) => { o.x = -(r1 + r2); o.y = y; o.rz = s * w; } },
    { id: 'cog-b', parts: gear(r2, n2, Math.PI / n2), pose: (s, o) => { o.y = y; o.rz = -s * w * (n1 / n2); } },
    { id: 'cog-c', parts: gear(r1, n1, 0), pose: (s, o) => { o.x = r1 + r2; o.y = y; o.rz = s * w; } },
    { id: 'hammer', parts: hammer, pose: (s, o) => { o.x = HAMMER.x; o.y = HAMMER.y + 0.36; o.rz = hammerAt(s) * 0.62; } },
  ];
}

/** `siege_trebuchet`: a timber A-frame with its throwing arm cocked, a boxed counterweight, and a watch fire (the light). */
function trebuchet(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const [L0, L1] = t;
  for (const parts of [L0, L1]) {
    for (const s of [-1, 1]) {
      beam(parts, 'charred_timber', [-3, 0.4, s * 1.4], [3, 0.4, s * 1.4], 0.32, 0.32, 0.05);
      beam(parts, 'charred_timber', [-2.4, 0.5, s * 1.4], [0, 5.2, s * 1.1], 0.26, 0.26, 0.04);
      beam(parts, 'charred_timber', [2.4, 0.5, s * 1.4], [0, 5.2, s * 1.1], 0.26, 0.26, 0.04);
    }
    beam(parts, 'rivet_iron', [0, 5.2, -1.3], [0, 5.2, 1.3], 0.18, 0.18, 0.03);
    beam(parts, 'charred_timber', [-2.2, 3.4, 0], [4.8, 7.4, 0], 0.3, 0.3, 0.05);
  }
  box(L0, 'charred_timber', -2.6, 1.4, 0, 1.6, 1.6, 1.6, 0, 0.05);
  box(L0, 'rivet_iron', -2.6, 1.3, 0, 1.7, 0.12, 1.7, 0, 0.02);
  for (let x = -2; x <= 2; x += 1) beam(L0, 'charred_timber', [x, 0.45, -1.4], [x, 0.45, 1.4], 0.18, 0.18, 0.03);
  lathe(L0, 'rivet_iron', [[0.001, -0.25], [0.26, -0.2], [0.3, 0], [0.26, 0.2], [0.001, 0.25]], { segments: 10, smooth: true }, trs(4.9, 7.1, 0));
  // before and behind it, on the ground that is kept free: its stones in two heaps, two shields for the crew, the winch
  for (const [k, parts] of t.entries()) {
    if (k < 2) for (const [cx, n] of [[-1.7, 3], [1.9, 2]] as const) for (let y = 0; y < n; y++) for (let i = 0; i < n - y; i++) for (let j = 0; j < 2 - (y > 0 ? 1 : 0); j++) {
      const x = cx + (i - (n - 1 - y) / 2) * 0.78; const z = -3.1 + (j - (y > 0 ? 0 : 0.5)) * 0.78; const m = trs(x, ctx.ground(x, z) + 0.34 + y * 0.6, z, i * 1.7 + j);
      lathe(parts, 'castle_granite', [[0.001, -0.39], [0.28, -0.27], [0.39, 0], [0.28, 0.27], [0.001, 0.39]], { segments: k === 0 ? 9 : 6, smooth: true }, m);
    }
    for (const [x, yaw] of [[-2.1, 0.14], [0.9, -0.1]] as const) {
      const g = Math.min(ctx.ground(x - 1, 3.3), ctx.ground(x + 1, 3.3)); const m = trs(x, g - 0.15, 3.35, yaw).multiply(new Matrix4().makeRotationX(0.14));
      if (k === 0) for (let i = 0; i < 6; i++) box(parts, 'charred_timber', -1.0 + i * 0.4, 0, 0, 0.37, 2.0 + (i % 3) * 0.1, 0.12, 0, 0.03, m); else box(parts, 'charred_timber', 0, 0, 0, 2.4, 2.05, 0.12, 0, 0.03, m);
      if (k < 2) for (const y of [0.5, 1.5]) box(parts, 'rivet_iron', 0, y, 0.07, 2.42, 0.12, 0.05, 0, 0.015, m);
      if (k < 2) for (const q of [-0.8, 0.8]) beam(parts, 'charred_timber', [q, 1.5, -0.06], [q, 0.1, -0.85], 0.12, 0.12, 0.02, undefined, m);
    }
    if (k < 2) { beam(parts, 'charred_timber', [2.3, 0.95, -1.5], [2.3, 0.95, 1.5], 0.3, 0.3, 0.09); for (const s of [-1, 1]) { beam(parts, 'charred_timber', [1.6, 0.95, s * 1.58], [3.0, 0.95, s * 1.58], 0.07, 0.07, 0.015); beam(parts, 'charred_timber', [2.3, 0.25, s * 1.58], [2.3, 1.65, s * 1.58], 0.07, 0.07, 0.015); } beam(parts, 'rivet_iron', [2.3, 1.05, 0.2], [-2.0, 3.45, 0.1], 0.05, 0.05, 0.01); }
  }
  for (const l of spLights('siege_trebuchet')) {
    // the crew's fire: the town's own bowl on a stone (the coals are the light's housing, `ewaFires` puts flames on them)
    const g = buildBrazier(ctx.set.props, 3); const gy = ctx.ground(l.x, l.z);
    t.forEach((parts, i) => { addPropTier(parts, g, i as 0 | 1 | 2, trs(l.x, l.y - 1.02, l.z)); box(parts, 'castle_granite', l.x, gy - 0.3, l.z, 0.9, Math.max(0.35, l.y - 1.02 - gy + 0.32), 0.9, 0.4, 0.05); });
    disposeProp(g);
  }
  return finish(t, ['charred_timber', 'rivet_iron', 'castle_granite', 'iron_grate', 'coal_glow']);
}

export const FORGE_SET: BiomeSet = {
  biome: 'forge',
  building: FORGE_BUILDING,
  props: FORGE_PROPS,
  trees: [{ kind: 'tree_pine', shape: { ...TREE_SHAPES.pine, height: 1.0 }, bark: 'grove_bark', leaf: 'pine_needle', weight: 1 }],
  rock: 'castle_granite',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.018, treeInterior: 0.015, rock: 0.012, bush: 0, flower: 0, tuft: 0.14, tallGrass: 2.2 },
  boundary: 'wall',
  accent: 'coal_glow',
  dress: ['banner_cloth', 'iron_grate', 'stone_wall'],
  movers: { forge_great_gate: gateWorks },
  setPieces: { forge_great_gate: greatGate, siege_trebuchet: trebuchet },
};
