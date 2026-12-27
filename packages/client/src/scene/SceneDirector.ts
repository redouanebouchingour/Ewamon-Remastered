/**
 * SPEC §20.4.3 — SceneDirector: zone lifecycle and the battle framing on top of the renderer.
 *
 * loadZone: `zoneSpecFor(zone, harvestStateFor(id, flags))` → `renderer.loadZone`; the zone collider becomes the
 * prediction collider; static actors (NPCs present for the player's flags, trainers) are spawned from the spec; the
 * interactables (NPCs, trainers, pickups not yet taken, tablets, warps, and — Phase A — everything inside the town's
 * pockets: door warps, one league challenge per trainer at its hall `leaderAt`, gym trainers, switches, the shop
 * keeper / nurse / PC inside the shop and healer) are registered; the zone banner plays (§20.2.6 timing) and the zone
 * theme starts. Loads are serialised (a handover while loading waits). unloadZone despawns everything, disposes the
 * ZoneHandle, drops the audio stems' theme and clears remote buffers. Idempotent.
 * enterBattle: Pillar 7 — `camera.pushIn` 600 ms to the BattleSummary (x, z), `stage.dress(terrainFor(biome))`;
 * nothing is unloaded. exitBattle: `stage.undress(400)`, `camera.release(600)`; input returns after the camera settles.
 *
 * Pockets (Phase A): `updatePocket(x, z)` runs every fixed step (allocation-free unless the pocket changes). Entering a
 * pocket activates its hall (`interiors.setActive`), turns the camera down the hall axis (`setYawBase(pocket yaw)`,
 * heading 0, `setView`) and spawns the pocket's NPCs, gym trainers and league trainers; leaving restores the default
 * diagonal and the heading the player had outside, and despawns them. A battle whose arena lies on a pocket's floor
 * fights along the hall axis (no `pickBattleHeading`), dresses the stage inside the hall (`HallBounds`) and returns to
 * the pocket camera afterwards. Gates and switch tiles follow the player's flags (`GateSync`).
 *
 * Phase D10 obstacles: each Cut tree / Strength boulder is an interactable ('Cut the small tree' / 'Push the
 * boulder') until the player's `obstacle:<zone>:<id>` flag arrives; then the renderer swaps it (`ObstaclesHandle`)
 * and the prediction collider re-opens its stamped samples (`ObstacleSink.setObstacles`) — on load and on every flag
 * change, only when the cleared set changed.
 */
import { beatDoneFlag, beatEligible, storyDoubles, DEV_TEAM, DEV_TEAM_FRONT, UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, utopiaStarFlag, devTeamAwayRoll, devTeamFrontIn, devTeamIn, devTeamModels, foosballClubIn, getHeightfield, harvestStateFor, interiorAt, interiorsFor, obstacleAt, obstacleFlag, personLook, zone as zoneDef } from '@ewa/content';
import type { HarvestState, PlacedInterior, ZoneDef, ZoneId } from '@ewa/content';
import type { BattleFormat } from '@ewa/core';
import { BATTLER_SEPARATION, BATTLE_DISTANCE, BATTLE_PITCH, BATTLE_YAW_OFFSET, doorOf, fitCentre, headingYaw, trainerSlot } from '@ewa/render';
import type { CameraRig, NpcModelSpec, Renderer, Terrain, TerrainCollider, WeatherKind, ZoneHandle } from '@ewa/render';
import { itemInfo } from '../data/content';
import { setZoneBanner } from '../state/cards';
import { cacheInfo, isDreamZone } from '../data/dreamrift';
import { isRunFloor } from '../data/giantDen';
import type { AudioDirector } from '../audio/AudioDirector';
import { reverbKindFor } from '../audio/mixer';
import { PUSH_IN, RELEASE, UNDRESS_MS } from '../battle/constants';
import { surfacesOf, warmSurfaces } from './surfaceWarm';
import { HARVEST_LEVEL, withNeighbours, zoneSpecFor } from './zoneSpecFor';
import type { HudWriter } from './HudWriter';
import type { Interactable, InteractionTargets } from './interaction';
import { makeInteractable } from './interaction';
import { npcVisible } from './dialogue';
import type { GateBlockers } from './collider';
import { FloorIndex, GateSync, hallBoundsOf, interiorInteractables, leaderSpots, pocketActors, pocketYawDeg, refreshInteriorTargets } from './interiors';
import type { PocketActor } from './interiors';
import { partnerSpecies } from './PartnerViews';
import type { PartnerOwner } from './PartnerViews';
import { pickWildSpot } from './wildSpot';
import type { WildSpot } from './wildSpot';

/** `Renderer.npcModels` id of the foosball table, and the club's blocker id. */
export const FOOSBALL_TABLE_ID = 'foosball:table';
const FOOSBALL_BLOCKER = 'foosball';
/** Team Ewamon HQ's outside: its model handle and its ground groups' blocker ids (`<id>:<k>`) */
export const DEV_TEAM_FRONT_ID = 'ewa-hq:front';
const DEV_TEAM_FRONT_BLOCKER = 'ewa-hq-front';

/** §20.2.6 zone banner: 400 in, 2 000 hold, 400 out (the HUD draws it statically; hold only under reduced motion). */
export const BANNER_MS = 2800;

const TERRAIN: Readonly<Record<ZoneDef['biome'], Terrain>> = {
  grove: 'grove', cinder: 'cinder', salt: 'salt', storm: 'storm', marrow: 'marrow', vesper: 'vesper', forge: 'forge', sky: 'sky',
  capital: 'none', shrine: 'shrine', rift: 'rift',
};
export function terrainFor(biome: ZoneDef['biome']): Terrain {
  return TERRAIN[biome];
}

const DEG = Math.PI / 180;
/**
 * The battle look-at offset toward the camera from the arena centre. 0 since render Part 5 (T2): the battle camera
 * itself frames both battlers above the DOM panel's real height (`setBattleInsets`), where this 1.0 m shift used to
 * approximate it (and failed at the impact cue, audit M2-battle-5).
 */
