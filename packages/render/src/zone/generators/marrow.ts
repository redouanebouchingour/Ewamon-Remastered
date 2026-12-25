/**
 * §10.5.4 — the `marrow` set (Marrowdig, Deepcut Route): sandstone miners' houses with mine-timber lintels and
 * iron-plate roofs, ore carts, sandstone boulders, bleached dead trees; set-pieces `marrow_mineshaft` (a timber
 * headframe with a lathed winding wheel over a shaft collar, two lanterns) and `deepcut_arch` (a natural sandstone
 * arch spanning the road, a lantern on its pier).
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import { linearRgb } from '../../materials/graph.js';
import { beam, box, lathe, trs } from '../geo.js';
import { hash2 } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { addPropTier, disposeProp, finish, lanternAt, spLights, tiers3 } from './common.js';
import { TREE_SHAPES, buildRock } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import { ORE } from './townscape.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export const MARROW_BUILDING: BuildingStyle = {
  wall: 'marrow_sandstone', upperWall: 'plaster', frame: 'mine_timber', plinth: 'bone_chalk', door: 'timber', glass: 'mist_glass', litGlass: 'glass_warm',
  sill: 'bone_chalk', trim: 'mine_timber', chimney: 'marrow_sandstone', metal: 'rail_iron', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'mine_timber', tile: 'forge_brick', plate: 'rail_iron' },
  storey: 2.6, pitchDeg: 26, overhang: 0.3, stoneBand: 0,
  // limewash the colours of the canyon's own bands, and turquoise on every door: the one thing here the dust does not dye
  paints: [
    { plaster: '#dca65c', timber: '#2b7f7c' },
    { plaster: '#ead9b8', timber: '#b04a2c' },
    { plaster: '#c9785a', timber: '#2b7f7c' },
    { plaster: '#6fa39d', timber: '#e0b45c' },
    { plaster: '#e2b98c', timber: '#2b7f7c' },
    { plaster: '#d58f5e', timber: '#34607a' },
  ],
  grandPaint: { plaster: '#e6cfa4', timber: '#2b7f7c' },
  cornice: { surface: 'timber', color: '#2b7f7c' },
  banner: { surface: 'sailcloth', cloth: '#a63f26', mark: '#efd9a6' },
};

export const MARROW_PROPS: PropStyle = {
  wood: 'mine_timber', metal: 'rail_iron', stone: 'marrow_sandstone', housingGlass: 'glass_warm', glow: 'ore_vein', crystal: 'gypsum_crystal', candle: 'glass_warm',
  cloth: 'sailcloth', awning: ['#2b7f7c', '#ecdab4'], soil: 'canyon_dust', leaf: 'tall_grass', rock: 'marrow_sandstone', water: 'water_pond',
};

/** A lump of ore in Marrowdig's amber (`ORE`): the vein's own glow is a lamp's at noon. */
function tinted(g: PropGeo): PropGeo {
  const c = linearRgb(ORE);
  for (const t of [g.lod0, g.lod1, g.lod2]) { const a = t.getAttribute('color'); for (let i = 0; i < a.count; i++) a.setXYZ(i, c.x, c.y, c.z); }
  return g;
}

