/**
 * Cutscenes as data (SPEC §3.23). A scene is a list of parts; a part is one place with its cast and its shots. Nothing here
 * knows three.js: `compilePart` (compile.ts) turns a part into one absolute timeline, the client resolves the places, render
 * plays it.
 *
 * Every position is local to the part's `anchor`: [right, up, forward] in metres. Forward is where the anchor faces, up is
 * measured from the ground under the point. A reshuffled zone moves the anchor and the scene moves with it.
 *
 * A shot lasts as long as its lines need, and at least `ms`. A line's length is its recording's (or an estimate until it is
 * recorded), so a new take never breaks the camera work.
 */
import type { ZoneId } from '../types';

export type V3 = readonly [number, number, number];

/** A point: fixed in the part's frame, or riding on a member of the cast (`off` in the part's frame). */
export type Spot = V3 | { readonly on: string; readonly at?: 'feet' | 'chest' | 'head'; readonly off?: V3 };

export type SceneMood = 'neutral' | 'glad' | 'worried' | 'stern' | 'shocked' | 'sad';
/** What a person can play. idle … use ship in every body; the rest are the shared acting clips. */
export const PERSON_CLIPS = [
  'idle', 'idle_look', 'wave', 'cheer', 'throw', 'flinch', 'use',
  'talk_a', 'talk_b', 'point', 'sit', 'kneel', 'look_up', 'hand_over', 'bow', 'shocked', 'crouch',
] as const;
export type PersonClip = (typeof PERSON_CLIPS)[number];
/** What every rigged creature can do (its own fidgets, `idle_roar` and the like, differ from one to the next). */
export const CREATURE_CLIPS = ['idle', 'idle_look', 'walk', 'windup', 'lunge', 'hurt', 'recoil', 'faint', 'celebrate', 'enter', 'exit'] as const;

/** Where a part stands. */
export type SceneAnchor =
  | { readonly kind: 'npc'; readonly id: string }
  | { readonly kind: 'point'; readonly x: number; readonly z: number; readonly yaw: number }
  | { readonly kind: 'hall'; readonly leagueId: string }
  /** where a legendary of the zone waits, turned to the player */
  | { readonly kind: 'static'; readonly species: string }
  | { readonly kind: 'player' };

export type CastMember =
  /**
   * `npc`: a person of the zone or the league takes the part: their look and name are the game's own, and their place in the
   * world stays empty while the scene runs. Anyone else needs a `name` and a `look`.
   */
  | { readonly kind: 'person'; readonly id: string; readonly name: string; readonly look?: string; readonly npc?: string; readonly at: V3; readonly yaw: number; readonly hidden?: boolean }
  | { readonly kind: 'player'; readonly id: string; readonly at: V3; readonly yaw: number; readonly hidden?: boolean }
  | { readonly kind: 'creature'; readonly id: string; readonly species: string; readonly at: V3; readonly yaw: number; readonly scale?: number; readonly hidden?: boolean }
  /**
   * `held`: in somebody's hand (`at` = [right, up, forward] from the wrist, `yaw` and `tilt` from the way they face); `on`: lying
   * on a named part of another prop. Otherwise it stands at `at`.
   */
  | {
    readonly kind: 'prop'; readonly id: string; readonly model: string; readonly at: V3; readonly yaw: number; readonly scale?: number; readonly hidden?: boolean;
    readonly held?: { readonly by: string; readonly hand: 'left' | 'right'; readonly tilt?: number }; readonly on?: { readonly prop: string; readonly part: string };
  }
  /** people far from the lens: `count` of them scattered over `area` (half extents), all looking toward `face` */
  | { readonly kind: 'crowd'; readonly id: string; readonly looks: readonly string[]; readonly count: number; readonly at: V3; readonly area: readonly [number, number]; readonly face: Spot; readonly hidden?: boolean };

export interface CamPose {
  readonly pos: Spot;
  readonly look: Spot;
  /** vertical field of view (degrees), 30 when absent */
  readonly fov?: number;
  /** degrees */
  readonly roll?: number;
}
export type Ease = 'linear' | 'in' | 'out' | 'inOut';

export interface ShotCam {
  readonly from: CamPose;
  /** poses passed on the way to `to`, evenly spread in time */
  readonly via?: readonly CamPose[];
  /** absent: a locked-off shot */
  readonly to?: CamPose;
  readonly ease?: Ease;
  /** a hand-held sway (m), 0 when absent */
  readonly sway?: number;
}

/**
 * One spoken line: its own `text`, or a line of the scene's story beat by index (`beat`: `lines`, `after`: `after`), which
 * keeps the story text in one place.
 */
export interface SceneLine {
  /** a cast id; null = nobody on screen says it (`name` then labels the subtitle) */
  readonly who: string | null;
  readonly name?: string;
  readonly text?: string;
  readonly beat?: number;
  readonly after?: number;
  readonly mood?: SceneMood;
  /** silence after it (ms), LINE_GAP_MS when absent */
  readonly gap?: number;
  /** heard, not subtitled as speech from the frame: a voice over */
  readonly over?: boolean;
}