export const FRAME_SHIFT_M = 0;
/** A trainer's battle pose: feet (x, z) and facing angle (the actor pool's atan2(dx, dz) convention). */
export interface TrainerPose { x: number; z: number; angle: number }
const _slot: [number, number] = [0, 0];
/**
 * Where trainer `side` stands while battle frame `bf` is dressed (render `trainerSlot`: beside and behind its own
 * battler, never before it), facing the other trainer. Allocation-free: writes `out`.
 */
export function trainerPose(bf: { readonly x: number; readonly z: number; readonly fx: number; readonly fz: number }, side: 0 | 1, out: TrainerPose): TrainerPose {
  const t = trainerSlot(bf.x, bf.z, bf.fx, bf.fz, side, _slot);
  out.x = t[0];
  out.z = t[1];
  const o = trainerSlot(bf.x, bf.z, bf.fx, bf.fz, side === 0 ? 1 : 0, _slot);
  out.angle = Math.atan2(o[0] - out.x, o[1] - out.z);
  return out;
}

/** A tree's crown reaches this far around its trunk blocker (m); the battle camera must not sit inside one. */
export const CANOPY_R = 2.8;
/**
 * Render's margin forest: the band `MARGIN_M` inside the heightfield edge (zone builder `ih = half − 16`) is dense
 * trees WITHOUT collider blockers, so it is scored from the zone size instead of `blocked`.
 */
export const MARGIN_M = 16;
/** The camera → battler line is above the crown base (~2.5 m of the camera's 5.6 m) for this first fraction. */
const CROWN_U = 0.55;
const RING = 8;

/**
 * Occluders between the battle camera and the arena for a diorama heading: prop blockers (trunks, houses, rocks)
 * sampled every 0.5 m on the ground lines from the camera's ground point to both battlers and the centre, plus crowns
 * over the upper part of those lines and at the camera — a trunk within CANOPY_R of the sample, or the blocker-free
 * margin forest (`half` = the heightfield's half size; Infinity skips it). Found live: the camera sat inside a crown at
 * a spawn beside the treeline although no trunk crossed the ground lines.
 */
export function arenaOcclusion(c: Pick<TerrainCollider, 'blocked'>, x: number, z: number, heading: number, half = Number.POSITIVE_INFINITY): number {
  const yaw = headingYaw(heading) + BATTLE_YAW_OFFSET * DEG;
  const horiz = BATTLE_DISTANCE * Math.cos(-BATTLE_PITCH * DEG);
  const fy = headingYaw(heading);
  const fx = -Math.sin(fy);
  const fz = -Math.cos(fy);
  // the push-in look-at sits FRAME_SHIFT_M toward the camera
  const camX = x - fx * FRAME_SHIFT_M + Math.sin(yaw) * horiz;
  const camZ = z - fz * FRAME_SHIFT_M + Math.cos(yaw) * horiz;
  const inner = half - MARGIN_M;
  const crown = (px: number, pz: number): number => {
    if (Math.max(Math.abs(px), Math.abs(pz)) > inner) return 2;
    if (c.blocked(px, pz)) return 1;
    for (let k = 0; k < RING; k++) {
      const a = (k / RING) * Math.PI * 2;
      if (c.blocked(px + Math.cos(a) * CANOPY_R, pz + Math.sin(a) * CANOPY_R)) return 1;
    }
    return 0;
  };
  let n = crown(camX, camZ) * 3;
  for (const along of [-BATTLER_SEPARATION / 2, 0, BATTLER_SEPARATION / 2]) {
    const tx = x + fx * along;
    const tz = z + fz * along;
    const len = Math.hypot(tx - camX, tz - camZ);
    const steps = Math.max(1, Math.ceil(len / 0.5));
    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const px = camX + (tx - camX) * u;
      const pz = camZ + (tz - camZ) * u;
      if (c.blocked(px, pz)) n++;
      if (u <= CROWN_U && i % 2 === 0) n += crown(px, pz);
    }
  }
  return n;
}

/** The least-occluded heading (ties keep the current one). */
export function pickBattleHeading(c: Pick<TerrainCollider, 'blocked'> | null, x: number, z: number, current: number, half = Number.POSITIVE_INFINITY): 0 | 1 | 2 | 3 {
  if (c === null) return (current & 3) as 0 | 1 | 2 | 3;
  let best = current & 3;
  let bestN = arenaOcclusion(c, x, z, best, half);
  for (const d of [1, 3, 2]) {
    if (bestN === 0) break;
    const h = (current + d) & 3;
    const n = arenaOcclusion(c, x, z, h, half);
    if (n < bestN) {
      best = h;
      bestN = n;
    }
  }
  return best as 0 | 1 | 2 | 3;
}

