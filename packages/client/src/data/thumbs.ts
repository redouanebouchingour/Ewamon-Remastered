/**
 * DOM creature thumbnails (SPEC §20.10.2 rule 6): the pipeline's 128 px WebP thumbs at
 * `public/creatures/thumbs/<id>_front.webp`, listed in `public/creatures/creatures.manifest.json`.
 * The manifest is read once; until it resolves (or when the pipeline output is absent) components draw the
 * type-tinted monogram instead of issuing 130 requests that would 404.
 *
 * Animated dex thumbnails (2026-10-27): the animated legendaries / mythicals and their forms also have
 * `public/dex-anim/<id>.webp`, a looping animated WebP the sprite pipeline cuts from the multiframe art source
 * (`pnpm --filter @ewa/sprite-pipeline dex-anim`). `public/dex-anim/index.json` lists the ids that have one (a missing
 * or malformed index: none, every thumb is the still). The dex draws it in place of the still (`CreatureSprite
 * animated`).
 */
import { useSyncExternalStore } from 'react';
import { publicDir } from './publicUrl';

export const THUMB_MANIFEST_URL = `${publicDir('/creatures/')}creatures.manifest.json`;
export const ANIMATED_THUMB_INDEX_URL = `${publicDir('/dex-anim/')}index.json`;

let available: ReadonlySet<string> = new Set();
let animated: ReadonlySet<string> = new Set();
let requested = false;
const listeners = new Set<() => void>();

function load(): void {
  if (requested || typeof fetch === 'undefined') return;
  requested = true;
  void loadJson(THUMB_MANIFEST_URL, (json) => {
    const sprites = (json as { sprites?: Record<string, unknown> | null } | null)?.sprites;
    if (sprites === undefined || sprites === null) return;
    available = new Set(Object.keys(sprites));
  });
  void loadJson(ANIMATED_THUMB_INDEX_URL, (json) => {
    animated = animatedIds(json);
  });
}

async function loadJson(url: string, apply: (json: unknown) => void): Promise<void> {
  try {
    const res = await fetch(url, { priority: 'low' } as RequestInit);
    if (!res.ok) return;
    apply(await res.json());
  } catch {
    return;
  }
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const snapshot = (): ReadonlySet<string> => available;
const animatedSnapshot = (): ReadonlySet<string> => animated;

/** The sprite ids an `index.json` lists; empty for anything but an array of strings. */
export function animatedIds(index: unknown): ReadonlySet<string> {
  return Array.isArray(index) && index.every((id) => typeof id === 'string') ? new Set<string>(index) : new Set();
}

export function useThumbSet(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The sprite ids with an animated dex thumb (empty until the index resolves). */
export function useAnimatedThumbSet(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, animatedSnapshot, animatedSnapshot);
}

export function thumbUrl(speciesId: string): string {
  return `${publicDir('/creatures/thumbs/')}${speciesId}_front.webp`;
}

export function animatedThumbUrl(speciesId: string): string {
  return `${publicDir('/dex-anim/')}${speciesId}.webp`;
}
