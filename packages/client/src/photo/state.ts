/**
 * Photo mode: what the DOM sets and the world reads, and the seam between them. `PhotoMode.tsx` draws the controls and writes
 * `setup`; `scene/photoHost.ts` opens and closes it, applies `setup` before every frame and takes the picture. No three.js here:
 * the shell imports this file.
 */
import { create } from 'zustand';
import { onForget } from '../state/account';
import type { PhotoLookId, WeatherKind } from '@ewa/render';
import { navigateTo } from '../app/navigation';
import { toast } from '../state/notifications';
import { menuOpen } from '../ui/overlays';
import type { PhotoAspect, PhotoFrame } from './compose';
import { dayLine, whoLine } from './compose';
import type { PhotoCaption } from './compose';
import { TEAM_DEFAULT } from './lineup';
import type { TeamSetup } from './lineup';

/** A pose is an emote the trainer keeps up (render `EMOTE_NAMES`); 0 = just standing. */
export type PhotoPose = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 14;
/** Which of the player's own are in it: nobody, the one that walks with them, or the whole team. */
export type PhotoWho = 'none' | 'lead' | 'team';
export type PhotoWeather = WeatherKind | 'live';

export interface PhotoSetup {
  /** degrees */
  readonly fov: number;
  readonly roll: number;
  /** 0..1 */
  readonly blur: number;
  /** m from the lens; null = on the trainer */
  readonly focus: number | null;
  /** trees between the lens and the trainer step aside, as they do while playing */
  readonly clear: boolean;
  readonly trainer: boolean;
  readonly trainerLooks: boolean;
  readonly pose: PhotoPose;
  readonly who: PhotoWho;
  /** each of the team by its id; one that is not in here is as `TEAM_DEFAULT` */
  readonly team: Readonly<Record<string, TeamSetup>>;
  /** 0..1 of a day; null = the hour it was when photo mode opened */
  readonly time: number | null;
  readonly weather: PhotoWeather;
  readonly look: PhotoLookId | null;
  /** 0..1 */
  readonly strength: number;
  readonly frame: PhotoFrame;
  /** the game's mark in the corner */
  readonly mark: boolean;
  readonly aspect: PhotoAspect;
  readonly scale: 1 | 2;
}

export const DEFAULT_SETUP: PhotoSetup = {
  fov: 38, roll: 0, blur: 0, focus: null, clear: true, trainer: true, trainerLooks: false, pose: 0, who: 'lead', team: {},
  time: null, weather: 'live', look: null, strength: 1, frame: 'none', mark: true, aspect: 'free', scale: 1,
};

/** One of the party as the panel lists it. */
export interface PhotoMember { readonly id: string; readonly name: string; readonly speciesId: string; readonly form: string | null; readonly shiny: boolean }

/** What the controls have to know about the place and the machine. */
export interface PhotoInfo {
  readonly zone: string;
  readonly trainer: string;
  /** the hour it opened at (0..1) */
  readonly hour: number;
  /** the party on its feet, the one that walks with the trainer first */
  readonly team: readonly PhotoMember[];
  /** that one is here (not indoors, not under its rider) */
  readonly lead: boolean;
  /** the team can be called out here, or lies at the fire already */
  readonly gather: boolean;
  readonly fire: boolean;
  /** what the picture is of, when the world offered it (state/pictures.ts): takes the place of the date */
  readonly about: string | null;
  readonly indoors: boolean;
  readonly riding: boolean;
  /** the canvas' pixels at each size; null = this machine draws no double size */
  readonly one: { readonly width: number; readonly height: number };
  readonly two: { readonly width: number; readonly height: number } | null;
}

export interface PhotoShot {
  readonly id: number;
  readonly blob: Blob;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly name: string;
  /** who is in it, by id, and the occasion it was offered for (null: the player's own idea) */
  readonly who: readonly string[];
  readonly moment: string | null;
  readonly about: string | null;
  /** the same picture small and without a frame, for the book */
  readonly plain: HTMLCanvasElement | null;
}

export interface PhotoState {
  readonly open: boolean;
  readonly info: PhotoInfo | null;
  readonly setup: PhotoSetup;
  /** the picture that was taken; it outlives photo mode when that is ended for the player (`end`) */
  readonly shot: PhotoShot | null;
  /** that one was saved, copied or passed on */
  readonly kept: boolean;
  set(p: Partial<PhotoSetup>): void;
  setShot(s: PhotoShot | null): void;
  markKept(): void;
  begin(info: PhotoInfo, setup: Partial<PhotoSetup>): void;
  end(): void;
}

function forget(s: PhotoShot | null): void {
  if (s !== null) URL.revokeObjectURL(s.url);
}