export interface SceneDirector {
  /** `focus`: where the player will stand (render T4 compiles what the first view there draws before resolving). */
  loadZone(id: ZoneId, harvestState: HarvestState, focus?: { readonly x: number; readonly z: number } | null, opts?: { /** in flat colours at once, its shaders behind it (render `sketch.ts`) */ readonly sketch?: boolean }): Promise<void>;
  /**
   * Handover (render `prepareZone`): builds and compiles `id` off the scene while the current zone stays up, so the
   * crossing's `loadZone(id, …)` adopts it. Resolves when it is compiled; a no-op on a renderer without it.
   */
  prepareZone(id: ZoneId, harvestState: HarvestState, focus?: { readonly x: number; readonly z: number } | null): Promise<void>;
  unloadZone(): void;
  /**
   * `yaw`: the hall battle axis from `battleStart` (null / absent outside a hall; the arena's pocket decides anyway).
   * `terrain`: the ring's dressing when no zone decides it (arena PvP: the stadium's own floor, 'none').
   */
  enterBattle(summary: {
    readonly battleId: string; readonly x: number; readonly z: number; readonly format: BattleFormat; readonly yaw?: number | null; readonly terrain?: Terrain;
  }): Promise<void>;
  exitBattle(): Promise<void>;
  setTimeOfDay(t: number): void;
  setWeather(w: WeatherKind): void;
  /** Honor shapes the world: the zone's shadow level 0..4 (outdoors only; a pocket renders none). */
  setShadow(level: number): void;
  /** Majin vs Tenjin seasons: the winning side's sky (Solenne, outdoors only); null clears it. */
  setSkyMood(mood: 'majin' | 'tenjin' | null): void;
  setHarvest(h: HarvestState): void;
  /**
   * A cutscene has the zone (SPEC §20.5.10): the server's light and weather and what the story's flags change wait, the last of
   * each, and land together when it lets go.
   */
  hold(on: boolean): void;
  /**
   * SPEC §20.5.12: the hall a cutscene is filmed in (null = outdoors), wherever the player stands; undefined gives the choice
   * back to the player's own spot.
   */
  filmIn(p: PlacedInterior | null | undefined): void;
  /** The hour runs on from `from` (a scene's) to the world's own over `ms`; `step` it every frame. */
  easeTime(from: number, ms: number): void;
  step(dtMs: number): void;
  readonly currentZone: ZoneId | null;
  // ---- additions ----
  readonly handle: ZoneHandle | null;
  readonly inBattle: boolean;
  /** arena centre + forward while a battle is dressed (the trainers stand at `trainerPose`) */
  readonly battleFrame: { readonly x: number; readonly z: number; readonly fx: number; readonly fz: number } | null;
  /** Re-evaluates NPC presence / pickups / gates / switch tiles for new flags (a restore beat, a pickup, a beaten gym trainer). */
  refreshFlags(flags: ReadonlySet<string>): void;
  /** Phase A: the pocket whose floor the player stands on (null outside); call after every step / warp / correction. */
  updatePocket(x: number, z: number): void;
  readonly pocket: PlacedInterior | null;
  /** Team Ewamon HQ: the member out on a kapsalon run this visit (content `devTeamAwayRoll`), else null. */
  readonly devTeamAway: string | null;
  /**
   * The rig's current yaw (radians), or null in first person (every hall wall stands); forwarded to `interiors.setView`
   * when it changed while a pocket is active.
   */
  syncView(yaw: number | null, eye?: { readonly x: number; readonly z: number }): void;
  /** The active pocket's actors (nameplates), [] outside. */
  readonly pocketActors: readonly PocketActor[];
  /**
   * One body per person: somebody who waits to talk and to fight on two spots shows on the one that counts now (the trainer's
   * until the fight is won, then the NPC's). Run after anything that unhides actors.
   */
  syncDoubles(): void;
  /** The other spot of such a person: nobody stands there. */
  isAside(id: string): boolean;
  /** True for an actor the director spawned (zone NPC / trainer, pocket NPC / trainer / leader). */
  isStaticActor(id: string): boolean;
  /** Phase B7: where a director actor stands when no battle restages it (the foe actor puts it back), else null. */
  staticPose(id: string): { readonly x: number; readonly z: number; readonly angle: number } | null;
  /** Every static actor (NPCs, trainers) with its spot — the breakdance makes the ones near the dancer hop along. */
  forEachStatic(visit: (id: string, x: number, z: number) => void): void;
}

export interface SceneDirectorDeps {
  readonly renderer: Renderer;
  readonly hud: HudWriter;
  readonly audio: AudioDirector;
  readonly targets: InteractionTargets;
  /** the other players in the room: they may be here before the zone is, and a load empties the targets */
  readonly players?: () => Iterable<Interactable>;
  readonly selfId: () => string;
  readonly flags: () => ReadonlySet<string>;
  readonly interactKey: () => string;
  /** the zone collider changed (prediction, spawns, remotes) */
  readonly onZone: (handle: ZoneHandle | null, zone: ZoneDef | null) => void;
  /** input lock around battles / camera travel */
  readonly setInputEnabled: (on: boolean) => void;
  /** accent type (gym beacon + arena ring colour) for the part-3 stage */
  readonly setAccentType: (t: ZoneDef['type']) => void;
  readonly reducedMotion: () => boolean;
  /** Phase A: the prediction collider's removable blockers (gates); read after `onZone` gave it the new zone. */
  readonly blockers?: () => GateBlockers | null;
  /** Phase B1: the legendary statics' billboards + interactables (`LegendaryViews`), synced on load / flags / unload. */
  /** bringing the colour back: true while the last wave is on its way, and the zone keeps its grey (RecolourViews) */
  readonly colourOnItsWay?: () => boolean;
  readonly legendaries?: () => { sync(zoneId: ZoneId | null, flags: ReadonlySet<string>): void } | null;
  /** Phase D10: the prediction collider's obstacle hook (read after `onZone` gave it the new zone). */
  readonly obstacles?: () => ObstacleSink | null;
  /** Team Ewamon HQ: the team's pets (`PocketPetViews`), synced on entering / leaving a pocket. */
  readonly pocketPets?: () => { sync(p: PlacedInterior | null): void } | null;
  /** Trainers' partners (`PartnerViews`): synced whenever the trainers standing in the world change. */
  readonly partners?: () => { sync(zoneId: ZoneId | null, owners: readonly PartnerOwner[]): void } | null;
  /** Ambient creatures (`AmbientCreatureViews`, content `ambientFor`): synced on load / flags / unload like the statics. */
  readonly ambient?: () => { sync(zoneId: ZoneId | null, flags: ReadonlySet<string>): void } | null;
  /** Team Ewamon HQ's kapsalon roll, once per visit (content `devTeamAwayRoll`); default Math.random */
  readonly random?: () => number;
}

/** Phase D10: what re-opens a cleared obstacle's stamped samples for prediction (the client `StepCollider`). */
export interface ObstacleSink {
  setObstacles(lookup: ((x: number, z: number) => string | null) | null, cleared: ReadonlySet<string>): void;
}

/** Phase D10: the ids of `zone`'s obstacles `flags` say the player cleared. */
/** Ewa Utopia's set pieces: every landmark, and each star stone this player has not taken. */
export function utopiaSetPieces(flags: ReadonlySet<string>): NpcModelSpec[] {
  return [
    ...UTOPIA_LANDMARKS.map((l) => ({ id: `utopia:${l.id}`, model: l.model, x: l.x, z: l.z, yaw: l.yaw, heightM: l.heightM, glow: true })),
    ...UTOPIA_STAR_STONES.filter((st) => !flags.has(utopiaStarFlag(st.n))).map((st) => ({ id: `utopia:star:${st.n}`, model: 'ulm_star_stone', x: st.x, z: st.z, yaw: 0, heightM: 0.9, glow: true })),
  ];
}

