/**
 * §10.5.4 — the `shrine` set (Eclipse Shrine, Celestial Spire): eclipse-stone halls with star-iron fittings and
 * void-glass panes, crystal lamps; set-pieces `eclipse_engine` (concentric star-iron rings banded with ring-light
 * round a void-glass core — the light at 4.4 m) and `celestial_spire` (a tall lathed spire ringed with light bands,
 * its crystal crown the light at 12 m).
 */
import type { SurfaceId } from '../../materials/surfaces.js';
import { Parts, beam, box, lathe, trs } from '../geo.js';
import type { MoverSpec } from '../movers.js';
import type { BuildingStyle } from './buildings.js';
import { finish, spLights, tiers3 } from './common.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export const SHRINE_BUILDING: BuildingStyle = {
  wall: 'eclipse_stone', upperWall: 'eclipse_stone', frame: null, plinth: 'void_floor', door: 'star_iron', glass: 'void_glass', litGlass: 'ring_light',
  sill: 'void_floor', trim: 'star_iron', chimney: null, metal: 'star_iron', greenery: null,
  roofs: { slate: 'eclipse_stone', thatch: 'eclipse_stone', tile: 'star_iron', plate: 'star_iron' },
  storey: 3.2, pitchDeg: 22, overhang: 0.25, stoneBand: 0,
};

export const SHRINE_PROPS: PropStyle = {
  wood: 'star_iron', metal: 'star_iron', stone: 'eclipse_stone', housingGlass: 'void_glass', glow: 'void_glass', crystal: 'void_glass', candle: 'ring_light',
  cloth: 'star_iron', soil: 'void_floor', leaf: 'tall_grass', rock: 'eclipse_stone', water: 'water_pond',
};

/** The dais both shrines stand on: three square steps, as wide as the ground content keeps free (`hw`), with a line of light under the top one. */
function dais(parts: Parts, surface: SurfaceId, hw: number, near: boolean): void {
  box(parts, surface, 0, -0.5, 0, 2 * hw, 0.8, 2 * hw, 0, 0.06);
  box(parts, surface, 0, 0.3, 0, 2 * hw - 1.2, 0.3, 2 * hw - 1.2, 0, 0.05);
  box(parts, surface, 0, 0.6, 0, 2 * hw - 2.4, 0.34, 2 * hw - 2.4, 0, 0.05);
  if (near) for (let q = 0; q < 4; q++) box(parts, 'ring_light', 0, 0.66, hw - 1.19, 2 * hw - 2.9, 0.05, 0.05, 0, 0.012, trs(0, 0, 0, (q * Math.PI) / 2));
}

/** Radii of the engine's three rings (m), inside out. */
const ENGINE_RINGS = [1.45, 2.15, 2.9] as const;

/**
 * `eclipse_engine`: a void-glass core (the light) over a stepped dais, held in the air between four claws of star iron. The three rings
 * that turn round it are its movers.
 */
function eclipseEngine(_ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const l = spLights('eclipse_engine')[0]!;
  for (const [k, parts] of t.entries()) {
    dais(parts, 'eclipse_stone', 4.8, k < 2);
    lathe(parts, 'void_glass', [[0.001, l.y - 0.9], [0.6, l.y - 0.3], [0.62, l.y + 0.3], [0.001, l.y + 0.9]], { segments: 8, smooth: false });
    lathe(parts, 'void_floor', [[1.5, 0.94], [1.3, 1.12], [0.7, 1.12], [0.55, 0.98], [0.001, 0.98]], { segments: k === 0 ? 24 : 12, smooth: false });
    for (let q = 0; q < 4; q++) {
      const m = trs(0, 0, 0, (q * Math.PI) / 2);
      lathe(parts, 'eclipse_stone', [[0.62, 0.2], [0.55, 0.95], [0.34, 1.15]], { segments: 6, smooth: false }, m.clone().multiply(trs(4.0, 0, 4.0)));
      const claw: [number, number, number][] = [[4.0, 1.0, 4.0], [4.15, 3.2, 4.15], [3.6, 5.4, 3.6], [2.5, 6.9, 2.5]];
      for (let i = 0; i < 3; i++) beam(parts, 'star_iron', claw[i]!, claw[i + 1]!, 0.42 - i * 0.1, 0.42 - i * 0.1, 0.04, undefined, m);
      if (k < 2) lathe(parts, 'ring_light', [[0.001, -0.3], [0.13, 0], [0.001, 0.42]], { segments: 6, smooth: false }, m.clone().multiply(trs(2.35, 6.95, 2.35)));
    }
  }
  return finish(t, ['eclipse_stone', 'star_iron', 'ring_light', 'void_glass', 'void_floor']);
}

