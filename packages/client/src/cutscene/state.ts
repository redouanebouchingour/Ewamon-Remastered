/**
 * What the DOM draws over a cutscene (SPEC §20.5.10): the film bars, the subtitle, the title, the choice it waits for.
 * `scene/CutsceneDirector.ts` writes it on the scene's beats. What moves every frame (the curtain, the skip ring) is in `live`,
 * a plain object the overlay reads in its own animation frame, so no store changes 60 times a second.
 */
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { SceneHold, SceneSize } from '@ewa/content';

export interface CutsceneUi {
  readonly id: string;
  readonly title: string;
  readonly size: SceneSize;
}
export interface SubtitleUi { readonly speaker: string; readonly text: string; readonly over: boolean }
export interface SceneTitleUi { readonly id: number; readonly text: string; readonly sub: string | null }

export interface CutsceneState {
  readonly scene: CutsceneUi | null;
  readonly subtitle: SubtitleUi | null;
  readonly title: SceneTitleUi | null;
  /** the timeline waits for the player */
  readonly hold: SceneHold | null;
  /** what a skipped scene told, until it is read */
  readonly recap: { readonly title: string; readonly text: string; readonly kicker?: string } | null;
  /** the credits roll (after the last film, or from Memories) */
  readonly credits: boolean;
  set(p: Partial<Pick<CutsceneState, 'scene' | 'subtitle' | 'title' | 'hold' | 'recap' | 'credits'>>): void;
  reset(): void;
}

const NONE = { scene: null, subtitle: null, title: null, hold: null, recap: null, credits: false } as const;

export const useCutsceneStore = create<CutsceneState>()(
  subscribeWithSelector((set) => ({
    ...NONE,
    set: (p) => set(p),
    reset: () => set(NONE),
  })),
);

/** A cutscene has the screen (its recap card counts: the player still reads). */
export function cutsceneOpen(): boolean {
  const s = useCutsceneStore.getState();
  return s.scene !== null || s.recap !== null || s.credits;
}

/** Per-frame values: `curtain` 0..1 over the picture, `skip` 0..1 of the held key. */
export const live = { curtain: 0, white: false, skip: 0 };
