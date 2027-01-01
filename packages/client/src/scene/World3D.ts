/**
 * SPEC §20.4.2 — World3D: the one scene instance behind GameCanvas (registered with `setWorldFactory`).
 *
 * tick(now), every animation frame: (1) `input.sample()`; (2) per fixed 16.667 ms step (max 4, remainder carried):
 * `input.step` (prediction), `remotes.step`, interaction targeting, `battle.player.step`, `audio.step`; then the
 * local avatar transform; (3) `hudWriter.flush()` — dirty fields only; (4) ONE `renderer.frame(frameDt)`. While the
 * tab is hidden the loop is a 250 ms `setTimeout` stepping the simulation without rendering. Nothing in tick writes a
 * Zustand store except `ui.fps` at 1 Hz in dev builds (the battle's phase / log writes are deferred off the tick).
 *
 * Boot (§20.10.3, IMPLEMENTATION-NOTES part 2 W1): the world subscribes to the WorldSession at construction (a
 * battleResync on rejoin, chat and room changes are never lost while the renderer compiles), then creates the
 * renderer (≈ 16 s synchronous shader warm-up on the dev iGPU — the DOM world-boot overlay says so before the main
 * thread blocks), reads the creature manifest, binds the zone's atlases with a real byte bar, builds the zone and
 * reveals the canvas on its first rendered frame (`performance.mark('ewa:first-frame')`). Phase 5 (hero materials)
 * starts after that, never awaited.
 *
 * Phase D8–D11 world systems: prediction surfs where the server would let it (HM Surf held, the zone's water not lava,
 * not riding — `StepCollider.setSurf`, every fixed step); a 'fish' target rides the first water sample ahead of a
 * player holding the Old Rod, and E on it runs the `FishingController` prompt (a landed bite sends `fish { angle }`);
 * Cut / Strength obstacles are pre-checked against the bag and party before the interact goes out; the bike key mounts
 * the bicycle when owned, outdoors and on land, and it folds itself in a hall or when the item is gone.
 *
 * Creature textures (client IMPLEMENTATION-NOTES "Creature textures"): every creature atlas has an owner that releases
 * it: the zone holds its static set and the party's static atlases for its life, every view (spawn, legendary static,
 * raid den, battle slot, evolution) leases the ONE side it shows, and `CreatureTextures` releases what nothing shows
 * after a grace period, under a creature-texture budget.
 *
 * Arena PvP (client IMPLEMENTATION-NOTES "Arena PvP"): while the session is in an arena room (`WorldSession.onArena`)
 * the zone is unloaded, render's stadium backdrop (`arenaBackdrop.ts`, sky only without it) stands in as the zone root,
 * the local trainer stands at the near trainer slot of a ring at the origin and the normal battle view plays the
 * arena's battle there (`battleStart` x = z = 0); the opponent trainer is a temporary stand-in with their look. Back
 * to the world, the backdrop goes and the zone room's `enterZone` loads the zone under the boot overlay as a handover.
 */
import { getStateCallbacks } from '@colyseus/sdk';
import { Group, Vector3 } from 'three/webgpu';
import { BIKE_ITEM, BODIES, FLIGHT, canFlySpecies, canRideSpecies, fieldLead, regionMapOf, hasTrails, onTrail, HOLLOWED_FLAG, POSTGAME_FLAG, SHADOW_MAX, devTeamBanter, devTeamIn, devTeamMember, devTeamModels, foosballClubIn, foosballPlayer, harvestStateFor, interiorNpcs, interiorTrainers, interiorsFor, obstacleRefusal, obstacleRefusalText, shadowNotice, zone as zoneDef } from '@ewa/content';
import type { BadgeId, DevTeamModel, ZoneDef, ZoneId } from '@ewa/content';
import type { BattleState, CreatureInstance } from '@ewa/core';
import { isFallen } from '@ewa/content';
import { DREAMRIFT_FLOORS, EMOTE_BREAKDANCE, EMOTE_MAX, FISH_REACH_M, SPECTATE_RANGE_M, WILD_MODES, WILD_TIERS, emoteLengthMs } from '@ewa/protocol';
import type { PlayerState, ServerMessage, ServerMessageOf, SpawnState, WatchEvent, ZoneState } from '@ewa/protocol';
import { ACTOR_POOL_SIZE, GIANT_GROW_MS, INTERIOR_SIZE, createRenderer, edgePoint, headingYaw, part3Of } from '@ewa/render';
import type { CompileProgress, DetailDistance as RenderDetailDistance, EmoteId, FollowerPool, GraphicsQuality, Renderer, TypeName, VfxId, WeatherKind, ZoneHandle } from '@ewa/render';
import { createAudioDirector } from '../audio/AudioDirector';
import { WorldSound } from '../audio/worldSound';
import type { HereFrame } from '../audio/worldSound';
import { CATCH_BEATS } from '@ewa/protocol';
import type { AudioDirector } from '../audio/AudioDirector';
import { loadAudioManifest, validateAudioManifest } from '../audio/manifest';
import { setEvolutionPlayer } from '../app/evolution';
import { setHatchPlayer } from '../app/hatch';
import { navigateTo } from '../app/navigation';
import { getWorldBoot, setWorldBoot } from '../app/bootProgress';
import { battlePanelTop, onBattlePanelTop } from '../battle/panelInset';
import { filmsFor } from '../battle/films';
import { createBattleController } from '../battle/BattleController';
import { createCommentator } from '../battle/commentator';
import { createBattleLogger, teeCommentary } from '../state/professor';
import { useDaycareStore } from '../state/daycare';
import { createBuddyLogger, resetBuddyAmbient, setBubbleAnchor, setBuddyPlace, stepBuddyAmbient, uiBusy, useBuddyBubbleStore, useBuddyTalkStore } from '../state/buddy';
import { bubbleAnchor, buddySnapshot, pageAnchor } from './buddyWatch';
import { BANTER_NEAR_M, DEV_TEAM_BANTER_REST_MS, clearBanterLine, createBanterClock, setBanterAnchor, showBanterLine } from '../state/foosballBanter';
import { PocketPetViews } from './PocketPetViews';
import { PartnerViews } from './PartnerViews';
import { AmbientCreatureViews } from './AmbientCreatureViews';
import { TownsfolkViews } from './TownsfolkViews';
import type { FolkFrame } from './TownsfolkViews';
import type { LifeEnv } from './creatureLife';
import { WildLifeViews } from './wild/WildLifeViews';
import type { WildFrame } from './wild/WildLifeViews';
import { ARRIVAL, ArrivalShot, arrivalDue, arrivalSeen, clearSky, useArrivalStore } from './arrivalShot';
import { markSight, seenSights, tellNoise } from './wild/memory';
import { STANDING_NEAR_M } from './standingCreature';
import type { StandingDeps } from './standingCreature';
import type { BattleController, BattleView } from '../battle/BattleController';
import { setBattleActions } from '../battle/controllerRef';
import { foeIdentity, isTowerFoe } from '../battle/foe';
import { STEP_MS } from '../battle/constants';
import { TIMELINE_SFX } from '../battle/timeline';
import { MOVE_ANIMS } from '../battle/moveAnims';
import { bandModels, battleModelOrder, battleSpriteIds, content, maxHpOf, move as moveDef, species as speciesDef, wornForm } from '../data/content';
import { RaidCompanions } from './raidCompanions';
import { apiFetch } from '../net/api';
import { reportFault } from '../net/crashReports';
import { getWorldSession } from '../net/WorldSession';
import type { WorldSession, ZoneRoom } from '../net/WorldSession';
import { onEffectiveSettings, getEffectiveSettings } from '../state/applySettings';
import { mayFlash } from '../battle/flashGuard';
import { setFlashGate } from '@ewa/render';
import { useArenaStore } from '../state/arena';
import { toast, useNotificationsStore } from '../state/notifications';
import { applyInventoryDelta, partyCanBattle, toInventoryDelta, useSessionStore } from '../state/session';
import { restOffer, teamOutTalk, wake } from '../world/rest';
import { useRealWeatherStore } from '../state/realWeather';
import { factionSkyFor } from './factionSky';
import { FRAME_CAP_UNLIMITED, useSettingsStore } from '../state/settings';
import { QualityJudge, chosenQuality, keepQuality } from './autoQuality';
import { surfacesOf, warmSurfaces } from './surfaceWarm';
import { FrameGovernor, slowRefreshes } from './frameGovernor';
import { FramePacer } from './framePacer';
import { setFishingActions, useFishingStore } from '../state/fishing';
import { setStrikeHook } from '../state/npcFx';
import { useReturnStore } from '../state/returnVisit';
import { useViewStore } from '../state/view';
import { useQuietHud } from '../state/quietHud';
import { drawRatio, safeSides, touchView } from '../touch/device';
import { setEmoteAction, type WheelEmote } from '../state/emotes';
import { noteTutorialEvent } from '../state/tutorial';
import { useUiStore } from '../state/ui';
import type { PlayerCardPayload } from '../state/ui';
import { menuOpen } from '../ui/overlays';
import { FONT, SIZE, TYPE_COLORS } from '../ui/tokens';
import { createAfterLines } from './afterLines';
import { createStepCollider } from './collider';
import type { StepCollider } from './collider';
import { withNeighbours, zoneSpecFor } from './zoneSpecFor';
import { openingFor, openingSaid, rematchFought, rematchPower } from '../state/rematches';
import { isReplayBattle } from '../battle/replayId';
import { beatDialogue, gymPlan, leagueBeaten, leagueLossDialogue, leaguePostDialogue, leagueSpeaker, npcPlan, rematchOfBattle, rematchOffer, storyFlagSet, trainerPlan } from './dialogue';
import type { DialogueLines, InteractPlan } from './dialogue';
import { HudWriter, partyStrip } from './HudWriter';
import type { HudNameplates } from './HudWriter';
import { askLook, askPartner, needsOpening, useOpeningStore } from '../cutscene/opening';
import { bindSceneStage } from '../cutscene/request';
import { useCutsceneStore } from '../cutscene/state';
import { noteVisit, welcomeBack } from '../cutscene/welcomeBack';
import { hasSeen, markSeen } from '../cutscene/seen';
import { cutsceneOpen } from '../cutscene/state';
import { createCutsceneHost } from './cutsceneHost';
import type { CutsceneHost } from './cutsceneHost';
import { createPhotoHost } from './photoHost';
import type { PhotoHost } from './photoHost';
import { closePhotoMode, photoOpen } from '../photo/state';
import type { PhotoShot } from '../photo/state';
import { albumKey, keepInAlbum } from '../photo/album';
import { COMPANION_PICTURES, pictureOf } from '@ewa/content';
import type { CompanionPicture } from '@ewa/content';
import { EvolutionDirector } from './EvolutionDirector';
import { HatchDirector, eggOnItsWay, onceDue } from './HatchDirector';
import { createInputCapture } from './input';
import { padWordFor } from '../pad/glyphs';
import type { InputCapture } from './input';
import { InteractionTargets, PLAYER_PREFIX, PLAYER_RANGE, makeInteractable } from './interaction';
import { SpectatorViews, WATCH_PREFIX } from './SpectatorViews';
import type { SpectatedBattle } from './SpectatorViews';
import { applyWatchEvents, watchLines, watchSideName } from '../battle/watchLines';
import { useWatchStore } from '../state/watch';
import type { Interactable } from './interaction';
import { FishingController } from './fishing';
import { pocketActorMax } from './interiors';
import { LocalPlayerController } from './LocalPlayerController';
import { RemoteInterpolator } from './RemoteInterpolator';
import { EMOTE_CHEER, EMOTE_SAD, FoeActor, foeSpecOf } from './foeActor';
import { createSceneDirector, trainerPose } from './SceneDirector';
import { TrainerApproach } from './trainerApproach';
import { RIVAL_ACTOR_ID, RivalExit, partingStand } from './rivalExit';
import { isRivalTrainer, rivalTrainerId } from '@ewa/content';
import { campOf, campSeat } from '@ewa/content';
import { BADGE_ORDER, ORBS, regionAt, utopiaCatchCap, utopiaLevel } from '@ewa/content';
import { calcMaxHp, catchOdds } from '@ewa/core';
import { ThrowDirector } from './throwDirector';
import type { RoamerInfo } from './throwDirector';
import { useThrowUiStore } from '../state/throwUi';
import type { UtopiaTier } from '@ewa/content';
import type { RivalView } from '@ewa/protocol';
import { partingLine, prewriteTaunt, rivalScene, sendWords, tauntLine, useRivalStore, writeParting } from '../state/rival';
import { noteZone } from '../state/rumours';
import { useDreamStore } from '../state/dreamrift';
import { useDenStore } from '../state/giantDen';
import { isDreamZone } from '../data/dreamrift';
import { isDenZone, isRunFloor } from '../data/giantDen';
import { publicDir } from '../data/publicUrl';
import { DREAM_ARRIVAL_M, DreamViews, dreamLook } from './DreamViews';
import type { RivalOutcome } from '../talk/rival';
import { NpcStrike, PlayerStrike } from './npcStrike';
import type { StrikeKind } from './npcStrike';
import type { TrainerPose } from './SceneDirector';
import type { SceneDirector } from './SceneDirector';
import { SpawnViews } from './SpawnViews';
import { FollowerViews } from './FollowerViews';
import { FieldPowerSystem } from './fieldPowers';
import { UpdraftViews } from './updrafts';
import { WindRoundViews } from './WindRoundViews';
import { RingForgeViews } from './RingForgeViews';
import { NightLineViews } from './NightLineViews';
import { HomewardViews } from './HomewardViews';
import { TaleViews } from './TaleViews';
import type { TaleFrame } from './TaleViews';
import { RecolourViews } from './RecolourViews';
import { noNotice, noticed } from '../state/tales';
import { Hop } from './hop';
import { CampViews } from './CampViews';
import { TraceViews } from './TraceViews';
import { GuildViews } from './GuildViews';
import { heardTogether, setWaveAction, useTogether } from '../state/together';
import { RoamerViews } from './RoamerViews';
import { CompanionViews, nearFire } from './CompanionViews';
import type { CompanionDeps, CompanionFrame } from './CompanionViews';
import { CompanyViews } from './CompanyViews';
import { PhotoTeam } from './PhotoTeam';
import type { CompanyDeps } from './CompanyViews';
import { DUSK_MS, dropLight, dusk, duskFalls, seenTime } from '../state/firstLight';
import { readCompanions, setSitDown, stageOf, useCompanionStore } from '../state/companions';
import { HOMEWARD_SCENE_ID, LAMPS_SCENE_ID, LINE_SCENE_ID, RECOLOUR, RECOLOUR_LAST, RING_SCENE_ID, ROUND, ROUND_SPINNER, colourFlag, colourSceneId, reachFromSpawn, recolourTalk, roundTalk } from '@ewa/content';
import { OPENING, OPENING_EXIT, arrivalViewAt, getHeightfield, glideAltitude, interiorAt, leagueHall, openingEnd, sceneDef, sceneForBeat, storyBeat, towerPosition, towerRule, towerWeek } from '@ewa/content';
import { rendererInternals } from '@ewa/render';
import { RaidDen, raidTargetId } from './RaidViews';
import { raidInfoOf } from '../battle/raid';
import { LegendaryViews, staticTargetId, visibleStatics } from './LegendaryViews';
import { auraOfSprite, createSpriteCatalog, loadCreatureManifest } from './spriteCatalog';
import { ARENA_FALLBACK, mountArenaBackdrop } from './arenaBackdrop';
import type { MountedBackdrop } from './arenaBackdrop';
import { DeviceRecovery } from './deviceRecovery';
import { arrivalOf, awaitArrival } from './arrival';
import { pickPrepare, prepareCandidates } from './handoverPrepare';
import { fetchIntoCache, neighbourPrefetchPlan, runPrefetch } from './prefetch';
import type { PrefetchToken } from './prefetch';
import type { SpriteCatalog } from './spriteCatalog';
import { BattleSprites, CreatureTextures, NO_LEASE, creatureBudget } from './creatureTextures';
import type { AtlasHold, CreatureSide, SpriteLease } from './creatureTextures';
import { worldHint } from './worldHost';
import type { WorldInstance } from './worldHost';

/** NPC talk's kick: a short run away from the NPC (~1.5 m at run speed), through the real prediction and wire. */
const KICK_SHOVE_MS = 260;

/** First-person view: radians of turn per CSS px of left-button drag, the starting pitch and the pitch clamp. */
const LOOK_RAD_PER_PX = 0.0042;
const FP_START_PITCH = -0.12;
const FP_PITCH_MAX = 1.35;

/** The emote wheel's dances (the breakdance, whip / nae nae) and how far (m) from the dancer the villagers hop along. */
const WHIP_EMOTE = 10;
/** The whip / nae nae's song, heard from the dancer and from anyone within DANCE_ALONG_M of one. */
const WHIP_SFX = 'emote_whip_nae_nae';
const DANCE_ALONG_M = 30;
/** The high five's slap lands this long after it starts (render `SILLY.highFive.slapEnd`). */
const HIGH_FIVE_SLAP_MS = 520;

const MAX_STEPS = 4;
const NO_ITEMS: Readonly<Record<string, number>> = Object.freeze({});
const HIDDEN_STEP_MS = 250;
/**
 * Handover (render `prepareZone`): near a linked edge, or a few seconds from it at the player's speed
 * (`handoverPrepare.ts`), the linked zone is built and compiled off the scene, so the crossing adopts it instead of
 * building and compiling it then. Checked every `PREPARE_CHECK_STEPS` fixed steps.
 */
const PREPARE_CHECK_STEPS = 15;
const OPPOSITE_DIR = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
const NAMEPLATE_MS = 500;
/** how long the camera takes from a returning player's face to the game's view */
const WELCOME_MS = 3200;
const DEV_MS = 1000;
/** actor-pool budget: statics + the local avatar + the 6 arena spectators come first (render §10.7.6: 48 rigs) */
const SPECTATOR_RIGS = 6;
/** The longest a loaded zone waits for its townsfolk's bodies (ms). */
const FOLK_WAIT_MS = 1200;

export interface World3D extends WorldInstance {
  readonly renderer: Renderer;
  readonly director: SceneDirector;
  readonly input: LocalPlayerController;
  readonly remotes: RemoteInterpolator;
  readonly battle: BattleController;
  readonly audio: AudioDirector;
  readonly hudWriter: HudWriter;
  tick(nowMs: number): void;
}

/**
 * The render look id for a player body: `<look>` or `<look>:<palette>`; `people.json` lists every BODIES palette variant as
 * its own look (render §10.7.7); an unknown palette falls back to the base look.
 */
function lookOf(body: string): string {
  const def = BODIES.find((b) => b.id === body);
  if (!def) return 'casual_male';
  return def.palette ? `${def.look}:${def.palette}` : def.look;
}

function devBuild(): boolean {
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  return Boolean(env?.DEV) || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('dev') === '1');
}

/**
 * Resolves once the GPU finished every GL command issued so far (the WebGL2 stand-in for `onSubmittedWorkDone`). A fence's
 * status only updates between tasks, so it is polled through posted messages; a lost context (status null) counts as done.
 */
function glFenceDone(gl: WebGL2RenderingContext): Promise<void> {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (sync === null || typeof MessageChannel === 'undefined') return Promise.resolve();
  gl.flush();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (): void => {
      const status = gl.isContextLost() ? null : (gl.getSyncParameter(sync, gl.SYNC_STATUS) as GLenum | null);
      if (status === gl.UNSIGNALED) {
        channel.port2.postMessage(0);
        return;
      }
      if (!gl.isContextLost()) gl.deleteSync(sync);
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });
}

const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

/** The guide's pin hangs this high over its goal: above a person's nameplate. */
const GUIDE_PIN_M = 2.9;