/** The rings of the engine: each turns about an axis of its own, and once in a few minutes all three lie in one plane. */
function engineRings(_ctx: SetPieceContext): readonly MoverSpec[] {
  const l = spLights('eclipse_engine')[0]!;
  return ENGINE_RINGS.map((R, i) => {
    const parts = new Parts();
    lathe(parts, 'star_iron', [[R - 0.13, -0.11], [R + 0.13, -0.11], [R + 0.13, 0.11], [R - 0.13, 0.11], [R - 0.13, -0.11]], { segments: 36, smooth: false });
    lathe(parts, 'ring_light', [[R + 0.14, -0.04], [R + 0.155, 0], [R + 0.14, 0.04]], { segments: 36, smooth: true });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; box(parts, 'star_iron', Math.cos(a) * R, -0.17, Math.sin(a) * R, 0.34, 0.34, 0.24, -a, 0.03); }
    const speed = [0.21, -0.14, 0.09][i]!;
    return { id: `ring${i}`, parts, pose: (time, o) => { o.y = l.y; o.rx = 0.5 + i * 0.55 + time * speed; o.rz = i * 0.8; o.ry = time * speed * 0.5; } };
  });
}

/** `celestial_spire`: a tall faceted spire with ring-light bands on a stepped dais, four fins at its foot; its crystal crown is the light. */
function celestialSpire(_ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const l = spLights('celestial_spire')[0]!;
  for (const [k, parts] of t.entries()) {
    const seg = k === 0 ? 8 : 6;
    dais(parts, 'void_floor', 4.2, k < 2);
    lathe(parts, 'eclipse_stone', [[2.75, 0.9], [2.5, 3.0], [1.9, 6.0], [1.2, 9.5], [0.6, l.y - 1.2]], { segments: seg, smooth: false, phase: TAU / 16 });
    for (const y of [3.2, 6.2, 9.0]) {
      const r = 3.0 - (y - 1.1) * 0.24;
      lathe(parts, 'ring_light', [[r + 0.02, y - 0.1], [r + 0.12, y], [r + 0.02, y + 0.1]], { segments: seg * 2, smooth: false });
    }
    for (let q = 0; q < 4; q++) {
      const m = trs(0, 0, 0, (q * Math.PI) / 2);
      beam(parts, 'star_iron', [2.75, 0.85, 2.75], [1.5, 5.2, 1.5], 0.3, 0.5, 0.05, [0.7, 0.2, 0.7], m);
      if (k < 2) beam(parts, 'star_iron', [1.5, 5.2, 1.5], [1.15, 7.4, 1.15], 0.2, 0.3, 0.04, [0.7, 0.2, 0.7], m);
    }
    lathe(parts, 'void_glass', [[0.001, l.y - 1.1], [0.55, l.y - 0.3], [0.5, l.y + 0.4], [0.001, l.y + 1.6]], { segments: 6, smooth: false });
  }
  return finish(t, ['void_floor', 'eclipse_stone', 'star_iron', 'ring_light', 'void_glass']);
}

/** Two thin rings of light that turn round the crown. */
function crownRings(_ctx: SetPieceContext): readonly MoverSpec[] {
  const l = spLights('celestial_spire')[0]!;
  return [1.7, 2.4].map((R, i) => {
    const parts = new Parts();
    lathe(parts, 'star_iron', [[R - 0.07, -0.06], [R + 0.07, -0.06], [R + 0.07, 0.06], [R - 0.07, 0.06], [R - 0.07, -0.06]], { segments: 30, smooth: false });
    lathe(parts, 'ring_light', [[R + 0.075, -0.035], [R + 0.09, 0], [R + 0.075, 0.035]], { segments: 30, smooth: true });
    return { id: `crown${i}`, parts, pose: (time, o) => { o.y = l.y - 0.1; o.rx = 0.35 - i * 0.6; o.ry = time * (i === 0 ? 0.25 : -0.16); } };
  });
}

export const SHRINE_SET: BiomeSet = {
  biome: 'shrine',
  building: SHRINE_BUILDING,
  props: SHRINE_PROPS,
  trees: [{ kind: 'tree_dead', shape: { ...TREE_SHAPES.dead, height: 1.1 }, bark: 'star_iron', leaf: 'tall_grass', weight: 1 }],
  rock: 'eclipse_stone',
  tallGrass: 'tall_grass',
  tuft: null,
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.004, treeInterior: 0.003, rock: 0.02, bush: 0, flower: 0, tuft: 0, tallGrass: 1.6 },
  boundary: 'crystal',
  accent: 'ring_light',
  setPieces: { eclipse_engine: eclipseEngine, celestial_spire: celestialSpire },
  movers: { eclipse_engine: engineRings, celestial_spire: crownRings },
};

export { box };