/** `marrow_mineshaft`: shaft collar, A-frame headframe with a spoked winding wheel, ore cart on rails, two lanterns. */
function mineshaft(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const [L0, L1] = t;
  const RUST = '#a8432c'; const W = 'mine_timber' as const; const I = 'rail_iron' as const;
  for (const parts of t) {
    box(parts, 'marrow_sandstone', 0, -0.4, 0, 4.6, 0.9, 4.6, 0, 0.06);
    // the collar: a kerb of dressed stone round a hole nobody sees the bottom of
    for (const [x, z, w, d] of [[0, -1.15, 2.7, 0.4], [0, 1.15, 2.7, 0.4], [-1.15, 0, 0.4, 1.9], [1.15, 0, 0.4, 1.9]] as const) box(parts, 'bone_chalk', x, 0.45, z, w, 0.42, d, 0, 0.05);
    box(parts, 'lantern_metal', 0, 0.44, 0, 1.92, 0.06, 1.92, 0, 0.01);
  }
  const H = 7.4; const leg = (sx: number, sz: number, y: number): [number, number, number] => { const k = 1 - 0.62 * ((y - 0.45) / (H - 0.45)); return [sx * 1.95 * k, y, sz * 1.95 * k]; };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (const parts of [L0, L1]) {
    const near = parts === L0;
    for (const [sx, sz] of corners) { beam(parts, W, leg(sx, sz, 0.45), leg(sx, sz, H), 0.34, 0.34, 0.05); box(parts, I, ...leg(sx, sz, 0.4), 0.52, 0.34, 0.52, 0, 0.03); }
    // two backstays, down to the south-west, that hold it against the pull of the rope
    for (const s of [-0.75, 0.75]) beam(parts, W, [s * 0.9, H - 0.2, -0.6], [s * 1.7, 0.45, -3.3], 0.3, 0.3, 0.05);
    for (const [k, y] of [2.0, 3.7, 5.3].entries()) for (let q = 0; q < 4; q++) {
      const [ax, az] = corners[q]!; const [bx, bz] = corners[(q + 1) % 4]!;
      beam(parts, W, leg(ax, az, y), leg(bx, bz, y), 0.2, 0.22, 0.03);
      if (q === 2 && k === 0) continue;                 // the way in stays open to the south
      beam(parts, W, leg(ax, az, y - 1.45), leg(bx, bz, y), 0.15, 0.15, 0.02); if (near) beam(parts, W, leg(bx, bz, y - 1.45), leg(ax, az, y), 0.15, 0.15, 0.02);
    }
    // the winder's stage with its rail, a ladder up to it
    box(parts, W, 0, 5.36, 0, 2.7, 0.12, 2.7, 0, 0.02);
    for (let q = 0; q < 4; q++) { const m = trs(0, 0, 0, (q * Math.PI) / 2); for (const y of [5.85, 6.25]) beam(parts, W, [-1.3, y, 1.3], [1.3, y, 1.3], 0.08, 0.08, 0.015, [0, 0, 1], m); for (const x of [-1.3, 0]) box(parts, W, x, 5.4, 1.3, 0.1, 0.95, 0.1, 0, 0.015, m); }
    for (const s of [-0.22, 0.22]) beam(parts, W, [2.15, 0.45, s], [1.32, 5.45, s], 0.08, 0.08, 0.015);
    if (near) for (let y = 0.8; y < 5.3; y += 0.38) { const x = 2.15 - ((y - 0.45) / 5) * 0.83; beam(parts, W, [x, y, -0.24], [x, y, 0.24], 0.06, 0.06, 0.012); }
    // the winding wheel, painted so a miner can tell from the canyon rim whether it turns
    beam(parts, W, [-0.8, H, 0], [0.8, H, 0], 0.3, 0.34, 0.04); for (const z of [-0.42, 0.42]) { beam(parts, W, [-0.75, H, z], [-0.05, 8.75, z], 0.2, 0.2, 0.03); beam(parts, W, [0.75, H, z], [0.05, 8.75, z], 0.2, 0.2, 0.03); }
    const wm = trs(0, 8.7, 0).multiply(new Matrix4().makeRotationX(Math.PI / 2));
    parts.paint(RUST);
    lathe(parts, I, [[1.36, -0.14], [1.62, -0.14], [1.52, 0], [1.62, 0.14], [1.36, 0.14], [1.36, -0.14]], { segments: near ? 26 : 14, smooth: false }, wm);
    lathe(parts, I, [[0.24, -0.24], [0.24, 0.24]], { segments: 10, smooth: false, capTop: true, capBottom: true }, wm);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; beam(parts, I, [0, 8.7, 0], [Math.cos(a) * 1.4, 8.7 + Math.sin(a) * 1.4, 0], 0.09, 0.09, 0.015); }
    parts.paint(null);
    // the rope: over the wheel and down the shaft, the cage waiting on it
    beam(parts, 'lantern_metal', [1.5, 8.6, 0], [0.1, 3.4, 0], 0.05, 0.05, 0.01); beam(parts, 'lantern_metal', [-1.5, 8.6, 0], [0.75, 0.9, -2.9], 0.05, 0.05, 0.01);
    parts.paint('#2b7f7c');
    for (const [x, z] of corners) beam(parts, I, [x * 0.62, 1.0, z * 0.62], [x * 0.62, 3.1, z * 0.62], 0.08, 0.08, 0.015);
    box(parts, I, 0, 3.1, 0, 1.4, 0.12, 1.4, 0, 0.02); box(parts, I, 0, 0.92, 0, 1.4, 0.1, 1.4, 0, 0.02);
    for (const x of [-0.62, 0.62]) for (const y of [1.5, 2.1]) beam(parts, I, [x, y, -0.62], [x, y, 0.62], 0.05, 0.05, 0.01);
    parts.paint(null);
    // the winding engine behind it: a riveted boiler with its stack, a drum of rope
    const bm = trs(-1.95, 1.15, -2.25).multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    lathe(parts.paint(RUST), I, [[0.001, -0.95], [0.5, -0.88], [0.58, -0.7], [0.58, 0.7], [0.5, 0.88], [0.001, 0.95]], { segments: near ? 16 : 8, smooth: true }, bm); parts.paint(null);
    for (const y of [-0.5, 0, 0.5]) lathe(parts, I, [[0.58, y - 0.05], [0.63, y], [0.58, y + 0.05]], { segments: near ? 16 : 8, smooth: false }, bm);
    for (const x of [-2.5, -1.4]) box(parts, 'marrow_sandstone', x, 0, -2.25, 0.34, 0.72, 1.0, 0, 0.04);
    lathe(parts, I, [[0.2, 1.6], [0.17, 4.2], [0.26, 4.3], [0.26, 4.5], [0.16, 4.52]], { segments: near ? 12 : 7, smooth: false }, trs(-2.4, 0, -2.25));
    lathe(parts, W, [[0.5, -0.5], [0.5, -0.42], [0.3, -0.42], [0.3, 0.42], [0.5, 0.42], [0.5, 0.5]], { segments: near ? 14 : 8, smooth: false, capTop: true, capBottom: true }, trs(0.75, 0.95, -2.9).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
    // a bin of ore with its chute
    box(parts, W, 2.55, 0.45, -1.9, 1.5, 1.1, 1.3, 0, 0.04); for (const x of [1.95, 3.15]) box(parts, I, x, 0.4, -1.9, 0.08, 1.2, 1.36, 0, 0.02);
    const heap = buildRock('ore_vein', ctx.seed + 3, { size: 0.62, squash: 0.5, elongate: 1.1, cuts: [4, 6] });
    addPropTier(parts, tinted(heap), near ? 0 : 1, trs(2.55, 1.5, -1.9)); disposeProp(heap);
    // the tramway: sleepers and rails out of the shaft house and down onto the square, a loaded tub on its wheels
    const g = (z: number): number => (z < 2.35 ? 0.5 : Math.max(ctx.ground(0, z) + 0.1, 0.5 - (z - 2.35) * 0.32));
    const zs = [1.35, 2.35, 3.0, 3.65, 4.3, 5.2, 6.4];
    for (let i = 0; i + 1 < zs.length; i++) for (const s of [-0.42, 0.42]) beam(parts, I, [s, g(zs[i]!) + 0.07, zs[i]!], [s, g(zs[i + 1]!) + 0.07, zs[i + 1]!], 0.07, 0.1, 0.012, [0, 1, 0]);
    for (let z = 1.6; z < 6.4; z += near ? 0.55 : 1.1) box(parts, W, 0, g(z) - 0.3, z, 1.35, 0.32, 0.2, 0, 0.02);
    const cz = 5.1; const cy = g(cz) + 0.12;
    for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) lathe(parts, I, [[0.17, -0.05], [0.17, 0.05]], { segments: near ? 10 : 6, smooth: false, capTop: true, capBottom: true }, trs(x, cy + 0.17, cz + z).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
    parts.paint('#2b7f7c');
    box(parts, I, 0, cy + 0.26, cz, 1.05, 0.14, 1.5, 0, 0.02);
    for (const x of [-1, 1]) beam(parts, I, [x * 0.46, cy + 0.36, cz], [x * 0.6, cy + 1.05, cz], 1.5, 0.07, 0.015, [x, 0.2, 0]);
    for (const z of [-1, 1]) beam(parts, I, [0, cy + 0.36, cz + z * 0.66], [0, cy + 1.05, cz + z * 0.76], 1.15, 0.07, 0.015, [0, 0.14, z]);
    parts.paint(null);
    for (const [i, [x, z, r]] of ([[-0.18, -0.3, 0.42], [0.22, 0.28, 0.4], [0.02, 0, 0.36]] as const).entries()) { const ore = buildRock('ore_vein', ctx.seed + i, { size: r, squash: 0.7, elongate: 1.2, cuts: [3, 5] }); addPropTier(parts, tinted(ore), near ? 0 : 1, trs(x, cy + 0.92, cz + z, i)); disposeProp(ore); }
  }
  for (const l of spLights('marrow_mineshaft')) lanternAt(t, ctx.set, l.x, l.y, l.z, ctx.ground(l.x, l.z), ctx.seed + Math.round(l.x * 7));
  return finish(t, ['marrow_sandstone', 'bone_chalk', 'mine_timber', 'rail_iron', 'ore_vein', 'lantern_metal', 'glass_warm']);
}