class World implements World3D {
  renderer!: Renderer;
  director!: SceneDirector;
  readonly input: LocalPlayerController;
  readonly remotes: RemoteInterpolator;
  readonly battle: BattleController;
  readonly audio: AudioDirector;
  readonly hudWriter = new HudWriter(null, false);
  private readonly trainerAt: TrainerPose = { x: 0, z: 0, angle: 0 };
  /** trainer sight: the spotting trainer's "!" and walk-up (created with the renderer), and the no-battle fallback */
  private approach: TrainerApproach | null = null;
  /** a recurring rival: its actor for the walk-up and the parting line (state/rival.ts, talk/rival.ts) */
  private rivalActor: RivalExit | null = null;
  /** NPC talk: an NPC's slap / kick lunge (`scene/npcStrike.ts`) */
  private strikeFx: NpcStrike | null = null;
  /** NPC talk: the player's slap / kick at the NPC (H / K in the dialogue) */
  private playerStrikeFx: PlayerStrike | null = null;
  /** First-person view (`state/view.ts`): on this frame, and the look (diorama yaw convention, pitch in radians) */
  private fpOn = false;
  private readonly fpView = { yaw: 0, pitch: FP_START_PITCH };
  private approachTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly targets: InteractionTargets;
  private readonly ws: WorldSession = getWorldSession();
  private readonly capture: InputCapture;
  private catalog: SpriteCatalog | null = null;
  /**
   * Giant raids: the other trainers' creatures at stage {0, 1..3} from `RaidState.seats`, and their turns from
   * `raidFeed` (scene/raidCompanions.ts). Bound to the stage while the renderer is up.
   */
  private readonly companions = new RaidCompanions({
    setBattler: (ref, look, key) => {
      const r = this.ready ? this.renderer : null;
      const cat = this.catalog;
      if (r === null || look === null || cat === null) {
        r?.stage.setBattler(ref, null);
        this.battleSprites.set(ref, null);
        return;
      }
      const spriteId = look.form !== '' ? `${look.species}_${look.form}` : undefined;
      this.battleSprites.set(ref, spriteId ?? look.species);
      r.stage.setBattler(ref, cat.descriptor(look.species, key, false, look.shiny, spriteId));
    },
    setGiant: (ref, on) => { if (this.ready) this.renderer.stage.setGiant?.(ref, on, GIANT_GROW_MS); },
    setPose: (ref, pose, ms) => { if (this.ready) this.renderer.stage.setPose(ref, pose, ms); },
    vfx: (id, from, to, ms, type) => { if (this.ready) this.renderer.stage.vfx(id as VfxId, from, to, ms, type as TypeName | undefined); },
    moveType: (id) => moveDef(id)?.type ?? null,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  });
  private spawns: SpawnViews | null = null;
  /** Phase B1: legendary statics (the director syncs them on load / flags / unload) */
  /** the season's roamer: this trainer's own trail of it */
  private roamer: RoamerViews | null = null;
  private legendaries: LegendaryViews | null = null;
  /** Phase C1: the open raid's den (synced from the patch handler) */
  private raidDen: RaidDen | null = null;
  /** the last `state.raid` id / phase / hpPct seen by the patch handler (no allocation per patch) */
  private raidSeenId = '';
  private raidSeenPhase = -1;
  private raidSeenHp = -1;
  private readonly clientGroupName = 'ewa:client-creatures';
  private ready = false;
  private running = false;
  private disposed = false;
  private raf = 0;
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null;
  private last = -1;
  /** graphics.frameCap: which rAF callbacks draw (every n-th display refresh, evenly spaced; `framePacer.ts`) */
  private readonly pacer = new FramePacer();
  /** graphics.frameCap unlimited: frames are posted through a MessageChannel instead of rAF (see `scheduleUnlimited`) */
  private readonly unlimitedChannel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
  /** graphics.frameCap unlimited: the previous frame's `onSubmittedWorkDone` (two frames in flight, see `scheduleUnlimited`) */
  private prevWorkDone: Promise<void> | null = null;
  /** bumped whenever the loop is stopped or re-scheduled, so a frame posted before it is dropped */
  private loopGen = 0;
  private acc = 0;
  private firstFrame = false;
  private zoneLoaded = false;
  /** a handover's zone is loading: the boot overlay is back until its first frame (render T4 phase 1) */
  private awaitingZoneFrame = false;
  private room: ZoneRoom | null = null;
  private roomZone: ZoneId | null = null;
  private roomDisposers: (() => void)[] = [];
  private readonly offs: (() => void)[] = [];
  private nameplateLeft = 0;
  /**
   * Phase B7: the trainer at the far slot — a pvp foe's remote avatar, a restaged director actor (route / hall trainer,
   * league leader) or a temporary `battle:foe` actor with the content look (a story trainer fought from a beat).
   */
  private readonly foe = new FoeActor({
    actors: {
      spawn: (id, d) => this.ready && this.renderer.actors.spawn(id, d),
      setTransform: (id, x, z, a, m, r) => this.ready && this.renderer.actors.setTransform(id, x, z, a, m, r),
      setEmote: (id, n) => this.ready && this.renderer.actors.setEmote(id, n),
      despawn: (id) => this.ready && this.renderer.actors.despawn(id),
    },
    isStatic: (id) => this.ready && this.director.isStaticActor(id),
    isRemote: (id) => this.remotes.isSpawned(id),
    restPose: (id) => (this.ready ? this.director.staticPose(id) : null),
    playerLook: (id) => this.arenaFoeLook(id),
  });
  /** Arena PvP: the session is in an arena (the zone is unloaded; the stadium stands in) */
  private inArena = false;
  private backdrop: MountedBackdrop | null = null;
  /** the arena ring's frame (origin, facing the camera heading at entry): where the trainers stand before a battle */
  private readonly arenaFrame = { x: 0, z: 0, fx: 0, fz: -1 };
  /** dev: the arena scene's last events (debug().arena.trace) */
  private readonly arenaTrace: string[] = [];
  private traceArena(e: string): void {
    if (!this.dev) return;
    this.arenaTrace.push(`${Math.round(performance.now())} ${e}`);
    if (this.arenaTrace.length > 30) this.arenaTrace.shift();
  }
  /** the prediction collider of the loaded zone (gates are its removable blockers) */
  private stepCollider: StepCollider | null = null;
  /** what of all this is heard (audio/worldSound.ts) */
  private sound!: WorldSound;
  private readonly here: HereFrame = { x: 0, y: 0, z: 0, speed: 0, gait: 'foot', sneaking: false, hour: 12, weather: 'none', indoor: false, battle: null, harvested: false, still: false, camX: 0, camY: 0, camZ: 0, fx: 0, fy: 0, fz: -1 };
  private devLeft = 0;
  private devOn = false;
  private frames = 0;
  private frameMsSum = 0;
  private frameMsMax = 0;
  /** Settings › Graphics › Dynamic resolution: fewer pixels, or every second refresh, while frames miss the rate (scene/frameGovernor.ts) */
  private readonly governor = new FrameGovernor(touchView().touch);
  private gpuReadings = 0;
  private readonly periods = { fast: 1000 / 60, slow: 1000 / 30 };
  /** Settings › Graphics › Quality 'auto': what this machine turned out to be (scene/autoQuality.ts) */
  private readonly judge = new QualityJudge();
  private readonly dev = devBuild();
  /** creature atlas residency (built at boot with the sprite pool) */
  private textures: CreatureTextures | null = null;
  /** the loaded zone's static set (§20.10.3 phase 3), held for the zone's life */
  private zoneHold: AtlasHold | null = null;
  /** the party's static atlases, held with the zone */
  private partyHold: AtlasHold | null = null;
  /** the battle's team atlases and the side each stage slot shows */
  private readonly battleSprites = new BattleSprites(() => this.textures);
  /** the battle state the party strip shows while a battle is open (null = the session party) */
  private stripFrom: BattleState | null = null;
  private readonly selfTmp = { x: 0, z: 0 };
  /** watching battles: the rings of the battles near the player with their creatures (scene/SpectatorViews.ts) */
  private spectators: SpectatorViews | null = null;
  /** talking to other players: the remote players' `player` interactables, moved with their avatars each step */
  private readonly playerTargets = new Map<string, Interactable>();
  /** Other players riding the bicycle (`PlayerState.biking`, not in a battle): re-applied when the interpolator spawns them. */
  private readonly remoteBiking = new Set<string>();
  /** Ewa Utopia: other players riding their lead (`PlayerState.riding`, not in a battle); seated on it every frame. */
  private readonly remoteRiding = new Set<string>();
  private readonly movePlayerTarget = (id: string, x: number, z: number, info: { readonly inBattle: boolean }): void => {
    const t = this.playerTargets.get(id);
    if (t === undefined) return;
    t.x = x;
    t.z = z;
    // a fighter is watched, not talked to: the ring's Watch prompt stands there instead
    t.enabled = !info.inBattle;
  };
  private zone: ZoneDef | null = null;
  /** the beat whose lines the player already read before its interact was sent (its `storyBeat start` is no news) */
  private readBeat: string | null = null;
  /** a beat's `after` / a leader's `post` lines, waiting for the battle or the dialogue in front of them */
  private readonly afterLines = createAfterLines();
  /** §20.5.6 the evolution sequence (render's `stage.evolve` + the input lock), built at boot */
  private evolution: EvolutionDirector | null = null;
  /** an egg hatching on render's stage in the sky (`stage.hatch`), built at boot */
  private hatch: HatchDirector | null = null;
  /** an evolution or a hatch has the lens: no first person, no photo, nobody at the player's heels */
  private get staged(): boolean { return this.evolution?.active === true || this.hatch?.active === true; }
  /** §20.5.10 cutscenes: the director and what the world lends it, built with the renderer */
  private cutscenes: CutsceneHost | null = null;
  /** photo mode (client IMPLEMENTATION-NOTES), built with the renderer */
  private photo: PhotoHost | null = null;
  /** the opening stands in a zone no room was joined for (§20.5.11) */
  private openingStage = false;
  /** Phase D9: the Old Rod's prompt and the cast point it is offered at (kept on the water ahead, every fixed step) */
  private readonly fishing: FishingController;
  private readonly fishSpot: Interactable = makeInteractable('fish:spot', 'fish', 0, 0, 'Fish in', 'the water', this.keyLabel('interact'));
  /** followers (SPEC §3.18): every trainer's lead walking behind them (render's FollowerPool, fed from PlayerState.lead) */
  private followers: FollowerViews | null = null;
  /** followers with field powers: the lead's powers on this zone's spots, the glide rule, the light, the sense trails */
  private field: FieldPowerSystem | null = null;
  /** Ewa Utopia: the updraft columns and the flight being drawn */
  private updrafts: UpdraftViews | null = null;
  /** the bells of Skyrend: the poles, the perch and the flight */
  private bells: WindRoundViews | null = null;
  /** the ring anvil of Cinderhold */
  private rings: RingForgeViews | null = null;
  /** the night line of Stormrook */
  private wire: NightLineViews | null = null;
  /** the walk home in Vesperveil */
  private homeward: HomewardViews | null = null;
  private ringWorn = '';
  private readonly bellPose = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0 };
  /** Ewa Utopia: the aimed throw and every catch near the player (SPEC §30.3.10) */
  private throws: ThrowDirector | null = null;
  private readonly roamerScratch: RoamerInfo[] = [];
  private readonly scratchV = new Vector3();
  /** Ewa Utopia's free flight: the zoom stop before take-off (restored on landing; -1 = not flying) */
  private flightZoomFrom = -1;
  private windAt = 0;
  /** Ewa Utopia: other trainers in free flight, metres over the ground */
  private readonly remoteAlt = new Map<string, number>();
  /** camp bases: the route's travellers' camp (its fire's target, the render's banner and trophies, the camp store) */
  private readonly campViews: CampViews;
  /** traces: other trainers' fires and flowers */
  private readonly traceViews: TraceViews;
  private readonly guildViews: GuildViews;
  /** the Dreamrift: beaten echoes fade, taken caches go, the stair's words (a dream floor only) */
  private readonly dream: DreamViews;
  /**
   * the Dreamrift: a descent is known (the run's snapshot named the next floor) and its floor is not built yet — the
   * canvas keeps its last frame, so the server's move to the new spawn (a > 4 m snap) is never drawn on the old floor
   * before the title card covers it, whichever of the two arrives first
   */
  private dreamFreeze = false;
  /** render's actor lift (a glide carries the avatar along its arc) */
  private liftActor: ((id: string, m: number) => void) | null = null;
  /** the jump key's cosmetic hop (local only; its lift rides the same channel as a glide's) */
  private readonly hop = new Hop();
  private selfFollowerShown = true;
  /** LLM feature 6: the follower pool (its billboard anchors the lead's speech bubble) */
  private followerPool: Pick<FollowerPool, 'billboardOf' | 'setRidden' | 'seatOf' | 'seatWideOf' | 'positionOf' | 'setCarryLift' | 'dashTo' | 'face' | 'setHeel'> | null = null;
  private readonly bubbleVec = new Vector3();
  /** the foosball club's banter: which line shows (-1: none) */
  private readonly banterClock = createBanterClock();
  private banterLine = -1;
  /** Team Ewamon HQ's banter inside the house (same store and bubble), its models in world coordinates per pocket */
  private readonly teamBanterClock = createBanterClock(DEV_TEAM_BANTER_REST_MS);
  private teamBanterLine = -1;
  private teamModels: { readonly pocket: string; readonly away: string | null; readonly models: readonly DevTeamModel[] } | null = null;
  /** Team Ewamon HQ: each member's Ewamon beside their chair */
  private pocketPets: PocketPetViews | null = null;
  /** trainers' partners and league leaders' aces beside them (client "Creatures standing in the world") */
  private partners: PartnerViews | null = null;
  /** Ewamon living in the zone as dressing (content `ambientFor`) */
  private ambient: AmbientCreatureViews | null = null;
  /** the wild Ewamon that live on the routes (content `wildlifeFor`) */
  private wild: WildLifeViews | null = null;
  /** the first look over Ewa Utopia */
  private arrival: ArrivalShot | null = null;
  /** the people of the towns and roads who have no part in the story (content `townsfolkFor`) */
  private folk: TownsfolkViews | null = null;
  private tales: TaleViews | null = null;
  /** the places a Champion brings the colour back to */
  private recolour: RecolourViews | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.audio = createAudioDirector();
    this.sound = new WorldSound(this.audio, { height: (x, z) => this.stepCollider?.height(x, z) ?? 0, onWater: (x, z) => this.stepCollider?.onWater(x, z) ?? false });
    // nobody left to send out: a trainer is somebody to talk to, not a fight
    this.targets = new InteractionTargets((p) => this.hudWriter.setPrompt(p !== null && p.verb === 'Challenge' && restOffer() !== null ? { ...p, verb: 'Talk to' } : p));
    this.campViews = new CampViews({ targets: this.targets, interactKey: () => this.keyLabel('interact'), camps: () => (this.director as SceneDirector | undefined)?.handle?.camps ?? null });
    this.guildViews = new GuildViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      ground: () => (this.director as SceneDirector | undefined)?.handle?.guildGround ?? null,
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: (kind, x, y, z) => part3Of(this.renderer)?.worldFx.field(kind, x, y, z),
      glow: (at) => part3Of(this.renderer)?.followers.setFire(at, 0.2 + 0.7 * (1 - (rendererInternals(this.renderer)?.day.sample.daylight ?? 1))),
      sitting: () => useCompanionStore.getState().camping,
    });
    this.traceViews = new TraceViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      traces: () => (this.director as SceneDirector | undefined)?.handle?.traces ?? null,
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: (kind, x, y, z) => part3Of(this.renderer)?.worldFx.field(kind, x, y, z),
      glow: (at) => part3Of(this.renderer)?.followers.setFire(at, 0.15 + 0.6 * (1 - (rendererInternals(this.renderer)?.day.sample.daylight ?? 1))),
      sitting: () => useCompanionStore.getState().camping,
    });
    this.dream = new DreamViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      actors: () => (this.ready ? this.renderer.actors : null),
      inBattle: () => this.director.inBattle || useUiStore.getState().battle !== null,
      fx: (kind, x, y, z) => part3Of(this.renderer)?.worldFx.field(kind, x, y, z),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
    });
    this.capture = createInputCapture(window, canvas, {
      interact: () => this.ready && this.activate(),
      openChat: () => useUiStore.getState().setChatOpen(true),
      emote: (n) => this.ws.send('emote', { emote: n }),
      challenge: () => this.challengeNearest(),
      rotate: (dir) => this.ready && !this.fpOn && this.renderer.camera.setHeading(((this.headingIndex() + dir + 4) & 3) as 0 | 1 | 2 | 3),
      zoom: (dir) => this.ready && !this.fpOn && this.renderer.camera.setZoomStop(Math.max(0, Math.min(2, this.zoomStop() + dir)) as 0 | 1 | 2),
      look: (dx, dy) => this.look(dx, dy),
      orbit: (dx, dy) => {
        if (!this.ready || this.fpOn) return;
        this.renderer.camera.orbitBy?.(-dx * LOOK_RAD_PER_PX);
        this.renderer.camera.tiltBy?.(-dy * LOOK_RAD_PER_PX);
      },
      battleOrbit: () => this.ready && (this.director.inBattle || useUiStore.getState().battle !== null) && !this.worldBlocked({ battle: false }),
      jump: () => this.jump(),
      toggleBike: () => this.toggleBike(),
      fieldPower: () => {
        if (this.ready && this.zoneLoaded) this.field?.usePower();
      },
      throwOrb: () => this.aimStart(),
      throwRelease: () => { this.throws?.release(); },
      aiming: () => this.throws?.aiming === true,
      aimMove: (dx, dy) => this.throws?.move(dx, dy),
      aimCycle: (dir) => this.throws?.cycle(dir),
      aimCancel: () => this.throws?.cancel(),
      leadStrike: () => this.leadStrike(),
      toggleDev: () => {
        if (!this.dev) return;
        this.devOn = !this.devOn;
        if (!this.devOn) this.hudWriter.setDev(null);
      },
      blocked: () => !this.running || this.worldBlocked(),
    });
    this.fishSpot.enabled = false;
    this.fishing = new FishingController({
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      random: () => Math.random(),
      reduced: () => getEffectiveSettings().reduced,
      onPhase: (ph) => useFishingStore.getState().setPhase(ph),
      onCatch: () => this.ws.send('fish', { angle: this.input.pose.angle }),
      onMiss: () => undefined,
    });
    setFishingActions({ press: () => this.fishing.press(), cancel: () => this.fishing.cancel() });
    setEmoteAction((n) => this.emote(n));
    setWaveAction((id) => this.waveAt(id));
    setStrikeHook((kind, npcId, by, onHit) => (by === 'player' ? this.playerStrike(kind, npcId, onHit) : this.npcStrike(kind, npcId, onHit)));
    this.input = new LocalPlayerController({
      held: this.capture.held,
      cameraYaw: () => this.cameraYaw(),
      blocked: () => this.movementBlocked(),
      send: (p) => this.ws.send('input', p),
      onSnap: () => {
        if (this.ready) this.renderer.camera.follow(this.ws.selfId);
      },
    });
    this.remotes = new RemoteInterpolator(
      {
        spawn: (id, name, look, guildTag) => {
          if (!this.ready) return;
          this.renderer.actors.spawn(id, { look, name, guildTag, isLocal: false });
          this.renderer.actors.setMount?.(id, this.remoteRiding.has(id) ? 'ride' : this.remoteBiking.has(id) ? 'bike' : null);
        },
        setTransform: (id, x, z, a, m, r) => {
          if (!this.ready) return;
          // watching battles: a fighter in a ring near the player stands at the stage's trainer slot, facing the ring
          const spot = this.spectators?.trainerSpot(id) ?? null;
          if (spot !== null) this.renderer.actors.setTransform(id, spot.x, spot.z, spot.angle, false, false);
          else this.renderer.actors.setTransform(id, x, z, m ? a : (this.company?.facing(id) ?? a), m, r);
        },
        despawn: (id) => this.ready && this.renderer.actors.despawn(id),
      },
      () => performance.now(),
      ACTOR_POOL_SIZE - 1 - SPECTATOR_RIGS,
    );
    this.battle = createBattleController({
      content: content(),
      // LLM feature 3: the commentator's caption and the trainer's banter (words over the battle, never part of it)
      // LLM feature 5: the battle log the result card's "Why did I lose?" reads, beside the commentator
      // LLM feature 6: what each of the player's creatures did, for when the player talks with it
      commentary: teeCommentary(teeCommentary(createCommentator({ content: content() }), createBattleLogger()), createBuddyLogger()),
      send: (type, payload) => this.ws.send(type, payload),
      reduced: () => getEffectiveSettings().reduced,
      instantText: () => useSettingsStore.getState().accessibility.battleTextSpeed === 'instant',
      fastText: () => useSettingsStore.getState().accessibility.battleTextSpeed === 'fast',
      plainEnds: () => !this.inArena && !useDreamStore.getState().inDream && !useDenStore.getState().inDen,
      selfPosition: () => ({ x: this.input.pose.x, z: this.input.pose.z }),
      summaryAt: (id) => {
        const b = this.room?.state.battles?.get(id);
        return b === undefined ? null : { x: b.x, z: b.z };
      },
      selfId: () => this.ws.selfId,
      raidId: () => this.room?.state.raid?.id ?? null,
      raidInfo: () => (this.room === null ? null : raidInfoOf(this.room.state, this.ws.selfId)),
      view: null,
    });
    setBattleActions({
      submit: (a) => this.battle.submit(a),
      check: (a) => this.battle.check(a),
      dismissResult: () => this.battle.dismissResult(),
      undoPick: () => this.battle.undoPick(),
      skipBeat: () => this.battle.skipBeat(),
    });
    this.subscribe();
    // dev builds / ?dev=1 only: the console + harness handle (debug(), walkTo(), lastSecond)
    if (this.dev) (window as unknown as { __ewaWorld?: World }).__ewaWorld = this;
  }

  // ---- boot --------------------------------------------------------------------------------------------------

  async boot(): Promise<void> {
    performance.mark('ewa:boot');
    setWorldBoot({ ready: false, label: 'Starting the 3D world', loadedBytes: null, totalBytes: null, error: null });
    const manifestP = loadCreatureManifest();
    // let the overlay paint its label before the synchronous shader warm-up blocks the main thread
    setWorldBoot({ label: 'Setting up the light' });
    await nextFrame();
    await nextFrame();
    if (this.disposed) return;
    // behind a form nobody waits: the ground is laid out a few ms at a time, not inside the renderer's first task
    if (worldHint()?.opening === true) await warmSurfaces(surfacesOf(OPENING_EXIT.zoneId), () => this.disposed || worldHint() === null);
    if (this.disposed || !(await this.bootRenderer(manifestP, true))) return;
    performance.mark('ewa:renderer-ready');
    this.audio.armOnGesture(window);
    void loadAudioManifest().then(async (m) => {
      if (m !== null && this.dev) {
        const ids = [...TIMELINE_SFX, ...Object.values(MOVE_ANIMS).map((d) => d.sfx).filter((x): x is string => x !== undefined)];
        const problems = validateAudioManifest(m, ids);
        if (problems.length > 0) console.error('audio manifest', problems);
      }
      await this.audio.init(m);
    });
    this.ready = true;
    // a room joined while the renderer compiled (an arena: a reload mid arena battle rejoined it)
    if (this.inArena) this.enterArenaScene();
    else if (this.room !== null && this.roomZone !== null) void this.enterZone(this.room, this.roomZone);
    else if (needsOpening(useSessionStore.getState())) void this.runOpening();
    else {
      setWorldBoot({ label: 'Joining the world' });
      if (useSessionStore.getState().progression === null) this.awaitSession();
    }
  }

  /** Warmed behind the sign-up form, the renderer stands before there is an account: its opening, or the zone it is in, follows here. */
  private awaitSession(): void {
    const off = useSessionStore.subscribe((s) => s.progression, (p) => {
      if (p === null) return;
      off();
      if (this.disposed || this.room !== null || this.inArena) return;
      if (needsOpening(useSessionStore.getState())) void this.runOpening();
      else this.prepareBootZone(this.renderer);
    });
    this.offs.push(off);
  }

  /**
   * The renderer and everything bound to it: the SceneDirector, the HUD binding, size / settings observers
   * (`rendererOffs`), the client creature group and its views. Run at boot and again after a lost GPU device (Phase E6,
   * `deviceRecovery.ts`). Resolves false when the world was disposed while the renderer compiled; throws when
   * `createRenderer` rejects. `manifest` null = keep the catalog already read.
   */
  private async bootRenderer(manifest: ReturnType<typeof loadCreatureManifest> | null, attachBattle: boolean): Promise<boolean> {
    const eff = getEffectiveSettings();
    const r = await createRenderer({
      canvas: this.canvas, hudCanvas: this.canvas.parentElement?.querySelector<HTMLCanvasElement>('canvas[data-hud-canvas]') ?? null, pixelRatio: this.pixelRatio(), effects: eff.effects, transcoderPath: publicDir('/basis/'), materialsUrl: publicDir('/materials/'), peopleUrl: publicDir('/people/'),
      creatureModelsUrl: publicDir('/creature-models/'), npcModelsUrl: publicDir('/npc-models/'), sceneModelsUrl: publicDir('/scene-models/'), thumbsUrl: publicDir('/creatures/thumbs/'), clock: () => performance.now(),
      quality: useSettingsStore.getState().graphics.quality,
      // a phone or a tablet starts on the lightest tier, whatever its chip is called; what is measured there decides the next start
      autoQuality: (adapter, guess) => (touchView().touch ? 'low' : chosenQuality(adapter, guess)),
      handheld: touchView().touch,
      // given up while it starts (worldHost `letGo`): it says nothing any more, and builds no zone
      onCompileProgress: (p) => { if (!this.disposed) this.onCompileProgress(p); },
      onDeviceLost: (info) => { if (this.disposed) return; reportFault('gpu', `GPU device lost (${info.reason ?? 'no reason'}): ${info.message}`); void this.recovery.onLost(info); },
      beforeWarmUp: (renderer) => { if (!this.disposed) this.prepareBootZone(renderer); },
      beside: () => worldHint() !== null,
      sketch: this.comesBack(),
      // first frame: step 8 compiles only what a first view draws; the rest follows the first zone's phase 1
      deferWarmUp: true,
      // the finer textures wait for the first view (`startPhase5`)
      autoHero: false,
    });
    if (this.disposed) {
      r.dispose();
      return false;
    }
    this.renderer = r;
    useUiStore.getState().setRenderApi({ backend: r.caps.backend, adapter: r.caps.adapter });
    if (r.caps.backend === 'webgl2') this.loseContext = this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context') ?? null;
    this.director = createSceneDirector({
      renderer: r,
      hud: this.hudWriter,
      audio: this.audio,
      targets: this.targets,
      players: () => this.playerTargets.values(),
      selfId: () => this.ws.selfId,
      flags: () => this.flags(),
      interactKey: () => this.keyLabel('interact'),
      onZone: (h, z) => this.onZoneChanged(h, z),
      setInputEnabled: (on) => this.input.setEnabled(on && !this.inArena),
      setAccentType: (t) => part3Of(r)?.stage.setAccentType(t),
      reducedMotion: () => getEffectiveSettings().reduced,
      blockers: () => this.stepCollider,
      legendaries: () => this.legendaries,
      colourOnItsWay: () => this.recolour?.holding === true,
      pocketPets: () => this.pocketPets,
      partners: () => this.partners,
      ambient: () => this.ambient,
      obstacles: () => this.stepCollider,
    });
    this.hudWriter.bind(r.hud);
    this.hudWriter.setConnection(useUiStore.getState().connection);
    void this.loadFonts();
    this.observeSize();
    setFlashGate(mayFlash);
    // the canvas runs under the top bar: what is anchored to its top edge moves up when the bar leaves
    const placeHud = (): void => {
      const q = useQuietHud.getState();
      r.hud.setTopInset?.(q.bar ? SIZE['topbar-h'] * getEffectiveSettings().interfaceScale : 0);
      this.hudWriter.setPartyShown(q.party);
      r.hud.setGlass?.({ docked: touchView().phone, ...safeSides() });
    };
    this.rendererOffs.push(
      useQuietHud.subscribe(placeHud),
      onEffectiveSettings((s) => {
        // first person: the diorama's tilt-shift DOF would blur everything past a few metres
        r.setEffects(this.fpOn ? { ...s.effects, dof: false } : s.effects);
        r.hud.setScale(s.uiScale * s.interfaceScale);
        placeHud();
        // the battle camera's slow idle sweep around the arena (render §10.7.4); reduced motion keeps it still
        r.camera.setBattleSweep?.(!s.reduced);
        r.stage.setTypeColors(TYPE_COLORS[s.colorblind === 'none' ? 'default' : s.colorblind]);
      }),
    );
    if (manifest !== null) {
      const cat = await manifest;
      if (this.disposed) {
        r.dispose();
        return false;
      }
      if (cat !== null) this.catalog = createSpriteCatalog(cat, speciesDef);
    }
    const p3 = part3Of(r);
    const group = new Group();
    group.name = this.clientGroupName;
    r.scene.add(group);
    if (p3 !== undefined) {
      // "Ewamons overworld" / "Ewamons in battle": the OpenSCAD bodies in place of the sprite cards, per scope (the cards
      // stay the fallback while a body loads)
      const looks = useSettingsStore.getState().graphics;
      p3.sprites.setModels(looks.creaturesWorld === '3d', 'world');
      p3.sprites.setModels(looks.creaturesBattle === '3d', 'battle');
      this.rendererOffs.push(
        useSettingsStore.subscribe((s) => s.graphics.creaturesWorld, (v) => p3.sprites.setModels(v === '3d', 'world')),
        useSettingsStore.subscribe((s) => s.graphics.creaturesBattle, (v) => p3.sprites.setModels(v === '3d', 'battle')),
      );
      this.textures = new CreatureTextures({
        catalog: () => this.catalog,
        pool: () => (this.disposed ? null : p3.sprites),
        // what the §50.2.2 cap leaves once the zone's materials, the render targets and the rest are counted (live)
        budgetBytes: () => creatureBudget(r.stats().textureBytes, p3.sprites.stats().bytes),
        warn: (m) => console.warn(m),
      });
      this.spawns = new SpawnViews({
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key, a, s) => this.catalog?.descriptor(sp, key, a, s) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        // Ewa Utopia: a roamer's level is the one this player's badges give its tier (SPEC §3.22)
        levelOf: (tier, roll) => {
          const f = this.flags();
          let badges = 0;
          for (const b of BADGE_ORDER) if (f.has(`badge:${b}`)) badges++;
          return utopiaLevel((WILD_TIERS[tier] || 'mid') as UtopiaTier, roll, badges, f.has('champion:zeon:beaten'));
        },
        onMode: (id, mode, x, z) => {
          // a roamer charging nearby roars at you (the trainer-sight sting)
          if (WILD_MODES[mode] !== 'chase') return;
          if (Math.hypot(x - this.input.renderX, z - this.input.renderZ) < 18) this.audio.play('spotted', null);
          const who = this.room?.state.spawns.get(id)?.speciesId;
          if (who !== undefined) this.sound.creature(who, 'alarm', { x, y: this.stepCollider?.height(x, z) ?? 0, z }, { delayS: 0.18, gainDb: 3 });
        },
        onTouch: (id) => { if (this.ready && useUiStore.getState().battle === null && !this.input.flying) this.ws.send('engageSpawn', { spawnId: id }); },
      });
      this.throws = this.makeThrowDirector(p3);
      this.roamer = new RoamerViews({
        parent: group,
        targets: this.targets,
        selfId: () => this.ws.selfId,
        interactKey: () => this.keyLabel('interact'),
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        marks: (list) => p3.worldFx.tracks.set(list, (x, z) => this.director.handle?.collider.sample(x, z) ?? 0),
        send: (id) => this.ws.send('interact', { targetId: id, kind: 'trail' }),
      });
      this.legendaries = new LegendaryViews({
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        // one that was beaten and never caught stands again after the title; GET /me has no dex, so the team and the box say it too
        caught: () => {
          const { progression, inventory } = useSessionStore.getState();
          return new Set([...(progression?.dexCaught ?? []), ...[...(inventory?.party ?? []), ...(inventory?.box ?? [])].map((c) => c.speciesId)]);
        },
      });
      this.pocketPets = new PocketPetViews({
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
      });
      const standing: StandingDeps = {
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        models: () => useSettingsStore.getState().graphics.creaturesWorld === '3d',
      };
      this.partners = new PartnerViews(standing);
      this.ambient = new AmbientCreatureViews(standing, p3.actors.material);
      this.bootCompanions(r, p3, group);
      this.arrival = new ArrivalShot(p3.rig.cine, (x, z) => this.director.handle?.collider.sample(x, z) ?? 0);
      this.wild = new WildLifeViews({
        standing, parent: group, decals: p3.sprites,
        camera: () => r.camera.camera,
        quality: () => r.quality ?? 'high',
        passable: (x, z) => this.dryGround(x, z),
        onWater: (x, z) => this.stepCollider?.onWater(x, z) ?? false,
        // the whistle on the Ascent is the lookout's own voice, not an alarm
        sound: (what, species, x, y, z) => { if (what === 'whistle') this.sound.creature(species, 'call', { x, y, z }, { priority: 1, gainDb: 8 }); else this.sound.wild(what, species, { x, y, z }); },
        onSight: (id) => { if (markSight(id)) this.audio.play('ui_witness', null); },
        onNoise: () => tellNoise(this.keyLabel('sneak')),
      });
      this.folk = new TownsfolkViews({
        parent: group, actors: p3.actors, standing, targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        camera: () => r.camera.camera,
        passable: (x, z) => this.dryGround(x, z),
        quality: () => r.quality ?? 'high',
        sound: (id, x, y, z) => this.audio.play(id, { x, y, z }),
      });
      this.tales = new TaleViews({
        parent: group, actors: p3.actors, standing, targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        camera: () => r.camera.camera,
        selfId: () => this.ws.selfId,
        flags: () => this.flags(),
        partner: () => this.field?.currentLead?.name ?? null,
        cry: (sp, x, y, z) => this.sound.creature(sp, 'call', { x, y, z }),
        notice: noticed, quiet: noNotice,
        passable: (x, z) => this.dryGround(x, z),
        partnerAt: (at) => { p3.followers.hold(this.ws.selfId, at, 'tale'); },
        send: (id) => this.ws.send('interact', { targetId: id, kind: 'npc' }),
        open: (d) => useUiStore.getState().setDialogue({ ...d, index: 0, noTalk: true }),
      });
      this.recolour = new RecolourViews({
        standing, targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        flags: () => this.flags(),
        send: (id) => this.ws.send('interact', { targetId: id, kind: 'npc' }),
        open: (d) => useUiStore.getState().setDialogue({ ...d, index: 0, noTalk: true }),
        inParty: (sp) => (useSessionStore.getState().inventory?.party ?? []).some((c) => c.speciesId === sp && c.level === RECOLOUR.friendLevel),
        notice: noticed,
        cry: (sp, x, y, z) => this.sound.creature(sp, 'call', { x, y, z }),
        sound: (id, at) => this.audio.play(id, at),
        spark: (kind, x, y, z) => p3.worldFx.catchFx(kind, x, y, z),
        cheer: () => { if (this.ready) r.actors.setEmote(this.ws.selfId, EMOTE_CHEER); },
        lights: (spots) => { if (!this.disposed) p3.worldFx.memories.set(spots); },
        opened: (n) => p3.worldFx.memories.open(n),
        circles: (list) => r.setHarvestCircles?.(list),
        wave: (x, z, m) => r.setHarvestWave?.(0, x, z, m),
        landed: () => { if (this.ready && this.zone !== null) this.director.setHarvest('intact'); },
        scene: (zoneId) => void this.playFirst(colourSceneId(zoneId), () => {}),
        inScene: () => cutsceneOpen(),
      });
      // small birds burst out of the grass before somebody who runs (render worldfx/flyers.ts)
      p3.worldFx.life.flyers.onStartle = (x, y, z) => this.audio.play('wings_burst', { x, y, z }, { group: 'life' });
      // every foot that lands, on the frame its dust goes up
      p3.worldFx.steps.onStep = (slot, kind, x, y, z, speed) => this.sound.step(slot, kind, x, y, z, speed, ACTOR_POOL_SIZE);
      // Phase C1: the boss in the alpha treatment (glow rim) marks the den
      this.raidDen = new RaidDen({
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key, true) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        dress: (x, z) => p3.stage.dressSpectator(x, z),
        undress: (x, z) => p3.stage.undressSpectator(x, z),
      });
      // watching battles: other players' battles near by, their creatures standing in the ring
      this.spectators = new SpectatorViews({
        parent: group,
        acquire: (d) => p3.sprites.acquire(d),
        descriptor: (sp, key, a, sh, sprite) => this.catalog?.descriptor(sp, key, a, sh, sprite) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        height: (x, z) => this.director.handle?.collider.sample(x, z) ?? 0,
        dress: (x, z, wild) => p3.stage.dressSpectator(x, z, wild),
        undress: (x, z) => p3.stage.undressSpectator(x, z),
        targets: this.targets,
        interactKey: () => this.keyLabel('interact'),
        // a dream room has no spectating (its crewmates' rings are seen, not watched)
        watchable: () => this.ws.kind !== 'dream',
      });
      // §20.5.6: every evolve path plays render's evolution sequence through this player (app/evolution.ts); rebuilt with
      // the renderer after a lost device (E6)
      const evoDirector = new EvolutionDirector({
        phase: (ph, from, to) => this.sound.evolution(ph, from, to),
        stage: p3.stage,
        descriptor: (sp, key, a) => this.catalog?.descriptor(sp, key, a) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        canPlay: () => this.zoneLoaded && !this.disposed && useUiStore.getState().battle === null && !this.director.inBattle,
        position: () => ({ x: this.input.renderX, z: this.input.renderZ }),
        selfId: () => this.ws.selfId,
        reduced: () => getEffectiveSettings().reduced,
        setInputEnabled: (on) => this.input.setEnabled(on),
        inputAfter: () => useUiStore.getState().battle === null && !this.director.inBattle,
        setHudVisible: (on) => this.hudWriter.setVisible(on),
        hudVisible: () => useUiStore.getState().hudVisible,
        target: window,
      });
      this.evolution = evoDirector;
      // the evolve prompt warms the new form's front (it idles until the sequence leases it, or the grace period ends)
      setEvolutionPlayer({ play: (req, cb) => evoDirector.play(req, cb), preload: (sp) => this.textures?.prefetch(sp, 'front') });
      const hatchDirector = new HatchDirector({
        phase: (b, sp, shiny) => this.sound.hatch(b, sp, shiny),
        stage: p3.stage,
        idle: () => r.compileIdle?.() ?? Promise.resolve(),
        descriptor: (sp, key, a, sh) => this.catalog?.descriptor(sp, key, a, sh) ?? null,
        leaseSprites: (sp, side) => this.leaseSprites(sp, side),
        canPlay: () => this.zoneLoaded && !this.disposed && !this.inArena && useUiStore.getState().battle === null && !this.director.inBattle && !evoDirector.active && !cutsceneOpen() && this.updrafts?.flying !== true,
        position: () => ({ x: this.input.renderX, z: this.input.renderZ }),
        reduced: () => getEffectiveSettings().reduced,
        grey: { get: () => r.harvestLevel?.() ?? null, set: (l) => r.setHarvestLevel(l) },
        setInputEnabled: (on) => this.input.setEnabled(on),
        inputAfter: () => useUiStore.getState().battle === null && !this.director.inBattle,
        setHudVisible: (on) => this.hudWriter.setVisible(on),
        hudVisible: () => useUiStore.getState().hudVisible,
      });
      this.hatch = hatchDirector;
      setHatchPlayer({
        // both hold the lens: photo mode gives its own back first
        play: (h, onBeat) => { closePhotoMode(); return hatchDirector.play(h, onBeat); },
        prepare: (now) => hatchDirector.prepare(now),
        ready: () => hatchDirector.ready,
      });
      // the stage is built ahead of the first egg, once the zone's own compile is through
      this.rendererOffs.push(onceDue(
        () => this.zoneLoaded && useUiStore.getState().battle === null && eggOnItsWay(useDaycareStore.getState().view),
        () => void hatchDirector.prepare(),
      ));
      this.bootFollowers(r, p3);
      this.rendererOffs.push(bindSceneStage((id) => this.playMemory(id)));
      this.cutscenes = createCutsceneHost({
        renderer: r, part3: p3, audio: this.audio, director: this.director,
        selfId: () => this.ws.selfId,
        playerName: () => useSessionStore.getState().profile?.username ?? '',
        flags: () => this.flags(),
        selfPose: () => ({ x: this.input.renderX, z: this.input.renderZ, angle: this.input.pose.angle }),
        descriptor: (sp, key) => this.catalog?.descriptor(sp, key, false) ?? null,
        setCreaturesShown: (on) => { group.visible = on; p3.followers.root.visible = on; p3.npcModels.root.visible = on; },
        setInputEnabled: (on) => this.input.setEnabled(on),
        inputAfter: () => useUiStore.getState().battle === null && !this.director.inBattle && !this.openingStage,
        setHudVisible: (on) => this.hudWriter.setVisible(on),
        hudVisible: () => useUiStore.getState().hudVisible && !this.openingStage,
        tellServer: (on, id) => { if (this.ws.kind === 'zone' && this.room !== null) this.ws.send('sceneState', { on, id }); },
        reduced: () => getEffectiveSettings().reduced,
      });
    }
    if (p3 !== undefined) this.photo = this.makePhotoHost(r, p3);
    if (attachBattle) this.battle.attach(this.battleView());
    return true;
  }

  // ---- Phase E6: a lost GPU device -----------------------------------------------------------------------------

  /**
   * The WebGL2 fallback's `WEBGL_lose_context`, taken while the context is alive (a lost context hands out no
   * extensions). three's `dispose` loses the context on purpose, so a rebuild on the same canvas restores it first.
   */
  private loseContext: { restoreContext(): void } | null = null;

  /**
   * Before a rebuild on the WebGL2 fallback: the canvas's context is lost (by the browser, or by the old renderer's
   * dispose). A context the browser lost comes back on its own (three called `preventDefault`); one lost through the
   * extension needs `restoreContext()`. Waits for `webglcontextrestored`, at most 5 s (the rebuild then fails and retries).
   */
  private async restoreWebGLContext(): Promise<void> {
    const ext = this.loseContext;
    if (ext === null) return;
    // three's dispose is async and calls `loseContext()` at its end: restoring before that is undone by it
    await new Promise((res) => setTimeout(res, 250));
    const gl = this.canvas.getContext('webgl2');
    if (gl === null || !gl.isContextLost()) return;
    const restored = new Promise<void>((res) => {
      const t = setTimeout(res, 5000);
      this.canvas.addEventListener('webglcontextrestored', () => { clearTimeout(t); res(); }, { once: true });
    });
    try {
      ext.restoreContext();
    } catch (_e) {
      // lost by the browser, not the extension: it restores the context itself
    }
    await restored;
  }

  /** Observers / subscriptions bound to the current renderer (rebuilt with it). */
  private rendererOffs: (() => void)[] = [];

  /** Recovery order + retry policy (`deviceRecovery.ts`); these hooks are the World's side of it. */
  private readonly recovery = new DeviceRecovery({
    teardown: () => this.teardownRenderer(),
    rebuild: async () => {
      if (this.disposed) return false;
      await this.restoreWebGLContext();
      if (this.disposed) return false;
      const ok = await this.bootRenderer(null, false);
      if (ok) this.ready = true;
      return ok;
    },
    reload: async () => {
      if (this.inArena) {
        // the stadium on the new renderer; an open battle is re-dressed by `battle.attach`
        this.backdrop = null;
        this.enterArenaScene();
        return;
      }
      const room = this.room;
      const zoneId = this.roomZone;
      if (room === null || zoneId === null) {
        setWorldBoot({ label: 'Joining the world' });
        return;
      }
      // remotes, spawns and statics are re-created against the new renderer from the room's current state (the socket
      // and the stores are untouched); the zone loads where the server has the player now; an open battle is re-dressed
      // by `battle.attach` at the end of enterZone
      this.detachRoom();
      this.attachRoom(room);
      await this.enterZone(room, zoneId, `Restoring ${zoneDef(zoneId).name}`);
    },
    overlay: (label, error) => {
      if (error !== undefined) setWorldBoot({ ready: false, error });
      else setWorldBoot({ ready: false, label: label ?? 'Bringing the picture back', loadedBytes: null, totalBytes: null, compile: null, background: null, error: null });
    },
    wait: (ms) => new Promise((res) => setTimeout(res, ms)),
    now: () => performance.now(),
    log: (m) => console.warn(`[world] ${m}`),
  });

  /**
   * E6: drops the dead renderer and everything bound to it. Every call into three is guarded (a dispose on a dead device
   * may throw); the session, the battle controller, input and audio stay.
   */
  private teardownRenderer(): void {
    const hadRenderer = this.ready;
    try {
      this.photo?.dispose();
    } catch (e) {
      console.warn('[world] photo mode on a lost device', e);
    }
    this.photo = null;
    this.evolution?.cancel();
    this.evolution = null;
    this.hatch?.cancel();
    this.hatch = null;
    setHatchPlayer(null);
    this.cutscenes?.scenes.cancel();
    this.cutscenes = null;
    setEvolutionPlayer(null);
    this.ready = false;
    this.zoneLoaded = false;
    for (const f of this.rendererOffs) f();
    this.rendererOffs = [];
    this.stepCollider = null;
    this.input.setCollider(null);
    this.spawns?.clear();
    this.throws?.clear();
    this.legendaries?.clear();
    this.pocketPets?.clear();
    this.partners?.clear();
    this.ambient?.clear();
    this.folk?.clear();
    this.tales?.clear();
    this.recolour?.clear();
    this.wild?.clear();
    this.raidDen?.clear();
    this.spectators?.clear();
    this.spawns = null;
    this.throws = null;
    this.legendaries = null;
    this.pocketPets = null;
    this.partners = null;
    this.ambient = null;
    this.ownEwamon?.dispose();
    this.ownEwamon = null;
    this.company?.dispose();
    this.company = null;
    this.photoTeam?.dispose();
    this.photoTeam = null;
    this.folk = null;
    this.tales = null;
    this.recolour = null;
    this.wild = null;
    this.arrival?.stop();
    this.arrival = null;
    this.showArrival(false);
    this.raidDen = null;
    this.spectators = null;
    // followers: the pool lived on the dead renderer (attachRoom re-feeds the leads to the rebuilt one)
    this.followers?.detach();
    this.followers = null;
    this.followerPool = null;
    this.field?.dispose();
    this.field = null;
    this.updrafts?.clear();
    this.updrafts = null;
    this.bells?.onZone(null);
    this.bells = null;
    this.rings?.dispose();
    this.rings = null;
    this.wire?.dispose();
    this.wire = null;
    this.homeward?.dispose();
    this.homeward = null;
    this.liftActor = null;
    this.input.glider = null;
    // the creature atlases lived on the dead sprite pool: the residency goes with it (the rebuild makes a new one and
    // enterZone / battle.attach take their holds again)
    const textures = this.textures;
    this.textures = null;
    this.battleSprites.end();
    this.zoneHold = null;
    this.partyHold = null;
    try {
      textures?.dispose();
    } catch (e) {
      console.warn('[world] creature texture release on a lost device', e);
    }
    if (!hadRenderer) return;
    try {
      this.director.unloadZone();
    } catch (e) {
      console.warn('[world] zone unload on a lost device', e);
    }
    try {
      this.renderer.dispose();
    } catch (e) {
      console.warn('[world] renderer dispose on a lost device', e);
    }
  }

  private async loadFonts(): Promise<void> {
    const body = `${FONT.text}`;
    const display = `${FONT.display}`;
    try {
      await Promise.race([
        Promise.all([document.fonts.load(`14px ${FONT.text}`), document.fonts.load(`24px ${FONT.display}`)]),
        new Promise((r) => setTimeout(r, 1000)),
      ]);
    } catch (_e) {
      // fallbacks
    }
    if (!this.disposed) this.renderer.hud.setFonts(body, display);
  }

  /**
   * render `onCompileProgress` (T5): the blocking phases ('boot', a zone's phase 1) drive the boot overlay's real bar;
   * the background phase after a zone became playable drives the small corner pill. Store writes happen here, from
   * the compile callbacks, never from the tick.
   */
  private onCompileProgress(p: CompileProgress): void {
    if (p.phase === 'background') {
      setWorldBoot({ background: p.done ? null : { loaded: p.loaded, total: p.total } });
      return;
    }
    if (getWorldBoot().ready) return;
    if (p.done) {
      setWorldBoot({ compile: null });
      return;
    }
    const label = p.phase === 'boot' ? 'Setting up the light' : `Preparing ${this.zone?.name ?? 'the world'}`;
    setWorldBoot({ label, loadedBytes: null, totalBytes: null, compile: { loaded: p.loaded, total: p.total } });
  }

  /** The display's pixel ratio; the render scale applies after the quality preset's cap (`resolutionScale`). */
  private pixelRatio(): number {
    return drawRatio(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, this.canvas.clientWidth, this.canvas.clientHeight);
  }

  /** The render scale × the dynamic resolution's current step. */
  private resolutionScale(): number {
    const g = useSettingsStore.getState().graphics;
    return g.renderScale * (this.dynamicResolutionOn() ? this.governor.scale : 1);
  }

  /** Settings › Detail distance with 'auto' resolved: medium on the low preset, else all. */
  private detailDistance(): RenderDetailDistance {
    const d = useSettingsStore.getState().graphics.detailDistance;
    if (d !== 'auto') return d;
    return this.renderer.quality === 'low' ? 'medium' : 'max';
  }

  /**
   * The setting, but never on the WebGL2 fallback: in a playtest on an Intel iGPU (WebGL2) the context kept getting lost
   * after a menu opened, and re-creating every render target on each step is the suspect.
   */
  private dynamicResolutionOn(): boolean {
    return useSettingsStore.getState().graphics.dynamicResolution && this.renderer.backend !== 'webgl2';
  }

  /** The time between frames at the player's cap, and at the governor's slow rate (equal: there is none). */
  private framePeriods(): { readonly fast: number; readonly slow: number } {
    const cap = useSettingsStore.getState().graphics.frameCap;
    const refresh = this.pacer.refreshMs;
    const out = this.periods;
    if (cap < 0 || Number.isNaN(refresh)) { out.fast = 1000 / (cap === 30 ? 30 : 60); out.slow = 1000 / 30; return out; }
    const per = this.pacer.refreshesPerFrame(cap);
    out.fast = per * refresh;
    out.slow = slowRefreshes(per, refresh) * refresh;
    return out;
  }

  /** The rate frames are drawn at now: the player's cap, or the governor's slow one. */
  private drawCap(): number {
    const cap = useSettingsStore.getState().graphics.frameCap;
    return this.governor.slow && this.dynamicResolutionOn() && cap >= 0 ? 1000 / this.framePeriods().slow : cap;
  }

  /** One drawn frame for the governor: the interval since the last one, the tick's main-thread ms, and the GPU clock when it has a new reading. */
  private governFrames(intervalMs: number, cpuMs: number): void {
    // photo mode keeps what it opened with: taking a picture is one long frame, and no reason to play on in fewer pixels
    if (!this.dynamicResolutionOn() || !this.zoneLoaded || photoOpen()) { this.governor.pause(); return; }
    const cost = this.renderer.gpuCost;
    const fresh = cost !== undefined && cost.readings !== this.gpuReadings;
    if (fresh) this.gpuReadings = cost.readings;
    const { fast, slow } = this.framePeriods();
    const before = this.governor.window;
    if (this.governor.sample(performance.now(), intervalMs, cpuMs, fresh ? cost.ms : null, fast, slow, getWorldBoot().background !== null)) this.renderer.setResolutionScale?.(this.resolutionScale());
    const w = this.governor.window;
    const now = this.renderer.quality;
    if (w === null || w === before || now === undefined || useSettingsStore.getState().graphics.quality !== 'auto' || touchView().touch) return;
    const verdict = this.judge.add(w, now, this.pixelRatio());
    if (verdict === null) return;
    keepQuality(this.renderer.caps.adapter, verdict);
    // across the line to `low` every material would compile again: from the next start on
    if (verdict !== now && verdict !== 'low' && now !== 'low') this.applyQuality(verdict);
  }

  private applyQuality(q: GraphicsQuality | 'auto'): void {
    this.renderer.setQuality?.(q);
    this.governor.reset();
    this.judge.reset();
    this.renderer.setResolutionScale?.(this.resolutionScale());
    this.renderer.setDetailDistance?.(this.detailDistance());
  }

  private observeSize(): void {
    const apply = (): void => {
      const rect = this.canvas.getBoundingClientRect();
      this.renderer.resize(rect.width, rect.height);
      this.applyBattleInset();
    };
    apply();
    this.renderer.setResolutionScale?.(this.resolutionScale());
    this.renderer.setDetailDistance?.(this.detailDistance());
    this.rendererOffs.push(onBattlePanelTop(() => this.applyBattleInset()));
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(apply);
      ro.observe(this.canvas);
      this.rendererOffs.push(() => ro.disconnect());
    }
    this.rendererOffs.push(
      useSettingsStore.subscribe(
        (s) => s.graphics.renderScale,
        () => this.renderer.setResolutionScale?.(this.resolutionScale()),
      ),
      useSettingsStore.subscribe(
        (s) => s.graphics.dynamicResolution,
        () => {
          this.governor.reset();
          this.renderer.setResolutionScale?.(this.resolutionScale());
        },
      ),
      useSettingsStore.subscribe(
        (s) => s.graphics.quality,
        (q) => this.applyQuality(q),
      ),
      useSettingsStore.subscribe(
        (s) => s.graphics.frameCap,
        () => {
          this.governor.reset();
          this.renderer.setResolutionScale?.(this.resolutionScale());
        },
      ),
      useSettingsStore.subscribe(
        (s) => s.graphics.detailDistance,
        () => this.renderer.setDetailDistance?.(this.detailDistance()),
      ),
    );
  }

  /**
   * render T2: the DOM battle panel's real height over the canvas (canvas bottom − panel top) → the battle camera
   * frames both battlers above it and the HUD keeps the HP bars off it; no panel → render's SPEC default (28 % + margin).
   */
  private applyBattleInset(): void {
    const p3 = part3Of(this.renderer);
    if (p3 === undefined) return;
    const top = battlePanelTop();
    if (top === null) {
      p3.setBattleInsets(0, null);
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    p3.setBattleInsets(0, Math.max(0, Math.min(rect.height, rect.bottom - top)));
  }

  // ---- session / room wiring ------------------------------------------------------------------------------------

  private subscribe(): void {
    const ws = this.ws;
    this.offs.push(ws.onMessage((m) => this.onMessage(m)));
    this.offs.push(
      ws.onRoom((room, zoneId) => {
        // the Dreamrift: the same dream room with the next floor's id — the crew was pulled down; the scene reloads in
        // place behind the title card, the player held still until the new floor stands
        const floorChange = room !== null && room === this.room && zoneId !== null && zoneId !== this.roomZone && isRunFloor(zoneId);
        this.detachRoom();
        this.room = room;
        this.roomZone = zoneId;
        this.dreamFreeze = floorChange;
        if (room === null || zoneId === null) return;
        if (floorChange) this.input.setEnabled(false);
        this.attachRoom(room, floorChange);
        if (this.ready) void this.enterZone(room, zoneId, undefined, floorChange);
      }),
    );
    // arena PvP: the stadium while the session is in an arena room
    this.offs.push(ws.onArena((_room, inArena) => this.onArenaChange(inArena)));
    if (ws.kind === 'arena') this.inArena = true;
    this.offs.push(
      ws.onReconnected(() => {
        this.input.clear();
        this.remotes.clearBuffers();
      }),
    );
    this.offs.push(
      useSessionStore.subscribe(
        (s) => s.inventory?.party,
        (party) => {
          if (this.stripFrom === null) this.writeParty(party ?? []);
          this.targets.refresh();
        },
        { fireImmediately: true },
      ),
    );
    this.offs.push(useUiStore.subscribe((s) => s.battle, (b) => this.writeBattleParty(b)));
    // the Dreamrift: the run's snapshot moves the floor's echoes / caches / stair, and the party strip shows the copies
    this.offs.push(
      useDreamStore.subscribe(
        (s) => s.view,
        (v) => {
          this.dream.sync(v);
          if (this.stripFrom === null) this.writeParty(useSessionStore.getState().inventory?.party ?? []);
        },
      ),
    );
    this.offs.push(
      useSessionStore.subscribe(
        (s) => s.progression,
        () => {
          // first: the last name sends a wave, and the zone keeps its grey until that has crossed
          this.recolour?.sync(this.flags());
          if (this.ready && !this.inArena) this.director.refreshFlags(this.flags());
          this.bells?.sync(this.flags());
          this.rings?.sync(this.flags());
          this.wire?.sync(this.flags());
          this.homeward?.sync(this.flags());
          this.tales?.refresh();
          // the Dreamrift: the run, not the save's flags, says which caches are taken (refreshFlags re-enables items)
          if (this.ready && this.zoneLoaded) this.dream.sync(useDreamStore.getState().view);
        },
        { fireImmediately: true },
      ),
    );
    this.offs.push(
      useUiStore.subscribe(
        (s) => s.connection,
        (c) => this.hudWriter.setConnection(c),
      ),
    );
    this.offs.push(
      useUiStore.subscribe(
        (s) => s.hudVisible,
        (v) => this.hudWriter.setVisible(v),
      ),
    );
    this.offs.push(
      useUiStore.subscribe(
        (s) => s.dialogue !== null || s.modal !== 'none' || s.prompts.length > 0,
        (on) => this.audio.duck(on),
      ),
    );
    // Settings › Audio sliders → the four buses (linear 0..1, applied as gain² by the director)
    this.offs.push(
      useSettingsStore.subscribe(
        (s) => s.audio,
        (a) => {
          this.audio.setBus('master', a.master);
          this.audio.setBus('music', a.music);
          this.audio.setBus('sfx', a.sfx);
          this.audio.setBus('world', a.world);
          this.audio.setBus('ui', a.ui);
        },
        { fireImmediately: true },
      ),
    );
    if (ws.room !== null && ws.zoneId !== null) {
      this.room = ws.room;
      this.roomZone = ws.zoneId;
      this.attachRoom(ws.room);
    }
    const onVis = (): void => this.onVisibility();
    document.addEventListener('visibilitychange', onVis);
    this.offs.push(() => document.removeEventListener('visibilitychange', onVis));
  }

  private writeParty(party: readonly CreatureInstance[]): void {
    // the Dreamrift: once picked, the strip is the run's copies (their hp carries from battle to battle)
    const d = useDreamStore.getState();
    const mine = d.inDream && d.view !== null ? d.view.crew.find((m) => m.playerId === this.ws.selfId) : undefined;
    if (mine !== undefined && mine.picks.length > 0) {
      const copies = mine.picks.map((c) => ({ speciesId: c.speciesId, hp: c.hp, status: c.status === null ? [] : [c.status], heldItem: null }));
      this.hudWriter.setParty(partyStrip(copies, (i) => mine.picks[i]!.maxHp));
      return;
    }
    this.hudWriter.setParty(partyStrip(party, (i) => maxHpOf(party[i]!)));
  }

  /**
   * While a battle is open the party strip shows the player's side as the battle has it: an arena fights healed copies
   * at the match's level, never the session party, from the start state, then once each turn's timeline has played
   * (never ahead of the HP bars); the session party comes back when the battle UI closes.
   */
  private writeBattleParty(b: ReturnType<typeof useUiStore.getState>['battle']): void {
    if (b === null) {
      if (this.stripFrom === null) return;
      this.stripFrom = null;
      this.writeParty(useSessionStore.getState().inventory?.party ?? []);
      return;
    }
    const st = b.authoritative;
    if (st === this.stripFrom || (b.phase === 'playing' && this.stripFrom !== null)) return;
    this.stripFrom = st;
    const party = st.sides[b.seat].party;
    this.hudWriter.setParty(partyStrip(party.map((x) => x.creature), (i) => party[i]!.maxHp));
  }

  /** `flags` and the quests whose reward was taken (`quest:<id>`): what the townsfolk speak of (content `Since`). */
  private sinceFlags(): ReadonlySet<string> {
    return new Set([...this.flags(), ...(useSessionStore.getState().progression?.questsClaimed ?? []).map((q) => `quest:${q}`)]);
  }

  private ringLens = false;
  /** The ring round the player's orbs: what the last room that knows them said (an arena does not). */
  private wornRing(): string {
    const p = this.room?.state.players.get(this.ws.selfId);
    if (p !== undefined && this.zone?.id === this.roomZone) this.ringWorn = p.ring;
    return this.ringWorn;
  }

  private flags(): ReadonlySet<string> {
    const p = useSessionStore.getState().progression;
    const flags = storyFlagSet(p?.flags ?? [], (p?.badges ?? []) as readonly BadgeId[]);
    // honor shapes the world: in a hollowed zone its people speak of it (scene/dialogue.ts)
    return (this.room?.state.shadow ?? 0) >= SHADOW_MAX ? new Set([...flags, HOLLOWED_FLAG]) : flags;
  }

  /**
   * `floorChange` (a Dreamrift descent): the room's state still holds the old floor's pose until the next patch moves
   * the crew to the new spawn, so the avatar is not placed from it — the patch (or the built floor) places it, never a
   * > 4 m snap counted as a rubber band.
   */
  private attachRoom(room: ZoneRoom, floorChange = false): void {
    const $ = getStateCallbacks(room);
    const state = room.state as ZoneState;
    const self = (): string => this.ws.selfId;
    const d: (() => void)[] = [];
    const since = performance.now();
    const onPlayer = (p: PlayerState, key: string): void => {
      // followers (SPEC §3.18): the lead walking behind every player in view (written by the server only on a change)
      this.followers?.setLead(key, p.lead, p.leadFlags);
      d.push($(p).listen('lead', () => this.followers?.setLead(key, p.lead, p.leadFlags)));
      d.push($(p).listen('leadFlags', () => this.followers?.setLead(key, p.lead, p.leadFlags)));
      if (key === self()) {
        if (!floorChange) this.input.reconcile(p.x, p.z, p.angle, p.seq, p.alt);
        d.push($(p).onChange(() => this.input.reconcile(p.x, p.z, p.angle, p.seq, p.alt)));
        // a new character picked on the profile (POST /profile -> the room re-reads `body`): wear it at once, not on
        // the next zone load; spawn on a live id only rebinds the look (a first-person hide is re-applied per frame)
        const restyle = (): void => {
          if (!this.ready || !this.zoneLoaded || this.room !== room) return;
          this.renderer.actors.spawn(key, { look: lookOf(p.body), name: p.name, guildTag: p.guildTag, isLocal: true });
        };
        d.push($(p).listen('body', restyle));
        d.push($(p).listen('guildTag', restyle));
        return;
      }
      this.remotes.add(key, { name: p.name, look: lookOf(p.body), guildTag: p.guildTag, inBattle: p.inBattle, flair: p.flair });
      this.remotes.push(key, state.tick, p.x, p.z, p.angle, p.moving, p.running, p.seq);
      // somebody starts the climb: the lookout on the Ascent whistles (whoever stood here when we came in does not count)
      if (performance.now() - since > 4000) this.wild?.arrived(p.name, p.x, p.z);
      // talking to other players: walk up to them like to an NPC (E opens the player card)
      const target = makeInteractable(`${PLAYER_PREFIX}${key}`, 'player', p.x, p.z, 'Talk to', p.name, this.keyLabel('interact'));
      this.playerTargets.set(key, target);
      this.targets.addDynamic(target);
      d.push(
        $(p).listen('emote', (v: number) => {
          if (!this.ready) return;
          this.renderer.actors.setEmote(key, Math.max(0, Math.min(EMOTE_MAX, v)) as EmoteId);
          if (v === EMOTE_BREAKDANCE || v === WHIP_EMOTE) this.danceAlong(p.x, p.z, emoteLengthMs(v));
          if (v === WHIP_EMOTE && Math.hypot(p.x - this.input.pose.x, p.z - this.input.pose.z) <= DANCE_ALONG_M) this.audio.play(WHIP_SFX, null);
        }),
      );
      d.push(
        $(p).onChange(() => this.remotes.update(key, { name: p.name, look: lookOf(p.body), guildTag: p.guildTag, inBattle: p.inBattle, flair: p.flair })),
      );
      // the bicycle under a rider (render "Bicycle"); off in a battle (the trainer stands at the ring)
      const riding = (): void => {
        const on = p.biking && !p.inBattle;
        // Ewa Utopia: a trainer on their lead sits on it (the follower walks under them)
        const astride = p.riding && !p.inBattle;
        if (on) this.remoteBiking.add(key);
        else this.remoteBiking.delete(key);
        if (astride) this.remoteRiding.add(key);
        else this.remoteRiding.delete(key);
        if (this.ready) {
          this.renderer.actors.setMount?.(key, astride ? 'ride' : on ? 'bike' : null);
          this.followerPool?.setRidden(key, astride);
        }
      };
      this.company?.set(key, p.company);
      d.push($(p).listen('company', (v: string) => this.company?.set(key, v)));
      riding();
      d.push($(p).listen('biking', riding));
      d.push($(p).listen('riding', riding));
      d.push($(p).listen('inBattle', riding));
      // Ewa Utopia: another trainer in free flight, drawn at their height over the ground
      const airborne = (): void => {
        if (p.flying && !p.inBattle) this.remoteAlt.set(key, p.alt);
        else if (this.remoteAlt.has(key)) this.remoteAlt.set(key, 0);
      };
      airborne();
      d.push($(p).listen('flying', airborne));
      d.push($(p).listen('alt', airborne));
    };
    d.push($(state).players.onAdd(onPlayer, true));
    d.push(
      $(state).players.onRemove((_p: PlayerState, key: string) => {
        this.company?.remove(key);
        this.remotes.remove(key);
        this.remoteBiking.delete(key);
        this.remoteRiding.delete(key);
        this.remoteAlt.delete(key);
        this.playerTargets.delete(key);
        this.targets.removeDynamic(`${PLAYER_PREFIX}${key}`);
        this.followers?.remove(key);
      }),
    );
    // A collection's onChange fires for adds / removals only: each spawn's own fields (a wandering x / z, engagedBy)
    // need a per-instance listener, dropped with the spawn.
    const spawnOffs = new Map<string, () => void>();
    d.push(() => {
      for (const off of spawnOffs.values()) off();
      spawnOffs.clear();
    });
    d.push(
      $(state).spawns.onAdd((s: SpawnState) => {
        this.spawns?.add(s);
        spawnOffs.get(s.id)?.();
        spawnOffs.set(s.id, $(s).onChange(() => this.spawns?.update(s)));
      }, true),
    );
    d.push(
      $(state).spawns.onRemove((s: SpawnState) => {
        spawnOffs.get(s.id)?.();
        spawnOffs.delete(s.id);
        this.spawns?.remove(s.id);
      }),
    );
    // watching battles: the rings and their creatures follow the summaries (a turn rewrites `turn` and the field)
    const battleOffs = new Map<string, () => void>();
    d.push(() => {
      for (const off of battleOffs.values()) off();
      battleOffs.clear();
    });
    d.push(
      $(state).battles.onAdd((b) => {
        battleOffs.get(b.id)?.();
        battleOffs.set(b.id, $(b).listen('turn', () => this.syncSpectators()));
        this.syncSpectators();
      }, true),
    );
    d.push(
      $(state).battles.onRemove((b) => {
        battleOffs.get(b.id)?.();
        battleOffs.delete(b.id);
        this.syncSpectators();
        const w = useWatchStore.getState();
        if (w.battleId === b.id && w.ended === null) w.end(b.id, 'The battle is over.');
      }),
    );
    d.push(
      $(state).listen('timeOfDay', (t: number) => {
        // the Dreamrift: a dream floor keeps its own light (`dreamLook`)
        if (this.dreamFloor() !== null || this.onDenFloor()) return;
        // a new trainer's first daylight (state/firstLight.ts): after the first catch the evening falls, once the fight is over
        const from = this.ready && useUiStore.getState().battle === null ? dusk(t) : null;
        if (from !== null) this.director.easeTime(from, DUSK_MS);
        const seen = seenTime(t);
        this.hudWriter.setTimeOfDay(seen);
        if (this.ready) this.director.setTimeOfDay(duskFalls() ? t : seen);
      }, true),
    );
    d.push(
      $(state).listen('weather', (w: string) => {
        if (this.dreamFloor() !== null || this.onDenFloor()) return; // no weather reaches a dream (or a den)
        // weather from real life: the player's city's weather stands in for the zone's
        if (this.ready) this.director.setWeather(useRealWeatherStore.getState().kind ?? (w as WeatherKind));
      }, true),
    );
    // honor shapes the world: the zone's shadow darkens it; the player hears when it falls on the zone or lifts
    let shadowWas = 0;
    d.push(
      $(state).listen('shadow', (n: number) => {
        if (this.dreamFloor() !== null || this.onDenFloor()) return; // a dream's dark is its own (a den's too)
        if (this.ready) this.director.setShadow(n);
        const zoneId = this.roomZone;
        const text = zoneId === null ? null : shadowNotice(zoneDef(zoneId).name, n, shadowWas);
        shadowWas = n;
        if (text !== null) toast('info', text);
      }, true),
    );
    // camp bases: who holds the zone's camp, its banner and its trophies (claims, edits, takeovers)
    const camp = (): void => this.campViews.setState(this.roomZone, state.campOwner, state.campName, state.campTrophies);
    d.push($(state).listen('campOwner', camp, true), $(state).listen('campName', camp), $(state).listen('campTrophies', camp));
    // one sample per remote per applied patch (the interpolation ring), + the server-time offset
    const onPatch = (): void => {
      this.remotes.observeTick(state.tick);
      state.players.forEach(this.pushSample);
      this.syncRaid(state, false);
      this.companions.sync(state, this.ws.selfId);
    };
    this.pushSampleState = state;
    room.onStateChange(onPatch);
    d.push(() => room.onStateChange.remove(onPatch));
    this.roomDisposers = d;
  }

  private pushSampleState: ZoneState | null = null;
  private readonly pushSample = (p: PlayerState, key: string): void => {
    if (key === this.ws.selfId || this.pushSampleState === null) return;
    this.remotes.push(key, this.pushSampleState.tick, p.x, p.z, p.angle, p.moving, p.running, p.seq);
  };

  /**
   * Phase C1: `state.raid` → the den (on a new raid / phase) and the battle controller (hpPct, phase, removal). Runs
   * per applied patch (network callback, not the tick); compares three fields, allocates only on a change.
   */
  private syncRaid(state: ZoneState, force: boolean): void {
    const r = state.raid ?? null;
    const id = r?.id ?? '';
    const phase = r?.phase ?? -1;
    const hp = r?.hpPct ?? -1;
    if (!force && id === this.raidSeenId && phase === this.raidSeenPhase && hp === this.raidSeenHp) return;
    const denChanged = force || id !== this.raidSeenId || phase !== this.raidSeenPhase;
    this.raidSeenId = id;
    this.raidSeenPhase = phase;
    this.raidSeenHp = hp;
    if (denChanged && this.ready && this.zoneLoaded) {
      // the den leases the boss's front (the raid battle's foe shows the same side)
      this.raidDen?.sync(r === null || id === '' ? null : { id, bossSpecies: r.bossSpecies, bossLevel: r.bossLevel, phase, x: r.x, z: r.z });
    }
    this.battle.onRaidState();
  }

  private detachRoom(): void {
    closePhotoMode();
    for (const f of this.roomDisposers) f();
    this.roomDisposers = [];
    this.pushSampleState = null;
    this.raidDen?.clear();
    this.raidSeenId = '';
    this.raidSeenPhase = -1;
    this.raidSeenHp = -1;
    this.company?.clear();
    this.remotes.clear();
    this.spawns?.clear();
    this.throws?.clear();
    this.input.clear();
    this.spectators?.clear();
    for (const id of this.playerTargets.keys()) this.targets.removeDynamic(id);
    this.playerTargets.clear();
    if (useWatchStore.getState().battleId !== null) useWatchStore.getState().stop();
    this.followers?.clear();
  }

  /**
   * Load time (2026-10-25): the renderer's boot compile waits on the GPU process for many seconds with the main thread
   * idle, and the zone load used to start only after it. The zone the player will enter is prepared meanwhile, so its
   * textures load and its geometry builds during the compile; `enterZone`'s `loadZone` adopts it (the same spec as
   * `SceneDirector.doLoad`: `sameZone` compares id, seed and harvest level). The zone is the joined room's when the
   * join already landed, else the session's (`hydrateFromMe` seeds it from `/me` presence before the play route
   * mounts the world; it is the zone `PlayShell` enters). A wrong guess is dropped by that `loadZone`.
   */
  private prepareBootZone(r: Renderer): void {
    if (this.inArena || this.ws.kind === 'arena') return;
    // the Dreamrift: the floor is known once the room's first snapshot names it (the session's zone is the world's)
    if (this.ws.kind === 'dream' && this.roomZone === null) return;
    const s = useSessionStore.getState();
    if (needsOpening(s) || (s.progression === null && worldHint()?.opening === true)) {   // a new account: no flags to read, and the opening's own place
      const m = zoneDef(OPENING_EXIT.zoneId);
      performance.mark('ewa:boot-prepare');
      this.faceArrival(r, OPENING_EXIT.zoneId, OPENING_EXIT);
      this.prepareBodies(r);
      void r.prepareZone?.(withNeighbours(zoneSpecFor(m, 'intact'), m), { focus: { x: OPENING_EXIT.x, z: OPENING_EXIT.z }, eager: true });
      return;
    }
    if (s.progression === null) return;   // the harvest state needs the story flags
    const zoneId = this.roomZone ?? s.zoneId;
    if (zoneId === null) return;
    const z = zoneDef(zoneId);
    // where the player will stand: the room's state once it carries the local player, else the zone's spawn (doLoad's own fallback)
    const room = this.roomZone === zoneId ? this.room : null;
    const focus = (room !== null ? arrivalOf(room, this.ws.selfId) : null) ?? { x: z.spawn.x, z: z.spawn.z };
    performance.mark('ewa:boot-prepare');
    this.faceArrival(r, zoneId, focus);
    this.prepareBodies(r);
    void r.prepareZone?.(withNeighbours(zoneSpecFor(z, harvestStateFor(zoneId, this.flags())), z), { focus, eager: true, sketch: this.comesBack() });
  }

  /**
   * Somebody who was here before and joins a zone: they are let in while the shaders still compile, the land in flat colours that
   * fill in from where they stand (render `sketch.ts`). Not a newcomer (the opening is a film), nor an arena or a dream.
   */
  private comesBack(): boolean {
    const s = useSessionStore.getState();
    return s.progression !== null && !needsOpening(s) && !this.inArena && (this.ws.kind ?? 'zone') === 'zone';
  }

  /**
   * A player who appears at a town's arrival point sees it from the side chosen for it (content `arrivalViewAt`: the square ahead,
   * no market stall before the lens); anywhere else, and from above, the camera keeps the yaw it has.
   */
  private faceArrival(r: Renderer, zoneId: ZoneId, at: { readonly x: number; readonly z: number }): void {
    const v = useViewStore.getState().view === 'topdown' ? null : arrivalViewAt(zoneId, at.x, at.z);
    if (v === null) return;
    if (v.pitchDeg !== undefined) r.camera.tiltTo?.((v.pitchDeg * Math.PI) / 180);
    r.camera.orbitBy?.((v.yawDeg * Math.PI) / 180 - ((r.camera as unknown as { dioramaYaw?: number }).dioramaYaw ?? 0));
  }

  /**
   * The player's own body and the partner that walks behind them, on their way while the renderer still compiles: asked for
   * once the zone stood, their files and programs were the last two seconds before the first frame.
   */
  private prepareBodies(r: Renderer): void {
    const p3 = part3Of(r);
    if (p3 === undefined) return;
    const s = useSessionStore.getState();
    void p3.actors.preloadLooks([lookOf(s.profile?.body ?? 'ranger_m')]).catch(() => undefined);
    const lead = fieldLead(s.inventory?.party ?? []);
    if (lead === null || lead === undefined || useSettingsStore.getState().graphics.creaturesWorld !== '3d') return;
    p3.sprites.setModels(true, 'world');
    const form = wornForm(lead);
    void p3.sprites.preloadModels([form === null ? lead.speciesId : `${lead.speciesId}_${form.id}`], 'world').catch(() => undefined);
  }

  /**
   * A new account's opening (§20.5.11): Mirevale is staged without a room, the player picks a look and a partner inside the
   * scene, `POST /start` gives it to them, and the session's new party lets PlayShell join the room; `enterZone` then takes over
   * the zone that already stands here.
   */
  private async runOpening(): Promise<void> {
    const zoneId: ZoneId = OPENING_EXIT.zoneId;
    const z = zoneDef(zoneId);
    this.openingStage = true;
    this.zone = z;
    try {
      setWorldBoot({ label: `Building ${z.name}`, loadedBytes: null, totalBytes: null });
      await nextFrame();
      await this.director.loadZone(zoneId, 'intact', { x: OPENING_EXIT.x, z: OPENING_EXIT.z });
    } catch (e) {
      console.error('the opening could not be staged', e);
    }
    if (this.disposed || this.cutscenes === null) return;
    const self = this.ws.selfId;
    const dress = (body: string): void => this.renderer.actors.spawn(self, { look: lookOf(body), name: '', guildTag: '', isLocal: true });
    dress(useOpeningStore.getState().body);
    this.input.reconcile(OPENING_EXIT.x, OPENING_EXIT.z, OPENING_EXIT.angle, 0);
    this.renderer.actors.setTransform(self, OPENING_EXIT.x, OPENING_EXIT.z, OPENING_EXIT.angle, false, false);
    this.renderer.camera.follow(self);
    this.faceArrival(this.renderer, zoneId, OPENING_EXIT);   // where the last shot hands over to
    this.input.setEnabled(false);
    this.zoneLoaded = true;
    const offs = [
      useOpeningStore.subscribe((s) => s.body, dress),
      useOpeningStore.subscribe((s) => s.partner, (p) => part3Of(this.renderer)?.scenes.poke(p, 'celebrate')),
    ];
    let chosen: Awaited<ReturnType<typeof askPartner>> | null = null;
    await this.cutscenes.play(OPENING, {
      quiet: true,
      chained: true,
      onHold: async (h) => {
        if (h === 'look') await askLook();
        if (h === 'starter') chosen = await askPartner();
      },
    });
    for (const off of offs) off();
    const got = chosen as Awaited<ReturnType<typeof askPartner>> | null;
    if (got === null || this.disposed || this.cutscenes === null) return;
    await this.cutscenes.play(openingEnd(got.partner), { quiet: true });
    got.enter();
    void markSeen(OPENING.id);
  }

  /** A room (join / handover) is live and the renderer exists: load its zone (`label`: the overlay text, E6 recovery). */
  private async enterZone(room: ZoneRoom, zoneId: ZoneId, label?: string, floorChange = false): Promise<void> {
    // the opening staged this zone already: nothing is built again and no overlay falls
    const staged = this.openingStage && this.director.currentZone === zoneId;
    this.openingStage = false;
    if (this.director.currentZone === zoneId && this.zoneLoaded && !staged) return;
    const z = zoneDef(zoneId);
    const dreaming = isDreamZone(zoneId);
    // the Giant Den: a chamber is a generated floor like a dream's (reloads in place, its own light)
    const denning = isDenZone(zoneId);
    const runFloor = dreaming || denning;
    this.zone = z;
    // a dev-harness walk targets the old zone's coordinates: stop it at the crossing (walkTo resolves false)
    if (this.autopilotTarget !== null) {
      this.autopilotTarget = null;
      this.input.override = null;
    }
    const flags = this.flags();
    // a handover: the overlay covers the blocking part of the next zone's load (its first frame lifts it again)
    if (this.firstFrame && !staged) {
      this.awaitingZoneFrame = true;
      setWorldBoot({ ready: false, label: label ?? `Travelling to ${z.name}`, loadedBytes: null, totalBytes: null, compile: null, background: null });
    }
    // where the player will stand: render compiles what the first view there draws before loadZone resolves (T4). A room
    // joined with the renderer already up (back from the arena, a reconnect) has no state patch yet: wait for the one
    // that carries the player, or the first view is predicted at the zone's spawn and the real one stays gated (arrival.ts)
    if (!this.firstFrame) performance.mark('ewa:zone-enter');
    // the Dreamrift: after a descent the room still holds the old floor's position until its next patch (the server moved
    // the crew to the new spawn): wait for one near the spawn, else build the first view there
    const nearSpawn = (p: { readonly x: number; readonly z: number }): boolean => Math.hypot(p.x - z.spawn.x, p.z - z.spawn.z) <= DREAM_ARRIVAL_M;
    const focus = floorChange
      ? ((await awaitArrival(room, this.ws.selfId, { stillCurrent: () => this.room === room && this.roomZone === zoneId && !this.disposed, accept: nearSpawn, timeoutMs: 1500 })) ?? { x: z.spawn.x, z: z.spawn.z })
      : await awaitArrival(room, this.ws.selfId, { stillCurrent: () => this.room === room && !this.disposed });
    if (this.room !== room || this.disposed || (runFloor && this.roomZone !== zoneId)) return;
    if (!this.firstFrame) performance.mark('ewa:zone-arrival');
    // the near statics' atlases are held here only until the zone's LegendaryViews lease them (sync inside loadZone)
    let preload: SpriteLease = NO_LEASE;
    try {
      const sketch = !this.firstFrame && !staged && !runFloor && this.comesBack();
      preload = await this.bindZoneAtlases(zoneId, flags, focus, !sketch);
      // creatures near the arrival point are awake from the first frame; the far ones stand still (no arrival point:
      // every one counts as near until the first nameplate pass)
      this.legendaries?.setViewer(focus?.x ?? Number.NaN, focus?.z ?? Number.NaN);
      this.partners?.setViewer(focus?.x ?? Number.NaN, focus?.z ?? Number.NaN);
      this.ambient?.setViewer(focus?.x ?? Number.NaN, focus?.z ?? Number.NaN);
      setWorldBoot({ label: `Building ${z.name}`, loadedBytes: null, totalBytes: null });
      await nextFrame();
      this.zoneLoaded = false;
      if (!staged && focus !== null) this.faceArrival(this.renderer, zoneId, focus);
      if (!this.firstFrame) performance.mark('ewa:zone-load');
      const townsfolk = Promise.all([this.folk?.preload(zoneId), this.tales?.preload(zoneId)]).catch(() => undefined);
      await this.director.loadZone(zoneId, harvestStateFor(zoneId, flags), focus, { sketch });
      // their bodies came along with the zone; a slow line does not hold it up
      if (!sketch) await Promise.race([townsfolk, new Promise((r) => setTimeout(r, FOLK_WAIT_MS))]);
      if (!this.firstFrame) performance.mark('ewa:zone-loaded');
    } catch (e) {
      console.error('zone load failed', e);
      toast('danger', `${z.name} would not load. Reload the page to try again.`);
      this.dreamFreeze = false;
      return;
    } finally {
      preload.release();
    }
    if (this.room !== room || (runFloor && this.roomZone !== zoneId)) return;
    this.zoneLoaded = true;
    this.governor.arrive();
    this.dreamFreeze = false;
    void readCompanions();
    // the Dreamrift: the floor's own light and grade, its echoes / caches / stair as the run says; the title card lifts
    this.dream.onZone(dreaming ? z : null, dreaming ? useDreamStore.getState().view : null);
    if (dreaming) {
      this.applyDreamLook(zoneId);
      useDreamStore.getState().setSceneZone(zoneId);
    }
    if (denning) this.applyDenLook();
    const profile = useSessionStore.getState().profile;
    const selfId = this.ws.selfId;
    const me = room.state.players.get(selfId);
    this.renderer.actors.spawn(selfId, { look: lookOf(me?.body ?? profile?.body ?? 'ranger_m'), name: me?.name ?? profile?.username ?? '', guildTag: me?.guildTag ?? '', isLocal: true });
    if (me !== undefined) this.input.reconcile(me.x, me.z, me.angle, me.seq);
    this.renderer.actors.setTransform(selfId, this.input.renderX, this.input.renderZ, this.input.pose.angle, false, false);
    this.renderer.camera.follow(selfId);
    // statics took rigs: shrink the remote budget (+ the most any one pocket spawns while the player stands in it,
    // + Phase B7's temporary battle foe)
    const statics = z.npcs.length + z.trainers.length + pocketActorMax(zoneId) + 1;
    this.rigRoom = ACTOR_POOL_SIZE - 1 - SPECTATOR_RIGS - statics;
    this.shareRigs();
    // spawns already in view
    room.state.spawns.forEach((s) => this.spawns?.add(s));
    if (!runFloor) {
      dropLight();
      this.director.setTimeOfDay(seenTime(room.state.timeOfDay));
      this.hudWriter.setTimeOfDay(seenTime(room.state.timeOfDay));
      this.director.setWeather(useRealWeatherStore.getState().kind ?? (room.state.weather as WeatherKind));
      this.director.setShadow(room.state.shadow);
    }
    // Majin vs Tenjin seasons: the last season's winners hold the sky over Solenne
    const skyZone = this.roomZone;
    void factionSkyFor(skyZone).then((mood) => {
      if (this.roomZone === skyZone) this.director.setSkyMood(mood);
    });
    this.input.setEnabled(useUiStore.getState().battle === null);
    this.battle.attach(this.battleView());
    // Phase C1: a raid already open in this room (or opened while the zone built). The den is rebuilt: a raid that opened
    // while the previous zone was still up got its den and prompt then, and the load's unload cleared that prompt (found
    // live: the Deep's raid opens with the descent, before the Deep is built — no "Join raid" at the boss)
    this.raidDen?.clear();
    this.syncRaid(room.state, true);
    // a reload's rejoin: the room's unprompted battleResync lands before this scene listened; ask again. In any zone, not
    // only the Dreamrift (found live in a performance round: a trainer battle open over a reload left the player in an
    // invisible fight, every step refused `inBattle` and snapped back, until a manual resync)
    this.resyncOpenBattle(room);
    wake(zoneId);
  }

  /** The room says this player fights but no battle is open here: ask for it (a battle, or a raid such as the Deep's). */
  private resyncOpenBattle(room: ZoneRoom): void {
    const selfId = this.ws.selfId;
    if (this.battle.active || useUiStore.getState().battle !== null) return;
    if (room.state.players.get(selfId)?.inBattle !== true) return;
    let id: string | null = null;
    room.state.battles.forEach((b) => {
      if (id === null && b.participants.includes(selfId)) id = b.id;
    });
    const raid = room.state.raid;
    if (id === null && raid !== null && raid !== undefined && raid.id !== '' && raid.damageBoard.has(selfId)) id = raid.id;
    if (id !== null && /^[0-9a-f-]{36}$/i.test(id)) this.ws.send('battleResync', { battleId: id });
  }

  /** The dream floor index of the zone the room is on, else null (the Dreamrift). */
  private dreamFloor(): number | null {
    const id = this.roomZone;
    if (id === null || !isDreamZone(id)) return null;
    const m = /_(\d)$/.exec(id);
    return m === null ? null : Number(m[1]);
  }

  /** The Giant Den: the room is on a den chamber. */
  private onDenFloor(): boolean {
    return isDenZone(this.roomZone);
  }

  /** The Giant Den: a chamber's light is the Dreamrift Deep's (a dark hour, the deep grade). */
  private applyDenLook(): void {
    const look = dreamLook(DREAMRIFT_FLOORS - 1);
    this.director.setTimeOfDay(look.timeOfDay);
    this.hudWriter.setTimeOfDay(look.timeOfDay);
    this.director.setWeather('none');
    this.director.setShadow(look.shadow);
    rendererInternals(this.renderer)?.setGrade(look.grade);
  }

  /** The Dreamrift: a floor's light — a night-ish hour, a cool grade, the Deep darker (render's own surfaces). */
  private applyDreamLook(zoneId: ZoneId): void {
    const floor = Number(/_(\d)$/.exec(zoneId)?.[1] ?? 0);
    const look = dreamLook(floor);
    this.director.setTimeOfDay(look.timeOfDay);
    this.hudWriter.setTimeOfDay(look.timeOfDay);
    this.director.setWeather('none');
    this.director.setShadow(look.shadow);
    rendererInternals(this.renderer)?.setGrade(look.grade);
  }

  private prepareSteps = 0;
  private preparedFor: ZoneId | null = null;
  /** the pose at the last prepare check (NaN: none yet in this zone): the closing speed is measured over one check */
  private prepareLastX = Number.NaN;
  private prepareLastZ = 0;

  /**
   * Handover: prepares the linked zone the player is near, or closing on fast enough to reach within
   * `PREPARE_LEAD_S` (`handoverPrepare.ts`; one at a time).
   */
  private prepareNearEdge(): void {
    if (++this.prepareSteps < PREPARE_CHECK_STEPS) return;
    this.prepareSteps = 0;
    const z = this.zone;
    const { x, z: pz } = this.input.pose;
    const dt = (PREPARE_CHECK_STEPS * STEP_MS) / 1000;
    const vx = Number.isNaN(this.prepareLastX) ? 0 : (x - this.prepareLastX) / dt;
    const vz = Number.isNaN(this.prepareLastX) ? 0 : (pz - this.prepareLastZ) / dt;
    this.prepareLastX = x;
    this.prepareLastZ = pz;
    if (z === null || this.director.inBattle) return;
    const pick = pickPrepare(prepareCandidates(z.links, INTERIOR_SIZE[z.kind] / 2, x, pz, vx, vz), this.preparedFor);
    if (pick === null || pick.to === this.preparedFor) return;
    const to = pick.to as ZoneId;
    this.preparedFor = to;
    const next = zoneDef(to);
    const back = OPPOSITE_DIR[pick.dir];
    const [ax, az] = edgePoint(next.kind, back);
    const k = 8;   // the arrival stands ~8 m inside the destination's edge (spine §4.6)
    const arrival = { x: ax + (back === 'e' ? -k : back === 'w' ? k : 0), z: az + (back === 's' ? -k : back === 'n' ? k : 0) };
    void this.director.prepareZone(to, harvestStateFor(to, this.flags()), arrival).catch(() => undefined);
  }

  private onZoneChanged(h: ZoneHandle | null, z: ZoneDef | null): void {
    this.preparedFor = null;
    this.prepareLastX = Number.NaN;
    this.stepCollider = h === null ? null : createStepCollider(h.collider);
    this.input.setCollider(this.stepCollider);
    this.zone = z;
    this.sound.onZone(h === null ? null : z);
    // Phase D9: a cast never survives a zone change; the cast point is a dynamic target of the new zone
    this.fishing.cancel();
    this.fishSpot.enabled = false;
    if (h !== null) this.targets.addDynamic(this.fishSpot);
    this.spawns?.reground();
    this.raidDen?.reground();
    this.spectators?.reground();
    // followers with field powers: this zone's spots, its brambles, and the glide rule over the new collider
    this.field?.onZone(h === null ? null : z);
    this.input.glider = this.field?.glider() ?? null;
    // Ewa Utopia: the updraft columns of a wild zone, and its trails (off them the bicycle rolls at a run)
    this.updrafts?.setZone(h === null ? null : z);
    const trailZone = h !== null && z !== null && hasTrails(z.id) ? z.id : null;
    this.input.trail = trailZone === null ? null : (x: number, zz: number) => onTrail(trailZone, x, zz);
    // Ewa Utopia's free flight: a flier stays inside the zone's edge band (it lands to leave)
    const half = h !== null && z !== null ? regionMapOf(z.id)?.half ?? 0 : 0;
    this.input.flyLimit = Math.max(0, half - FLIGHT.edgeM);
    if (this.input.flying) this.input.setFly(false);
    this.bells?.onZone(h === null ? null : z);
    this.rings?.onZone(h === null ? null : z);
    this.wire?.onZone(h === null ? null : z);
    this.homeward?.onZone(h === null ? null : z);
    // camp bases: the route's camp, drawn as its zone room says
    this.campViews.onZone(h === null ? null : z);
    this.traceViews.onZone(h === null || z === null ? null : z.id);
    this.guildViews.onZone(h === null || z === null ? null : z.id);
    this.roamer?.onZone(h === null || z === null || this.inArena ? null : z.id);
    this.ownEwamon?.onZone(h === null || z === null || this.inArena || this.dreamFloor() !== null ? null : z);
    this.tales?.onZone(h === null ? null : z);
    this.recolour?.onZone(h === null || this.inArena || this.dreamFloor() !== null ? null : z);
    this.folk?.onZone(h === null ? null : z);
    this.wild?.onZone(h === null ? null : z);
    this.arrival?.stop();
    this.showArrival(false);
    if (h !== null && z?.id === 'ewa_utopia' && !getEffectiveSettings().reduced && Math.hypot(this.input.pose.x - z.spawn.x, this.input.pose.z - z.spawn.z) < ARRIVAL.gateM && arrivalDue(useSessionStore.getState().profile?.id ?? '')) this.arrival?.arm();
    // the rumour board: the last town stood in is the board the More menu opens
    if (h !== null && z !== null) noteZone(z.id);
  }

  /**
   * §20.10.3 phase 3: the zone's static set + the party's static atlases, held for the zone's life (the previous zone's
   * holds idle as these are taken: what both zones show never leaves the GPU), and the front atlases of the legendary
   * statics standing near the arrival point for these flags, so they show from the first frame: returned as a short hold
   * the caller drops once the zone's statics lease them. Parallel, real byte progress from the manifest sizes.
   */
  private async bindZoneAtlases(zoneId: ZoneId, flags: ReadonlySet<string>, focus: { readonly x: number; readonly z: number } | null, wait = true): Promise<SpriteLease> {
    const cat = this.catalog;
    const tex = this.textures;
    if (cat === null || tex === null) return NO_LEASE;
    // a creature holding a relic walks in its form (the follower draws `<species>_<form>`): its atlas joins the party's
    const party = (useSessionStore.getState().inventory?.party ?? []).flatMap((c) => {
      const f = wornForm(c);
      return f === null ? [c.speciesId] : [c.speciesId, `${c.speciesId}_${f.id}`];
    });
    const zoneSet = cat.zoneAtlases(zoneId);
    const partySet = tex.staticAtlasesOf(party);
    const statics = [...zoneSet, ...partySet];
    const near = (s: { readonly x: number; readonly z: number }): boolean => focus === null || Math.hypot(s.x - focus.x, s.z - focus.z) <= STANDING_NEAR_M;
    const standing = visibleStatics(zoneId, flags).filter(near).flatMap((s) => cat.sideAtlas(s.species, 'front') ?? []);
    const fresh = [...statics, ...standing].filter((id) => !tex.isBound(id));
    const total = cat.bytesOf(fresh);
    let loaded = 0;
    const progress = (id: string): void => {
      if (!fresh.includes(id)) return;
      loaded += cat.bytesOf([id]);
      if (!this.firstFrame) setWorldBoot({ label: 'Calling the creatures', loadedBytes: loaded, totalBytes: total > 0 ? total : null });
    };
    if (fresh.length > 0) setWorldBoot({ label: 'Calling the creatures', loadedBytes: 0, totalBytes: total > 0 ? total : null });
    const zone = tex.hold(zoneSet, progress, this.zoneHold);
    this.zoneHold = zone;
    const partyHold = tex.hold(partySet, progress, this.partyHold);
    this.partyHold = partyHold;
    const preload = tex.hold(standing, progress);
    if (wait) await Promise.all([zone.ready, partyHold.ready, preload.ready]);   // else each creature appears with its own
    // the party's backs are what a battle shows of it: their materials compile now, so the lead stands in the ring when it opens
    const sprites = part3Of(this.renderer)?.sprites;
    if (sprites?.modelsEnabled('battle') === false) {
      const warm = (): void => void sprites.warmCards(party.flatMap((sp) => cat.sideAtlas(sp, 'back') ?? []));
      if (this.firstFrame) warm(); else this.warmBacks = warm;   // behind the first view: a battle is seconds away at best
    }
    return preload;
  }

  /** A view's lease on the side it shows (`CreatureTextures.show`); nothing before the sprite pool exists. */
  private leaseSprites(speciesId: string, side: CreatureSide): SpriteLease {
    return this.textures?.show(speciesId, side) ?? NO_LEASE;
  }

  // ---- arena PvP ----------------------------------------------------------------------------------------------------

  private onArenaChange(inArena: boolean): void {
    if (inArena && !this.inArena) {
      this.inArena = true;
      if (this.ready) this.enterArenaScene();
    } else if (!inArena && this.inArena) {
      this.leaveArenaScene();
    }
  }

  /**
   * Into the stadium: the zone (statics, spawns, remotes, its atlas hold) is unloaded, the backdrop registered as the
   * zone root, the trainer placed at the near slot of the ring at the origin; the boot overlay covers the switch and
   * lifts on the next rendered frame (the tick sees `zoneLoaded`). A battle that arrived first is dressed by `attach`.
   */
  private enterArenaScene(): void {
    this.traceArena(`enterArenaScene battle=${this.battle.active}`);
    const r = this.renderer;
    this.evolution?.cancel();
    this.hatch?.cancel();
    closePhotoMode();
    this.cutscenes?.scenes.cancel();
    this.fishing.cancel();
    this.autopilotTarget = null;
    this.input.override = null;
    if (this.input.biking) this.input.setBike(false);
    if (this.input.riding) this.input.setRide(false);
    this.input.setEnabled(false);
    if (this.firstFrame) {
      this.awaitingZoneFrame = true;
      setWorldBoot({ ready: false, label: 'Entering the arena', loadedBytes: null, totalBytes: null, compile: null, background: null });
    }
    this.zoneLoaded = false;
    if (this.prefetchToken !== null) this.prefetchToken.cancelled = true;
    this.rivalActor?.despawn();
    this.director.unloadZone();
    this.renderer.dropPrepared?.();
    this.preparedFor = null;
    this.zone = null;
    this.zoneHold?.release();
    this.zoneHold = null;
    this.partyHold?.release();
    this.partyHold = null;
    this.company?.clear();
    this.remotes.clear();
    this.spawns?.clear();
    this.throws?.clear();
    this.raidDen?.clear();
    this.spectators?.clear();
    this.backdrop?.dispose();
    this.backdrop = mountArenaBackdrop(r);
    // the ring faces the camera's current heading (the battle's push-in keeps it: no zone collider to avoid)
    const fy = headingYaw(this.headingIndex());
    this.arenaFrame.fx = -Math.sin(fy);
    this.arenaFrame.fz = -Math.cos(fy);
    const tod = this.backdrop?.timeOfDay ?? ARENA_FALLBACK.timeOfDay;
    this.director.setTimeOfDay(tod);
    this.hudWriter.setTimeOfDay(tod);
    this.director.setWeather('none');
    const selfId = this.ws.selfId;
    const profile = useSessionStore.getState().profile;
    r.actors.spawn(selfId, { look: lookOf(profile?.body ?? 'ranger_m'), name: profile?.username ?? '', guildTag: '', isLocal: true });
    const me = trainerPose(this.arenaFrame, 0, this.trainerAt);
    r.actors.setTransform(selfId, me.x, me.z, me.angle, false, false);
    r.camera.follow(selfId);
    this.hudWriter.setNameplates([]);
    this.audio.setTheme(this.arenaTheme(), 400);
    this.zoneLoaded = true;
    this.battle.attach(this.battleView());
    // a reload's rejoin: the server's battleResync can land before this scene existed (the router saw its id)
    const a = useArenaStore.getState();
    if (!this.battle.active && a.battleId !== null && a.match?.phase === 'fighting') this.ws.send('battleResync', { battleId: a.battleId });
  }

  /** Out of the stadium: the backdrop goes; the zone room that follows loads the zone (`enterZone`, overlay up). */
  private leaveArenaScene(): void {
    this.traceArena('leaveArenaScene');
    this.inArena = false;
    // a result card still up (the arena closed, a cancelled match): the battle view goes with the arena
    if (this.battle.active) this.battle.reset();
    this.foe.end();
    this.backdrop?.dispose();
    this.backdrop = null;
    this.zoneLoaded = false;
    if (this.firstFrame) {
      this.awaitingZoneFrame = true;
      setWorldBoot({ ready: false, label: 'Returning to the world', loadedBytes: null, totalBytes: null, compile: null, background: null });
    }
  }

  /** The opponent's stand-in in an arena: their body from GET /players/:name (the generic trainer until it arrives). */
  private arenaFoeLook(id: string): { readonly look: string; readonly name: string } | null {
    if (!this.inArena) return null;
    const a = useArenaStore.getState();
    const seat = a.match?.players.find((p) => p.playerId === id);
    return { look: lookOf(a.bodies[id] ?? 'ranger_m'), name: seat?.name ?? 'Opponent' };
  }

  /** The stadium's music between battles: the elite theme for Ranked and the Weekly Cup, the gym theme otherwise. */
  private arenaTheme(): string {
    const kind = useArenaStore.getState().match?.kind ?? null;
    return kind === 'ranked' || kind === 'cup' ? 'elite' : 'gym';
  }

  // ---- messages -----------------------------------------------------------------------------------------------

  private onMessage(m: ServerMessage): void {
    if (m.type === 'inventoryDelta') this.sound.item();
    switch (m.type) {
      case 'battleStart':
        closePhotoMode();
        this.cutscenes?.scenes.cancel();
        this.input.setEnabled(false);
        this.rings?.leave();
        this.updrafts?.cancel();
        this.fishing.cancel();
        this.endApproach(false);
        // a recurring rival: the battle's foe actor stands in for the one that walked up
        this.rivalActor?.despawn();
        this.loadTeams(m.state);
        useUiStore.getState().setDialogue(null);
        this.battle.onBattleStart(m);
        return;
      case 'battleEvents':
        this.battle.onBattleEvents(m);
        return;
      case 'battleResync':
        this.input.setEnabled(false);
        this.rings?.leave();
        this.loadTeams(m.state);
        // Phase C1: a raid's fight starts with this resync — the lobby yields to the battle
        if (useUiStore.getState().modal === 'raidLobby') useUiStore.getState().closeModal();
        this.battle.onBattleResync(m);
        return;
      case 'battleEnd': {
        // a won gym battle: the leader's `post` lines once the result card is dismissed (then the evolve / learn prompts)
        const b = useUiStore.getState().battle;
        if (b !== null && b.battleId === m.battleId && b.format === 'league' && 'winner' in m.outcome && m.outcome.winner === b.seat) {
          // Phase D14: a won rematch says its own `post` lines
          const post = leaguePostDialogue(b.authoritative.sides[b.seat === 0 ? 1 : 0].trainerId, rematchOfBattle(b.authoritative, b.seat, b.rematch));
          const foe = b.authoritative.sides[b.seat === 0 ? 1 : 0].trainerId;
          if (post !== null && (rematchOfBattle(b.authoritative, b.seat, b.rematch) !== null || !this.queueScene(`won_${foe ?? ''}`, () => this.showAfterBattle(post, `league:${m.battleId}:post`)))) {
            this.showAfterBattle(post, `league:${m.battleId}:post`);
          } else if (post !== null) useUiStore.getState().setBattle({ ...b, handover: true });   // the hall gives the badge, not the card
        } else if (b !== null && b.battleId === m.battleId && b.format === 'league' && 'winner' in m.outcome) {
          // lost to a leader: their word for it, once the player is up again
          const lost = leagueLossDialogue(b.authoritative.sides[b.seat === 0 ? 1 : 0].trainerId);
          if (lost !== null) this.showAfterBattle(lost, `league:${m.battleId}:lost`);
        }
        if (b !== null && b.battleId === m.battleId) {
          const foeId = b.authoritative.sides[b.seat === 0 ? 1 : 0].trainerId;
          if (b.rematch !== undefined && foeId !== null && !isReplayBattle(b.battleId)) rematchFought(foeId, b.rematch.wins, 'winner' in m.outcome && m.outcome.winner === b.seat);
          if (isRivalTrainer(foeId)) this.rivalAfterBattle(m.outcome, b.seat);
        }
        this.battle.onBattleEnd(m);
        void readCompanions();
        return;
      }
      case 'chat':
        if (useSettingsStore.getState().social.showChat) this.hudWriter.pushChat(m.name, m.text);
        return;
      case 'storyBeat': {
        const ui = useUiStore.getState();
        const open = ui.dialogue;
        const lines = beatDialogue(m.beatId, m.phase, (id) => this.speakerName(id));
        if (m.phase === 'start') {
          // the client already shows (or has shown, before sending the interact) the beat it predicted; an
          // unpredicted start replaces the dialogue
          if (this.readBeat === m.beatId) {
            this.readBeat = null;
            return;
          }
          if (open !== null && open.targetId === `beat:${m.beatId}`) return;
          if (open !== null && lines !== null && open.lines === lines.lines) return;
          if (lines !== null && ui.battle === null) ui.setDialogue({ speaker: lines.speaker, lines: lines.lines, index: 0, targetId: `beat:${m.beatId}` });
          return;
        }
        if (lines !== null && !this.queueAfterScene(m.beatId, lines)) this.showAfterBattle(lines, `beat:${m.beatId}:after`);
        return;
      }
      case 'throwResult':
        // Ewa Utopia: the thrower's caught card waits for the sequence's star burst (the router toasts the rest)
        this.throws?.onResult(m, ORBS.find((o) => o.id === m.orb)?.name ?? 'Orb');
        return;
      case 'leadStrike':
        // Ewa Utopia: a lead fought a roamer near the player
        if (this.zoneLoaded) this.onLeadStrike(m);
        return;
      case 'orbFlight':
        // Ewa Utopia: an orb in the air near the player (theirs or anyone's): the flight and the catch play here
        if (this.zoneLoaded) this.throws?.onFlight(m, performance.now());
        return;
      case 'raidEvents':
        // Phase C1: a raid round's (or the catch roll's) events drive the battle view
        this.battle.onRaidEvents(m);
        return;
      case 'raidFeed':
        // giant raids: the other trainers' turns of the round on the shared arena
        this.companions.feed(m.raidId, m.hits, this.ws.selfId);
        return;
      case 'trainerSpotted':
        this.onTrainerSpotted(m.trainerId);
        return;
      case 'battleWatch':
        this.onBattleWatch(m);
        return;
      case 'rival':
        // a recurring rival: `near` the model pre-writes its taunt while the player walks; `approach` it walks up
        useRivalStore.getState().setView(m.rival);
        if (m.phase === 'near') prewriteTaunt(rivalScene(m.rival, this.roomZone ?? this.zone?.id ?? ''));
        else this.onRivalApproach(m.rival, m.x, m.z);
        return;
      case 'fieldPower':
        // followers with field powers: the flames, the soil, the splash, the ghosts' haunts
        if (this.ready) this.field?.onMessage(m, performance.now());
        return;
      case 'petted':
        if (this.ready && this.zoneLoaded) this.company?.petted(m.by, m.creatureId, m.speciesId, m.stage);
        return;
      case 'waved':
        heardTogether(m);
        if (m.back) this.waveBack(m.fromId);
        return;
      case 'windRound':
        if (this.ready && this.zoneLoaded) this.bells?.onMessage(m, performance.now());
        return;
      // these three ask as soon as their zone stands, and the answer may be here before `zoneLoaded` is; they know themselves whether they are in their town
      case 'ringForge':
        this.rings?.onMessage(m);
        return;
      case 'nightLine':
        this.wire?.onMessage(m, performance.now());
        return;
      case 'homeward':
        this.homeward?.onMessage(m, performance.now());
        return;
      case 'error':
        // a name that can not be called yet is explained at its spot (the router says nothing of these two)
        if (m.detail !== null) this.recolour?.refused(m.detail);
        return;
      case 'updraft':
        // Ewa Utopia: the server set the trainer down at the landing; the rise and the glide are drawn from here
        if (this.ready && this.zoneLoaded) {
          this.updrafts?.start(m.id, m.ms, performance.now());
          this.hop.cancel();
          // off the bicycle or the lead: the wind carries the trainer alone
          if (this.input.biking) this.input.setBike(false);
          if (this.input.riding) this.input.setRide(false);
        }
        return;
      case 'realWeather':
        // weather from real life (messageRouter keeps the store): null goes back to the zone's weather
        if (this.ready && this.room !== null) this.director.setWeather(m.kind ?? (this.room.state.weather as WeatherKind));
        return;
      default:
        return;
    }
  }

  /** Watching battles: the summaries as the rings read them. */
  private spectatedBattles(): SpectatedBattle[] {
    const out: SpectatedBattle[] = [];
    this.room?.state.battles.forEach((b) => {
      out.push({
        id: b.id,
        wild: b.format === 'wild',
        x: b.x,
        z: b.z,
        angle: b.angle,
        participants: [...b.participants],
        trainers: [...b.trainers],
        field: [...b.field].map((w) => ({ side: w.side === 1 ? 1 : 0, pos: w.pos === 1 ? 1 : 0, species: w.species, flags: w.flags, level: w.level, hpPct: w.hpPct, status: w.status })),
      });
    });
    return out;
  }

  /** Watching battles: the rings near the player (each summary change, and 2 Hz as the player walks). */
  private syncSpectators(): void {
    if (!this.ready || !this.zoneLoaded || this.inArena || this.spectators === null) return;
    this.spectators.sync(this.spectatedBattles(), this.ws.selfId, this.input.pose.x, this.input.pose.z);
    // the Watch panel follows its battle while the player stays near the ring
    const w = useWatchStore.getState();
    if (w.battleId !== null && w.ended === null && !this.spectators.ringIds.includes(w.battleId)) w.stop();
  }

  /** Watching battles: E at a ring, or Watch on a player card. */
  startWatching(battleId: string): void {
    const b = this.room?.state.battles.get(battleId);
    if (b === undefined) {
      toast('info', 'That battle is over.');
      return;
    }
    if ([...b.participants].includes(this.ws.selfId)) return;
    if (Math.hypot(b.x - this.input.pose.x, b.z - this.input.pose.z) > SPECTATE_RANGE_M) {
      toast('info', 'Walk closer to the battle to watch it.');
      return;
    }
    useWatchStore.getState().start(battleId);
  }

  /** Watching battles: a turn of a battle near the player. */
  private onBattleWatch(m: { readonly battleId: string; readonly events: readonly WatchEvent[] }): void {
    this.spectators?.play(m.battleId, m.events);
    const w = useWatchStore.getState();
    if (w.battleId !== m.battleId) return;
    const b = this.room?.state.battles.get(m.battleId);
    if (b === undefined) return;
    // the field before this turn, as the patch may already hold the turn's end: words the lines with the names as they go
    let field = [...b.field].map((f) => ({ side: f.side === 1 ? 1 : 0, pos: f.pos === 1 ? 1 : 0, species: f.species, flags: f.flags, level: f.level, hpPct: f.hpPct, status: f.status }) as const);
    const lines = watchLines(
      m.events,
      {
        sides: [watchSideName(b.trainers[0]), watchSideName(b.trainers[1])],
        species: (side, pos) => field.find((f) => f.side === side && f.pos === pos)?.species ?? null,
      },
      (e) => {
        field = applyWatchEvents(field, [e]) as typeof field;
      },
    );
    w.push(m.battleId, lines);
    const end = m.events.find((e) => e.k === 'end');
    if (end !== undefined && lines.length > 0) w.end(m.battleId, lines[lines.length - 1]!);
  }

  private speakerName(id: string): string {
    const npc = this.zone?.npcs.find((n) => n.id === id);
    if (npc !== undefined) return npc.name;
    return leagueSpeaker(id);
  }

  /** Opens `d` once no battle runs and no dialogue is open (the post-battle prompts wait for it). */
  private showAfterBattle(d: DialogueLines, targetId: string): void {
    this.afterLines.push(d, targetId);
  }

  /** The cutscene of what is said after a beat's fight, once the result card is gone; its lines when it cannot be staged then. */
  private queueAfterScene(beatId: string, lines: DialogueLines): boolean {
    const def = sceneForBeat(beatId, 'after');
    return def !== null && this.queueScene(def.id, () => this.showAfterBattle(lines, `beat:${beatId}:after`));
  }

  /** Scene `id` once nothing else is on screen; `instead` when it cannot be staged then. False: there is no such scene. */
  private queueScene(id: string, instead: () => void): boolean {
    const def = sceneDef(id);
    if (def === null || this.cutscenes === null) return false;
    this.afterLines.pushRun(() => {
      if (this.cutscenes !== null && this.zoneLoaded && !this.inArena) void this.cutscenes.play(def, def.beatId === undefined ? {} : { beat: storyBeat(def.beatId) });
      else instead();
    });
    return true;
  }

  /** SPEC §20.5.12: a returning player opens on themself, and the camera rises to the game's own view; long away, the story so far first. */
  private welcome(): void {
    const { profile, progression } = useSessionStore.getState();
    const now = Date.now();
    const last = profile === null ? null : noteVisit(profile.id, now);
    // what happened, what is ready, what now (world/ReturnCard.tsx); after days away the story so far comes first
    useReturnStore.getState().arrived(last, now, this.zone?.kind === 'town' ? this.zone.id : 'mirevale');
    if (this.cutscenes === null || this.openingStage || this.cutscenes.scenes.active || this.inArena || useUiStore.getState().battle !== null) return;
    const card = welcomeBack(this.flags(), (progression?.badges ?? []) as readonly BadgeId[], last, now);
    if (card !== null) useCutsceneStore.getState().set({ recap: card });
    if (last === null || getEffectiveSettings().reduced || useViewStore.getState().firstPerson) return;
    this.cutscenes.flyIn(WELCOME_MS);
  }

  /** A scene a panel asked for: a mythical arriving, or a memory. Nothing in the story hangs on it; the choices in it choose nothing. */
  private playMemory(id: string): void {
    const def = sceneDef(id);
    if (def === null) return;
    this.afterLines.pushRun(() => {
      if (this.cutscenes === null || !this.zoneLoaded || this.inArena) return;
      void this.cutscenes.play(def, { quiet: true, onHold: () => Promise.resolve(), ...(def.beatId === undefined ? {} : { beat: storyBeat(def.beatId) }) });
    });
  }

  /** Scene `id` once in a player's life (a leader's entrance, a legendary), then `send`; false = seen before, or no way to stage it. */
  private playFirst(id: string, send: () => void): boolean {
    const def = sceneDef(id);
    if (def === null || hasSeen(id) || this.cutscenes === null || !this.zoneLoaded || this.inArena || useUiStore.getState().battle !== null) return false;
    useUiStore.getState().setDialogue(null);
    // skipped: straight into what follows, without a card over it
    void this.cutscenes.play(def, { onRelease: send, quiet: true });
    return true;
  }

  /**
   * The beat's cutscene in place of its dialogue, when it has one and the world can stage it. The interact goes out at the
   * scene's release (or its end), so nothing the lines are about to say has already happened.
   */
  private playBeatScene(beatId: string, send: () => void): boolean {
    const def = sceneForBeat(beatId);
    if (def === null || this.cutscenes === null || !this.zoneLoaded || this.inArena || useUiStore.getState().battle !== null) return false;
    useUiStore.getState().setDialogue(null);
    void this.cutscenes.play(def, {
      beat: storyBeat(beatId),
      onRelease: () => {
        this.readBeat = beatId;
        send();
      },
    });
    return true;
  }

  /** The whole team is out: whoever stands there offers the way back up instead of a fight the server would refuse. */
  private teamOut(speaker: string, targetId: string, creature = false): boolean {
    const talk = teamOutTalk(speaker, targetId, creature);
    if (talk !== null) useUiStore.getState().setDialogue(talk);
    return talk !== null;
  }

  /**
   * Runs an interact plan: the lines open now; the interact is sent now or, for a beat battle / a gym challenge, when
   * the player pages past the last line (Escape = walk away: nothing is sent).
   */
  private runPlan(plan: InteractPlan, targetId: string, send: () => void): void {
    const d = plan.dialogue;
    if (d !== null && plan.sendOnFinish && this.teamOut(d.speaker, targetId)) return;
    if (d === null) {
      send();
      return;
    }
    if (d.beatId !== null && this.playBeatScene(d.beatId, send)) return;
    const target = d.beatId !== null ? `beat:${d.beatId}` : targetId;
    if (!plan.sendOnFinish) {
      useUiStore.getState().setDialogue({ speaker: d.speaker, lines: d.lines, index: 0, targetId: target });
      send();
      return;
    }
    useUiStore.getState().setDialogue({
      speaker: d.speaker, lines: d.lines, index: 0, targetId: target, ...(d.note !== undefined ? { note: d.note } : {}),
      onFinish: () => {
        this.readBeat = d.beatId;
        send();
      },
    });
  }

  // ---- first-person view -----------------------------------------------------------------------------------------

  /**
   * Per frame: first person is on when the player chose it (`state/view.ts`) and the world is free-roaming (no
   * battle, arena, evolution). Entering looks the way the diorama faced; the lens and the DOF follow the change.
   */
  private syncFirstPerson(frameMs: number): void {
    const want =
      useViewStore.getState().firstPerson && this.director.battleFrame === null && !this.inArena && !this.staged && this.cutscenes?.scenes.active !== true && this.photo?.active !== true;
    if (want !== this.fpOn) {
      if (want) {
        const rig = this.renderer.camera as unknown as { dioramaYaw?: number };
        this.fpView.yaw = rig.dioramaYaw ?? 0;
        this.fpView.pitch = FP_START_PITCH;
      }
      this.fpOn = want;
      // the camera sits inside the chibi head: hide the player's own body while looking through its eyes
      this.renderer.actors.setHidden(this.ws.selfId, want);
      const e = getEffectiveSettings().effects;
      this.renderer.setEffects(want ? { ...e, dof: false } : e);
    }
    // re-applied every frame: a zone handover respawns the player's actor (a fresh slot shows its body)
    if (this.fpOn) this.renderer.actors.setHidden(this.ws.selfId, true);
    this.renderer.camera.setFirstPerson(this.fpOn ? this.fpView : null);
    // from behind the trainer or from above; leaving first person lands in the view it was entered from
    const adventure = useViewStore.getState().view === 'adventure';
    this.renderer.setAdventureView?.(adventure);
    this.followerPool?.setHeel(adventure ? this.ws.selfId : null);
    if (this.input.moving && !getEffectiveSettings().reduced && this.throws?.aiming !== true) {
      this.renderer.camera.trail?.(Math.atan2(-Math.sin(this.input.pose.angle), -Math.cos(this.input.pose.angle)), frameMs);
    }
  }

  /** A left-button drag in first person: turn and tilt the view (drag right looks right, drag up looks up). */
  private look(dx: number, dy: number): boolean {
    if (!this.fpOn) return false;
    this.fpView.yaw -= dx * LOOK_RAD_PER_PX;
    this.fpView.pitch = Math.max(-FP_PITCH_MAX, Math.min(FP_PITCH_MAX, this.fpView.pitch - dy * LOOK_RAD_PER_PX));
    return true;
  }

  // ---- the emote wheel (emotes 7..14) ----------------------------------------------------------------------------

  /**
   * A pick on the emote wheel (G): the emote goes to the room (the others see it on this player's avatar) and plays
   * on the player's own actor at once (the server does not echo a player's own emote). The breakdance brings its
   * fanfare, the whip / nae nae its song, the high five its slap, "you, me, battle" the spotted sting; for the dances every villager within
   * DANCE_ALONG_M hops along. First person stays on: the eye rides the emoting head (render `emoteHead`).
   */
  /** A wave meant for one trainer: the player's own turns to them and waves, the server tells them. */
  private waveAt(id: string): void {
    if (!this.ready || this.inArena) return;
    const p = this.room?.state.players.get(id);
    if (p === undefined) return toast('info', 'They have gone.');
    if (useTogether.getState().waver?.id === id) useTogether.setState({ waver: null });
    this.input.pose.angle = Math.atan2(p.x - this.input.pose.x, p.z - this.input.pose.z);
    this.ws.send('interact', { targetId: id, kind: 'wave' });
    this.renderer.actors.setEmote(this.ws.selfId, 1);
  }

  /** The wave was answered: both cheer, or high five when they stand close (as the server showed it to everybody else). */
  private waveBack(id: string): void {
    const p = this.room?.state.players.get(id);
    if (!this.ready || p === undefined || this.director.battleFrame !== null) return;
    const near = Math.hypot(p.x - this.input.pose.x, p.z - this.input.pose.z) <= 3.5;
    this.input.pose.angle = Math.atan2(p.x - this.input.pose.x, p.z - this.input.pose.z);
    this.renderer.actors.setEmote(this.ws.selfId, near ? 8 : 2);
    if (near) setTimeout(() => { if (this.ready) this.audio.play('hit_normal', null); }, HIGH_FIVE_SLAP_MS);
  }

  private emote(n: WheelEmote): void {
    // a battle does not hold it: the trainers stand in the ring with the crowd round them, and may cheer or taunt
    if (!this.ready || this.inArena || this.worldBlocked({ battle: false })) return;
    this.ws.send('emote', { emote: n });
    this.renderer.actors.setEmote(this.ws.selfId, n);
    if (n === EMOTE_BREAKDANCE) this.audio.play('ui_stinger_victory_trainer', null);
    else if (n === WHIP_EMOTE) this.audio.play(WHIP_SFX, null);
    else if (n === 9) this.audio.play('spotted', null);
    else if (n === 8) setTimeout(() => { if (this.ready) this.audio.play('hit_normal', null); }, HIGH_FIVE_SLAP_MS);
    if (n === EMOTE_BREAKDANCE || n === WHIP_EMOTE) this.danceAlong(this.input.pose.x, this.input.pose.z, emoteLengthMs(n));
  }

  /** The villagers near a dancer hop along for the dance's length. */
  private danceAlong(x: number, z: number, ms: number): void {
    const r2 = DANCE_ALONG_M * DANCE_ALONG_M;
    this.director.forEachStatic((id, sx, sz) => {
      const dx = sx - x;
      const dz = sz - z;
      if (dx * dx + dz * dz <= r2) this.renderer.actors.setHop(id, ms);
    });
    this.folk?.dance(x, z, DANCE_ALONG_M, ms);
  }

  // ---- NPC talk: slap / kick ------------------------------------------------------------------------------

  /**
   * The tool pass decided the NPC hits the player: its actor lunges in and back; at contact the sound, a camera shake
   * and (a kick) the knockback. `onHit` runs at contact, or at once when the NPC has no actor here (a beat's speaker).
   */
  private npcStrike(kind: StrikeKind, npcId: string, onHit: () => void): void {
    const home = this.ready ? this.director.staticPose(npcId) : null;
    if (home === null) return onHit();
    this.strikeFx ??= new NpcStrike(this.renderer.actors);
    this.strikeFx.start(npcId, home, this.input.renderX, this.input.renderZ, () => {
      this.audio.play(kind === 'kick' ? 'impact_fighting' : 'hit_normal', null);
      this.renderer.camera.shake(kind === 'kick' ? 0.4 : 0.18, kind === 'kick' ? 380 : 220);
      if (kind === 'kick') this.input.shove(this.input.pose.x - home.x, this.input.pose.z - home.z, KICK_SHOVE_MS);
      onHit();
    });
  }

  /** The player hits the NPC: their actor lunges in and back; at contact the sound and shake (a kick throws the NPC). */
  private playerStrike(kind: StrikeKind, npcId: string, onHit: () => void): void {
    const home = this.ready ? this.director.staticPose(npcId) : null;
    if (home === null) return onHit();
    this.strikeFx?.finish();
    this.playerStrikeFx ??= new PlayerStrike(this.renderer.actors);
    this.playerStrikeFx.start(kind, npcId, home, this.input.renderX, this.input.renderZ, () => {
      this.audio.play(kind === 'kick' ? 'impact_fighting' : 'hit_normal', null);
      this.renderer.camera.shake(kind === 'kick' ? 0.3 : 0.14, kind === 'kick' ? 300 : 180);
      onHit();
    });
  }

  // ---- trainer sight ---------------------------------------------------------------------------------------------

  /**
   * A trainer saw the player (the server holds them): input locks, the "!" goes up over the trainer with the `spotted`
   * sting, the trainer walks up, then its lines open (a story trainer's beat, else its own), and paging past them (or
   * Escape) sends the interact that starts the fight.
   */
  private onTrainerSpotted(trainerId: string): void {
    const z = this.zone;
    const send = (): void => {
      this.ws.send('interact', { targetId: trainerId, kind: 'npc' });
      this.armApproachFallback();
    };
    const tr = z === null ? undefined : (z.trainers.find((x) => x.id === trainerId) ?? interiorTrainers(z.id).find((x) => x.id === trainerId));
    if (!this.ready || z === null || tr === undefined) return send();
    this.input.setEnabled(false);
    this.fishing.cancel();
    useUiStore.getState().setDialogue(null);
    this.approach ??= new TrainerApproach(this.renderer.actors);
    const home = this.director.staticPose(trainerId) ?? { x: tr.x, z: tr.z, angle: 0 };
    this.audio.play('spotted', null);
    this.approach.start(trainerId, home, this.input.renderX, this.input.renderZ, () => {
      const plan = trainerPlan(z.id, trainerId, this.flags());
      const d = plan.dialogue ?? (tr.lines.length > 0 ? { speaker: tr.name, lines: tr.lines, beatId: null } : null);
      if (d === null) return send();
      if (d.beatId !== null && this.playBeatScene(d.beatId, send)) return;
      useUiStore.getState().setDialogue({
        speaker: d.speaker, lines: d.lines, index: 0, targetId: d.beatId !== null ? `beat:${d.beatId}` : trainerId, obligatory: true,
        onFinish: () => {
          this.readBeat = d.beatId;
          send();
        },
      });
    });
  }

  /** The fight did not start (the server refused): the trainer goes back to its spot and the player may move again. */
  private armApproachFallback(): void {
    if (this.approachTimer !== null) clearTimeout(this.approachTimer);
    this.approachTimer = setTimeout(() => {
      this.approachTimer = null;
      if (useUiStore.getState().battle === null) this.endApproach(true);
    }, 6_000);
  }

  private endApproach(restore: boolean): void {
    if (this.approachTimer !== null) clearTimeout(this.approachTimer);
    this.approachTimer = null;
    const a = this.approach;
    if (a === null || !a.active) return;
    const id = a.trainerId!;
    a.end(restore ? (this.director.staticPose(id) ?? undefined) : undefined);
    if (id === RIVAL_ACTOR_ID && restore) this.rivalActor?.despawn();
    if (restore) this.input.setEnabled(true);
  }

  // ---- a recurring rival ---------------------------------------------------------------------------------------

  /** How long the rival's walk-up waits for the model's taunt after it arrives (it was asked at `near`). */
  private static readonly TAUNT_WAIT_MS = 2_500;
  /** How long the parting line waits for the model once the result card is dismissed. */
  private static readonly PARTING_WAIT_MS = 3_000;

  /**
   * The rival stepped out at (x, z) and the server holds the player: its actor spawns there with the "!", walks up
   * (trainer sight's approach), says its taunt (the model's when it is back, else the template), and paging past it
   * sends the interact that starts the fight.
   */
  private onRivalApproach(view: RivalView, x: number, z: number): void {
    const targetId = rivalTrainerId(view.name);
    const send = (): void => {
      this.ws.send('interact', { targetId, kind: 'npc' });
      this.armApproachFallback();
    };
    if (!this.ready || this.zone === null) return send();
    const scene = rivalScene(view, this.zone.id);
    this.input.setEnabled(false);
    this.fishing.cancel();
    useUiStore.getState().setDialogue(null);
    this.rivalActor ??= new RivalExit(this.renderer.actors);
    this.rivalActor.spawnFor(view.look, view.name);
    this.approach ??= new TrainerApproach(this.renderer.actors);
    this.audio.play('spotted', null);
    this.approach.start(RIVAL_ACTOR_ID, { x, z }, this.input.renderX, this.input.renderZ, () => {
      void tauntLine(scene, World.TAUNT_WAIT_MS).then((line) => {
        if (this.approach?.trainerId !== RIVAL_ACTOR_ID || useUiStore.getState().battle !== null) return;
        useUiStore.getState().setDialogue({ speaker: view.name, lines: [line.text], index: 0, targetId: RIVAL_ACTOR_ID, obligatory: true, noTalk: true, onFinish: send });
      });
    });
  }

  /**
   * A battle with the rival is over (`outcome` from the battle's side `seat`): the model writes the parting line now;
   * once the result card is dismissed the rival stands before the player, says it (the template when the model is not
   * back in time) and walks off. The line goes to the Profile.
   */
  private rivalAfterBattle(outcome: Extract<ServerMessage, { type: 'battleEnd' }>['outcome'], seat: 0 | 1): void {
    const view = useRivalStore.getState().view;
    const zoneId = this.zone?.id ?? null;
    if (view === null || zoneId === null || !('winner' in outcome)) return;
    const result: RivalOutcome = outcome.winner === 'draw' ? 'draw' : outcome.winner === seat ? 'won' : 'lost';
    const scene = rivalScene(view, zoneId);
    const written = writeParting(scene, result);
    const play = (): void => {
      if (!this.ready || this.zone?.id !== zoneId) return;
      const at = partingStand(this.input.renderX, this.input.renderZ, this.input.pose.angle);
      this.rivalActor ??= new RivalExit(this.renderer.actors);
      this.rivalActor.stand(view.look, view.name, at.x, at.z, at.angle);
      void partingLine(scene, result, written, World.PARTING_WAIT_MS).then((line) => {
        if (useUiStore.getState().battle !== null) return this.rivalActor?.despawn();
        useUiStore.getState().setDialogue({
          speaker: view.name, lines: [line.text], index: 0, targetId: RIVAL_ACTOR_ID, obligatory: true, noTalk: true,
          onFinish: () => this.rivalActor?.leave(this.input.renderX, this.input.renderZ),
        });
        void sendWords(line.text);
      });
    };
    if (useUiStore.getState().battle === null) return play();
    const off = useUiStore.subscribe(
      (st) => st.battle === null,
      (done) => {
        if (!done) return;
        off();
        play();
      },
    );
  }

  // ---- interaction (called from DOM keydown, never from the tick) ------------------------------------------------

  private activate(): void {
    const t = this.targets.current;
    const z = this.zone;
    if (t === null || z === null) return;
    const ui = useUiStore.getState();
    switch (t.kind) {
      case 'npc': {
        const npc = z.npcs.find((n) => n.id === t.id);
        if (npc === undefined) {
          if (this.tales?.activate(t.id) === true) return;
          if (this.recolour?.activate(t.id) === true) return;
          const said = this.folk?.talk(t.id, this.sinceFlags()) ?? null;
          if (said !== null) {
            ui.setDialogue({ speaker: said.speaker, lines: [said.line], index: 0, targetId: t.id, noTalk: true });
            return;
          }
          // Phase A: residents and guides inside the pockets talk client-side (the server has no record of them)
          const inside = interiorNpcs(z.id).find((n) => n.id === t.id);
          // breeding: paging past the Daycare keeper's lines opens the Daycare; the bounty board: the Marshal's, the Wanted board;
          // the rumour board: the town crier's, the town's Rumours
          const opens =
            inside?.role === 'daycare' ? '/play/daycare' : inside?.role === 'bounty' ? '/play/bounties' : inside?.role === 'crier' ? `/play/rumours?town=${encodeURIComponent(z.id)}` : null;
          if (inside === undefined) return;
          ui.setDialogue({
            speaker: inside.name, lines: roundTalk(inside.id, this.flags())?.lines ?? inside.lines, index: 0, targetId: inside.id,
            ...(opens !== null ? { onFinish: () => navigateTo(opens) } : {}),
            ...(inside.persona !== undefined ? { persona: inside.persona } : {}),
          });
          // Team Ewamon HQ: they look up from the desk; the server counts the talk (achievement ach_original_party)
          if (inside.model !== undefined) this.renderer.npcModels?.play(inside.id, 'talk');
          // and Skyrend's spinner: her word is a step of the bells' story
          if (devTeamMember(inside.id) !== null || inside.id === ROUND_SPINNER) this.ws.send('interact', { targetId: inside.id, kind: 'npc' });
          return;
        }
        const plan = npcPlan(z.id, npc, this.flags(), useSessionStore.getState().progression);
        const talk = (): void => this.ws.send('interact', { targetId: npc.id, kind: 'npc' });
        // bringing the colour back: the last place is a film, and the step is taken at its end; without it her lines are said here
        if (recolourTalk(npc.id, this.flags())?.sets === colourFlag(RECOLOUR_LAST) && this.playFirst(colourSceneId(RECOLOUR_LAST), talk)) return;
        // Phase D2 move tutor: its lines, then (paging past the last one) the party's Teach section with its moves
        if (npc.tutor !== undefined && (plan.dialogue === null || plan.dialogue.beatId === null)) {
          const lines = plan.dialogue?.lines ?? npc.lines;
          ui.setDialogue({ speaker: npc.name, lines, index: 0, targetId: npc.id, onFinish: () => navigateTo(`/play/party?tutor=${encodeURIComponent(npc.id)}`) });
          talk();
          return;
        }
        this.runPlan(plan, npc.id, talk);
        return;
      }
      case 'trainer': {
        // the Dreamrift: an echo says its two lines, then the fight (the server: 3 m, one crewmate at a time)
        if (isDreamZone(z.id)) {
          const echo = z.trainers.find((x) => x.id === t.id);
          const fight = (): void => this.ws.send('interact', { targetId: t.id, kind: 'npc' });
          if (echo === undefined || echo.lines.length === 0) fight();
          else ui.setDialogue({ speaker: echo.name, lines: echo.lines, index: 0, targetId: echo.id, noTalk: true, onFinish: fight });
          return;
        }
        if (this.teamOut(t.prompt.target, t.id)) return;
        const plan = trainerPlan(z.id, t.id, this.flags());
        const club = plan.dialogue === null ? foosballPlayer(t.id) : null;
        if (club !== null) {
          // the foosball club: they look up from the table and talk it up, then paging past the last line (the offer)
          // challenges; Escape walks away. Beaten: their defeat line, then the offer again (the server keeps the cooldown).
          const tr = club.trainer;
          const beaten = this.flags().has(`trainer:${tr.id}:beaten`);
          this.renderer.npcModels?.play(tr.id, 'talk');
          ui.setDialogue({
            speaker: tr.name, lines: beaten ? [club.defeat, tr.lines[tr.lines.length - 1]!] : tr.lines, index: 0, targetId: tr.id,
            onFinish: () => this.ws.send('interact', { targetId: tr.id, kind: 'npc' }),
          });
          return;
        }
        const tr = z.trainers.find((x) => x.id === t.id) ?? interiorTrainers(z.id).find((x) => x.id === t.id);
        if (plan.dialogue === null && tr !== undefined && tr.lines.length > 0) toast('info', `${tr.name}: ${tr.lines[0]}`);
        this.runPlan(plan, t.id, () => this.ws.send('interact', { targetId: t.id, kind: 'npc' }));
        return;
      }
      case 'gym': {
        this.prepareHall(t.id);
        const p = useSessionStore.getState().progression;
        const badges = (p?.badges ?? []) as readonly BadgeId[];
        // a rematch: what this trainer says to this player today (state/rematches.ts)
        const opening = rematchOffer(t.id, this.flags(), badges) === null ? null : openingFor(t.id, this.flags());
        const plan = gymPlan(z.id, t.id, this.flags(), badges, opening?.line, p?.rematchAt?.[t.id] ?? null);
        if (plan.sendOnFinish && this.teamOut(plan.dialogue?.speaker ?? t.prompt.target, t.id)) return;
        // a challenge the server will take, for the first time
        if (plan.dialogue !== null && plan.dialogue.beatId === null && plan.sendOnFinish && rematchOffer(t.id, this.flags(), badges) === null && this.playFirst(`enter_${t.id}`, () => this.ws.send('interact', { targetId: t.id, kind: 'gym' }))) return;
        if (opening !== null && plan.dialogue !== null && plan.dialogue.beatId === null) openingSaid(t.id, opening.id);
        this.runPlan(plan, t.id, () => this.ws.send('interact', { targetId: t.id, kind: 'gym' }));
        return;
      }
      case 'item':
        this.sound.expectItem();
        this.ws.send('interact', { targetId: t.id, kind: 'item' });
        return;
      case 'lore': {
        // a hall's readable board (Team Ewamon HQ's pinned list): client-local, nothing over the wire
        const board = interiorsFor(z.id).flatMap((p) => p.def.boards ?? []).find((b) => b.id === t.id);
        if (board !== undefined) {
          ui.setDialogue({ speaker: board.title, lines: board.text, index: 0, targetId: board.id, noTalk: true });
          return;
        }
        const l = z.lore.find((x) => x.id === t.id);
        if (l !== undefined) ui.setDialogue({ speaker: l.title, lines: l.text, index: 0, targetId: l.id, noTalk: true });
        this.ws.send('interact', { targetId: t.id, kind: 'lore' });
        this.audio.play('lore_tablet', null);
        return;
      }
      case 'warp':
        this.ws.send('interact', { targetId: t.id, kind: 'warp' });
        return;
      case 'switch':
        // the server refuses (toast) unless `requires` is held, sets the flag, and may teleport (a snap re-tracks the pocket)
        this.ws.send('interact', { targetId: t.id, kind: 'switch' });
        return;
      case 'pc':
        navigateTo('/play/box');
        return;
      case 'tower': {
        // Phase D14: the attendant's lines; after the Champion, paging past them opens the tower (picker, or the run)
        const inside = interiorNpcs(z.id).find((n) => n.id === t.id);
        const lines = inside?.lines ?? [];
        const speaker = inside?.name ?? 'Tower Attendant';
        if (!this.flags().has(POSTGAME_FLAG)) {
          ui.setDialogue({ speaker, lines, index: 0, targetId: t.id });
          return;
        }
        if (useUiStore.getState().tower !== null) {
          ui.openModal('tower');
          return;
        }
        ui.setDialogue({ speaker, lines, index: 0, targetId: t.id, onFinish: () => useUiStore.getState().openModal('tower') });
        return;
      }
      case 'healer':
        this.ws.send('interact', { targetId: z.id, kind: 'healer' });
        void apiFetch('heal', {})
          .then((res) => {
            applyInventoryDelta(toInventoryDelta({ party: res.party }));
            toast('success', 'Your party is fully healed.');
            noteTutorialEvent('healed');
          })
          .catch(() => toast('warn', 'The healer could not help just now. Try again.'));
        return;
      case 'shop':
        this.ws.send('interact', { targetId: z.id, kind: 'shop' });
        navigateTo('/play/shop');
        return;
      case 'spawn':
        this.ws.send('engageSpawn', { spawnId: t.id });
        return;
      case 'fire':
      case 'flower': {
        // traces: whose fire it is (resting there heals the team), whose flower
        const read = this.traceViews.read(t.id, Date.now());
        if (read === null) return;
        ui.setDialogue({ speaker: t.prompt.target.replace(/^./, (c) => c.toUpperCase()), lines: read.lines, index: 0, targetId: t.id, noTalk: true, ...(t.kind === 'fire' ? { onFinish: () => this.sitAtFire(t) } : {}) });
        if (read.rest) this.ws.send('interact', { targetId: t.id, kind: 'fire' });
        return;
      }
      case 'track': {
        if (t.id.endsWith('lair') && this.teamOut(t.prompt.target, t.id, true)) return;
        const read = this.roamer?.read(t.id) ?? null;
        if (read !== null) ui.setDialogue(read);
        return;
      }
      case 'companion':
        this.ownEwamon?.activate(t.id, this.companionFrame);
        return;
      case 'campfire':
        this.sitAtFire(t);
        return;
      case 'camp':
        // camp bases: the Camp screen (claim, raid, decorate; the server re-checks the fire's range)
        navigateTo('/play/camp');
        return;
      case 'bramble':
      case 'dig':
      case 'dive':
        // followers with field powers: burn, dig, dive (the server re-checks the lead, the range, the day)
        this.field?.activate(t);
        return;
      case 'perch':
        // the bells of Skyrend: a flight, or the board (the server re-checks everything)
        this.bells?.activate(t);
        return;
      case 'anvil':
        // the ring anvil of Cinderhold: the work, or the rail with the rings (the server keeps the iron)
        this.rings?.activate(t);
        return;
      case 'post':
        // the night line of Stormrook: the reel, a knot, the tally (the server counts the posts and the metres)
        this.wire?.activate(t);
        return;
      case 'cord':
        // the walk home in Vesperveil: the lantern on its hook, or a cord beside a door (the server walks the lantern)
        this.homeward?.activate(t);
        return;
      case 'updraft':
        // Ewa Utopia: ride the updraft (the server re-checks the range and that the trainer is free)
        this.updrafts?.activate(t);
        return;
      case 'obstacle': {
        // Phase D10: the server re-checks; the same rule here saves a round trip and words the refusal
        const o = z.obstacles?.find((x) => x.id === t.id);
        if (o === undefined) return;
        const inv = useSessionStore.getState().inventory;
        const types = (inv?.party ?? []).map((c) => speciesDef(c.speciesId)?.types ?? []);
        const why = obstacleRefusal(o.kind, inv?.items ?? {}, types);
        if (why !== null) {
          toast('info', obstacleRefusalText(o.kind, why));
          return;
        }
        this.ws.send('interact', { targetId: o.id, kind: 'obstacle' });
        return;
      }
      case 'fish':
        // Phase D9: the prompt runs client-side; only a landed bite reaches the server
        if (!partyCanBattle(useSessionStore.getState().inventory)) {
          toast('warn', 'Your party needs healing before a battle.');
          return;
        }
        this.fishing.start();
        return;
      case 'static':
        // Phase B1: a legendary static (no flee; BattleMenu reads canFlee=false); the server re-checks gate + flag
        if (this.teamOut(t.prompt.target, t.id, true)) return;
        if (!partyCanBattle(useSessionStore.getState().inventory)) {
          toast('warn', 'Your party needs healing before a battle.');
          return;
        }
        {
          const species = staticTargetId(t.id);
          const meet = (): void => this.ws.send('interact', { targetId: species, kind: 'static' });
          if (!this.playFirst(`meet_${species}`, meet)) meet();
        }
        return;
      case 'guild':
        navigateTo('/play/guild');
        return;
      case 'player': {
        // talking to other players: the player card (friend, message, challenge, trade, watch, block)
        const id = t.id.slice(PLAYER_PREFIX.length);
        // somebody who has just waved is waved back at, with the same key
        if (useTogether.getState().waver?.id === id) return this.waveAt(id);
        const p = this.room?.state.players.get(id);
        if (p === undefined) return;
        ui.openModal('player', { id, name: p.name } satisfies PlayerCardPayload);
        return;
      }
      case 'watch':
        this.startWatching(t.id.slice(WATCH_PREFIX.length));
        return;
      case 'raid': {
        // Phase C1: the den — join (lobby, not in yet) and open the lobby; later phases open it as a view
        const r = this.room?.state.raid ?? null;
        const raidId = raidTargetId(t.id);
        if (r === null || r.id !== raidId) return;
        if (r.phase === 0 && !r.damageBoard.has(this.ws.selfId)) {
          if (!partyCanBattle(useSessionStore.getState().inventory)) {
            toast('warn', 'Heal your party first. Nobody can fight right now.');
            return;
          }
          this.ws.send('raidJoin', { raidId });
        }
        ui.openModal('raidLobby', { raidId });
        return;
      }
    }
  }

  private challengeNearest(): void {
    let best: { id: string; name: string } | null = null;
    let bd = PLAYER_RANGE;
    const sx = this.input.pose.x;
    const sz = this.input.pose.z;
    this.remotes.forEach((id, x, z, info) => {
      if (info.inBattle) return;
      const d = Math.hypot(x - sx, z - sz);
      if (d <= bd) {
        bd = d;
        best = { id, name: info.name };
      }
    });
    const b = best as { id: string; name: string } | null;
    if (b === null) {
      toast('info', 'No trainer close enough to challenge. Walk up to one.');
      return;
    }
    if (!partyCanBattle(useSessionStore.getState().inventory)) {
      toast('warn', 'Your party needs healing before a battle.');
      return;
    }
    this.ws.send('challenge', { targetId: b.id }); // the server confirms with its own "Challenge sent" toast
  }

  private keyLabel(action: 'interact' | 'jump' | 'sneak'): string {
    // a toast names the button in use; the interact key sits on the HUD's prompt, which dresses itself (HudWriter)
    const button = action === 'interact' ? null : padWordFor(action);
    if (button !== null) return button;
    const code = useSettingsStore.getState().keybinds[action][0] ?? (action === 'interact' ? 'KeyE' : action === 'jump' ? 'Space' : 'KeyZ');
    return code.replace(/^Key|^Digit/, '');
  }

  /** The jump key: a cosmetic hop on land while nothing else holds the avatar (first person: the eye rides it). */
  private jump(): void {
    if (!this.ready || !this.zoneLoaded || this.movementBlocked() || this.input.gliding !== null) return;
    // Ewa Utopia's free flight: on a flyable lead the jump key takes off (held, it climbs)
    if (this.input.flying) return;
    if (this.input.riding && this.canTakeOff()) {
      this.input.setFly(true);
      this.flightZoomFrom = this.zoomStop();
      this.renderer.camera.setZoomStop(2);
      const p3 = part3Of(this.renderer);
      p3?.worldFx.field('updraftLift', this.input.renderX, this.stepCollider?.height(this.input.renderX, this.input.renderZ) ?? 0, this.input.renderZ);
      this.sound.wingBeat(1);
      return;
    }
    if (this.stepCollider?.onWater(this.input.pose.x, this.input.pose.z) === true) return;
    this.hop.start(performance.now());
  }

  private movementBlocked(): boolean {
    if (this.capture.typing()) return true;
    // the server holds this player in a battle and refuses every input (`inBattle`): a predicted step would only snap back,
    // every 50 ms, until the battle shows (a rejoin's resync in flight)
    if (this.room?.state.players.get(this.ws.selfId)?.inBattle === true) return true;
    // Ewa Utopia: riding an updraft (the server holds every input until the landing)
    if (this.updrafts?.flying === true) return true;
    // the bells of Skyrend: held on the perch
    if (this.bells?.holding === true) return true;
    // the last steps to the anvil are taken for them
    if (this.rings?.walking === true) return false;
    return this.worldBlocked();
  }

  private worldBlocked(opts: { readonly battle?: boolean; readonly photo?: boolean } = {}): boolean {
    const ui = useUiStore.getState();
    return (
      (ui.battle !== null && opts.battle !== false) || ui.evolution !== null || ui.hatching || ui.dialogue !== null || ui.modal !== 'none' || ui.chatOpen || ui.prompts.length > 0 || ui.trade !== null || ui.challenge !== null ||
      menuOpen() || cutsceneOpen() || (opts.photo !== false && photoOpen()) ||
      this.fishing.active || this.rings?.open === true ||
      useBuddyTalkStore.getState().creatureId !== null
    );
  }

  // ---- Phase D8–D11 world systems ---------------------------------------------------------------------------------

  // ---- photo mode ------------------------------------------------------------------------------------------------

  /** What keeps photo mode shut, or ends it; 'menu' = only a panel that is still closing. */
  private photoRefusal(): string | null {
    if (!this.ready || !this.zoneLoaded || this.room === null || this.openingStage || useUiStore.getState().connection !== 'connected') return 'The world is still loading.';
    if (this.inArena || this.director.inBattle || this.approach?.active === true || this.staged || this.strikeFx?.active === true || this.playerStrikeFx?.active === true) return 'Not right now.';
    if (this.input.flying || this.input.gliding !== null || this.updrafts?.flying === true) return 'Land first, then take your picture.';
    // the camera still flying in from the greeting
    if (this.photo?.active !== true && (part3Of(this.renderer)?.rig.cine.k ?? 0) > 0) return 'menu';
    if (menuOpen()) return 'menu';
    return this.worldBlocked({ photo: false }) ? 'Not right now.' : null;
  }

  private makePhotoHost(r: Renderer, p3: NonNullable<ReturnType<typeof part3Of>>): PhotoHost | null {
    return createPhotoHost({
      renderer: r, part3: p3, director: this.director,
      selfId: () => this.ws.selfId,
      selfPose: () => ({ x: this.input.renderX, z: this.input.renderZ, angle: this.input.pose.angle }),
      refusal: () => this.photoRefusal(),
      zoneName: () => this.zone?.name ?? '',
      trainerName: () => useSessionStore.getState().profile?.username ?? '',
      hasFollower: () => this.selfFollowerShown && !this.input.riding && p3.followers.positionOf(this.ws.selfId, this.scratchV) !== null,
      riding: () => this.input.riding || this.input.biking,
      members: () => this.standing().map((c) => ({ id: c.id, name: c.nickname ?? speciesDef(c.speciesId)?.name ?? c.speciesId, speciesId: c.speciesId, form: wornForm(c)?.id ?? null, shiny: c.isShiny === true })),
      team: this.photoTeam,
      atFire: () => this.ownEwamon?.campTeam?.mind != null,
      clearLine: (ax, az, bx, bz) => { if (this.ownEwamon?.tentOn(ax, az, bx, bz) === true) return false; for (let k = 0; k <= 8; k++) { const u = k / 8 * 0.7; if (!this.dryGround(ax + (bx - ax) * u, az + (bz - az) * u)) return false; } return true; },
      firstPerson: () => this.fpOn,
      setHudVisible: (on) => this.hudWriter.setVisible(on),
      hudVisible: () => useUiStore.getState().hudVisible,
      click: () => this.audio.play('switch', null),
      kept: (shot) => this.pictureKept(shot),
    });
  }

  /** Its book has a line about a picture that was kept, and this browser a small copy beside it. */
  private pictureKept(shot: PhotoShot): void {
    const first = shot.who[0];
    if (first === undefined) return;
    const of = (COMPANION_PICTURES as readonly string[]).includes(shot.moment ?? '') ? (shot.moment as CompanionPicture) : 'first';
    // an offer is about the one that changed or the one with the odd coat, not about whoever stands first
    const whom = shot.about ?? first;
    this.ws.send('interact', { targetId: pictureOf(of, whom), kind: 'picture' });
    void keepInAlbum(shot.plain, (of === 'team' ? shot.who : [whom]).map((id) => albumKey(id, of)), Date.now());
  }

  private items(): Readonly<Record<string, number>> {
    return useSessionStore.getState().inventory?.items ?? NO_ITEMS;
  }

  /** Phase D8: prediction surfs where the server lets this player (HM Surf, water that is not lava, not riding). */
  private canSurf(): boolean {
    return (this.items()['HM Surf'] ?? 0) > 0 && this.zone !== null && this.zone.biome !== 'cinder' && !this.input.biking && !this.input.riding;
  }

  /** Phase D11: why the bike cannot come out here (null = it can): the server's bike cap rules. */
  private bikeRefusal(): string | null {
    if ((this.items()[BIKE_ITEM] ?? 0) <= 0) return 'You have no bicycle.';
    if (this.director.pocket !== null) return 'No riding indoors.';
    if (this.stepCollider?.onWater(this.input.pose.x, this.input.pose.z) === true) return 'You cannot ride on water.';
    return null;
  }

  /**
   * Ewa Utopia (SPEC §30.3.10): the throw key went down: aim (the director swings the arc onto the roamer ahead), or a
   * toast saying why not.
   */
  private aimStart(): void {
    if (!this.ready || this.throws === null) return;
    const why = this.throws.start();
    if (why !== null) toast('info', why);
  }

  /**
   * Ewa Utopia (SPEC §30.3.10): the lead attacks a roamer: the one the aim's arc meets, else the nearest free one ahead
   * within reach (12 m, a 60° cone). The server answers everyone near with `leadStrike`.
   */
  private leadStrike(): void {
    if (!this.ready || !this.zoneLoaded || this.zone?.kind !== 'wild' || this.spawns === null) return;
    if (useUiStore.getState().battle !== null || this.input.biking || this.input.riding || this.input.flying) return;
    const aimed = this.throws?.aimedId ?? null;
    let best: string | null = aimed;
    if (best === null) {
      const px = this.input.renderX; const pz = this.input.renderZ;
      const a = this.input.pose.angle; const fx = Math.sin(a); const fz = Math.cos(a);
      let bestD = Infinity;
      for (const r of this.spawns.roamers(this.roamerScratch, WILD_MODES)) {
        if (r.held) continue;
        const dx = r.x - px; const dz = r.z - pz; const d = Math.hypot(dx, dz);
        if (d > 12 || d < 0.3 || (dx * fx + dz * fz) / d < Math.cos(1.05)) continue;
        if (d < bestD) { bestD = d; best = r.id; }
      }
    }
    if (best === null) { toast('info', 'No wild Ewamon in reach. Stand within 12 m of one and face it.'); return; }
    this.ws.send('leadStrike', { spawnId: best });
  }

  /**
   * The guide's eye (guide/state.ts): how far to turn from where the camera looks to face a ground point, clockwise, and
   * where the point is on the page. The camera's own direction, so it holds in every view.
   */
  guideEye(x: number, z: number): { readonly turn: number; readonly page: { readonly x: number; readonly y: number } | null } | null {
    if (!this.ready || !this.zoneLoaded || !this.input.isPlaced) return null;
    const cam = this.renderer.camera.camera;
    const f = cam.getWorldDirection(this.scratchV);
    const dx = x - this.input.pose.x;
    const dz = z - this.input.pose.z;
    const turn = Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz);
    const head = this.scratchV.set(x, (this.stepCollider?.height(x, z) ?? 0) + GUIDE_PIN_M, z);
    return { turn, page: pageAnchor(head, cam, this.canvas.getBoundingClientRect()) };
  }

  /** The screen point (CSS px of the canvas) of a world point, or null behind the camera. */
  private screenOf(x: number, y: number, z: number): { x: number; y: number } | null {
    const cam = this.renderer.camera.camera;
    this.scratchV.set(x, y, z).project(cam);
    if (this.scratchV.z > 1) return null;
    const r = this.canvas.getBoundingClientRect();
    return { x: (this.scratchV.x * 0.5 + 0.5) * r.width, y: (-this.scratchV.y * 0.5 + 0.5) * r.height };
  }

  /**
   * Ewa Utopia: a lead's strike near the player (theirs or anyone's): the lead lunges, the blow lands on the roamer
   * (a burst, its hurt pose, the number and its hp bar), then the roamer answers (its lunge, a burst on the lead).
   */
  private onLeadStrike(m: ServerMessageOf<'leadStrike'>): void {
    const p3 = part3Of(this.renderer);
    const spawns = this.spawns;
    if (p3 === undefined || spawns === null) return;
    const ground = (x: number, z: number): number => this.stepCollider?.height(x, z) ?? 0;
    const leadAt = (): { x: number; z: number } | null => {
      const v = this.followerPool?.positionOf(m.by, this.scratchV);
      if (v !== null && v !== undefined) return { x: v.x, z: v.z };
      const me = m.by === this.ws.selfId;
      return me ? { x: this.input.renderX, z: this.input.renderZ } : null;
    };
    const pct = (d: number): string => `-${Math.max(1, Math.round(d * 100))}%`;
    const sfx = (b: { crit: boolean; effectiveness: number }): string => (b.crit ? 'hit_crit' : b.effectiveness >= 2 ? 'hit_super' : b.effectiveness < 1 ? 'hit_weak' : 'hit_normal');
    // the lead dashes at the roamer and back (its lunge on arrival); the blow lands as it gets there
    const target = spawns.positionOf(m.spawnId);
    if (target !== null) this.followerPool?.dashTo(m.by, target.x, target.z, 1100);
    setTimeout(() => { if (!this.disposed && this.zoneLoaded) this.followerPool?.billboardOf(m.by)?.setPose('lunge', 360); }, 300);
    setTimeout(() => {
      if (this.disposed || !this.zoneLoaded) return;
      const at = spawns.positionOf(m.spawnId);
      if (at === null) return;
      const y = ground(at.x, at.z);
      p3.worldFx.catchFx('strike', at.x, y, at.z);
      spawns.strikePose(m.spawnId, 'hurt');
      if (m.hit !== null) this.audio.play(sfx(m.hit), null);
      const sp = this.screenOf(at.x, y + 1.6, at.z);
      if (sp !== null) useThrowUiStore.getState().addPop({ x: sp.x, y: sp.y, text: m.hit === null ? 'Missed' : m.hit.dealt > 0 ? pct(m.hit.dealt) : 'No effect', kind: 'hit', crit: m.hit?.crit === true, hp: m.roamerHp }, performance.now());
    }, 450);
    if (m.counter === null) return;
    const counter = m.counter;
    setTimeout(() => {
      if (this.disposed || !this.zoneLoaded) return;
      spawns.strikePose(m.spawnId, 'lunge');
    }, 600);
    setTimeout(() => {
      if (this.disposed || !this.zoneLoaded) return;
      const at = leadAt();
      if (at === null) return;
      const y = ground(at.x, at.z);
      p3.worldFx.catchFx('strike', at.x, y, at.z);
      // the answer lands on the lead while it is still at the roamer
      this.followerPool?.billboardOf(m.by)?.setHurt(1);
      this.audio.play(sfx(counter), null);
      const sp = this.screenOf(at.x, y + 1.4, at.z);
      if (sp !== null) useThrowUiStore.getState().addPop({ x: sp.x, y: sp.y, text: counter.dealt > 0 ? pct(counter.dealt) : 'Missed', kind: 'counter', crit: counter.crit, hp: m.by === this.ws.selfId ? m.leadHp : null }, performance.now());
      if (m.by === this.ws.selfId && m.leadHp <= 0) toast('warn', 'Your lead fainted. The next one in your party steps up.');
    }, 720);
  }

  /** Ewa Utopia: why no orb can be aimed now (null: one can). */
  private aimRefusal(): string | null {
    if (this.zone?.kind !== 'wild') return 'Orbs are thrown in Ewa Utopia.';
    if (!this.zoneLoaded || useUiStore.getState().battle !== null || this.director.inBattle) return 'Not now.';
    if (this.input.biking) return 'Get off the bike to throw.';
    if (this.input.riding || this.input.flying) return 'Get down from your Ewamon to throw.';
    if (this.updrafts?.flying === true) return 'Not while you fly.';
    if (this.fpOn) return 'Leave the first-person view to aim.';
    return null;
  }

  /** Ewa Utopia: the aimed throw's world, as the director needs it. */
  private makeThrowDirector(p3: NonNullable<ReturnType<typeof part3Of>>): ThrowDirector {
    const badges = (): { n: number; champion: boolean } => {
      const f = this.flags();
      let n = 0;
      for (const b of BADGE_ORDER) if (f.has(`badge:${b}`)) n++;
      return { n, champion: f.has('champion:zeon:beaten') };
    };
    return new ThrowDirector({
      orbs: () => p3.worldFx.orbs,
      ring: (id) => (id === this.ws.selfId ? this.wornRing() : (this.room?.state.players.get(id)?.ring ?? '')),
      fx: (kind, x, y, z) => p3.worldFx.catchFx(kind, x, y, z),
      ground: (x, z) => this.stepCollider?.height(x, z) ?? this.director.handle?.collider.sample(x, z) ?? 0,
      player: () => ({ x: this.input.renderX, z: this.input.renderZ, angle: this.input.pose.angle }),
      selfId: () => this.ws.selfId,
      roamers: () => this.spawns?.roamers(this.roamerScratch, WILD_MODES) ?? [],
      capture: (id, c) => this.spawns?.setCapture(id, c),
      bag: () => {
        const items = useSessionStore.getState().inventory?.items ?? {};
        const out: { id: string; name: string; count: number }[] = [];
        // the sure orb last: it is the one a trainer keeps for a giant
        for (const o of [...ORBS].sort((a, b) => (a.id === 'aether_orb' ? 1 : 0) - (b.id === 'aether_orb' ? 1 : 0) || a.catchRate - b.catchRate || (a.id < b.id ? -1 : 1))) {
          const n = items[o.id] ?? 0;
          if (n > 0) out.push({ id: o.id, name: o.name, count: n });
        }
        return out;
      },
      odds: (r, orbId, bonus) => {
        const sp = speciesDef(r.speciesId);
        const orb = ORBS.find((o) => o.id === orbId);
        if (sp === undefined || orb === undefined) return 0;
        const maxHp = calcMaxHp(sp.baseHp, r.level);
        return catchOdds({ maxHp, hp: Math.max(1, Math.round(maxHp * r.hp)), species: sp, isAlpha: r.isAlpha, orb, bonus });
      },
      catchCap: () => { const b = badges(); return utopiaCatchCap(b.n, b.champion); },
      sound: (id) => this.sound.orb(id, null, CATCH_BEATS.pullMs),
      setAim: (a) => useThrowUiStore.getState().setAim(a),
      setCard: (c) => useThrowUiStore.getState().setCard(c),
      shoulder: (v) => this.renderer.camera.setShoulder?.(v),
      watch: (p) => this.renderer.camera.setWatch?.(p),
      send: (orb, yaw, pitch) => this.ws.send('throwOrb', { orb, yaw, pitch }),
      refusal: () => this.aimRefusal(),
      moving: () => this.input.moving,
      name: (id) => speciesDef(id)?.name ?? id,
    });
  }

  /**
   * Ewa Utopia (SPEC §3.22): why the lead cannot carry the player here (null = it can), the server's rules: a `wild`
   * zone, a rideable lead (`canRideSpecies`), outdoors, on land.
   */
  private rideRefusal(): string | null {
    if (this.zone?.kind !== 'wild') return 'Ewamon can only be ridden in Ewa Utopia.';
    const lead = fieldLead(useSessionStore.getState().inventory?.party ?? []);
    if (lead === null || !canRideSpecies(lead.speciesId)) return lead === null ? 'You have no Ewamon to ride. Heal your party first.' : `${speciesDef(lead.speciesId)?.name ?? lead.speciesId} is too small to ride. Put a big one in front, like a Thornback, a Rimetusk or a Mesadrake.`;
    if (this.director.pocket !== null) return 'No riding indoors.';
    if (this.stepCollider?.onWater(this.input.pose.x, this.input.pose.z) === true) return 'You cannot ride on water.';
    return null;
  }

  /** Ewa Utopia's free flight, per frame: the camera's zoom back after a landing, the wind streaks at a boost. */
  private stepFlightLook(): void {
    if (!this.input.flying) {
      if (this.flightZoomFrom >= 0) {
        this.renderer.camera.setZoomStop(this.flightZoomFrom as 0 | 1 | 2);
        this.flightZoomFrom = -1;
      }
      return;
    }
    const now = performance.now();
    const speed = Math.hypot(this.input.pose.vx, this.input.pose.vz);
    if (speed > 11 && now - this.windAt > 90) {
      this.windAt = now;
      part3Of(this.renderer)?.worldFx.catchFx('wind', this.input.renderX, this.input.altitude + 1.2, this.input.renderZ);
    }
  }

  /** Ewa Utopia: the lead ridden now can fly, here (a wild zone, outdoors, the flight limit set). */
  private canTakeOff(): boolean {
    const lead = this.rideLead();
    return lead !== null && canFlySpecies(lead) && this.zone?.kind === 'wild' && this.director.pocket === null && this.input.flyLimit > 0;
  }

  /** The species the player would ride now (the lead), or null. */
  private rideLead(): string | null {
    const lead = fieldLead(useSessionStore.getState().inventory?.party ?? []);
    return lead !== null && canRideSpecies(lead.speciesId) ? lead.speciesId : null;
  }

  private toggleBike(): void {
    if (!this.ready || !this.zoneLoaded) return;
    // Ewa Utopia: the mount key climbs onto a rideable lead first (it outpaces the bicycle off the trails)
    if (this.input.riding) {
      if (this.bells?.holding === true) return;
      if (this.input.flying) { toast('info', `Land first: hold ${this.keyLabel('sneak')} to sink to the ground.`); return; }
      this.input.setRide(false);
      toast('info', 'You climb down.');
      return;
    }
    if (this.zone?.kind === 'wild' && this.rideLead() !== null && !this.input.biking) {
      const why = this.rideRefusal();
      if (why === null) {
        this.input.setRide(true);
        const flies = canFlySpecies(this.rideLead()!);
        toast('info', `You climb onto ${speciesDef(this.rideLead()!)?.name ?? 'your Ewamon'}.${flies ? ` Press ${this.keyLabel('jump')} to take off.` : ''}`);
        return;
      }
      toast('info', why);
      return;
    }
    if (this.input.biking) {
      this.input.setBike(false);
      toast('info', 'You fold the bicycle.');
      return;
    }
    const why = this.bikeRefusal();
    if (why !== null) {
      toast('info', why);
      return;
    }
    this.input.setBike(true);
    toast('info', 'You get on the bicycle.');
  }

  /**
   * Once per fixed step (allocation-free): the bike folds itself where riding stops being allowed, prediction's surf
   * mode follows the bag, and the 'fish' target sits on the first water sample ahead (Old Rod held, outdoors, on foot).
   */
  private stepWorldSystems(): void {
    if (this.input.biking && (this.director.pocket !== null || (this.items()[BIKE_ITEM] ?? 0) <= 0)) {
      this.input.setBike(false);
      setTimeout(() => toast('info', 'You fold the bicycle.'), 0);
    }
    // Ewa Utopia: off the lead where riding stops (a new lead, a zone change, indoors)
    if (this.input.riding && this.bells?.active !== true && (this.zone?.kind !== 'wild' || this.director.pocket !== null || this.rideLead() === null)) {
      this.input.setRide(false);
      setTimeout(() => toast('info', 'You climb down.'), 0);
    }
    const c = this.stepCollider;
    if (c !== null) c.setSurf(this.canSurf());
    const spot = this.fishSpot;
    spot.enabled = false;
    const terrain = c?.terrain ?? null;
    if (terrain === null || this.zone === null || this.zone.biome === 'cinder' || this.input.biking || this.input.riding || this.director.pocket !== null || (this.items()['old_rod'] ?? 0) <= 0) return;
    // the Dreamrift: nothing bites in a dream (nor in the Giant Den)
    if (isRunFloor(this.zone.id)) return;
    const pose = this.input.pose;
    // followers: over a dark-water spot a Water lead dives (its E), the rod waits
    if (this.field?.diveNear(pose.x, pose.z) === true) return;
    const dx = Math.sin(pose.angle);
    const dz = Math.cos(pose.angle);
    for (let d = 0.5; d <= FISH_REACH_M + 1e-9; d += 0.5) {
      const wx = pose.x + dx * d;
      const wz = pose.z + dz * d;
      if (!terrain.water(wx, wz)) continue;
      spot.x = wx;
      spot.z = wz;
      spot.enabled = true;
      return;
    }
  }

  private cameraYaw(): number {
    if (!this.ready) return 0;
    if (this.fpOn) return this.fpView.yaw;
    if (this.photo?.active === true) return this.photo.yaw;
    const rig = this.renderer.camera as unknown as { dioramaYaw?: number };
    return rig.dioramaYaw ?? 0;
  }
  private headingIndex(): number {
    return (this.renderer.camera as unknown as { headingIndex?: number }).headingIndex ?? 0;
  }
  private zoomStop(): number {
    return (this.renderer.camera as unknown as { zoomStop?: number }).zoomStop ?? 1;
  }

  // ---- battle view --------------------------------------------------------------------------------------------

  /** the leaders whose chamber a tower fight has borrowed: they step aside for its length */
  private lentBy: readonly string[] = [];
  /** the hall whose leader's set was last asked for (`prepareHallAhead`) */
  private hallAhead: string | null = null;

  /** In a leader's hall: the set of the fight that is ahead of the player builds and compiles while they walk to it. */
  private prepareHallAhead(): void {
    const pocket = this.director.pocket;
    const id = pocket?.def.id ?? null;
    if (id === this.hallAhead) return;
    this.hallAhead = id;
    const leaders = pocket?.def.rooms.flatMap((r) => (r.leader === null ? [] : [r.leader])) ?? [];
    if (leaders.length === 0) return;
    const next = leaders.find((l) => !leagueBeaten(l, this.flags(), (useSessionStore.getState().progression?.badges ?? []) as readonly BadgeId[]));
    this.prepareHall(next ?? leaders[0]!);
  }

  private towerAhead = '';

  /** While the tower's page is open: the set of the floor that comes next builds and compiles behind it. */
  private prepareTowerAhead(): void {
    const ui = useUiStore.getState();
    if (ui.modal !== 'tower' || ui.battle !== null) return;
    const week = ui.tower?.week ?? towerWeek(Date.now());
    const rule = towerRule(week, towerPosition(ui.tower?.phase === 'won' ? ui.tower.runWins : 0).floor);
    const key = `${week}:${rule}`;
    if (key === this.towerAhead || !this.ready) return;
    this.towerAhead = key;
    void part3Of(this.renderer)?.stage.boss.prepare([rule]);
  }

  /** The sets of the rules `leagueId` fights under (the Champion's room has one per creature he sends out), in their order. */
  private prepareHall(leagueId: string): void {
    const hall = leagueHall(leagueId)?.hall;
    if (hall === undefined || !this.ready) return;
    void part3Of(this.renderer)?.stage.boss.prepare([...new Set((hall.phases?.map((p) => p.rule.kind) ?? [hall.rule.kind]))]);
  }

  /**
   * Both teams' looks for the battle's life, so a switch-in never waits: their static atlases, and with "Ewamons in
   * battle" on 3D their bodies (the two on the field first, then the benches, the battle forms last).
   */
  private loadTeams(st: BattleState): void {
    const hold = this.battleSprites.begin(st.sides.flatMap((s) => s.party.flatMap((b) => battleSpriteIds(b.creature.speciesId))));
    const sprites = part3Of(this.renderer)?.sprites;
    // on cards, the benches' materials too: a card waits for its compile, and a switch-in would enter unseen
    if (hold !== null && sprites?.modelsEnabled('battle') === false) void hold.ready.then(() => (hold.released ? undefined : sprites.warmCards(hold.ids)));
    void sprites?.preloadModels(battleModelOrder(st), 'battle');
    // a transformation and a signature move's film are staged in 3D whatever "Ewamons in battle" says: the bodies of those they show
    const films = filmsFor(st);
    void sprites?.preloadModels([...bandModels(st), ...films.bodies], 'cinema');
    if (st.format !== 'raid') void part3Of(this.renderer)?.stage.prepareFilms(films.fx);
  }

  private battleView(): BattleView | null {
    if (!this.ready) return null;
    const r = this.renderer;
    const p3 = part3Of(r);
    const cat = this.catalog;
    const flags = (): { hitstop: boolean; slowmo: boolean } => getEffectiveSettings().effects;
    const typeHex = (t: string | null): string | null => { const cb = getEffectiveSettings().colorblind; return t === null ? null : (TYPE_COLORS[cb === 'none' ? 'default' : cb] as Readonly<Record<string, string>>)[t] ?? null; };
    return {
      enterBattle: (s) => {
        this.traceArena(`enterBattle ${s.format} inArena=${this.inArena}`);
        // from the battle state (the BattleSummary patch can arrive after battleStart)
        this.foe.begin(foeSpecOf(s.foeId, s.foeNpc, this.ws.selfId, (id) => foeIdentity(id)));
        this.lentBy = isTowerFoe(s.foeNpc) ? (this.director.pocket?.def.rooms.flatMap((x) => (x.leader === null ? [] : [x.leader])) ?? []) : [];
        for (const id of this.lentBy) r.actors.setHidden(id, true);
        // Phase C1: the den's boss steps aside while its arena copy fights
        if (s.format === 'raid') this.raidDen?.setHidden(true);
        // the legendary statics step aside too: a static's battle copy stands on the stage (in a hall, on the same spot)
        this.legendaries?.setHidden(true);
        this.roamer?.setHidden(true);
        this.pocketPets?.setHidden(true);
        this.partners?.setHidden(true);
        this.ambient?.setHidden(true);
        this.traceViews.setRing({ x: this.input.renderX, z: this.input.renderZ });
        // arena PvP: the stadium's own floor under the ring
        void this.director.enterBattle(this.inArena ? { ...s, terrain: this.backdrop?.terrain ?? ARENA_FALLBACK.terrain } : s);
        // the staged sequences' trainers (the transformation, the face-off, the orbs they send creatures out with)
        p3?.stage.setTrainers(this.ws.selfId, this.foe.id);
        // each side's orbs in the ring its trainer made
        if (p3 !== null && p3 !== undefined) { const r = p3.stage.catcher.orbs.rings; r[0] = this.wornRing(); r[1] = s.foeId === null ? '' : (this.room?.state.players.get(s.foeId)?.ring ?? ''); }
        // giant raids: the giant beyond the ring, the four trainers' creatures before it, the other three from the seats
        r.stage.setGiantLayout?.(s.format === 'raid');
        if (s.format === 'raid') {
          this.companions.setRaid(s.battleId);
          if (this.room !== null) this.companions.sync(this.room.state, this.ws.selfId);
        }
        // render §10.7.8: a wild battle bursts the tall grass (or sprays the water) round the player as the push-in starts
        const feet = s.format === 'wild' && !this.inArena ? r.actors.feetOf(this.ws.selfId, new Vector3()) : null;
        const under = feet === null ? null : p3?.worldFx.encounterAt(feet.x, feet.y, feet.z) ?? null;
        this.sound.battleStart(s.format, under, s.format === 'league' ? foeIdentity(s.foeNpc ?? '').league?.stage ?? null : null);
        // a leader's fight goes on with the music they were met with
        const stage = s.format === 'league' ? foeIdentity(s.foeNpc ?? '').league?.stage : undefined;
        this.audio.setTheme(s.format === 'raid' ? 'raid' : (stage ?? 'battle'), 400);
      },
      ended: (foeWon) => {
        this.sound.battleEnd(foeWon);
        // Phase B7: the winner cheers, the loser bows (the player's own avatar too)
        this.foe.react(foeWon);
        if (foeWon !== null) r.actors.setEmote(this.ws.selfId, foeWon ? EMOTE_SAD : EMOTE_CHEER);
      },
      exitBattle: () => {
        this.traceArena('exitBattle');
        this.companions.setRaid(null);
        this.foe.end();
        for (const id of this.lentBy) r.actors.setHidden(id, false);
        this.lentBy = [];
        this.raidDen?.setHidden(false);
        this.legendaries?.setHidden(false);
        this.roamer?.setHidden(false);
        this.pocketPets?.setHidden(false);
        this.partners?.setHidden(false);
        this.ambient?.setHidden(false);
        this.traceViews.setRing(null);
        void this.director.exitBattle();
        // the stage disposed its battlers: their sides and the teams' atlases idle (released after the grace period)
        this.battleSprites.end();
        if (this.zone !== null) this.audio.setTheme(this.audio.themeFor(this.zone.id, this.zone.biome), 400);
        else if (this.inArena) this.audio.setTheme(this.arenaTheme(), 400);
      },
      setBattler: (ref, c, key, spriteId) => {
        this.sound.battler(`${ref.side}:${ref.slot}`, c?.speciesId ?? null);
        if (c === null || cat === null) {
          r.stage.setBattler(ref, null);
          this.battleSprites.set(ref, null);
          return;
        }
        // the side this slot shows (the player's back, the foe's front), leased before the billboard asks for it;
        // a battle form shows its own manifest entry (`spriteId`)
        this.battleSprites.set(ref, spriteId ?? c.speciesId);
        r.stage.setBattler(ref, cat.descriptor(c.speciesId, key, c.isAlpha, c.isShiny === true, spriteId));
      },
      setPose: (ref, pose, ms) => r.stage.setPose(ref, pose, ms),
      setGiant: (ref, on) => r.stage.setGiant?.(ref, on, GIANT_GROW_MS),
      hurt: (ref, s) => r.stage.hurt(ref, s),
      vfx: (id, from, to, ms, type) => r.stage.vfx(id as VfxId, from, to, ms, type as TypeName | undefined),
      prewarm: (ids) => r.stage.prewarm(ids as readonly VfxId[]),
      catchOrb: (phase, ref, o) => r.stage.catchOrb?.(phase, ref, o),
      syncFrom: (hp) => r.stage.syncFrom(hp),
      setWeather: (k) => r.stage.setWeather(k as WeatherKind),
      cue: (shot, ms) => r.camera.cue(shot, ms),
      shake: (amp, ms) => r.camera.shake(amp, ms),
      setTimeScale: (s) => r.setTimeScale(s),
      hitstopEnabled: () => flags().hitstop,
      slowmoEnabled: () => flags().slowmo,
      playSfx: (id, at, force, type) => {
        const bb = at === null ? null : p3?.stage.battler(at) ?? null;
        this.sound.battle(id, bb?.feet(this.sfxVec) ?? null, at === null ? null : `${at.side}:${at.slot}`, force, type);
      },
      setBattleHud: (m) => this.hudWriter.setBattle(m),
      setThreat: (on) => this.audio.setThreat(on),
      // music that follows the battle (battle/mood.ts)
      setMood: (m) => this.audio.setBattleMood(m),
      project: (ref, out) => {
        const bb = p3?.stage.battler(ref) ?? null;
        if (bb === null) return false;
        const rect = this.canvas.getBoundingClientRect();
        const cam = r.camera.camera;
        const top = bb.topWorld(this.sfxVec).project(cam);
        if (top.z < -1 || top.z > 1) return false;
        out[0] = rect.left + (top.x * 0.5 + 0.5) * rect.width;
        out[1] = rect.top + (-top.y * 0.5 + 0.5) * rect.height;
        const feet = bb.feet(this.sfxVec).project(cam);
        out[2] = rect.left + (feet.x * 0.5 + 0.5) * rect.width;
        out[3] = rect.top + (-feet.y * 0.5 + 0.5) * rect.height;
        return true;
      },
      // a signature move's effect in 3D in the arena (render stage/signature.ts)
      signature: (fx, from, to, skipMs, clock) => p3?.stage.signature(fx, from, to, { skipMs, clock }) ?? false,
      filmReady: (fx) => p3?.stage.filmReady(fx) ?? false,
      film: (fx, from, to, clock) => p3?.stage.film(fx, from, to, clock) ?? false,
      stopSignature: () => p3?.stage.stopSignature(),
      // the staged sequences (render stage/cinema.ts): the bond transformation, the trainers' face-off, the send-outs
      transform: (ref, kind, speciesId, spriteId, clock) => p3?.stage.transform(ref, kind, { aura: auraOfSprite(speciesId, spriteId) ?? kind, clock }) ?? false,
      faceoff: (own, foe, clock) => { p3?.stage.faceoff(own, foe, clock); },
      sendOut: (ref, ms) => p3?.stage.sendOut(ref.side, ref.slot, ms),
      arrived: (ref) => p3?.stage.battler(ref)?.arrived ?? true,
      // a leader's hall (render stage/boss): the set the rule moves, the turning point, the finish
      hallState: (h, hot, lost, of) => p3?.stage.setHall(h.rule.kind, { clock: h.clock, marks: h.marks, hot, lost, of, color: h.rule.kind === 'echo' ? typeHex(h.last[0]) : null }, rematchPower(useUiStore.getState().battle?.rematch)),
      hallBeat: (rule, cue, n, side, at, ms, type) => p3?.stage.boss.beat(rule, { cue, n, side, slot: (at?.slot ?? 0) as 0 | 1, touched: (at?.side ?? null) as 0 | 1 | null, ms, color: typeHex(type) }),
      bossBeat: (beat, clock) => {
        const boss = p3?.stage.boss;
        this.sound.bossBeat(beat);
        if (beat === 'half') boss?.half();
        else if (beat === 'clear') { boss?.cut(); p3?.stage.winShot.stop(); }
        else if (beat === 'turn') boss?.turn(clock !== null, clock);
        else {
          boss?.finish(clock !== null, clock);
          this.audio.setTheme('victory', 300);
        }
      },
      awaitEntrance: (ref) => p3?.stage.awaitEntrance(ref),
      winShot: (kind, clock) => { p3?.stage.win(kind, clock); this.audio.setTheme('victory', 300); },
      playerName: (id) => this.arenaFoeLook(id)?.name ?? this.remotes.nameOf(id),
    };
  }

  private readonly sfxVec = new Vector3();

  // ---- the loop ------------------------------------------------------------------------------------------------

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = -1;
    this.pacer.reset();
    this.schedule();
  }

  stop(): void {
    this.running = false;
    this.loopGen++;
    this.prevWorkDone = null;
    if (this.raf !== 0) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.hiddenTimer !== null) clearTimeout(this.hiddenTimer);
    this.hiddenTimer = null;
  }

  private schedule(): void {
    if (!this.running) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.hiddenTimer = setTimeout(() => {
        this.hiddenTimer = null;
        this.stepHidden(performance.now());
        this.schedule();
      }, HIDDEN_STEP_MS);
      return;
    }
    if (useSettingsStore.getState().graphics.frameCap === FRAME_CAP_UNLIMITED && this.unlimitedChannel !== null) {
      this.scheduleUnlimited(this.unlimitedChannel);
      return;
    }
    this.raf = requestAnimationFrame(this.onFrame);
  }

  /**
   * Unlimited frame rate: rAF never fires faster than the display, so the next frame is a posted task once the GPU finished
   * the frame BEFORE the one just submitted (WebGPU; two frames in flight, as under rAF: the CPU encodes frame N+1 while the
   * GPU draws frame N, and the queue cannot run away), else at once. With one frame in flight the CPU and GPU took turns and
   * Unlimited fell below the display rate. Tasks interleave with input and the browser's own rendering steps. WebGL2 waits
   * on a fence the same way (`glFenceDone`): posting at once let the GL command queue run frames ahead until the driver
   * stalled, and the world hitched.
   */
  private scheduleUnlimited(channel: MessageChannel): void {
    const gen = this.loopGen;
    channel.port1.onmessage = (e: MessageEvent<number>): void => {
      if (e.data === this.loopGen) this.onFrame(performance.now());
    };
    const post = (): void => channel.port2.postMessage(gen);
    const backend = (this.renderer as Renderer | undefined)?.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } }; gl?: WebGL2RenderingContext | null } | undefined;
    const queue = backend?.device?.queue;
    const gl = backend?.gl;
    const wait = this.prevWorkDone;
    this.prevWorkDone = queue ? queue.onSubmittedWorkDone().catch(() => undefined) : gl ? glFenceDone(gl) : null;
    if (wait) void wait.then(post, post);
    else post();
  }

  private readonly onFrame = (now: number): void => {
    this.raf = 0;
    if (!this.running) return;
    // graphics.frameCap: draw every n-th display refresh, evenly spaced (72 fps at a cap of 60 on a 144 Hz display, not
    // 13.9 / 20.8 ms frames in turn); `framePacer.ts`
    if (!this.pacer.frame(now, this.drawCap())) {
      this.schedule();
      return;
    }
    this.tick(now);
    this.schedule();
  };

  private onVisibility(): void {
    if (!this.running) return;
    this.loopGen++;
    this.prevWorkDone = null;
    if (this.raf !== 0) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.hiddenTimer !== null) clearTimeout(this.hiddenTimer);
    this.hiddenTimer = null;
    if (document.hidden) {
      if (useSettingsStore.getState().audio.muteWhenHidden) setTimeout(() => document.hidden && this.audio.suspend(), 2000);
    } else {
      this.audio.resume();
    }
    this.last = -1;
    this.pacer.reset();
    this.schedule();
  }

  /** Hidden tab: simulation only (prediction, remotes, timeline, audio), no render. */
  private stepHidden(now: number): void {
    const dt = this.last < 0 ? HIDDEN_STEP_MS : Math.min(1000, now - this.last);
    this.last = now;
    // the keys and the stick were let go when the tab went to the back: the trainer stops with them
    this.input.sample();
    let left = dt;
    while (left >= STEP_MS) {
      this.fixedStep();
      left -= STEP_MS;
    }
  }

  private fixedStep(): void {
    if (this.ready && this.zoneLoaded) this.stepWorldSystems();
    this.input.step(STEP_MS);
    // Phase A: pockets are reached only by warps / switch teleports / corrections; the floor test is allocation-free
    if (this.ready && this.zoneLoaded) {
      // over a hall is not in it
      if (!this.input.flying) this.director.updatePocket(this.input.pose.x, this.input.pose.z);
      this.prepareHallAhead();
      this.prepareTowerAhead();
    }
    if (this.ready && this.zoneLoaded) this.prepareNearEdge();
    this.remotes.step(STEP_MS, this.input.pose.x, this.input.pose.z);
    if (this.playerTargets.size > 0) this.remotes.forEach(this.movePlayerTarget);
    this.targets.step(this.input.pose.x, this.input.pose.z, this.worldBlocked() || this.bells?.active === true);
    // "Battle speed" (Settings): the timeline and what the renderer animates to it go faster together
    const rate = this.battle.player.isPlaying ? getEffectiveSettings().battleRate : 1;
    this.renderer?.setPlayback(rate);
    this.battle.player.step(STEP_MS * rate);
    this.audio.step();
  }

  tick(now: number): void {
    if (!this.ready) return;
    const t0 = performance.now();
    const frameDt = this.last < 0 ? STEP_MS : Math.min(250, now - this.last);
    this.last = now;
    // (1)
    this.steerAutopilot();
    this.input.sample();
    // (2)
    this.acc += frameDt;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < MAX_STEPS) {
      this.fixedStep();
      this.acc -= STEP_MS;
      steps++;
    }
    if (steps === MAX_STEPS && this.acc > STEP_MS) this.acc = STEP_MS;
    // render interpolation: the avatar drawn between its last two steps by the time left over, the remotes sampled at the
    // frame's own time — so motion is even whatever the display's rate and however many steps this frame ran
    this.input.interpolate(this.acc / STEP_MS);
    this.remotes.frame(now);
    this.spawns?.frame(frameDt, this.input.renderX, this.input.renderZ, now);
    if (this.zoneLoaded) this.throws?.frame(now);
    if (this.zoneLoaded && this.director.battleFrame === null) this.traceViews.frame(now, this.input.renderX, this.input.renderZ);
    if (this.zoneLoaded && this.director.battleFrame === null) this.guildViews.frame(now, this.input.renderX, this.input.renderZ);
    if (this.zoneLoaded) {
      const selfId = this.ws.selfId;
      const bf = this.director.battleFrame;
      // Ewa Utopia: an updraft flight being drawn (the wisps of the columns near the player go out here too)
      const flying = this.updrafts?.frame(frameDt, now) === true && bf === null;
      if (bf !== null) {
        // each trainer stands beside and behind their own creature, out of the battle camera's ray to it (render
        // `trainerSlot`, M3 review R-all-1), facing the arena (a pvp foe's remote interpolator wrote its server pose this
        // step — both players are frozen in battle, so this only restages it)
        const me = trainerPose(bf, 0, this.trainerAt);
        this.renderer.actors.setTransform(selfId, me.x, me.z, me.angle, false, false);
        const foe = trainerPose(bf, 1, this.trainerAt);
        this.foe.stage(foe.x, foe.z, foe.angle);
      } else if (this.inArena) {
        // arena PvP: before / after the battle the trainer waits at the near slot of the stadium's ring
        const me = trainerPose(this.arenaFrame, 0, this.trainerAt);
        this.renderer.actors.setTransform(selfId, me.x, me.z, me.angle, false, false);
      } else if (this.approach?.active === true) {
        // trainer sight: the player stands and turns toward the trainer walking up (input is locked meanwhile)
        this.approach.update(frameDt);
        const tid = this.approach.trainerId;
        if (tid !== null) this.partners?.follow(tid, this.approach.poseX, this.approach.poseZ, this.approach.poseAngle);
        const rx = this.input.renderX;
        const rz = this.input.renderZ;
        this.renderer.actors.setTransform(selfId, rx, rz, this.approach.facePlayer(rx, rz), false, false);
      } else if (this.playerStrikeFx?.active === true) {
        // NPC talk: the player runs at the NPC and back (render only; the simulation stands still)
        const ps = this.playerStrikeFx;
        ps.update(frameDt);
        if (ps.active) this.renderer.actors.setTransform(selfId, ps.x, ps.z, ps.angle, ps.moving, ps.running);
        else this.renderer.actors.setTransform(selfId, this.input.renderX, this.input.renderZ, ps.angle, false, false);
      } else if (this.strikeFx?.active === true) {
        // NPC talk: the player faces the NPC that slaps / kicks them (a kick's knockback runs backwards)
        this.strikeFx.update(frameDt);
        const rx = this.input.renderX;
        const rz = this.input.renderZ;
        this.renderer.actors.setTransform(selfId, rx, rz, this.strikeFx.facePlayer(rx, rz), false, false);
      } else if (flying) {
        // Ewa Utopia: up the column and across to the landing (render lifts the feet; the camera follows the lift)
        const p = this.updrafts!.pose;
        this.renderer.actors.setTransform(selfId, p.x, p.z, p.heading, false, false);
      } else if (this.evolution?.active === true) {
        // the evolution sequence: the trainer turns to the creature beside them (input is locked meanwhile)
        const rx = this.input.renderX;
        const rz = this.input.renderZ;
        this.renderer.actors.setTransform(selfId, rx, rz, this.evolution.faceAngle(rx, rz), false, false);
      } else {
        // first person: the body under the camera faces where the player looks
        // Ewa Utopia: aiming an orb, the body faces the aim
        const angle = this.fpOn ? Math.atan2(-Math.sin(this.fpView.yaw), -Math.cos(this.fpView.yaw)) : this.throws?.aiming === true ? this.throws.aimAngle : (this.tales?.facing ?? this.rings?.facing ?? this.ownEwamon?.facing ?? this.input.pose.angle);
        this.renderer.actors.setTransform(selfId, this.input.renderX, this.input.renderZ, angle, this.input.moving, this.input.running || this.input.biking || this.input.riding);
      }
      // the player on the bicycle while riding (render "Bicycle"); off at a battle ring or in the arena
      // Ewa Utopia: astride the lead (render "Riding"): the follower walks under the player, who sits on its back
      const astride = this.input.riding && bf === null && !this.inArena;
      this.renderer.actors.setMount?.(selfId, astride ? 'ride' : this.input.biking && bf === null && !this.inArena ? 'bike' : null);
      this.followerPool?.setRidden(selfId, astride);
      if (astride) this.renderer.actors.setSeat?.(selfId, this.followerPool?.seatOf(selfId) ?? 0, this.followerPool?.seatWideOf(selfId));
      for (const id of this.remoteRiding) this.renderer.actors.setSeat?.(id, this.followerPool?.seatOf(id) ?? 0, this.followerPool?.seatWideOf(id));
      // a trainer's partner that walked up with it goes back with it (a no-op unless one moved)
      if (this.approach?.active !== true) this.partners?.home();
      this.stepFollowers(selfId, bf === null && !this.inArena && this.approach?.active !== true && !this.staged && !flying, flying);
      // an updraft glides far faster than the diorama camera's easing follows: it holds the flier centred until the landing
      // (free flight too: a boosted flier outruns the spring)
      if (flying || this.input.flying) this.renderer.camera.follow(selfId);
      this.bells?.frame(now);
      this.rings?.frame(now, frameDt);
      this.wire?.frame(now);
      this.homeward?.frame(now, frameDt);
      if (this.bells?.holding === true) this.followerPool?.face(selfId, ROUND.perch.angle);
      this.stepFoosballBanter(frameDt, bf === null && !this.inArena);
      this.stepTeamBanter(frameDt, bf === null && !this.inArena);
      // a recurring rival walking off after its parting line
      this.rivalActor?.update(frameDt);
      this.field?.frame(frameDt, now);
      this.spectators?.update(frameDt);
      this.stepTownLife(frameDt, bf);
      this.stepCompanions(frameDt, bf === null);
    }
    this.nameplateLeft -= frameDt;
    if (this.nameplateLeft <= 0) {
      this.nameplateLeft = NAMEPLATE_MS;
      this.updateNameplates();
    }
    // the active pocket drops the walls facing the camera (only on a yaw change); in first person every wall stands
    if (this.director.pocket !== null) this.director.syncView(this.fpOn ? null : this.cameraYaw(), this.renderer.camera.camera.position);
    this.backdrop?.update(frameDt);
    // the Dreamrift: echoes fading, caches breathing, the open stair's pulse
    if (this.zoneLoaded) this.dream.frame(now);
    // (3)
    this.hudWriter.flush();
    // (4)
    if (this.zoneLoaded) this.syncFirstPerson(frameDt);
    this.cutscenes?.frame(frameDt);
    this.photo?.frame(frameDt);
    if (!this.dreamFreeze && this.photo?.developing !== true) this.renderer.frame(frameDt);
    this.listen();
    const ms = performance.now() - t0;
    this.governFrames(frameDt, ms);
    this.frames++;
    this.frameMsSum += ms;
    if (ms > this.frameMsMax) this.frameMsMax = ms;
    this.devLeft -= frameDt;
    if (this.devLeft <= 0) this.onSecond();
    if (!this.firstFrame && this.zoneLoaded) {
      this.firstFrame = true;
      this.awaitingZoneFrame = false;
      performance.mark('ewa:first-frame');
      setTimeout(() => {
        this.welcome();
        setWorldBoot({ ready: true, label: 'Ready', loadedBytes: null, totalBytes: null, compile: null });
        this.startPhase5();
      }, 0);
    // the zone left behind still counts as loaded while the next one's room answers: its frames lift nothing, or the traveller stands in an
    // empty world (the arena is no zone: null on both sides)
    } else if (this.awaitingZoneFrame && this.zoneLoaded && this.director.currentZone === (this.zone?.id ?? null)) {
      this.awaitingZoneFrame = false;
      setTimeout(() => {
        setWorldBoot({ ready: true, label: 'Ready', loadedBytes: null, totalBytes: null, compile: null });
        this.startPhase5();   // a handover / a recovered renderer
      }, 0);
    }
  }

  /** Where the trainer is and what they do, once per rendered frame, for the ear (audio/worldSound.ts). */
  private listen(): void {
    const cam = this.renderer.camera.camera;
    const e = cam.matrixWorld.elements;
    const i = this.input; const h = this.here;
    const up = this.updrafts?.flying === true ? this.updrafts.pose : null;
    h.x = up?.x ?? i.renderX; h.z = up?.z ?? i.renderZ;
    const ground = this.stepCollider?.height(h.x, h.z) ?? 0;
    const g = i.gliding;
    h.y = up !== null ? up.y : i.flying ? i.altitude : g !== null && this.zone !== null ? glideAltitude(getHeightfield(this.zone.id), g, i.glideAt) : ground + this.hop.lift(performance.now());
    h.speed = up !== null ? 11 : g !== null ? 9 : Math.hypot(i.pose.vx, i.pose.vz);
    h.gait = up !== null || i.flying ? 'fly' : g !== null ? 'glide' : i.riding ? 'ride' : i.biking ? 'bike' : this.stepCollider?.onWater(h.x, h.z) === true ? 'swim' : 'foot';
    h.sneaking = i.sneaking;
    h.hour = this.lifeEnv.hour;
    h.weather = this.regionWeatherDrawn ?? useRealWeatherStore.getState().kind ?? (this.room?.state.weather as WeatherKind | undefined) ?? 'none';
    h.indoor = this.director.pocket !== null;
    h.battle = this.director.battleFrame;
    h.harvested = this.audio.state.harvested;
    h.still = this.photo?.active === true || this.cutscenes?.scenes.active === true;
    h.camX = cam.position.x; h.camY = cam.position.y; h.camZ = cam.position.z;
    h.fx = -e[8]!; h.fy = -e[9]!; h.fz = -e[10]!;
    this.sound.frame(h);
  }

  private onSecond(): void {
    this.devLeft = DEV_MS;
    const fps = this.frames;
    const avg = fps > 0 ? this.frameMsSum / fps : 0;
    const st = this.renderer.stats();
    this.lastSecond = { fps, avgMs: avg, maxMs: this.frameMsMax, drawCalls: st.drawCalls, gpuMs: st.gpuMs, frameMs: st.frameMs, triangles: st.triangles, programs: st.programs };
    this.frames = 0;
    this.frameMsSum = 0;
    this.frameMsMax = 0;
    if (this.dev || useSettingsStore.getState().graphics.showFps) setTimeout(() => useUiStore.getState().setFps(fps), 0);
    if (this.dev) {
      if (this.devOn) {
        const b = useUiStore.getState().battle;
        this.hudWriter.setDev({ fps, drawCalls: st.drawCalls, gpuMs: st.gpuMs ?? 0, desyncs: b?.desyncs ?? 0, rubberBands: this.input.rubberBands });
      }
    }
  }

  // ---- dev / harness surface (window.__ewaWorld; never used by the game itself) ----------------------------------

  private autopilotTarget: { x: number; z: number; run: boolean } | null = null;

  /** Walks the local player toward (x, z) through the real prediction + server path; resolves on arrival / timeout. */
  walkTo(x: number, z: number, run = true, timeoutMs = 30000): Promise<boolean> {
    this.autopilotTarget = { x, z, run };
    const t0 = performance.now();
    return new Promise((resolve) => {
      const check = (): void => {
        const tgt = this.autopilotTarget;
        if (tgt === null || tgt.x !== x || tgt.z !== z) return resolve(false);
        const d = Math.hypot(this.input.pose.x - x, this.input.pose.z - z);
        if (d < 0.6) {
          this.autopilotTarget = null;
          this.input.override = null;
          return resolve(true);
        }
        if (performance.now() - t0 > timeoutMs) {
          this.autopilotTarget = null;
          this.input.override = null;
          return resolve(false);
        }
        setTimeout(check, 50);
      };
      check();
    });
  }

  private steerAutopilot(): void {
    const t = this.autopilotTarget;
    if (t === null) return;
    const dx = t.x - this.input.pose.x;
    const dz = t.z - this.input.pose.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) {
      this.input.override = { ax: 0, az: 0, running: false };
      return;
    }
    const k = d > 1.5 ? 1 : d / 1.5;
    const o = this.input.override ?? { ax: 0, az: 0, running: false };
    o.ax = (dx / d) * k;
    o.az = (dz / d) * k;
    o.running = t.run && d > 2;
    this.input.override = o;
  }

  /** A snapshot for the harness / console. */
  debug(): Record<string, unknown> {
    const room = this.room;
    const selfId = this.ws.selfId;
    const me = room?.state.players.get(selfId);
    const ui = useUiStore.getState();
    return {
      ready: this.ready, zone: this.director?.currentZone ?? null, zoneLoaded: this.zoneLoaded, firstFrame: this.firstFrame,
      pose: { x: this.input.pose.x, z: this.input.pose.z, angle: this.input.pose.angle }, placed: this.input.isPlaced,
      server: me === undefined ? null : { x: me.x, z: me.z, seq: me.seq, inBattle: me.inBattle }, lastSeq: this.input.lastSeq, pending: this.input.pendingCount,
      rubberBands: this.input.rubberBands, lastError: this.input.lastError,
      remotes: this.remotes.size, spawnedRemotes: this.remotes.spawnedCount, spawns: this.spawns?.size ?? 0,
      spawnList: room === null ? [] : [...room.state.spawns.values()].map((s) => ({ id: s.id, speciesId: s.speciesId, level: s.level, x: s.x, z: s.z, engagedBy: s.engagedBy })),
      target: this.targets.current === null ? null : { id: this.targets.current.id, kind: this.targets.current.kind },
      battle: ui.battle === null ? null : { phase: ui.battle.phase, turn: ui.battle.turnLabel, log: ui.battle.log.slice(-4).map((l) => l.text), desyncs: ui.battle.desyncs, result: ui.battle.result, raid: ui.battle.raid ?? null },
      raid: room === null ? null : raidInfoOf(room.state, selfId), raidDen: this.raidDen === null ? null : { id: this.raidDen.raidId, phase: this.raidDen.phase, visible: this.raidDen.visible, dressed: this.raidDen.dressed }, modal: ui.modal,
      folk: this.folk?.list() ?? [],
      tales: this.tales?.list() ?? [],
      recolour: this.recolour?.list() ?? [],
      ownEwamon: this.ownEwamon?.debug() ?? null,
      company: this.company?.debug() ?? null,
      wild: this.wild === null ? null : { bodies: this.wild.bodies, cap: this.wild.cap, groups: this.wild.list() },
      dialogue: ui.dialogue, chat: this.hudWriter.current().chat.map((c) => `${c.name}: ${c.text}`), connection: ui.connection,
      hudSetCalls: this.hudWriter.setCalls, lastSecond: this.lastSecond, audio: this.audio.state,
      party: useSessionStore.getState().inventory?.party.map((c) => `${c.speciesId} L${c.level} ${c.hp}hp`) ?? [],
      box: useSessionStore.getState().inventory?.box.length ?? 0,
      toasts: useNotificationsStore.getState().toasts.map((t) => `${t.level}: ${t.text}`),
      items: useSessionStore.getState().inventory?.items ?? {},
      authoritativeTurn: ui.battle?.authoritative.turn ?? null,
      textures: this.textureSummary(),
      followers: this.followers === null ? null : { live: this.followers.size, self: this.followers.modeOf(selfId), selfSprite: this.followers.spriteOf(selfId) },
      field:
        this.field === null
          ? null
          : { lead: this.field.currentLead?.speciesId ?? null, powers: this.field.currentLead?.powers ?? [], sensed: this.field.sensed.map((g) => g.name), gliding: this.input.gliding !== null, on: room?.state.fieldPowers ?? false },
      arena: this.inArena
        ? { trace: this.arenaTrace.slice(), inBattle: this.director.inBattle, backdrop: this.backdrop !== null, match: useArenaStore.getState().match, outcome: useArenaStore.getState().outcome, foe: this.foe.kind, room: this.ws.arenaRoom !== null }
        : null,
      session: this.ws.kind,
    };
  }

  /** Creature texture residency at a glance (debug / harness): bound GPU bytes vs the budget, what idles, what is held. */
  private textureSummary(): Record<string, unknown> | null {
    const t = this.textures?.stats();
    if (t === undefined) return null;
    return {
      boundMB: Math.round(t.boundBytes / 2 ** 20), budgetMB: Math.round(t.budgetBytes / 2 ** 20), bound: t.bound, idle: t.idle,
      held: t.entries.filter((e) => e.refs > 0).map((e) => `${e.id}x${e.refs}`),
    };
  }

  /** Last 1 s window (dev tooling / verification: `window.__ewaWorld.lastSecond`). */
  lastSecond: { fps: number; avgMs: number; maxMs: number; drawCalls: number; gpuMs: number | null; frameMs: number; triangles: number; programs: number } | null = null;

  // ---- followers (SPEC §3.18) ------------------------------------------------------------------------------------

  /** The follower views and the field powers on a (re)built renderer. */
  private bootFollowers(r: Renderer, p3: NonNullable<ReturnType<typeof part3Of>>): void {
    this.liftActor = (id, m) => p3.actors.setLift(id, m);
    this.followerPool = p3.followers;
    this.followers = new FollowerViews({
      pool: () => (this.disposed ? null : p3.followers),
      catalog: () => this.catalog,
      textures: () => this.textures,
      singles: () => (this.disposed ? null : p3.sprites),
      selfId: () => this.ws.selfId,
    });
    this.field = new FieldPowerSystem({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      powerKey: () => (useSettingsStore.getState().keybinds.fieldPower[0] ?? 'KeyF').replace(/^Key|^Digit/, ''),
      send: (payload) => this.ws.send('fieldPower', payload),
      toast: (text) => toast('info', text),
      enabled: () => this.room?.state.fieldPowers === true,
      shadow: () => this.room?.state.shadow ?? 0,
      daylight: () => rendererInternals(r)?.day.sample.daylight ?? 1,
      party: () => useSessionStore.getState().inventory?.party ?? [],
      speciesOf: (id) => speciesDef(id),
      flags: () => this.flags(),
      indoors: () => this.director.pocket !== null,
      collider: () => this.stepCollider,
      obstacles: () => this.director.handle?.obstacles ?? null,
      followers: () => (this.disposed ? null : p3.followers),
      fx: (kind, x, y, z, dx, dz) => p3.worldFx.field(kind, x, y, z, dx, dz),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      selfId: () => this.ws.selfId,
      player: () => this.input.pose,
    });
    this.updrafts = new UpdraftViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      send: (id) => this.ws.send('updraft', { id }),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: (kind, x, y, z) => p3.worldFx.field(kind, x, y, z),
      player: () => this.input.pose,
    });
    if (this.zone !== null && this.zoneLoaded) this.updrafts.setZone(this.zone);
    this.bells = new WindRoundViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      send: (action) => this.ws.send('windRound', { action }),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      reach: (x, z) => {
        const h = getHeightfield(ROUND.zoneId);
        const col = Math.round((x - h.originX) / h.step); const row = Math.round((z - h.originZ) / h.step);
        return col >= 0 && row >= 0 && col < h.res && row < h.res && reachFromSpawn(ROUND.zoneId)[row * h.res + col] === 1 && this.stepCollider?.passable(x, z) === true;
      },
      bells: () => (this.disposed ? null : p3.worldFx.bells),
      sound: (id, at, rate) => this.audio.play(id, at, rate),
      gust: (x, y, z, dx, dz) => p3.worldFx.field('gust', x, y, z, dx, dz),
      mount: (on) => {
        if (this.input.biking) this.input.setBike(false);
        if (!on && this.input.flying) this.input.setFly(false);
        this.input.setRide(on);
        this.input.flyLimit = on ? ROUND.limitM : 0;
        // the lens goes behind the bird: forward is the town, and the wind is with you
        if (on && useViewStore.getState().view !== 'topdown') {
          const d = ROUND.perch.angle + Math.PI - ((this.renderer.camera as unknown as { dioramaYaw?: number }).dioramaYaw ?? 0);
          this.renderer.camera.orbitBy?.(Math.atan2(Math.sin(d), Math.cos(d)));
        }
        this.hop.cancel();
      },
      fly: (rules) => {
        this.input.flight = rules;
        if (rules === null) return;
        this.input.setFly(true);
        this.flightZoomFrom = this.zoomStop();
        this.renderer.camera.setZoomStop(2);
        p3.worldFx.field('updraftLift', this.input.renderX, this.stepCollider?.height(this.input.renderX, this.input.renderZ) ?? 0, this.input.renderZ);
      },
      pose: () => {
        const o = this.bellPose;
        o.x = this.input.renderX; o.z = this.input.renderZ; o.vx = this.input.pose.vx; o.vz = this.input.pose.vz; o.yaw = this.cameraYaw();
        o.y = this.input.flying ? this.input.altitude : (this.stepCollider?.height(o.x, o.z) ?? 0);
        return o;
      },
      away: (species) => this.ambient?.setAway(species),
      lampsLit: () => void this.playFirst(LAMPS_SCENE_ID, () => {}),
    });
    if (this.zone !== null && this.zoneLoaded) this.bells.onZone(this.zone);
    this.bells.sync(this.flags());
    this.rings = new RingForgeViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      send: (m) => this.ws.send('ringForge', m),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: () => (this.disposed ? null : p3.worldFx.ringForge),
      field: (kind, x, y, z) => p3.worldFx.field(kind, x, y, z),
      spark: (kind, x, y, z) => p3.worldFx.catchFx(kind, x, y, z),
      sound: (id, at, rate) => this.audio.play(id, at, rate),
      swing: (t) => p3.actors.setAct(this.ws.selfId, 'throw', t),
      wrist: (out, along) => p3.actors.wristOf(this.ws.selfId, false, out, along),
      steer: (dx, dz) => { this.input.override = dx === 0 && dz === 0 ? null : { ax: dx, az: dz, running: false }; },
      feet: () => ({ x: this.input.pose.x, z: this.input.pose.z }),
      lead: (at) => { if (this.ownEwamon !== null) this.ownEwamon.rest = at !== null; p3.followers.hold(this.ws.selfId, at, 'bellows'); },
      standing: () => this.standing().length > 0,
      free: () => !this.movementBlocked() && !this.battle.active && !this.inArena,
      leadReach: () => Math.max(0.2, p3.followers.billboardOf(this.ws.selfId)?.frontM(1.2) ?? 0.4),
      leadBreath: (species) => {
        const bb = p3.followers.billboardOf(this.ws.selfId); const at = p3.followers.positionOf(this.ws.selfId, this.scratchV);
        bb?.setPose('lunge', 620);
        if (at !== null) this.sound.creature(species, 'call', { x: at.x, y: at.y, z: at.z }, { gainDb: -8 });
      },
      lens: (k, pos, look, fov) => {
        const c = p3.rig.cine;
        if (pos === null || look === null) { if (this.ringLens) { c.k = 0; c.free = false; this.ringLens = false; } return; }
        this.ringLens = true; c.pos.copy(pos); c.look.copy(look); c.focus.copy(look); c.fov = fov; c.roll = 0; c.free = true; c.k = k;
      },
      still: () => getEffectiveSettings().reduced || this.fpOn,
      worn: () => this.wornRing(),
      toast: (text) => toast('info', text),
      firstRing: () => void this.playFirst(RING_SCENE_ID, () => {}),
    }, (species) => speciesDef(species)?.types[0] ?? 'Normal');
    if (this.zone !== null && this.zoneLoaded) this.rings.onZone(this.zone);
    this.rings.sync(this.flags());
    this.wire = new NightLineViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      send: (m) => this.ws.send('nightLine', m),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: () => (this.disposed ? null : p3.worldFx.nightLine),
      sound: (id, at, rate) => this.audio.play(id, at, rate),
      spark: (x, y, z) => p3.worldFx.catchFx('click', x, y, z),
      feet: () => ({ x: this.input.renderX, z: this.input.renderZ }),
      hand: (out) => p3.actors.wristOf(this.ws.selfId, false, out),
      firstLight: () => void this.playFirst(LINE_SCENE_ID, () => {}),
      inScene: () => cutsceneOpen(),
    });
    if (this.zone !== null && this.zoneLoaded) this.wire.onZone(this.zone);
    this.wire.sync(this.flags());
    this.homeward = new HomewardViews({
      targets: this.targets,
      interactKey: () => this.keyLabel('interact'),
      send: (m) => this.ws.send('homeward', m),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      fx: () => (this.disposed ? null : p3.worldFx.homeward),
      sound: (id, at, how) => this.audio.play(id, at, how),
      me: () => ({ x: this.input.renderX, z: this.input.renderZ, angle: this.input.pose.angle }),
      person: (id) => this.room?.state.players.get(id) ?? null,
      lead: () => { const c = this.standing()[0]; const def = c === undefined ? null : speciesDef(c.speciesId); return c === undefined || def == null ? null : { name: c.nickname ?? def.name, types: def.types }; },
      night: () => { const t = this.room?.state.timeOfDay ?? 0.5; return t < 0.25 || t >= 0.75; },
      allIn: () => void this.playFirst(HOMEWARD_SCENE_ID, () => {}),
    });
    if (this.zone !== null && this.zoneLoaded) this.homeward.onZone(this.zone);
    this.homeward.sync(this.flags());
    // a take-off: a gust off the edge
    this.input.onGlide = (g) => p3.worldFx.field('gust', g.x0, (this.stepCollider?.height(g.x0, g.z0) ?? 0) + 0.6, g.z0, g.dx, g.dz);
    // the room joined before the renderer (or the renderer was rebuilt): the leads already in view
    this.room?.state.players.forEach((p: PlayerState, key: string) => this.followers?.setLead(key, p.lead, p.leadFlags));
  }

  /**
   * Per rendered frame: the avatar rides its glide's arc (render lifts its feet), and the player's own follower walks
   * only outdoors, out of battles, the arena, a trainer's walk-up and an evolution.
   */
  private stepFollowers(selfId: string, outdoorsFree: boolean, flying = false): void {
    const g = this.input.gliding;
    const zone = this.zone;
    let lift = 0;
    if (flying && this.updrafts !== null) {
      const p = this.updrafts.pose;
      lift = Math.max(0, p.y - (this.stepCollider?.height(p.x, p.z) ?? 0));
      this.hop.cancel();
    } else if (g !== null && zone !== null) {
      const rx = this.input.renderX;
      const rz = this.input.renderZ;
      lift = Math.max(0, glideAltitude(getHeightfield(zone.id), g, this.input.glideAt) - (this.stepCollider?.height(rx, rz) ?? 0));
      this.hop.cancel();
    } else if (this.input.flying) {
      // Ewa Utopia's free flight: the rider and the lead under them ride the flier's height, a slow wingbeat bob on top
      const rx = this.input.renderX; const rz = this.input.renderZ;
      lift = Math.max(0, this.input.altitude - (this.stepCollider?.height(rx, rz) ?? 0)) + Math.sin(performance.now() / 260) * 0.18;
      this.hop.cancel();
    } else {
      lift = this.hop.lift(performance.now());
    }
    this.liftActor?.(selfId, lift);
    // a ridden lead carries its rider up with them (free flight), and every other flier near
    this.followerPool?.setCarryLift(selfId, this.input.flying ? lift : 0);
    for (const [id, alt] of this.remoteAlt) {
      const bob = alt > 0 ? alt + Math.sin(performance.now() / 260 + id.length) * 0.18 : 0;
      this.liftActor?.(id, bob);
      this.followerPool?.setCarryLift(id, bob);
    }
    this.stepFlightLook();
    const shown = outdoorsFree && this.director.pocket === null && this.ownEwamon?.camping !== true;
    if (shown !== this.selfFollowerShown) {
      this.selfFollowerShown = shown;
      this.followers?.setShown(selfId, shown);
    }
    // LLM feature 6: while the lead says a line, its bubble follows the follower's head
    if (useBuddyBubbleStore.getState().line !== null) {
      const at = shown && this.ready ? bubbleAnchor(this.followerPool?.billboardOf(selfId) ?? null, this.renderer.camera.camera, this.canvas.getBoundingClientRect(), this.bubbleVec) : null;
      setBubbleAnchor(at?.x ?? 0, at?.y ?? 0, at !== null);
    }
  }

  /**
   * Per rendered frame: near the Mire Route foosball club (outdoors, out of battle) they argue, a bubble over each
   * speaker's head (state/foosballBanter.ts); the speaker plays their `talk` clip. A dialogue or panel freezes it.
   */
  private stepFoosballBanter(frameDt: number, outdoorsFree: boolean): void {
    const club = this.zone === null || !outdoorsFree || this.director.pocket !== null ? null : foosballClubIn(this.zone.id);
    const near = club !== null && Math.hypot(this.input.renderX - club.table.x, this.input.renderZ - club.table.z) < BANTER_NEAR_M;
    const i = this.banterClock.step(frameDt, near, uiBusy(), club?.banter ?? []) ?? -1;
    const line = i < 0 || club === null ? null : club.banter[i]!;
    if (i !== this.banterLine) {
      this.banterLine = i;
      if (line === null) clearBanterLine();
      else {
        showBanterLine(line.by, line.text);
        this.renderer.npcModels?.play(line.by, 'talk');
      }
    }
    if (line === null) return;
    const p = foosballPlayer(line.by);
    if (p === null) return;
    const head = this.bubbleVec.set(p.x, (this.stepCollider?.height(p.x, p.z) ?? 0) + p.heightM + 0.25, p.z);
    setBanterAnchor(pageAnchor(head, this.renderer.camera.camera, this.canvas.getBoundingClientRect()));
  }

  /**
   * Per rendered frame: inside Team Ewamon HQ (content `DEV_TEAM`) the four chat over their desk, a bubble over each
   * speaker's head, the speaker playing `talk`; the foosball club's store and bubble, its own clock and a shorter rest.
   */
  private stepTeamBanter(frameDt: number, free: boolean): void {
    const p = this.director.pocket;
    const team = p === null || !free ? null : devTeamIn(p.def.id);
    // a kapsalon visit (the director's roll): his chair is empty and the others talk about him
    const away = this.director.devTeamAway;
    if (team !== null && p !== null && (this.teamModels?.pocket !== p.def.id || this.teamModels.away !== away)) {
      this.teamModels = { pocket: p.def.id, away, models: devTeamModels(p.at, away) };
    }
    const banter = team === null ? [] : devTeamBanter(away);
    const i = this.teamBanterClock.step(frameDt, team !== null, uiBusy(), banter) ?? -1;
    const line = i < 0 || team === null ? null : banter[i]!;
    if (i !== this.teamBanterLine) {
      this.teamBanterLine = i;
      if (line === null) clearBanterLine();
      else {
        showBanterLine(line.by, line.text);
        this.renderer.npcModels?.play(line.by, 'talk');
      }
    }
    if (line === null) return;
    const m = this.teamModels?.models.find((x) => x.id === line.by);
    if (m === undefined) return;
    const head = this.bubbleVec.set(m.x, (this.stepCollider?.height(m.x, m.z) ?? 0) + m.bubbleM + 0.25, m.z);
    setBanterAnchor(pageAnchor(head, this.renderer.camera.camera, this.canvas.getBoundingClientRect()));
  }

  // ---- companions (SPEC §3.27) -------------------------------------------------------------------------------------

  private ownEwamon: CompanionViews | null = null;
  /** what the other trainers do with theirs */
  private company: CompanyViews | null = null;
  /** the team in photo mode */
  private photoTeam: PhotoTeam | null = null;
  /** the party that can stand in a picture or sit up at a fire, the lead first */
  private standing(): readonly CreatureInstance[] { return (useSessionStore.getState().inventory?.party ?? []).filter((c) => c.hp > 0 && !isFallen(c)); }
  private readonly companionFrame: CompanionFrame = { x: 0, z: 0, angle: 0, moving: false, free: false, out: false, hour: 12 };

  /** The player's own Ewamon as somebody: a hand on its head, its habits, the team at a fire. */
  private bootCompanions(r: Renderer, p3: NonNullable<ReturnType<typeof part3Of>>, parent: Group): void {
    p3.followers.setClear((x, z) => this.dryGround(x, z));
    const shared = {
      parent, targets: this.targets, followers: p3.followers, actors: p3.actors,
      acquire: (d) => p3.sprites.acquire(d),
      descriptor: (sp, key, alpha, shiny, sprite) => this.catalog?.descriptor(sp, key, alpha, shiny, sprite) ?? null,
      leaseSprites: (sp, side) => this.leaseSprites(sp, side),
      models: () => useSettingsStore.getState().graphics.creaturesWorld === '3d',
      interactKey: () => this.keyLabel('interact'),
      height: (x, z) => this.stepCollider?.height(x, z) ?? 0,
      passable: (x, z) => this.dryGround(x, z),
      sound: (sp, x, y, z) => this.sound.pet(sp, { x, y, z }),
      flame: (x, y, z) => p3.worldFx.field('campfire', x, y, z),
    } satisfies Partial<CompanionDeps> & Partial<CompanyDeps>;
    this.photoTeam = new PhotoTeam({
      ...shared,
      members: () => this.standing().map((c) => { const form = wornForm(c); return { id: c.id, speciesId: c.speciesId, sprite: form === null ? c.speciesId : `${c.speciesId}_${form.id}`, isAlpha: c.isAlpha, isShiny: c.isShiny === true, stage: 0 }; }),
      camp: () => this.ownEwamon?.campTeam ?? null,
      hold: (on) => { if (this.ownEwamon !== null) this.ownEwamon.rest = on; },
      lead: () => { const c = this.standing()[0]; const bb = p3.followers.billboardOf(this.ws.selfId); const at = p3.followers.positionOf(this.ws.selfId, this.scratchV); return c === undefined || bb === null || at === null ? null : { id: c.id, bb, x: at.x, z: at.z }; },
    });
    this.company = new CompanyViews({
      ...shared,
      quality: () => { const q = r.quality ?? 'high'; return q === 'low' || q === 'medium' ? q : 'high'; },
      trainer: (id) => { const t = this.remotes.drawn(id); return t === null || t.info.inBattle ? null : { name: t.info.name, x: t.x, z: t.z, angle: t.angle, moving: t.moving }; },
      own: () => this.ownEwamon?.fire ?? null,
      camera: () => p3.rig.camera.position,
    });
    this.room?.state.players.forEach((p: PlayerState, key: string) => { if (key !== this.ws.selfId) this.company?.set(key, p.company); });
    this.ownEwamon = new CompanionViews({
      ...shared, rig: p3.rig,
      selfId: () => this.ws.selfId,
      party: () => useSessionStore.getState().inventory?.party ?? [],
      stage: stageOf,
      water: (x, z) => this.stepCollider?.onWater(x, z) ?? false,
      person: (x, z) => this.personNear(x, z),
      dust: (x, y, z) => p3.worldFx.field('dig', x, y, z),
      dark: () => 1 - (rendererInternals(r)?.day.sample.daylight ?? 1),
      still: () => getEffectiveSettings().reduced || this.fpOn,
      camped: (target) => { this.ws.send('interact', { targetId: target, kind: 'camp' }); setTimeout(() => void readCompanions(), 1500); },
      petted: (id) => this.ws.send('interact', { targetId: id, kind: 'pet' }),
      onCamp: (on) => useCompanionStore.setState({ camping: on }),
      onPet: (on) => useCompanionStore.setState({ petting: on }),
    });
    if (this.zoneLoaded && this.zone !== null && !this.inArena) this.ownEwamon.onZone(this.zone);
    // the Camp screen's button: the travellers' fire of this route
    setSitDown(() => {
      const z = this.zone; const camp = z === null ? null : campOf(z.id);
      if (z !== null && camp !== null && nearFire(camp.fire, this.input.pose.x, this.input.pose.z)) this.ownEwamon?.sit(campSeat(z.id), camp.fire.x, camp.fire.z, camp.tent);
      else toast('info', 'Stand by the fire first.');
    });
  }

  /** In first person the eyes go down to whoever the hand is on: right before one's feet it would be out of sight. */
  private lookAtHand(frameDt: number): void {
    const at = this.ownEwamon?.gaze(this.bubbleVec) ?? null;
    if (at === null) return;
    const eye = this.renderer.camera.camera.position; const v = this.fpView;
    const dx = at.x - eye.x; const dy = at.y - eye.y; const dz = at.z - eye.z;
    const step = 2.6 * Math.min(100, frameDt) / 1000;
    const near = (a: number, b: number): number => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-step, Math.min(step, d)); };
    v.yaw = near(v.yaw, Math.atan2(-dx, -dz));
    v.pitch = near(v.pitch, Math.max(-FP_PITCH_MAX, Math.atan2(dy, Math.hypot(dx, dz))));
  }

  private sitAtFire(t: { readonly id: string; readonly x: number; readonly z: number }): void {
    // the fire somebody else sits at
    const j = this.company?.joined(t.id) ?? null;
    if (this.ownEwamon?.sit(j?.target ?? t.id, j?.x ?? t.x, j?.z ?? t.z, null, j?.fire) === false && !this.ownEwamon.camping) toast('info', 'Nobody in your team can sit up. Heal them first.');
  }

  /** The nearest trainer or townsperson within a few steps. */
  private personNear(x: number, z: number): { readonly x: number; readonly z: number } | null {
    let best: { x: number; z: number } | null = null; let d0 = 9;
    const see = (px: number, pz: number): void => { const d = Math.hypot(px - x, pz - z); if (d < d0) { d0 = d; best = { x: px, z: pz }; } };
    this.remotes.forEach((_id, px, pz, _info, spawned) => { if (spawned) see(px, pz); });
    for (const n of this.zone?.npcs ?? []) see(n.x, n.z);
    return best;
  }

  /** Per rendered frame, after everybody has been put where they stand. */
  private stepCompanions(frameDt: number, noBattle: boolean): void {
    const c = this.ownEwamon;
    if (c === null) return;
    const f = this.companionFrame;
    f.x = this.input.renderX; f.z = this.input.renderZ; f.angle = this.input.pose.angle;
    f.moving = this.input.moving;
    f.out = noBattle && !this.inArena && this.approach?.active !== true && !this.staged && this.director.pocket === null && this.updrafts?.flying !== true && !cutsceneOpen();
    f.free = f.out && !this.input.riding && !this.input.biking && !this.input.flying && this.input.gliding === null && this.throws?.aiming !== true && !this.worldBlocked();
    f.hour = this.lifeEnv.hour;
    c.frame(frameDt, f);
    if (this.fpOn) this.lookAtHand(frameDt);
    this.company?.frame(frameDt, f.x, f.z, f.hour, f.free);
    this.stepArrival(frameDt, f.free && noBattle);
  }

  /** Ewa Utopia, the first time: the camera rises and looks out; any key, click or step brings it down. */
  private stepArrival(frameDt: number, free: boolean): void {
    const a = this.arrival; if (a === null) return;
    // the loading screen may lie over a zone that stands already: the shot is not for behind it
    if (!getWorldBoot().ready) { this.showArrival(false); return; }
    // in rain or fog there is nothing to look out over: it waits for another visit
    const go = a.active || (clearSky(this.regionWeatherDrawn ?? useRealWeatherStore.getState().kind ?? this.room?.state.weather ?? 'none') && Math.hypot(this.input.pose.vx, this.input.pose.vz) < 0.1);
    const now = a.frame(frameDt / 1000, this.input.renderX, this.input.renderZ, free && go && !this.fpOn && this.zoneLoaded);
    if (now === 'began') {
      const down = (): void => { this.arrival?.skip(); };
      for (const e of ['keydown', 'pointerdown'] as const) window.addEventListener(e, down, { once: true, capture: true });
    } else if (now === 'seen') arrivalSeen(useSessionStore.getState().profile?.id ?? '');
    this.showArrival(a.active);
  }

  /** The interface steps aside while the camera looks out, and is back with it. */
  private showArrival(on: boolean): void {
    if (useArrivalStore.getState().on === on) return;
    useArrivalStore.setState({ on });
    this.hudWriter.setVisible(!on && useUiStore.getState().hudVisible);
  }

  /** LLM feature 6, 2 Hz: where the player is (the talk's facts) and whether the lead has something to say. */
  private stepBuddy(sx: number, sz: number): void {
    const room = this.room;
    const zone = this.inArena ? null : this.zone;
    const tod = room !== null && !this.inArena ? seenTime(room.state.timeOfDay) : null;
    setBuddyPlace({ zoneId: zone?.id ?? null, timeOfDay: tod, weather: useRealWeatherStore.getState().kind ?? ((room?.state.weather as WeatherKind | undefined) ?? null) });
    const terrain = this.stepCollider?.terrain ?? null;
    const ui = useUiStore.getState();
    void stepBuddyAmbient(
      buddySnapshot({
        now: performance.now(),
        zone,
        timeOfDay: tod,
        party: useSessionStore.getState().inventory?.party ?? [],
        x: sx,
        z: sz,
        inBattle: ui.battle !== null,
        busy: !this.selfFollowerShown || this.inArena || uiBusy(),
        water: terrain !== null && zone !== null && zone.biome !== 'cinder' ? (x, z) => terrain.water(x, z) : null,
        spawns: room !== null ? room.state.spawns.values() : [],
      }),
    );
  }

  /** 2 Hz: the nearest trainers with a rig keep their followers (in battle or inside a hall theirs waits). */
  private syncFollowers(): void {
    const f = this.followers;
    if (f === null) return;
    const zone = this.zone;
    const ids: string[] = [];
    this.remotes.forEach((id, x, z, info, spawned) => {
      if (!spawned) return;
      ids.push(id);
      f.setShown(id, !info.inBattle && this.company?.out(id) !== true && (zone === null || interiorAt(zone.id, x, z) === null));
    });
    f.sync(ids);
  }

  /** Ewa Utopia: draws the weather of the player's region when it differs from what is drawn (2 Hz with the nameplates). */
  private syncRegionWeather(x: number, z: number): void {
    const room = this.room;
    if (this.zone?.kind !== 'wild') { this.regionWeatherDrawn = null; return; }
    if (!this.ready || room === null || room.state.regionWeather === '' || this.dreamFloor() !== null) return;
    const region = regionAt(this.zone.id, x, z);
    if (region === null) return;
    const pair = room.state.regionWeather.split(',').find((p) => p.startsWith(`${region.id}=`));
    const kind = (useRealWeatherStore.getState().kind ?? pair?.slice(region.id.length + 1) ?? 'none') as WeatherKind;
    if (kind === this.regionWeatherDrawn) return;
    this.regionWeatherDrawn = kind;
    this.director.setWeather(kind);
  }

  /** Ewa Utopia: the region weather last drawn (null: the zone's) */
  private regionWeatherDrawn: WeatherKind | null = null;

  /** the actor rigs the story's people of this zone leave (`enterZone`) */
  private rigRoom = 0;

  /** Other players come first: the townsfolk take what those leave of the rigs, and the interpolator the rest. */
  private shareRigs(): void {
    if (this.rigRoom <= 0) return;
    const told = this.tales?.reserve ?? 0;
    this.folk?.setRoom(this.rigRoom - told - this.remotes.size);
    this.remotes.cap = Math.max(8, this.rigRoom - told - (this.folk?.reserve ?? 0));
    if (this.ready) part3Of(this.renderer)?.worldFx.life.setShare(this.renderer.quality === 'low' ? 0.6 : 1);
  }

  /** Ground for somebody on foot: what prediction allows, without open water (the player may be surfing). */
  private dryGround(x: number, z: number): boolean {
    const c = this.stepCollider;
    return c !== null && c.passable(x, z) && !c.onWater(x, z);
  }

  private readonly folkFrame: FolkFrame = { hour: 12, x: 0, z: 0, battleX: Number.NaN, battleZ: Number.NaN, shown: true, still: false, talking: null };
  private readonly taleFrame: TaleFrame = { hour: 12, x: 0, z: 0, moving: false, battleX: Number.NaN, battleZ: Number.NaN, shown: true, talking: null };
  private readonly lifeEnv: LifeEnv = { px: 0, pz: 0, pace: 0, hour: 12, still: false, passable: (x, z) => this.dryGround(x, z) };
  private readonly lifeFright = (x: number, z: number): void => this.audio.play('grass_rustle', { x, y: this.stepCollider?.height(x, z) ?? 0, z });

  /** Per rendered frame: the townsfolk and the Ewamon that stand about (client IMPLEMENTATION-NOTES "Towns that live"). */
  private stepTownLife(frameDt: number, battle: { readonly x: number; readonly z: number } | null): void {
    const e = this.lifeEnv;
    const x = this.input.renderX;
    const z = this.input.renderZ;
    const hour = seenTime(this.room?.state.timeOfDay ?? 0.5) * 24;
    const still = this.photo?.active === true;
    if (frameDt > 0) e.pace += (Math.min(9, (Math.hypot(x - e.px, z - e.pz) * 1000) / frameDt) - e.pace) * (1 - Math.exp(-frameDt / 120));
    e.px = x;
    e.pz = z;
    e.hour = hour;
    e.still = still;
    this.ambient?.frame(Math.min(0.1, frameDt / 1000), e, this.lifeFright);
    const f = this.folkFrame;
    f.hour = hour;
    f.x = x;
    f.z = z;
    f.battleX = battle?.x ?? Number.NaN;
    f.battleZ = battle?.z ?? Number.NaN;
    f.shown = !this.inArena && this.director.pocket === null && this.cutscenes?.scenes.active !== true;
    f.still = still;
    f.talking = useUiStore.getState().dialogue?.targetId ?? null;
    this.folk?.frame(frameDt, f);
    const st = this.taleFrame;
    st.hour = hour; st.x = x; st.z = z; st.moving = this.input.moving; st.battleX = f.battleX; st.battleZ = f.battleZ; st.shown = f.shown; st.talking = f.talking;
    this.tales?.frame(frameDt, st);
    this.recolour?.frame(frameDt, f.shown);
    // the wild ones of the routes; whoever creeps goes low
    const creeping = this.input.sneaking && f.shown && battle === null;
    if (creeping !== this.creeping) { this.creeping = creeping; part3Of(this.renderer)?.actors.setCrouch(this.ws.selfId, creeping); }
    const wild = this.wild; if (wild === null) return;
    const q = this.wildFrame; const at = this.selfFollowerShown ? this.followerPool?.positionOf(this.ws.selfId, this.scratchV) ?? null : null;
    q.x = x; q.z = z; q.pace = e.pace; q.sneaking = creeping; q.fx = at?.x ?? Number.NaN; q.fz = at?.z ?? Number.NaN; q.hour = hour; q.shown = f.shown && battle === null; q.still = still;
    q.alt = this.input.flying ? Math.max(0, this.input.altitude - (this.stepCollider?.height(x, z) ?? 0)) : 0;
    wild.frame(frameDt, q);
  }
  private creeping = false;
  private readonly wildFrame: WildFrame = { x: 0, z: 0, pace: 0, sneaking: false, fx: Number.NaN, fz: Number.NaN, lead: null, hour: 12, weather: 'none', alt: 0, shown: false, still: false, flags: new Set() };

  /** ≤ 16 nearest players + NPCs, every 500 ms (the one allocating HUD write outside chat / party). */
  private updateNameplates(): void {
    const sx = this.input.pose.x;
    const sz = this.input.pose.z;
    // a hall's legendary static shows while the player stands in its hall (2 Hz)
    this.legendaries?.setViewer(sx, sz);
    // Ewa Utopia: the weather of the region the player stands in (the server's `regionWeather`; real weather still wins)
    this.syncRegionWeather(sx, sz);
    this.partners?.setViewer(sx, sz);
    this.ambient?.setViewer(sx, sz);
    this.tales?.setViewer(sx, sz);
    this.recolour?.setViewer(sx, sz);
    if (this.wild !== null) {
      const q = this.wildFrame;
      q.lead = this.field?.currentLead?.speciesId ?? null;
      q.weather = useRealWeatherStore.getState().kind ?? this.room?.state.weather ?? 'none';
      q.flags = this.flags();
      this.wild.setSeen(seenSights());
    }
    this.shareRigs();
    this.folk?.rings((add) => this.room?.state.battles.forEach((b) => add(b.x, b.z)));
    this.syncSpectators();
    this.syncFollowers();
    this.stepBuddy(sx, sz);
    this.sound.setLead(this.selfFollowerShown ? this.field?.currentLead?.speciesId ?? null : null);
    const list: { id: string; name: string; guildTag: string; inBattle: boolean; flair: string; d: number }[] = [];
    this.remotes.forEach((id, x, z, info, spawned) => {
      if (!spawned) return;
      list.push({ id, name: info.name, guildTag: info.guildTag, inBattle: info.inBattle, flair: info.flair ?? '', d: Math.hypot(x - sx, z - sz) });
    });
    const zone = this.zone;
    if (zone !== null) {
      const flags = this.flags();
      for (const n of zone.npcs) {
        const d = Math.hypot(n.x - sx, n.z - sz);
        if (d > 18) continue;
        if (n.when !== null && !flags.has(n.when)) continue;
        if (n.until !== null && flags.has(n.until)) continue;
        if (this.director.isAside(n.id)) continue;
        list.push({ id: n.id, name: n.name, guildTag: '', inBattle: false, flair: '', d });
      }
    }
    for (const a of this.director.pocketActors) {
      const d = Math.hypot(a.x - sx, a.z - sz);
      if (d <= 18 && !this.lentBy.includes(a.id)) list.push({ id: a.id, name: a.name, guildTag: '', inBattle: false, flair: '', d });
    }
    list.sort((a, b) => a.d - b.d);
    const next: HudNameplates = list.slice(0, 16).map(({ id, name, guildTag, inBattle, flair }) => ({ id, name, guildTag, inBattle, flair }));
    const cur = this.hudWriter.current().nameplates;
    if (cur.length === next.length && cur.every((c, i) => c.id === next[i]!.id && c.name === next[i]!.name && c.inBattle === next[i]!.inBattle && c.guildTag === next[i]!.guildTag && c.flair === next[i]!.flair)) return;
    this.hudWriter.setNameplates(next);
  }

  /** the party's battle cards, compiled once the first frame stands (`bindZoneAtlases`) */
  private warmBacks: (() => void) | null = null;

  /**
   * §20.10.3 phase 5: hero-tier textures of the zone's hero surfaces, swapped in place, never awaited; then (Phase E3)
   * the linked neighbours' field materials and atlases into the HTTP cache (`prefetch.ts`), cancelled by a zone change.
   */
  private startPhase5(): void {
    // before the far scenery: a battle can be a few steps away, and its creatures wait for their cards
    this.warmBacks?.();
    this.warmBacks = null;
    const handle = this.director.handle;
    const z = this.zone;
    if (handle === null || z === null) return;
    // what is close to the lens, in the fine size, and a wild zone's other regions as they come near (render `zone/textureStream.ts`)
    this.renderer.streamTextures?.();
    void this.prefetchNeighbours();
  }

  private prefetchToken: PrefetchToken | null = null;

  /** E3: the neighbour prefetch for the current zone (a previous zone's run is cancelled). */
  private async prefetchNeighbours(): Promise<void> {
    if (this.prefetchToken !== null) this.prefetchToken.cancelled = true;
    const z = this.zone;
    if (!this.ready || z === null) return;
    const token: PrefetchToken = { cancelled: false };
    this.prefetchToken = token;
    const r = this.renderer;
    // atlases already on the GPU (held or idling) need no HTTP-cache warm-up
    const bound = new Set((this.textures?.stats().entries ?? []).filter((e) => e.bound).map((e) => e.id));
    const plan = neighbourPrefetchPlan(z, this.flags(), this.catalog, bound);
    const bytes = await runPrefetch(plan, token, {
      ...(r.materials.prefetch !== undefined ? { materials: (ids) => r.materials.prefetch!(ids) } : {}),
      fetch: fetchIntoCache,
      wait: (ms) => new Promise((res) => setTimeout(res, ms)),
      now: () => performance.now(),
    });
    if (this.dev && !token.cancelled) console.info(`[world] prefetched ${plan.zones.join(', ')}: ${plan.surfaces.length} surfaces, ${plan.atlasUrls.length} atlas files, ${(bytes / 1048576).toFixed(1)} MB`);
  }

  dispose(): void {
    this.afterLines.clear();
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.unlimitedChannel?.port1.close();
    for (const f of this.offs) f();
    this.offs.length = 0;
    this.detachRoom();
    this.photo?.dispose();
    this.campViews.dispose();
    this.traceViews.dispose();
    this.guildViews.dispose();
    setWaveAction(null);
    this.roamer?.dispose();
    setSitDown(null);
    this.capture.dispose();
    this.battle.reset();
    setBattleActions(null);
    setEvolutionPlayer(null);
    setStrikeHook(null);
    setEmoteAction(null);
    resetBuddyAmbient();
    clearBanterLine();
    this.strikeFx?.finish();
    this.playerStrikeFx?.finish();
    this.evolution?.cancel();
    this.hatch?.cancel();
    setHatchPlayer(null);
    this.audio.dispose();
    for (const f of this.rendererOffs) f();
    this.rendererOffs = [];
    this.backdrop?.dispose();
    this.backdrop = null;
    if (this.ready) {
      this.director.unloadZone();
      this.battleSprites.end();
      this.zoneHold?.release();
      this.zoneHold = null;
      this.partyHold?.release();
      this.partyHold = null;
      this.field?.dispose();
      this.followers?.clear();
      this.textures?.dispose();
      this.renderer.dispose();
    }
    this.ready = false;
    setWorldBoot({ ready: false, label: 'Starting the 3D world', loadedBytes: null, totalBytes: null, error: null });
    const w = window as unknown as { __ewaWorld?: World };
    if (w.__ewaWorld === this) delete w.__ewaWorld;
  }
}

/** The factory `worldHost.setWorldFactory` receives (GameCanvas imports this module lazily). */
export async function createWorld3D(canvas: HTMLCanvasElement, born: (w: World3D) => void): Promise<World3D> {
  const w = new World(canvas);
  born(w);
  try {
    await w.boot();
  } catch (e) {
    w.dispose();
    throw e;
  }
  return w;
}
