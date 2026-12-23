/**
 * What World3D lends a cutscene (SPEC §20.5.10), gathered in one place: the anchors, the cast's bodies, the empty set, the held
 * world. World3D builds one per renderer, calls `frame` before each render and asks `active` where it would move the player.
 */
import { LEAGUE, ZONES, personLook, seatCrowd, zone as zoneDef } from '@ewa/content';
import type { CastMember, SceneDef, ZoneId } from '@ewa/content';
import { SCENE, SCENE_ACTOR_PREFIX } from '@ewa/render';
import type { CastBody, Part3, Renderer, SpriteDescriptor, WeatherKind } from '@ewa/render';
import type { AudioDirector } from '../audio/AudioDirector';
import { species } from '../data/content';
import { markSeen } from '../cutscene/seen';
import { loadVoiceIndex } from '../cutscene/voiceIndex';
import { CutsceneDirector } from './CutsceneDirector';
import type { CutsceneDeps, CutsceneEnd, CutsceneOptions, Frame } from './CutsceneDirector';
import { createCutsceneAudio } from './cutsceneAudio';
import type { SceneDirector } from './SceneDirector';

/** Other players, their creatures and the wild stand aside within this of the set (m). */
const CLEAR_M = 30;
/** The light runs on to the world's own hour over this, after a scene. */
const TIME_BACK_MS = 2600;
/** People are 1.70 to 1.85 m tall with their hair. */
const PERSON_M = 1.75;

export interface CutsceneHostDeps extends Pick<CutsceneDeps, 'setInputEnabled' | 'inputAfter' | 'setHudVisible' | 'hudVisible' | 'tellServer' | 'reduced'> {
  readonly renderer: Renderer;
  readonly part3: Part3;
  readonly audio: AudioDirector;
  readonly director: SceneDirector;
  selfId(): string;
  selfPose(): { readonly x: number; readonly z: number; readonly angle: number };
  descriptor(speciesId: string, key: string): SpriteDescriptor | null;
  /** the wild creatures and everyone's followers step out of the picture */
  setCreaturesShown(on: boolean): void;
}

export interface CutsceneHost {
  /** Plays a scene and remembers that it was seen (played or skipped). */
  play(def: SceneDef, o?: CutsceneOptions): Promise<CutsceneEnd>;
  readonly scenes: CutsceneDirector;
  frame(dtRealMs: number): void;
}

