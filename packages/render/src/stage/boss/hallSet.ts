/**
 * What a leader's hall puts round the ring (IMPLEMENTATION-NOTES "Leaders' halls"): one set piece per hall rule (core `hall.ts`),
 * built of the material library's own surfaces and moved by the rule, so the arena itself is the gauge. A set lives in the hall's
 * own frame: the origin on the ring's floor at its centre, -z toward the leader, +z toward the player, +x to the player's right.
 * The battle camera looks in from (+x, +z), so what a set wants seen stands in the (-x, -z) quarter, outside `RING.clearM`.
 *
 * A set is built hidden and compiled once (`BossStage.prepare`); from then on it moves through uniforms and transforms only.
 */
import { AdditiveBlending, DoubleSide, Mesh, MeshBasicNodeMaterial, NormalBlending, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Group, Material, UniformNode } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { forget } from '../../forget.js';
import { LAYERS } from '../../descriptors.js';
import type { MaterialLibrary } from '../../materials/library.js';
import type { SurfaceId } from '../../materials/surfaces.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../../sprites/overlayMrt.js';
import type { Parts } from '../../zone/geo.js';
import type { SequenceVfxRecipe } from '../vfx.js';

/** core `HallRuleKind` (render imports no core): the hall a set belongs to. */
export type HallKind = 'roots' | 'forge' | 'tide' | 'coils' | 'wall' | 'dark' | 'anvil' | 'wind' | 'ledger' | 'count' | 'echo' | 'hold';
export const HALL_KINDS: readonly HallKind[] = Object.freeze(['roots', 'forge', 'tide', 'coils', 'wall', 'dark', 'anvil', 'wind', 'ledger', 'count', 'echo', 'hold']);
/** core `HallCue`. */
export type HallCueKind = 'open' | 'step' | 'on' | 'off' | 'hit';

/** The ring and the room round it (m), as every set may count on them. */
export const RING = Object.freeze({
  /** the ring's floor and its curb's outer edge */
  floorM: 3.5, curbM: 3.85, curbY: 0.16,
  /** nothing solid of a set stands nearer the centre than this (the trainers' slots, the ropes and the lens keep the rest) */
  clearM: 5.1,
  /** the chamber: half its width to the benches, the back wall behind the leader */
  benchX: 7.6, backZ: -7.2,
});

/** Where a battler stands, in the hall's frame, and how big it is. */
export interface HallBody { readonly at: Vector3; radius: number; height: number; shown: boolean }

/** What a set may ask of the stage while it plays. */
export interface HallHost {
  /** the battler of `side` (0 = the player's) at field position `slot` */
  body(side: 0 | 1, slot?: 0 | 1): HallBody;
  /** particles at a point of the hall's frame */
  burst(r: SequenceVfxRecipe, x: number, y: number, z: number, ms?: number): void;
  shake(amp: number, ms: number): void;
  cheer(power: number): void;
  /** reduced effects: no flicker, no shake, nothing that sweeps the whole picture */
  readonly calm: boolean;
}

/** The rule's numbers now, as core counts them (`HallState`). */
export interface HallNow {
  readonly clock: number; readonly marks: readonly [number, number]; readonly hot: boolean;
  /** `count`: how many creatures either side has lost, and how many it came with */
  readonly lost?: readonly [number, number]; readonly of?: readonly [number, number];
  /** `echo`: the colour of the type that rang last (hex) */
  readonly color?: string | null;
}

/** One cue of the rule: `body` = the battler it touched. */
export interface HallBeat { readonly cue: HallCueKind; readonly n: number; readonly side: 0 | 1 | null; readonly slot: 0 | 1; readonly touched: 0 | 1 | null; readonly ms: number; /** the colour of the move's type (hex) */ readonly color?: string | null }

/** How a set wants the hall lit this frame; the stage eases toward it. Plain numbers, written in place. */
export interface HallLight {
  /** x the zone's exposure, and the vignette at least this; `day`: x again in full daylight (1 at night), so a hall has its own light at noon too */
  exposure: number; vignette: number; day: number;
  /** the two beacons over the ring: tinted by `tint` toward (r, g, b), at `gain` x their own */
  tint: number; r: number; g: number; b: number; gain: number;
}

