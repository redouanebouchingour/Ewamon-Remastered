/**
 * §10.5.4 — the `rift` set (The Rift): unmade stone (always rendered at harvest level 2 by the library), void
 * floor, violet rift shards; set-piece `rift_maw` (a cracked lip with fractured shards pushed out through it, round a dark bowl with a
 * glowing shard core — the light at 2 m).
 */
import { Matrix4 } from 'three/webgpu';
import { Parts, lathe, trs } from '../geo.js';
import type { MoverSpec } from '../movers.js';
import { createPrng } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { addPropTier, disposeProp, finish, spLights, tiers3 } from './common.js';
import { shard } from './dressing.js';
import { TREE_SHAPES, buildRock } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export const RIFT_BUILDING: BuildingStyle = {
  wall: 'unmade_stone', upperWall: 'unmade_stone', frame: null, plinth: 'void_floor', door: 'void_floor', glass: 'void_floor', litGlass: 'rift_shard',
  sill: 'void_floor', trim: 'unmade_stone', chimney: null, metal: 'void_floor', greenery: null,
  roofs: { slate: 'unmade_stone', thatch: 'unmade_stone', tile: 'unmade_stone', plate: 'void_floor' },
  storey: 3, pitchDeg: 20, overhang: 0.2, stoneBand: 0,
};

export const RIFT_PROPS: PropStyle = {
  wood: 'void_floor', metal: 'void_floor', stone: 'unmade_stone', housingGlass: 'rift_shard', glow: 'rift_shard', crystal: 'rift_shard', candle: 'rift_shard',
  cloth: 'void_floor', soil: 'void_floor', leaf: 'tall_grass', rock: 'unmade_stone', water: 'bog_water',
};

/**
 * `rift_maw`: the ground itself is flat, so the wound stands up out of it: a cracked lip round a dark bowl with a glowing seam, shards
 * pushed out through the lip, and a shard core over the bowl (the light). All that stands at body height keeps to content's solid (5.4 m).
 */
function riftMaw(ctx: SetPieceContext): PropGeo {
  const p = createPrng(ctx.seed);
  const t = tiers3();
  const l = spLights('rift_maw')[0]!;
  for (const [k, parts] of t.entries()) {
    const segments = [22, 14, 10][k]!;
    lathe(parts, 'unmade_stone', [[5.4, -0.25], [4.7, 0.36], [4.0, 0.72], [3.55, 0.78], [3.25, 0.62]], { segments, smooth: false });
    lathe(parts, 'rift_shard', [[3.25, 0.62], [3.02, 0.44]], { segments, smooth: false });
    lathe(parts, 'void_floor', [[3.02, 0.44], [1.8, 0.16], [0.001, 0.08]], { segments, smooth: true });
    shard(parts, 'rift_shard', [[0.001, l.y - 1.6], [0.7, l.y - 0.8], [0.55, l.y + 0.6], [0.001, l.y + 2.2]], 5, 0, new Matrix4(), { phase: 0.4, gain: 1.3 });
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + (p.next() - 0.5) * 0.2;
    const r = 3.9 + p.next() * 0.6;
    const h = 2.6 + p.next() * 3.4;
    // most lean out, as if something had come through; now and then one leans in over the bowl
    const lean = i % 5 === 3 ? 0.3 : -(0.12 + p.next() * 0.3);
    const m = trs(Math.cos(a) * r, -0.1, Math.sin(a) * r, -a).multiply(new Matrix4().makeRotationZ(lean));
    const surf = i % 3 === 0 ? 'rift_shard' : 'unmade_stone';
    const phase = p.next() * TAU;
    // the glowing ones wear a dark foot, which takes a ring of its own
    if (surf === 'rift_shard') {
      shard(t[0], surf, [[0.001, 0], [0.55, 0.3], [0.54, h * 0.24], [0.5, h * 0.6], [0.2, h * 0.95], [0.001, h]], 5, -a, m, { phase });
      if (i % 2 === 0) shard(t[1], surf, [[0.5, 0], [0.001, h]], 4, -a, m);
      continue;
    }
    lathe(t[0], surf, [[0.001, 0], [0.55, 0.3], [0.5, h * 0.6], [0.2, h * 0.95], [0.001, h]], { segments: 5, smooth: false, phase }, m);
    if (i % 2 === 0) lathe(t[1], surf, [[0.5, 0], [0.001, h]], { segments: 4, smooth: false }, m);
  }
  // what was thrown out lies about, ankle high: one walks through it
  for (let k = 0; k < 9; k++) {
    const g = buildRock('unmade_stone', ctx.seed + k, { size: 0.34 + p.next() * 0.2, squash: 0.4, elongate: 1.4, cuts: [4, 5] });
    const a = p.next() * TAU; const r = 6.4 + p.next() * 3;
    addPropTier(t[0], g, 0, trs(Math.cos(a) * r, ctx.ground(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r, p.next() * TAU));
    disposeProp(g);
  }
  return finish(t, ['void_floor', 'rift_shard', 'unmade_stone']);
}

/** Splinters of the core that never came down: they go round it, slowly, over everybody's head. */
function splinters(ctx: SetPieceContext): readonly MoverSpec[] {
  const p = createPrng(ctx.seed ^ 0x51f); const parts = new Parts();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + p.next() * 0.4; const r = 1.9 + p.next() * 1.5; const h = 0.35 + p.next() * 0.5;
    const m = trs(Math.cos(a) * r, 3.1 + p.next() * 2.4, Math.sin(a) * r, p.next() * TAU).multiply(new Matrix4().makeRotationZ(p.next() - 0.5));
    if (i % 3 === 0) shard(parts, 'rift_shard', [[0.001, 0], [0.13, h * 0.4], [0.001, h]], 5, a, m); else lathe(parts, 'unmade_stone', [[0.001, 0], [0.16, h * 0.4], [0.001, h]], { segments: 5, smooth: false }, m);
  }
  return [{ id: 'splinters', parts, pose: (time, o) => { o.y = Math.sin(time * 0.5) * 0.16; o.ry = time * 0.11; } }];
}

export const RIFT_SET: BiomeSet = {
  biome: 'rift',
  building: RIFT_BUILDING,
  props: RIFT_PROPS,
  trees: [{ kind: 'tree_dead', shape: TREE_SHAPES.dead, bark: 'unmade_stone', leaf: 'tall_grass', weight: 1 }],
  rock: 'unmade_stone',
  tallGrass: 'tall_grass',
  tuft: null,
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.003, treeInterior: 0.002, rock: 0.024, bush: 0, flower: 0, tuft: 0, tallGrass: 1.4 },
  boundary: 'crystal',
  accent: 'rift_shard',
  setPieces: { rift_maw: riftMaw },
  movers: { rift_maw: splinters },
};