/** When an action happens inside its shot. */
export interface When {
  /** ms from the shot's start (or from the line `line`, or back from the end when `fromEnd`) */
  readonly t?: number;
  /** counted from the start of this line of the shot */
  readonly line?: number;
  readonly fromEnd?: boolean;
}

export type SceneActionBody =
  | { readonly a: 'walk'; readonly who: string; readonly to: V3; readonly ms?: number; readonly run?: boolean }
  | { readonly a: 'place'; readonly who: string; readonly at: V3; readonly yaw?: number }
  | { readonly a: 'face'; readonly who: string; readonly toward: Spot | number; readonly ms?: number }
  | { readonly a: 'look'; readonly who: string; readonly at: Spot | null }
  | { readonly a: 'clip'; readonly who: string; readonly clip: string; readonly loop?: boolean }
  | { readonly a: 'mood'; readonly who: string; readonly mood: SceneMood }
  | { readonly a: 'show'; readonly who: string; readonly on: boolean; readonly ms?: number }
  /** turns a named part of a prop about its own x, y or z axis to `to` radians */
  | { readonly a: 'turn'; readonly who: string; readonly part: string; readonly axis: 'x' | 'y' | 'z'; readonly to: number; readonly ms?: number }
  /** the unsaying (2) or its reverse (0): a wave from `at` outward */
  | { readonly a: 'grey'; readonly to: 0 | 1 | 2; readonly at: Spot; readonly ms: number }
  | { readonly a: 'env'; readonly time?: number; readonly weather?: 'none' | 'sun' | 'rain' | 'sand' | 'hail'; readonly ms?: number }
  | { readonly a: 'grade'; readonly exposure?: number; readonly vignette?: number; readonly ms?: number }
  | { readonly a: 'fx'; readonly fx: SceneFx; readonly at: Spot; readonly color?: string; readonly scale?: number }
  | { readonly a: 'shake'; readonly amount: number; readonly ms: number }
  | { readonly a: 'sfx'; readonly id: string; readonly at?: Spot }
  | { readonly a: 'stinger'; readonly id: string }
  | { readonly a: 'music'; readonly theme: string | null; readonly stems?: Readonly<Partial<Record<'base' | 'threat' | 'biome' | 'night', number>>>; readonly ms?: number }
  /** everything falls silent (0) or comes back (1) */
  | { readonly a: 'hush'; readonly to: number; readonly ms: number }
  | { readonly a: 'title'; readonly text: string; readonly sub?: string; readonly ms: number }
  /** what the story changed in the world (an NPC leaving, a zone's look) may show from here on */
  | { readonly a: 'release' };
export type SceneAction = SceneActionBody & When;

/** The effects a scene can call (render `stage/sceneFx.ts`). */
export const SCENE_FX = ['motes', 'burst', 'orb_open', 'orb_close', 'dust', 'lightning', 'embers', 'snowfall', 'ripple', 'beam', 'shards'] as const;
export type SceneFx = (typeof SCENE_FX)[number];

export interface SceneShot {
  /** the least it lasts (ms) */
  readonly ms?: number;
  readonly cam: ShotCam;
  /** how it begins: `cut` when absent; `fade` from black, `white` from white */
  readonly open?: 'cut' | 'fade' | 'white';
  /** how it ends into the next: `fade` to black, `white` to white */
  readonly close?: 'fade' | 'white';
  readonly fadeMs?: number;
  /** silence before the first line (ms) */
  readonly lead?: number;
  readonly say?: readonly SceneLine[];
  readonly do?: readonly SceneAction[];
  /** the timeline stops at this shot's end until the client answers (a choice, or the next key in a conversation) */
  readonly hold?: SceneHold;
}
export type SceneHold = 'page' | 'look' | 'starter';

export interface ScenePart {
  /** null: wherever the player is */
  readonly zoneId: ZoneId | null;
  readonly anchor: SceneAnchor;
  /** 0..1 through the day; absent = the world's own */
  readonly time?: number;
  readonly weather?: 'none' | 'sun' | 'rain' | 'sand' | 'hail';
  /** the zone's look when the part opens; absent = the player's own */
  readonly harvest?: 0 | 1 | 2;
  readonly cast: readonly CastMember[];
  readonly shots: readonly SceneShot[];
}

export type SceneSize = 'film' | 'scene' | 'talk' | 'reveal' | 'entrance';

export interface SceneDef {
  readonly id: string;
  readonly title: string;
  readonly size: SceneSize;
  /** the story beat it stages */
  readonly beatId?: string;
  /** plays before the beat's battle (default) or after it */
  readonly phase?: 'before' | 'after';
  /** what a player who skipped it reads: at most 200 characters */
  readonly recap: string;
  readonly parts: readonly ScenePart[];
}