/**
 * The half extents (m, along the model's own x and z) of the part of a landmark that blocks the walk: its solid heart,
 * not its scattered rubble, flowers or the bowl it sits in. Landmarks a player should walk through or under are absent.
 */
const LANDMARK_FOOTPRINT: Readonly<Record<string, readonly [number, number]>> = {
  synthezoid: [2.4, 2.1], drone_throne: [2.6, 1.8], gravity_crater: [1.9, 1.9], sunlion_wreck: [1, 1],
  nine_tail_seal: [1.2, 1.2], cleaver_hill: [0.8, 0.4], five_leaf: [0.4, 0.4], split_lab: [2, 1.4],
  blindfold_watcher: [0.8, 0.8], skull_bunker: [2.2, 1.5],
};

function starsKey(flags: ReadonlySet<string>): string {
  return UTOPIA_STAR_STONES.map((st) => (flags.has(utopiaStarFlag(st.n)) ? '1' : '0')).join('');
}

export function clearedObstacles(zone: ZoneDef, flags: ReadonlySet<string>): ReadonlySet<string> {
  const out = new Set<string>();
  for (const o of zone.obstacles ?? []) if (flags.has(obstacleFlag(zone.id, o.id))) out.add(o.id);
  return out;
}

interface StaticActor { readonly id: string; readonly npc: boolean; readonly x: number; readonly z: number; readonly angle: number; readonly pocket: boolean }

type Heading = 0 | 1 | 2 | 3;
/** The rig as the director drives it (setYawBase is Phase A; a rig without it keeps the default diagonal). */
type Rig = CameraRig & { readonly headingIndex?: Heading };
function setYawBase(rig: Rig, deg: number | null): void {
  const f = (rig as Partial<CameraRig>).setYawBase;
  if (typeof f === 'function') f.call(rig, deg);
}
const DEG2RAD = Math.PI / 180;