export interface HallSet {
  readonly kind: HallKind;
  readonly root: Group;
  readonly light: HallLight;
  /** back to how it was built: a set is kept for the next fight, and nothing of the last one may stand on it (called as it rises, before `sync`) */
  reset(): void;
  /** the rule as it stands, without a beat (a battle rejoined, the end of a turn) */
  sync(now: HallNow): void;
  beat(b: HallBeat): void;
  /** per frame, scaled seconds. `up`: how far the set has risen (0..1). `power`: 0 the fight, 1 after the turning point, eased. */
  frame(dt: number, t: number, up: number, power: number): void;
  dispose(): void;
}

export interface HallBuild { readonly materials: MaterialLibrary; readonly host: HallHost }
export type HallFactory = (b: HallBuild) => HallSet;

export const lit = (over: Partial<HallLight> = {}): HallLight => ({ exposure: 0.86, vignette: 0.24, day: 0.85, tint: 0, r: 1, g: 1, b: 1, gain: 1, ...over });
export const uf = (name: string, v = 0): UniformNode<'float', number> => uniform(v).setName(name);
export const uv3 = (name: string, x = 0, y = 0, z = 0): UniformNode<'vec3', Vector3> => uniform(new Vector3(x, y, z)).setName(name);

/** Eases `v` toward `to` at `rate` per second. */
export const ease = (v: number, to: number, rate: number, dt: number): number => (Math.abs(to - v) < 1e-4 ? to : v + (to - v) * (1 - Math.exp(-rate * dt)));

/** The solid of `parts` with the library's materials (one draw per surface). */
export function solidOf(parts: Parts, name: string, lib: MaterialLibrary, cast = true): Mesh {
  const b = parts.build();
  const mats = b.surfaces.map((s: SurfaceId) => lib.get(s) as unknown as Material);
  void lib.preload(b.surfaces).catch(() => undefined);
  const m = new Mesh(b.geometry, mats.length === 1 ? mats[0]! : mats);
  m.name = `ewa:hall:${name}`;
  m.castShadow = cast;
  m.receiveShadow = true;
  if (cast) m.layers.enable(LAYERS.dynamicShadow);
  return m;
}

let serial = 0;
/** A see-through material of a set: its own program (two of one graph would share the first one's uniforms, `cinemaKit.ts`). */
export function veil(name: string, additive: boolean, facing = true): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  m.transparent = true;
  m.blending = additive ? AdditiveBlending : NormalBlending;
  m.depthWrite = false;
  m.side = DoubleSide;
  m.fog = false;
  m.mrtNode = overlayMrt(facing);
  m.alphaTest = OVERLAY_ALPHA_CUT;
  m.name = `ewa:hall-${name}`;
  m.userData = { ewaClass: 'fx' };
  const key = `ewa:hall:${++serial}`;
  m.customProgramCacheKey = () => key;
  return m;
}
/** Gives a material of its own a program of its own. */
export function ownProgram(m: Material): void { const key = `ewa:hall:${++serial}`; m.customProgramCacheKey = () => key; }

export function veilMesh(name: string, geo: BufferGeometry, mat: Material, order = 9): Mesh {
  const m = new Mesh(geo, mat);
  m.name = `ewa:hall:${name}`;
  m.frustumCulled = false;
  m.castShadow = false; m.receiveShadow = false;
  m.layers.set(LAYERS.fx);
  m.renderOrder = order;
  return m;
}

/** The library surfaces a set wears. */
export function surfacesOf(root: Group, lib: MaterialLibrary): readonly SurfaceId[] {
  const out = new Set<SurfaceId>();
  root.traverse((o) => {
    const m = (o as Mesh).material as Material | Material[] | undefined;
    for (const x of m === undefined ? [] : Array.isArray(m) ? m : [m]) { const d = lib.describe(x); if (d !== null) out.add(d.surface); }
  });
  return [...out];
}

/** Frees what a set built: its geometries, and its materials but for the library's. */
export function freeSet(root: Group, lib: MaterialLibrary): void {
  forget(root);   // what wears the library's materials has nothing else to say it by
  root.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh !== true) return;
    m.geometry.dispose();
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (lib.describe(x as never) === null) (x as Material).dispose();
  });
  root.removeFromParent();
}