/** The feet of Deepcut's arch, in the two cliffs of the canyon where nobody walks (local m), and how high it goes over them. */
const ARCH = { from: [2, 2.6, -12.2], to: [-4, 2.6, 11.3], rise: 7.0 } as const;

/**
 * `deepcut_arch`: a natural arch of layered sandstone from one side of the canyon to the other: both feet stand in the cliffs, high over
 * the road between them, so there is nothing to walk into. A lantern below it.
 */
function deepcutArch(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const { from: A, to: B, rise } = ARCH;
  const along = new Vector3(B[0] - A[0], 0, B[2] - A[2]); const L = along.length(); along.divideScalar(L); const side = new Vector3(-along.z, 0, along.x);
  for (const [k, parts] of t.entries()) {
    const n = [20, 11, 7][k]!; const seg = [12, 8, 6][k]!;
    const pos = new Float32Array((n + 1) * (seg + 1) * 3); const uv = new Float32Array((n + 1) * (seg + 1) * 2); const index: number[] = [];
    const c = new Vector3(); const tan = new Vector3(); const nor = new Vector3(); const q = new Vector3();
    for (let i = 0; i <= n; i++) {
      // a little past the half circle at both ends: the feet go down into the rock
      const th = -0.35 + (i / n) * (Math.PI + 0.7); const u = (1 - Math.cos(th)) / 2; const foot = Math.abs(2 * u - 1) ** 2.4;
      c.set(A[0], A[1], A[2]).addScaledVector(along, u * L); c.y += Math.sin(th) * rise + (Math.sin(th * 2 + 0.6) * 0.35);
      tan.copy(along).multiplyScalar(Math.sin(th) * (L / 2)); tan.y = Math.cos(th) * rise; tan.normalize(); nor.crossVectors(side, tan).normalize();
      const w = 1.55 + foot * 1.3 + Math.sin(i * 1.7) * 0.12; const d = 1.0 + foot * 0.9 + Math.sin(i * 2.3 + 1) * 0.1;
      for (let j = 0; j <= seg; j++) {
        const f = ((j % seg) / seg) * TAU; const cs = Math.cos(f); const sn = Math.sin(f);
        // squarish, with the ledges of its layers
        const m = 1 / Math.max(Math.abs(cs), Math.abs(sn)) ** 0.55; const v = (hash2((i + 1) * 31 + (j % seg), 7, ctx.seed) - 0.5) * 0.24;
        q.copy(c).addScaledVector(side, cs * w * m * (1 + v)).addScaledVector(nor, sn * d * m * (1 + v)); q.y += Math.sin(q.y * 5.2) * 0.07;
        const o = i * (seg + 1) + j; pos.set([q.x, q.y, q.z], o * 3); uv.set([(j / seg) * 9, (i / n) * (L * 1.35)], o * 2);
        if (i < n && j < seg) index.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2);
      }
    }
    parts.addMesh('marrow_sandstone', pos, uv, index, null);
  }
  for (const l of spLights('deepcut_arch')) lanternAt(t, ctx.set, l.x, l.y, l.z, ctx.ground(l.x, l.z), ctx.seed + 3);
  return finish(t, ['marrow_sandstone', 'lantern_metal', 'glass_warm']);
}

export const MARROW_SET: BiomeSet = {
  biome: 'marrow',
  building: MARROW_BUILDING,
  props: MARROW_PROPS,
  trees: [{ kind: 'tree_dead', shape: { ...TREE_SHAPES.dead, height: 0.8 }, bark: 'bone_chalk', leaf: 'tall_grass', weight: 1 }],
  rock: 'marrow_sandstone',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.006, treeInterior: 0.006, rock: 0.02, bush: 0, flower: 0, tuft: 0.1, tallGrass: 2.0 },
  boundary: 'rocks',
  accent: 'ore_vein',
  setPieces: { marrow_mineshaft: mineshaft, deepcut_arch: deepcutArch },
};