export function createSceneDirector(d: SceneDirectorDeps): SceneDirector {
  let current: ZoneId | null = null;
  let def: ZoneDef | null = null;
  let handle: ZoneHandle | null = null;
  let loading: Promise<void> | null = null;
  let lastFlags: ReadonlySet<string> = new Set();
  /** Ewa Utopia: which star stones the placed set pieces leave out (`starsKey`) */
  let placedStars = '';
  let statics: StaticActor[] = [];
  let bannerTimer: ReturnType<typeof setTimeout> | null = null;
  let inBattle = false;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let harvest: HarvestState = 'intact';
  let battleFrame: { x: number; z: number; fx: number; fz: number } | null = null;
  let savedHeading: Heading | null = null;
  /** the pocket the current battle is fought in (hall axis), else null */
  let battleHall: PlacedInterior | null = null;
  let pocket: PlacedInterior | null = null;
  // Team Ewamon HQ's models stand in place of the zone's set (`placeDevTeam`)
  let placedDevTeam = false;
  // the member out on a kapsalon run this visit (rolled on entering, kept until leaving)
  let devTeamAway: string | null = null;
  let floors: FloorIndex | null = null;
  let outsideHeading: Heading | null = null;
  let viewYaw: number | null = Number.NaN;
  let eyeX = Number.NaN;
  let eyeZ = Number.NaN;
  let activeActors: PocketActor[] = [];
  let gates: GateSync | null = null;
  /** Phase D7: the zone's overworld weather (state.weather); interiors and battles render none */
  let overworldWeather: WeatherKind = 'none';
  /** honor shapes the world: the zone's shadow level (outdoors) */
  let overworldShadow = 0;
  /** Majin vs Tenjin seasons: the sky mood (outdoors) */
  let skyMood: 'majin' | 'tenjin' | null = null;
  /** Phase D10: the cleared-obstacle key last pushed (renderer + collider), '' = none */
  let obstacleKey: string | null = null;

  function syncObstacles(z: ZoneDef, flags: ReadonlySet<string>, force: boolean): void {
    if ((z.obstacles?.length ?? 0) === 0) return;
    const cleared = clearedObstacles(z, flags);
    const key = [...cleared].sort().join(',');
    if (!force && key === obstacleKey) return;
    obstacleKey = key;
    for (const o of z.obstacles!) handle?.obstacles?.setCleared(o.id, cleared.has(o.id));
    const h = getHeightfield(z.id);
    d.obstacles?.()?.setObstacles(cleared.size === 0 ? null : (x, zz) => obstacleAt(h, x, zz), cleared);
  }

  /** the spots of people who stand on another one now (`syncDoubles`) */
  let aside: ReadonlySet<string> = new Set();
  // a cutscene has the zone (`hold`): the newest light and flags that came meanwhile
  let held = false;
  let filming = false;
  let heldTime: number | null = null;
  let heldFlags: ReadonlySet<string> | null = null;
  let liveTime: number | null = null;
  let ease: { from: number; t: number; readonly ms: number } | null = null;

  function applyWeather(): void {
    if (held) return;
    if (!inBattle) d.renderer.setWeather(pocket === null ? overworldWeather : 'none');
    d.renderer.setShadow?.(pocket === null ? overworldShadow : 0);
    d.renderer.setSkyMood?.(pocket === null ? skyMood : null);
    d.renderer.setAmbient?.(pocket === null);   // render §10.7.8: the air's motes stay outdoors
  }

  function faceOrigin(x: number, z: number): number {
    return Math.atan2(-x, -z);
  }

  function spawnStatics(z: ZoneDef, flags: ReadonlySet<string>): void {
    for (const n of z.npcs) {
      if (!npcVisible(n, flags)) continue;
      spawnStatic(n.id, n.look, n.name, n.x, n.z, faceOrigin(n.x, n.z), true, false);
    }
    for (const t of z.trainers) spawnStatic(t.id, t.look, t.name, t.x, t.z, faceOrigin(t.x, t.z), false, false);
  }

  /**
   * The Mire Route foosball club (content `FOOSBALL_CLUB`): its rigged models play the table, and the table with the six
   * round it blocks the walk (client-side only, like a gate: prediction is stricter than the server, never looser).
   * Team Ewamon HQ's outside (content `DEV_TEAM_FRONT`) is the same kind of set piece in Mirevale, its bike rack and
   * bench blocking the same way.
   */
  function placeFoosballClub(id: ZoneId | null, flags: ReadonlySet<string> = lastFlags): void {
    const club = id === null ? null : foosballClubIn(id);
    const front = id === null ? null : devTeamFrontIn(id);
    placedStars = id === 'ewa_utopia' ? starsKey(flags) : '';
    d.renderer.npcModels?.set([
      // Ewa Utopia (content data/utopia.ts): the landmarks, and the star stones not yet taken; they glow
      ...(id === 'ewa_utopia' ? utopiaSetPieces(flags) : []),
      ...(club === null ? [] : [
        { id: FOOSBALL_TABLE_ID, ...club.table },
        ...club.players.map((p) => ({ id: p.trainer.id, model: p.model, x: p.x, z: p.z, yaw: p.yaw, heightM: p.heightM })),
      ]),
      // its string lights glow (the build's glow mask)
      ...(front === null ? [] : [{ id: DEV_TEAM_FRONT_ID, model: front.model, x: front.x, z: front.z, yaw: front.yaw, heightM: front.heightM, glow: true }]),
    ]);
    placedDevTeam = false;
    const b = d.blockers?.() ?? null;
    if (club !== null) b?.addBlocker(FOOSBALL_BLOCKER, club.solid);
    else b?.removeBlocker(FOOSBALL_BLOCKER);
    DEV_TEAM_FRONT.solids.forEach((s, i) => {
      if (front !== null) b?.addBlocker(`${DEV_TEAM_FRONT_BLOCKER}:${i}`, s);
      else b?.removeBlocker(`${DEV_TEAM_FRONT_BLOCKER}:${i}`);
    });
    // Ewa Utopia: the solid heart of each big landmark blocks the walk (client only, as the club's table)
    for (const l of UTOPIA_LANDMARKS) {
      const f = LANDMARK_FOOTPRINT[l.id];
      if (f === undefined) continue;
      if (id === 'ewa_utopia') b?.addBlocker(`utopia:lm:${l.id}`, { x: l.x, z: l.z, hw: f[0] + 0.35, hd: f[1] + 0.35, yaw: l.yaw });
      else b?.removeBlocker(`utopia:lm:${l.id}`);
    }
  }

  /**
   * Team Ewamon HQ (content `devTeamModels`): the desk and the four are placed while the player stands in the house
   * (the models are not tied to a pocket's visibility, and the halls are roofless) and the zone's set comes back on
   * leaving it. Their actors are never spawned (`pocketActors` skips NPCs with a model); talking is the client's.
   * Each visit rolls Mohaned's kapsalon run once (content `devTeamAwayRoll`): while he is out his model is not placed
   * and his "Talk to" is off.
   */
  function placeDevTeam(p: PlacedInterior | null): void {
    const inHouse = p !== null && devTeamIn(p.def.id) !== null;
    if (inHouse) {
      if (!placedDevTeam) devTeamAway = devTeamAwayRoll((d.random ?? Math.random)());
      d.renderer.npcModels?.set(devTeamModels(p.at, devTeamAway));
      placedDevTeam = true;
    } else {
      devTeamAway = null;
      if (placedDevTeam) placeFoosballClub(current);
    }
    for (const m of DEV_TEAM.members) {
      const e = d.targets.staticEntries().find((x) => x.id === m.npc.id);
      if (e !== undefined) e.enabled = m.npc.id !== devTeamAway;
    }
    d.pocketPets?.()?.sync(p);
  }

  function spawnStatic(id: string, look: string, name: string, x: number, z: number, angle: number, npc: boolean, inPocket: boolean): void {
    const actors = d.renderer.actors;
    actors.spawn(id, { look: personLook(look, name), name, guildTag: '', isLocal: false });
    actors.setTransform(id, x, z, angle, false, false);
    statics.push({ id, npc, x, z, angle, pocket: inPocket });
  }

  function syncDoubles(z: ZoneDef, flags: ReadonlySet<string>): void {
    // the one who fights stays in the ring until the battle is put away
    if (inBattle) return;
    const next = new Set<string>();
    for (const p of storyDoubles(z.id, new Set(z.npcs.map((n) => n.id)), new Set(z.trainers.map((t) => t.id)))) {
      const fights = beatEligible(p.beat, flags) && !flags.has(beatDoneFlag(p.beat.id));
      next.add(fights ? p.npcId : p.trainerId);
    }
    for (const id of aside) if (!next.has(id)) d.renderer.actors.setHidden?.(id, false);
    for (const id of next) d.renderer.actors.setHidden?.(id, true);
    const changed = next.size !== aside.size || [...next].some((id) => !aside.has(id));
    aside = next;
    for (const e of d.targets.staticEntries()) {
      if (next.has(e.id)) e.enabled = false;
      else if (e.kind === 'trainer' && !e.enabled) e.enabled = true;
    }
    if (changed) syncPartners();
  }

  function despawnStatics(): void {
    for (const s of statics) d.renderer.actors.despawn(s.id);
    statics = [];
    activeActors = [];
    syncPartners();
  }

  /** Every trainer standing now (zone + pocket) with its partner's species; NPCs and teamless trainers have none. */
  function syncPartners(): void {
    const sink = d.partners?.() ?? null;
    if (sink === null) return;
    const owners: PartnerOwner[] = [];
    if (current !== null) {
      for (const s of statics) {
        if (s.npc || aside.has(s.id)) continue;
        const species = partnerSpecies(current, s.id);
        if (species !== null) owners.push({ id: s.id, species, x: s.x, z: s.z, angle: s.angle });
      }
    }
    sink.sync(current, owners);
  }

  /** Puts every static actor back where it stands (a battle restaged the foe trainer behind its creature). */
  function restoreStatics(): void {
    for (const s of statics) d.renderer.actors.setTransform(s.id, s.x, s.z, s.angle, false, false);
  }

  // ---- pockets ------------------------------------------------------------------------------------------------

  function rig(): Rig {
    return d.renderer.camera as Rig;
  }

  function enterPocket(p: PlacedInterior): void {
    const c = rig();
    if (pocket === null) outsideHeading = c.headingIndex ?? 0;
    else leavePocketActors();
    pocket = p;
    handle?.interiors?.setActive(p.def.id);
    applyWeather();
    setYawBase(c, pocketYawDeg(p));
    c.setHeading(0);
    viewYaw = Number.NaN;
    director.syncView(pocketYawDeg(p) * DEG2RAD);
    const z = current;
    if (z === null) return;
    // the player's flags NOW (a greeting leader — Kirei until `wardens_met` — stands by them; `lastFlags` may still be
    // empty when the first pocket is entered before the first flag refresh)
    activeActors = pocketActors(z, p, d.flags());
    for (const a of activeActors) spawnStatic(a.id, a.look, a.name, a.x, a.z, a.angle, a.kind === 'npc', true);
    syncPartners();
    placeDevTeam(p);
  }

  function leavePocketActors(): void {
    const keep: StaticActor[] = [];
    for (const s of statics) {
      if (s.pocket) d.renderer.actors.despawn(s.id);
      else keep.push(s);
    }
    statics = keep;
    activeActors = [];
    syncPartners();
  }

  function leavePocket(): void {
    if (pocket === null) return;
    leavePocketActors();
    pocket = null;
    placeDevTeam(null);
    viewYaw = Number.NaN;
    handle?.interiors?.setActive(null);
    applyWeather();
    const c = rig();
    setYawBase(c, null);
    c.setHeading(outsideHeading ?? 0);
    outsideHeading = null;
  }

  function interactables(z: ZoneDef, flags: ReadonlySet<string>): Interactable[] {
    const key = d.interactKey();
    const out: Interactable[] = [];
    for (const n of z.npcs) {
      const e = makeInteractable(n.id, 'npc', n.x, n.z, 'Talk to', n.name, key);
      e.enabled = npcVisible(n, flags);
      out.push(e);
    }
    for (const t of z.trainers) out.push(makeInteractable(t.id, 'trainer', t.x, t.z, 'Challenge', t.name, key));
    for (const p of foosballClubIn(z.id)?.players ?? []) out.push(makeInteractable(p.trainer.id, 'trainer', p.x, p.z, 'Talk to', p.trainer.name, key));
    const dream = isDreamZone(z.id);
    for (const i of z.items) {
      // the Dreamrift: a floor's caches are touched, not picked up (crew-wide; their names are content's DREAM_CACHES)
      const e = dream
        ? makeInteractable(i.id, 'item', i.x, i.z, 'Touch', cacheInfo(i.item).name, key)
        : makeInteractable(i.id, 'item', i.x, i.z, 'Pick up', `${itemInfo(i.item).name}${i.qty > 1 ? ` ×${i.qty}` : ''}`, key);
      e.enabled = !flags.has(`item:${z.id}:${i.id}`);
      out.push(e);
    }
    for (const l of z.lore) out.push(makeInteractable(l.id, 'lore', l.x, l.z, 'Read', l.title, key));
    for (const w of z.warps) out.push(makeInteractable(w.id, 'warp', w.x, w.z, 'Enter', w.label, key));
    // Phase D10: Cut trees / Strength boulders until cleared
    for (const o of z.obstacles ?? []) {
      const e = makeInteractable(o.id, 'obstacle', o.x, o.z, o.kind === 'tree' ? 'Cut' : 'Push', o.kind === 'tree' ? 'the small tree' : 'the boulder', key);
      e.enabled = !flags.has(obstacleFlag(z.id, o.id));
      out.push(e);
    }
    // Phase A: league trainers, the shop counter and the healer live inside the town's pockets
    out.push(...interiorInteractables(z.id, flags, key));
    const spec = handleSpec;
    if (spec !== null) {
      const inside = new Set(interiorsFor(z.id).map((p) => p.def.building));
      for (const b of spec.buildings) {
        if (b.kind !== 'healer' && b.kind !== 'shop') continue;
        if (inside.has(b.id)) continue; // served by the keeper / nurse inside its pocket
        const door = doorOf(b);
        const x = door.x + door.nx * 1.2;
        const zz = door.z + door.nz * 1.2;
        out.push(makeInteractable(`${b.kind}:${b.id}`, b.kind, x, zz, b.kind === 'healer' ? 'Rest at' : 'Shop at', b.kind === 'healer' ? 'the healer' : 'the market stall', key));
      }
    }
    return out;
  }

  let handleSpec: ReturnType<typeof zoneSpecFor> | null = null;
  /** The latest `prepareZone`: only it goes on once its ground is laid out. */
  let preparing = 0;

  function playBanner(name: string): void {
    if (bannerTimer !== null) clearTimeout(bannerTimer);
    d.hud.setZoneName(name);
    setZoneBanner(true);
    bannerTimer = setTimeout(() => {
      bannerTimer = null;
      d.hud.setZoneName(null);
      setZoneBanner(false);
    }, BANNER_MS);
  }

  async function doLoad(id: ZoneId, h: HarvestState, focus: { readonly x: number; readonly z: number } | null, sketch: boolean): Promise<void> {
    const z = zoneDef(id);
    const spec = withNeighbours(zoneSpecFor(z, h), z);   // E3: the skirt continues into the linked zones
    // E3: a handover keeps the next zone's texture sets through the old zone's dispose (shared surfaces stay resident)
    if (handle !== null) d.renderer.prepareHandover?.(spec);
    preparing++;
    unload();
    handleSpec = spec;
    const zh = await d.renderer.loadZone(spec, { focus: focus ?? { x: z.spawn.x, z: z.spawn.z }, sketch });
    handle = zh;
    def = z;
    current = id;
    harvest = h;
    d.setAccentType(z.type);
    const flags = d.flags();
    spawnStatics(z, flags);
    syncPartners();
    d.targets.setStatics(interactables(z, flags));
    for (const p of d.players?.() ?? []) d.targets.addDynamic(p);
    d.onZone(zh, z);
    syncDoubles(z, flags);
    syncObstacles(z, flags, true);
    floors = new FloorIndex(interiorsFor(id));
    gates = new GateSync(id, d.blockers?.() ?? null);
    gates.sync(flags, zh.interiors);
    placeFoosballClub(id, flags);
    d.legendaries?.()?.sync(id, flags);
    d.ambient?.()?.sync(id, flags);
    // the Dreamrift: a floor's name is the title card's (it covered the load); no banner over the strip
    if (!isRunFloor(id)) playBanner(z.name);
    d.audio.setTheme(d.audio.themeFor(id, z.biome), 400);
    d.audio.setReverbZone(reverbKindFor(z.kind, z.biome));
    d.audio.setHarvested(h === 'harvested');
  }

  function unload(): void {
    if (handle === null && current === null) return;
    leavePocket();
    floors = null;
    gates = null;
    obstacleKey = null;
    despawnStatics();
    placeFoosballClub(null);
    d.legendaries?.()?.sync(null, lastFlags);
    d.ambient?.()?.sync(null, lastFlags);
    d.targets.clear();
    d.onZone(null, null);
    handle?.dispose();
    handle = null;
    handleSpec = null;
    current = null;
    def = null;
  }

  const director: SceneDirector = {
    get currentZone() {
      return current;
    },
    get handle() {
      return handle;
    },
    get inBattle() {
      return inBattle;
    },
    get battleFrame() {
      return battleFrame;
    },
    get pocket() {
      return pocket;
    },
    get devTeamAway() {
      return devTeamAway;
    },
    get pocketActors() {
      return activeActors;
    },

    prepareZone(id, h, focus = null) {
      if (id === current) return Promise.resolve();
      const z = zoneDef(id);
      const mine = ++preparing;
      // the ground first, a few ms a frame; a later prepare or the crossing itself takes over
      return warmSurfaces(surfacesOf(id), () => mine !== preparing || id === current).then((on) => (on ? d.renderer.prepareZone?.(withNeighbours(zoneSpecFor(z, h), z), { focus }) : undefined));
    },
    loadZone(id, h, focus = null, opts = {}) {
      const run = async (): Promise<void> => {
        if (loading !== null) await loading.catch(() => undefined);
        if (current === id && handle !== null) return;
        await doLoad(id, h, focus, opts.sketch === true);
      };
      const p = run().finally(() => {
        if (loading === p) loading = null;
      });
      loading = p;
      return p;
    },

    unloadZone() {
      unload();
    },

    async enterBattle(summary) {
      inBattle = true;
      if (settleTimer !== null) clearTimeout(settleTimer);
      d.setInputEnabled(false);
      const cam = rig();
      const cur = cam.headingIndex ?? 0;
      // Phase A: an arena on a pocket's floor fights along the hall axis (player by the door, foe toward the far end)
      const hall = def === null ? null : interiorAt(def.id, summary.x, summary.z);
      battleHall = hall;
      const wild = summary.format === 'wild';
      let spot: WildSpot | null = null;
      let fy: number;
      if (hall !== null) {
        savedHeading = cur;
        setYawBase(cam, pocketYawDeg(hall));
        cam.setHeading(0);
        fy = hall.at.yaw;
      } else {
        const half = def === null ? Number.POSITIVE_INFINITY : getHeightfield(def.id).size / 2;
        // a wild battle has no ring to level the ground: it takes the nearest spot that holds the two (wildSpot.ts)
        if (wild) spot = pickWildSpot(handle?.collider ?? null, summary.x, summary.z, cur, arenaOcclusion, half);
        const best = spot !== null ? spot.heading : pickBattleHeading(handle?.collider ?? null, summary.x, summary.z, cur, half);
        if (best !== cur) {
          savedHeading = cur;
          cam.setHeading(best);
        } else savedHeading = null;
        fy = headingYaw(best);
      }
      const fx = -Math.sin(fy);
      const fz = -Math.cos(fy);
      // in a hall the stage pulls the ring centre in to keep it on the floor (`fitCentre`): the trainers stand around that
      const from = spot ?? summary;
      const at = hall === null ? null : fitCentre(hallBoundsOf(hall), summary.x, summary.z, fy, [0, 0]);
      battleFrame = { x: at === null ? from.x : at[0], z: at === null ? from.z : at[1], fx, fz };
      cam.pushIn({ x: from.x - fx * FRAME_SHIFT_M, z: from.z - fz * FRAME_SHIFT_M }, PUSH_IN);
      const terrain = summary.terrain ?? terrainFor(def?.biome ?? 'grove');
      if (hall !== null) d.renderer.stage.dress({ x: summary.x, z: summary.z }, terrain, [d.selfId()], hallBoundsOf(hall), wild);
      else d.renderer.stage.dress({ x: from.x, z: from.z }, terrain, [d.selfId()], undefined, wild);
    },

    async exitBattle() {
      if (!inBattle) return;
      inBattle = false;
      battleFrame = null;
      d.renderer.stage.undress(UNDRESS_MS);
      const cam = rig();
      cam.release(RELEASE);
      if (battleHall !== null) {
        // back to the pocket camera (the hall axis and the heading the player had in it), not the town default
        setYawBase(cam, pocket === null ? null : pocketYawDeg(pocket));
        cam.setHeading(savedHeading ?? 0);
        viewYaw = Number.NaN;
      } else if (savedHeading !== null) cam.setHeading(savedHeading);
      battleHall = null;
      savedHeading = null;
      restoreStatics();
      if (def !== null) syncDoubles(def, d.flags());
      applyWeather();
      if (settleTimer !== null) clearTimeout(settleTimer);
      await new Promise<void>((resolve) => {
        settleTimer = setTimeout(() => {
          settleTimer = null;
          if (!inBattle) d.setInputEnabled(true);
          resolve();
        }, RELEASE);
      });
    },

    setTimeOfDay(t) {
      liveTime = t;
      if (held) { heldTime = t; return; }
      if (ease !== null) return;
      d.renderer.setTimeOfDay(t);
      d.audio.setNight(t);
    },

    setWeather(w) {
      overworldWeather = w;
      applyWeather();
    },

    setShadow(level) {
      if (level === overworldShadow) return;
      overworldShadow = level;
      applyWeather();
    },

    setSkyMood(mood) {
      if (mood === skyMood) return;
      skyMood = mood;
      applyWeather();
    },

    setHarvest(h) {
      if (h === harvest) return;
      harvest = h;
      d.renderer.setHarvestLevel(HARVEST_LEVEL[h]);
      d.audio.setHarvested(h === 'harvested');
    },

    easeTime(from, ms) {
      if (ms <= 0) return;
      // the world's hour may not be known yet (the opening ends before a room is joined): the scene's light stays until it is
      ease = { from, t: 0, ms };
      d.renderer.setTimeOfDay(from);
    },

    step(dt) {
      if (ease === null || liveTime === null) return;
      ease.t += dt;
      const x = Math.min(1, ease.t / ease.ms);
      // on through the day, never backwards: noon to night passes the evening
      // (a few hours back is a step back, not a whole night in between)
      const ahead = (((liveTime - ease.from) % 1) + 1) % 1;
      const on = ahead > 0.75 ? ahead - 1 : ahead;
      const k = x * x * (3 - 2 * x);
      d.renderer.setTimeOfDay((ease.from + on * k + 1) % 1);
      if (x < 1) return;
      ease = null;
      director.setTimeOfDay(liveTime);
    },

    hold(on) {
      if (on === held) return;
      held = on;
      if (on) ease = null;
      if (on) return;
      const t = heldTime ?? liveTime;
      const flags = heldFlags;
      heldTime = null;
      heldFlags = null;
      if (t !== null) director.setTimeOfDay(t);
      applyWeather();
      if (harvest !== null) d.renderer.setHarvestLevel(HARVEST_LEVEL[harvest]);
      if (flags !== null) director.refreshFlags(flags);
    },

    refreshFlags(flags) {
      if (held) { heldFlags = flags; return; }
      if (def === null) return;
      const z = def;
      // NPC presence
      const present = new Set(statics.filter((s) => s.npc).map((s) => s.id));
      for (const n of z.npcs) {
        const want = npcVisible(n, flags);
        if (want && !present.has(n.id)) {
          spawnStatic(n.id, n.look, n.name, n.x, n.z, faceOrigin(n.x, n.z), true, false);
        } else if (!want && present.has(n.id)) {
          d.renderer.actors.despawn(n.id);
          statics = statics.filter((s) => s.id !== n.id);
        }
      }
      for (const e of d.targets.staticEntries()) {
        if (e.kind === 'npc') {
          const n = z.npcs.find((x) => x.id === e.id);
          if (n !== undefined) e.enabled = npcVisible(n, flags);
        } else if (e.kind === 'item') {
          e.enabled = !flags.has(`item:${z.id}:${e.id}`);
        } else if (e.kind === 'obstacle') {
          e.enabled = !flags.has(obstacleFlag(z.id, e.id));
        }
      }
      syncDoubles(z, flags);
      syncObstacles(z, flags, false);
      refreshInteriorTargets(z.id, d.targets.staticEntries(), flags);
      lastFlags = flags;
      // Ewa Utopia: a taken star stone leaves the world
      if (z.id === 'ewa_utopia' && starsKey(flags) !== placedStars && !placedDevTeam) placeFoosballClub(z.id, flags);
      // a hall leader who greets until a story flag (Kirei in the league foyer) moves to her chamber once it is held
      for (const [id, at] of leaderSpots(z.id, flags)) {
        for (const e of d.targets.staticEntries()) if (e.kind === 'gym' && e.id === id) { e.x = at.x; e.z = at.z; }
        const k = statics.findIndex((s) => s.id === id);
        const st = statics[k];
        if (st !== undefined && (st.x !== at.x || st.z !== at.z)) {
          statics[k] = { ...st, x: at.x, z: at.z };
          d.renderer.actors.setTransform(id, at.x, at.z, st.angle, false, false);
        }
        activeActors = activeActors.map((a) => (a.id === id ? { ...a, x: at.x, z: at.z } : a));
      }
      syncPartners();
      gates?.sync(flags, handle?.interiors);
      d.legendaries?.()?.sync(z.id, flags);
      d.ambient?.()?.sync(z.id, flags);
      // the colour of a place that is whole again is still on its way over it: whoever sends it says when it is there
      if (d.colourOnItsWay?.() !== true) director.setHarvest(harvestStateFor(z.id, flags));
    },

    filmIn(p) {
      filming = p !== undefined;
      if (p === undefined || p?.def.id === pocket?.def.id) return;
      if (p === null) leavePocket();
      else enterPocket(p);
    },

    updatePocket(x, z) {
      // a battle holds the hall it is in, but a player who comes back into one (a reload, a lost line) has yet to enter it: without
      // this the fight stood under the trees of the knoll that covers a closed hall
      if (filming || floors === null || (inBattle && pocket !== null) || floors.size === 0) return;
      const p = floors.at(x, z);
      if (p === pocket) return;
      if (p === null) leavePocket();
      else enterPocket(p);
    },

    syncView(yaw, eye) {
      if (pocket === null || (yaw === viewYaw && (eye === undefined || (eye.x === eyeX && eye.z === eyeZ))) || (yaw !== null && !Number.isFinite(yaw))) return;
      viewYaw = yaw;
      if (eye !== undefined) { eyeX = eye.x; eyeZ = eye.z; }
      handle?.interiors?.setView(yaw, eye ?? null);
    },

    syncDoubles() {
      if (def !== null) syncDoubles(def, d.flags());
    },
    isAside: (id) => aside.has(id),

    isStaticActor(id) {
      for (const s of statics) if (s.id === id) return true;
      return false;
    },

    staticPose(id) {
      for (const s of statics) if (s.id === id) return { x: s.x, z: s.z, angle: s.angle };
      return null;
    },
    forEachStatic(visit) {
      for (const s of statics) visit(s.id, s.x, s.z);
    },
  };
  return director;
}
