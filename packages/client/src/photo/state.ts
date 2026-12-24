/**
 * Photo mode: what the DOM sets and the world reads, and the seam between them. `PhotoMode.tsx` draws the controls and writes
 * `setup`; `scene/photoHost.ts` opens and closes it, applies `setup` before every frame and takes the picture. No three.js here:
 * the shell imports this file.
 */
import { create } from 'zustand';
import type { PhotoLookId, WeatherKind } from '@ewa/render';
import { navigateTo } from '../app/navigation';
import { toast } from '../state/notifications';
import { menuOpen } from '../ui/overlays';
import type { PhotoAspect, PhotoFrame } from './compose';

/** A pose is an emote the trainer keeps up (render `EMOTE_NAMES`); 0 = just standing. */
export type PhotoPose = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 14;
export type PhotoWeather = WeatherKind | 'live';

export interface PhotoSetup {
  /** degrees */
  readonly fov: number;
  readonly roll: number;
  /** 0..1 */
  readonly blur: number;
  /** m from the lens; null = on the trainer */
  readonly focus: number | null;
  readonly trainer: boolean;
  readonly trainerLooks: boolean;
  readonly pose: PhotoPose;
  readonly ewamon: boolean;
  readonly ewamonLooks: boolean;
  /** 0..1 of a day; null = the hour it was when photo mode opened */
  readonly time: number | null;
  readonly weather: PhotoWeather;
  readonly look: PhotoLookId | null;
  /** 0..1 */
  readonly strength: number;
  readonly frame: PhotoFrame;
  readonly aspect: PhotoAspect;
  readonly scale: 1 | 2;
}

export const DEFAULT_SETUP: PhotoSetup = {
  fov: 38, roll: 0, blur: 0, focus: null, trainer: true, trainerLooks: false, pose: 0, ewamon: true, ewamonLooks: true,
  time: null, weather: 'live', look: null, strength: 1, frame: 'none', aspect: 'free', scale: 1,
};

/** What the controls have to know about the place and the machine. */
export interface PhotoInfo {
  readonly zone: string;
  readonly trainer: string;
  /** the hour it opened at (0..1) */
  readonly hour: number;
  /** an Ewamon walks with the trainer here (none indoors, or under a rider) */
  readonly ewamon: boolean;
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
}

export interface PhotoState {
  readonly open: boolean;
  readonly info: PhotoInfo | null;
  readonly setup: PhotoSetup;
  readonly shot: PhotoShot | null;
  set(p: Partial<PhotoSetup>): void;
  setShot(s: PhotoShot | null): void;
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
  set: (p) => set({ setup: { ...get().setup, ...p } }),
  setShot: (shot) => {
    forget(get().shot);
    set({ shot });
  },
  // the look, the frame and the shape are the photographer's taste: they are kept from one visit to the next
  begin: (info, p) => {
    const { look, strength, frame, aspect, scale } = get().setup;
    set({ open: true, info, shot: null, setup: { ...DEFAULT_SETUP, look, strength, frame, aspect, scale: info.two === null ? 1 : scale, ...p } });
  },
  end: () => {
    forget(get().shot);
    set({ open: false, info: null, shot: null });
  },
}));

export const photoOpen = (): boolean => usePhotoStore.getState().open;

/** The world's side of photo mode. */
export interface PhotoStage {
  /** opens as soon as the menu has closed; says why when it cannot */
  request(): void;
  close(): void;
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
  /** m from the lens to the trainer */
  subjectM(): number;
  take(): Promise<PhotoShot | null>;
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
export function openPhotoMode(): void {
  if (stage === null) {
    toast('warn', 'The world is not ready yet.');
    return;
  }
  if (menuOpen()) navigateTo('/play');
  stage.request();
}

/** Leaves at once and puts everything back; a no-op when it is not open. */
export function closePhotoMode(): void {
  stage?.close();
}

/** Keys that move the camera while they are held (physical places, as everywhere). */
export const PHOTO_KEYS = {
  ArrowLeft: 'orbitLeft', ArrowRight: 'orbitRight', ArrowUp: 'orbitUp', ArrowDown: 'orbitDown',
  KeyW: 'nearer', KeyS: 'farther', KeyA: 'panLeft', KeyD: 'panRight', KeyR: 'rise', KeyF: 'sink', KeyQ: 'rollLeft', KeyE: 'rollRight',
} as const satisfies Readonly<Record<string, string>>;
export type PhotoMove = (typeof PHOTO_KEYS)[keyof typeof PHOTO_KEYS];

export const isPhotoKey = (code: string): code is keyof typeof PHOTO_KEYS => Object.hasOwn(PHOTO_KEYS, code);