export const usePhotoStore = create<PhotoState>()((set, get) => ({
  open: false,
  info: null,
  setup: DEFAULT_SETUP,
  shot: null,
  kept: false,
  set: (p) => set({ setup: { ...get().setup, ...p } }),
  setShot: (shot) => {
    forget(get().shot);
    set({ shot, kept: false });
  },
  markKept: () => set({ kept: true }),
  // the look, the frame and the shape are the photographer's taste: they are kept from one visit to the next
  begin: (info, p) => {
    const { look, strength, frame, mark, aspect, scale } = get().setup;
    // one that nobody has decided about yet comes along
    if (get().kept) get().setShot(null);
    set({ open: true, info, setup: { ...DEFAULT_SETUP, look, strength, frame, mark, aspect, scale: info.two === null ? 1 : scale, ...p } });
  },
  // a challenge or a lost connection never costs a picture: what was not kept yet stays until the player says so
  end: () => {
    if (get().kept) get().setShot(null);
    set({ open: false, info: null });
  },
}));

/** Who is in the picture, as the player chose. */
export function inPicture(info: PhotoInfo, s: PhotoSetup): readonly PhotoMember[] {
  if (s.who === 'none') return [];
  if (s.who === 'lead') return info.lead ? info.team.slice(0, 1) : [];
  return info.team.filter((m) => (s.team[m.id] ?? TEAM_DEFAULT).on);
}

export function captionOf(info: PhotoInfo, s: PhotoSetup, at: Date): PhotoCaption {
  return { zone: info.zone, trainer: info.trainer, who: whoLine(inPicture(info, s).map((m) => m.name), info.trainer), when: info.about ?? dayLine(at) };
}

export const photoOpen = (): boolean => usePhotoStore.getState().open;

/** What an offer of the world (state/pictures.ts) opens with. */
export interface PhotoWish { readonly about: string; readonly who: PhotoWho; readonly moment: string; /** whom it is about; null = everybody */ readonly creatureId: string | null }

/** The world's side of photo mode. */
export interface PhotoStage {
  /** opens as soon as the menu has closed; says why when it cannot */
  request(wish?: PhotoWish): void;
  /** the world needs the screen: a picture that was not kept yet stays */
  close(): void;
  /** the player is done: so is the picture */
  leave(): void;
  /** CSS px of a drag */
  orbit(dx: number, dy: number): void;
  pan(dx: number, dy: number): void;
  /** wheel: CSS px, down = away */
  dolly(dy: number): void;
  /** a held camera key (`PHOTO_KEYS`) */
  key(code: string, down: boolean): void;
  letGo(): void;
  /** the camera back in front of the trainer */
  reset(): void;
  /** the team (or the one that walks along) takes its places beside the trainer, for where the lens is now, and the lens takes them all in */
  gather(): void;
  /** the lens moves until everybody is in the picture */
  frameAll(): void;
  /** m from the lens to the trainer */
  subjectM(): number;
  take(): Promise<PhotoShot | null>;
  /** the player saved it, copied it or passed it on */
  kept(shot: PhotoShot): void;
}

let stage: PhotoStage | null = null;

export const photoStage = (): PhotoStage | null => stage;

/** The world registers itself; returns the undo. */
export function bindPhotoStage(s: PhotoStage): () => void {
  stage = s;
  return () => {
    if (stage === s) stage = null;
  };
}

/** The key, or the entry in the menu (which closes first). */
export function openPhotoMode(): void { openPhotoWith(standing ?? undefined); }

let standing: PhotoWish | null = null;
/** What the world is offering a picture of just now: photo mode opens for it. */
export function wishFor(w: PhotoWish | null): void { standing = w; }

/** The same, for one picture in particular. */
export function openPhotoWith(wish?: PhotoWish): void {
  if (stage === null) {
    toast('warn', 'The world is not ready yet.');
    return;
  }
  if (menuOpen()) navigateTo('/play');
  stage.request(wish);
}

/** For the world: ends at once and puts everything back; a no-op when it is not open. A picture that was not kept yet stays on the screen. */
export function closePhotoMode(): void {
  stage?.close();
}

/** The player's own way out: the picture goes too. */
export function leavePhotoMode(): void {
  stage?.leave();
}

/** Keys that move the camera while they are held (physical places, as everywhere). */
export const PHOTO_KEYS = {
  ArrowLeft: 'orbitLeft', ArrowRight: 'orbitRight', ArrowUp: 'orbitUp', ArrowDown: 'orbitDown',
  KeyW: 'nearer', KeyS: 'farther', KeyA: 'panLeft', KeyD: 'panRight', KeyR: 'rise', KeyF: 'sink', KeyQ: 'rollLeft', KeyE: 'rollRight',
} as const satisfies Readonly<Record<string, string>>;
export type PhotoMove = (typeof PHOTO_KEYS)[keyof typeof PHOTO_KEYS];

export const isPhotoKey = (code: string): code is keyof typeof PHOTO_KEYS => Object.hasOwn(PHOTO_KEYS, code);

// the last picture taken
onForget(() => {
  usePhotoStore.getState().end();
  usePhotoStore.getState().setShot(null);
});