export function createCutsceneHost(d: CutsceneHostDeps): CutsceneHost {
  void loadVoiceIndex();
  void d.part3.actors.preloadLooks([]);   // the shared acting clips
  let cleared: { readonly npcs: ReadonlySet<string>; readonly x: number; readonly z: number } | null = null;
  const hidden = new Set<string>();
  const feet = d.part3.rig.focus.clone();
  let set = { x: 0, z: 0 };
  /** the look last given to the renderer (null: the zone's own) */
  let look: 0 | 1 | 2 | null = null;
  /** the hour the scene last asked for (null: the world's own) */
  let hour: number | null = null;

  /** Every frame: whoever walks up meanwhile is hidden too. */
  const sweep = (): void => {
    if (cleared === null) return;
    const c = cleared;
    const self = d.selfId();
    d.part3.actors.forEachLive((id) => {
      if (id === self || id.startsWith(SCENE_ACTOR_PREFIX) || hidden.has(id)) return;
      const own = d.director.isStaticActor(id);
      if (own && !c.npcs.has(id)) return;
      if (!own) {
        const at = d.part3.actors.feetOf(id, feet);
        if (at === null || Math.hypot(at.x - c.x, at.z - c.z) > CLEAR_M) return;
      }
      hidden.add(id);
    });
    // again each frame: a respawn or a new pose would show them
    for (const id of hidden) d.part3.actors.setHidden(id, true);
    d.part3.actors.setHidden(self, true);
  };

  const scenes = new CutsceneDirector({
    stage: d.part3.scenes,
    audio: createCutsceneAudio(d.audio),
    zoneId: () => d.director.currentZone,
    frameOf(a) {
      let f: Frame | null = null;
      if (a.kind === 'point') f = { x: a.x, z: a.z, yaw: a.yaw };
      else if (a.kind === 'player') { const p = d.selfPose(); f = { x: p.x, z: p.z, yaw: p.angle }; }
      else { const p = d.director.staticPose(a.kind === 'npc' ? a.id : a.leagueId); f = p === null ? null : { x: p.x, z: p.z, yaw: p.angle }; }
      if (f !== null) set = f;
      return f;
    },
    bodyOf(c) {
      switch (c.kind) {
        case 'person': {
          const look = c.look ?? lookOfNpc(d.director.currentZone, c.npc);
          if (look === null) return null;
          const worn = personLook(look, c.name);
          return { body: { kind: 'person', look: worn, name: c.name }, heightM: framed(d.part3.actors.sizeOf(worn)) };
        }
        case 'player': return { body: { kind: 'person', look: '', name: '', actorId: d.selfId() }, heightM: PERSON_M };
        case 'creature': {
          const sprite = d.descriptor(c.species, `scene:${c.id}`);
          return sprite === null ? null : { body: { kind: 'creature', sprite, scale: c.scale ?? 1 }, heightM: (species(c.species)?.heightM ?? 1) * (c.scale ?? 1) };
        }
        case 'prop': return { body: propBody(c), heightM: 1 };
        case 'crowd': return null;
      }
    },
    crowdOf: seatCrowd,
    clearSet(npcs, on) {
      if (on) { cleared = { npcs: new Set([...npcs, ...doublesOf(d.director.currentZone, npcs)]), x: set.x, z: set.z }; d.setCreaturesShown(false); sweep(); return; }
      cleared = null;
      for (const id of hidden) d.part3.actors.setHidden(id, false);
      hidden.clear();
      d.director.syncDoubles();
      d.part3.actors.setHidden(d.selfId(), false);
      d.setCreaturesShown(true);
    },
    hold: (on) => {
      look = null;
      d.renderer.setSceneMode?.(on);
      d.director.hold(on);
      if (!on && hour !== null) d.director.easeTime(hour, TIME_BACK_MS);
      hour = null;
    },
    env: {
      time: (t) => { hour = t; d.renderer.setTimeOfDay(t); },
      weather: (w) => d.renderer.setWeather(w as WeatherKind),
      grey: (level, under, x, z, radius) => {
        const done = !Number.isFinite(radius);
        const base = done ? level : under;
        if (base !== look) { look = base; d.renderer.setHarvestLevel(base); }
        if (!done) d.renderer.setHarvestWave?.(level, x, z, radius);
      },
    },
    enterSet: () => Promise.resolve(false),
    setInputEnabled: (on) => d.setInputEnabled(on),
    inputAfter: () => d.inputAfter(),
    setHudVisible: (on) => d.setHudVisible(on),
    hudVisible: () => d.hudVisible(),
    tellServer: (on, id) => d.tellServer(on, id),
    reduced: () => d.reduced(),
    target: window,
    hidden: () => document.hidden,
  });
  return {
    scenes,
    async play(def, o) {
      const how = await scenes.play(def, o);
      if (how !== 'cancelled') void markSeen(def.id);
      return how;
    },
    frame(dt) {
      scenes.tick(dt);
      d.director.step(dt);
      sweep();
    },
  };
}

/** The trainers of the zone who are the same person as an NPC of the cast (Sable waits to talk and to fight, on two spots). */
function doublesOf(zoneId: ZoneId | null, npcs: readonly string[]): readonly string[] {
  if (zoneId === null) return [];
  const z = zoneDef(zoneId);
  const bare = (name: string): string => name.replace(/^(Assessor|Bursar|Comptroller|Prof\.|Captain) /, '');
  const names = new Set(z.npcs.filter((n) => npcs.includes(n.id)).map((n) => bare(n.name)));
  return z.trainers.filter((t) => names.has(bare(t.name))).map((t) => t.id);
}

/** The height that puts a scene's `head` at the eyes: hats and hair would lift the frame off a child's or a captain's face. */
function framed(size: { readonly eyeM: number } | null): number {
  return size === null ? PERSON_M : size.eyeM / SCENE.head;
}

/** A set piece as render places it: on the ground, in a hand, or on a part of another. */
export function propBody(c: Extract<CastMember, { kind: 'prop' }>): CastBody {
  return {
    kind: 'prop', model: c.model, scale: c.scale ?? 1,
    ...(c.held !== undefined ? { held: { by: c.held.by, left: c.held.hand === 'left', at: c.at, yaw: c.yaw, tilt: c.held.tilt ?? 0 } } : {}),
    ...(c.on !== undefined ? { on: c.on } : {}),
  };
}

/** The look the game gives a person of the zone or the league. */
function lookOfNpc(zoneId: ZoneId | null, npc: string | undefined): string | null {
  if (npc === undefined) return null;
  const own = zoneId === null ? undefined : zoneDef(zoneId).npcs.find((n) => n.id === npc);
  return own?.look ?? ZONES.flatMap((z) => z.npcs).find((n) => n.id === npc)?.look ?? LEAGUE.find((l) => l.id === npc)?.look ?? null;
}
